import { fetchWithTimeout } from './http';
import {
  getAllMicroAppPayloads,
  loadMicroAppData,
  loadSyncConfig,
  saveMicroAppData,
  saveSyncConfig,
} from './db';
import { FINANCE_APP_ID, mergeFinanceDatabases } from '../micro-apps/finance/store';
import type { FinanceDatabase } from '../micro-apps/finance/types';
import type { DriveSyncConfig } from './types';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

interface StoredToken {
  accessToken: string;
  expiresAt: number;
}

function tokenKey(profileId: string): string {
  return `orbit_gdrive_token_${profileId}`;
}

function getStoredToken(profileId: string): StoredToken | null {
  try {
    const raw = localStorage.getItem(tokenKey(profileId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredToken;
    if (Date.now() < parsed.expiresAt - 60_000) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function setStoredToken(profileId: string, accessToken: string, expiresInSec: number) {
  const payload: StoredToken = {
    accessToken,
    expiresAt: Date.now() + expiresInSec * 1000,
  };
  localStorage.setItem(tokenKey(profileId), JSON.stringify(payload));
}

export function clearDriveSession(profileId: string) {
  localStorage.removeItem(tokenKey(profileId));
}

export function hasValidDriveToken(profileId: string): boolean {
  return getStoredToken(profileId) !== null;
}

/**
 * Authenticate with Google OAuth 2.0 for a specific profile
 */
export async function authenticateGoogleDrive(profileId: string, clientId: string): Promise<string> {
  const trimmed = clientId.trim();
  if (!trimmed) {
    throw new Error('Please enter your Google OAuth Client ID first.');
  }

  if (window.orbitDesktop?.isElectron) {
    const res = await window.orbitDesktop.googleOAuth(trimmed, DRIVE_SCOPE);
    setStoredToken(profileId, res.accessToken, res.expiresIn);
    return res.accessToken;
  }

  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(
        new Error(
          'Google Identity Services script is still loading or blocked offline. Check your internet connection and retry.'
        )
      );
      return;
    }

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: trimmed,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error || 'Google sign-in was cancelled.'));
          return;
        }
        setStoredToken(profileId, response.access_token, response.expires_in || 3600);
        resolve(response.access_token);
      },
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  });
}

async function fetchUserEmail(accessToken: string): Promise<string | undefined> {
  try {
    const res = await fetchWithTimeout('https://www.googleapis.com/oauth2/v2/userinfo', {
      timeoutMs: 10_000,
      retries: 1,
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { email?: string };
    return data.email;
  } catch {
    return undefined;
  }
}

/**
 * Find or create nested folder path in the user's personal Google Drive
 * e.g. "Orbit Hub/Personal" -> creates "Orbit Hub" then "Personal" inside it.
 */
async function ensureDriveFolderPath(accessToken: string, folderPath: string): Promise<string | null> {
  const segments = folderPath
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length === 0) return null;

  let parentId: string | null = null;
  for (const name of segments) {
    const escaped = name.replace(/'/g, "\\'");
    const parentQuery = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
    const q = encodeURIComponent(
      `name='${escaped}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parentQuery}`
    );
    const searchRes = await fetchWithTimeout(`${DRIVE_FILES_API}?q=${q}&fields=files(id,name)&spaces=drive`, {
      timeoutMs: 12_000,
      retries: 1,
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!searchRes.ok) {
      throw new Error(`Drive folder lookup failed (${searchRes.status})`);
    }
    const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
    if (searchData.files && searchData.files.length > 0) {
      parentId = searchData.files[0].id;
    } else {
      const createRes = await fetchWithTimeout(DRIVE_FILES_API, {
        method: 'POST',
        timeoutMs: 12_000,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          mimeType: 'application/vnd.google-apps.folder',
          ...(parentId ? { parents: [parentId] } : {}),
        }),
      });
      if (!createRes.ok) {
        throw new Error(`Drive folder creation failed (${createRes.status})`);
      }
      const created = (await createRes.json()) as { id: string };
      parentId = created.id;
    }
  }

  return parentId;
}

async function findDriveFile(accessToken: string, fileName: string, folderId: string | null): Promise<string | null> {
  const escaped = fileName.replace(/'/g, "\\'");
  const parentQuery = folderId ? ` and '${folderId}' in parents` : '';
  const q = encodeURIComponent(`name='${escaped}' and trashed=false${parentQuery}`);
  const res = await fetchWithTimeout(`${DRIVE_FILES_API}?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`, {
    timeoutMs: 12_000,
    retries: 1,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Drive search failed (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

async function downloadDriveJson(accessToken: string, fileId: string): Promise<OrbitCloudBundle | null> {
  const res = await fetchWithTimeout(`${DRIVE_FILES_API}/${fileId}?alt=media`, {
    timeoutMs: 20_000,
    retries: 1,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  try {
    return (await res.json()) as OrbitCloudBundle;
  } catch {
    return null;
  }
}

async function uploadDriveJson(
  accessToken: string,
  fileName: string,
  bundle: OrbitCloudBundle,
  folderId: string | null,
  existingFileId?: string | null
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: 'application/json',
  };
  if (!existingFileId && folderId) {
    metadata.parents = [folderId];
  }

  const boundary = 'orbit_sync_boundary_7f3a91';
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(bundle)}\r\n` +
    `--${boundary}--`;

  const url = existingFileId
    ? `${DRIVE_UPLOAD_API}/${existingFileId}?uploadType=multipart`
    : `${DRIVE_UPLOAD_API}?uploadType=multipart`;

  const res = await fetchWithTimeout(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    timeoutMs: 30_000,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Drive upload failed (${res.status}): ${errText}`);
  }
  const result = (await res.json()) as { id: string };
  return result.id;
}

export interface OrbitCloudBundle {
  schema: 'orbit-hub-v1';
  exportedAt: string;
  apps: Record<string, unknown>;
}

/**
 * Full bidirectional sync with the user's personal Google Drive folder path
 */
export async function syncWithGoogleDrive(
  profileId: string,
  interactive = false
): Promise<{
  config: DriveSyncConfig;
  mergedApps: string[];
}> {
  const config = await loadSyncConfig(profileId);
  if (!config.clientId) {
    throw new Error('Google Drive Client ID is not configured.');
  }

  let token = getStoredToken(profileId)?.accessToken;
  if (!token) {
    if (!interactive) {
      throw new Error('Session expired — click Sync to reconnect Google Drive.');
    }
    token = await authenticateGoogleDrive(profileId, config.clientId);
  }

  const email = config.userEmail || (await fetchUserEmail(token));
  const folderId = config.folderPath?.trim()
    ? await ensureDriveFolderPath(token, config.folderPath.trim())
    : null;

  let fileId = await findDriveFile(token, config.fileName, folderId);

  let remoteBundle: OrbitCloudBundle | null = null;
  if (fileId) {
    remoteBundle = await downloadDriveJson(token, fileId);
  }

  const mergedApps: string[] = [];

  const localFinance = await loadMicroAppData<FinanceDatabase>(profileId, FINANCE_APP_ID);
  const remoteFinance = remoteBundle?.apps?.[FINANCE_APP_ID] as FinanceDatabase | undefined;

  if (localFinance && remoteFinance) {
    const merged = mergeFinanceDatabases(localFinance, remoteFinance);
    await saveMicroAppData(profileId, FINANCE_APP_ID, merged);
    mergedApps.push(FINANCE_APP_ID);
  } else if (!localFinance && remoteFinance) {
    await saveMicroAppData(profileId, FINANCE_APP_ID, remoteFinance);
    mergedApps.push(FINANCE_APP_ID);
  }

  if (remoteBundle?.apps) {
    for (const [appId, remotePayload] of Object.entries(remoteBundle.apps)) {
      if (appId === FINANCE_APP_ID) continue;
      const localPayload = await loadMicroAppData(profileId, appId);
      if (!localPayload && remotePayload) {
        await saveMicroAppData(profileId, appId, remotePayload);
        mergedApps.push(appId);
      }
    }
  }

  const allApps = await getAllMicroAppPayloads(profileId);
  const nextBundle: OrbitCloudBundle = {
    schema: 'orbit-hub-v1',
    exportedAt: new Date().toISOString(),
    apps: allApps,
  };

  fileId = await uploadDriveJson(token, config.fileName, nextBundle, folderId, fileId);

  const updatedConfig: DriveSyncConfig = {
    ...config,
    folderId: folderId || undefined,
    fileId,
    userEmail: email,
    lastSyncedAt: new Date().toISOString(),
  };
  await saveSyncConfig(profileId, updatedConfig);

  return { config: updatedConfig, mergedApps };
}

export async function exportFullBackupJson(profileId: string): Promise<string> {
  const allApps = await getAllMicroAppPayloads(profileId);
  const bundle: OrbitCloudBundle = {
    schema: 'orbit-hub-v1',
    exportedAt: new Date().toISOString(),
    apps: allApps,
  };
  return JSON.stringify(bundle, null, 2);
}

export async function importFullBackupJson(profileId: string, jsonText: string): Promise<void> {
  const parsed = JSON.parse(jsonText) as OrbitCloudBundle;
  if (!parsed || parsed.schema !== 'orbit-hub-v1' || !parsed.apps) {
    throw new Error('Invalid Orbit backup JSON file.');
  }
  const remoteFinance = parsed.apps[FINANCE_APP_ID] as FinanceDatabase | undefined;
  if (remoteFinance) {
    const localFinance = await loadMicroAppData<FinanceDatabase>(profileId, FINANCE_APP_ID);
    const merged = localFinance ? mergeFinanceDatabases(localFinance, remoteFinance) : remoteFinance;
    await saveMicroAppData(profileId, FINANCE_APP_ID, merged);
  }
}

/**
 * Bidirectional Offline Folder Sync (works 100% offline with any chosen Windows folder:
 * Google Drive for Desktop G:\My Drive\..., OneDrive, Syncthing, Dropbox, USB, or local folder).
 * Uses the exact same orbit-hub-v1 JSON format & conflict-free merge as Google Drive API sync!
 */
export async function syncWithLocalFolder(
  profileId: string,
  overrideFolderPath?: string
): Promise<{
  config: DriveSyncConfig;
  fullPath: string;
  mergedApps: string[];
}> {
  if (!window.orbitDesktop?.readSyncFile || !window.orbitDesktop?.writeSyncFile) {
    throw new Error('Offline Folder Sync is available in the Orbit Hub Windows Desktop app.');
  }

  const config = await loadSyncConfig(profileId);
  const folderPath = (overrideFolderPath ?? config.localFolderPath ?? '').trim();
  const fileName = (config.fileName || 'orbit-hub-database.json').trim();

  if (!folderPath) {
    throw new Error('Choose an Offline Sync folder first.');
  }

  // 1. Read existing file on disk (if any) and merge conflict-free with IndexedDB
  const readRes = await window.orbitDesktop.readSyncFile(folderPath, fileName);
  if (readRes.error) {
    throw new Error(`Could not read sync file: ${readRes.error}`);
  }

  const mergedApps: string[] = [];
  if (readRes.exists && readRes.content) {
    try {
      const remoteBundle = JSON.parse(readRes.content) as OrbitCloudBundle;
      if (remoteBundle?.schema === 'orbit-hub-v1' && remoteBundle.apps) {
        const localFinance = await loadMicroAppData<FinanceDatabase>(profileId, FINANCE_APP_ID);
        const remoteFinance = remoteBundle.apps[FINANCE_APP_ID] as FinanceDatabase | undefined;
        if (localFinance && remoteFinance) {
          const merged = mergeFinanceDatabases(localFinance, remoteFinance);
          await saveMicroAppData(profileId, FINANCE_APP_ID, merged);
          mergedApps.push(FINANCE_APP_ID);
        } else if (!localFinance && remoteFinance) {
          await saveMicroAppData(profileId, FINANCE_APP_ID, remoteFinance);
          mergedApps.push(FINANCE_APP_ID);
        }

        for (const [appId, remotePayload] of Object.entries(remoteBundle.apps)) {
          if (appId === FINANCE_APP_ID) continue;
          const localPayload = await loadMicroAppData(profileId, appId);
          if (!localPayload && remotePayload) {
            await saveMicroAppData(profileId, appId, remotePayload);
            mergedApps.push(appId);
          }
        }
      }
    } catch {
      // If disk file was empty or malformed, overwrite cleanly with local DB below
    }
  }

  // 2. Write merged bundle atomically back to disk
  const allApps = await getAllMicroAppPayloads(profileId);
  const nextBundle: OrbitCloudBundle = {
    schema: 'orbit-hub-v1',
    exportedAt: new Date().toISOString(),
    apps: allApps,
  };

  const writeRes = await window.orbitDesktop.writeSyncFile(
    folderPath,
    fileName,
    JSON.stringify(nextBundle, null, 2)
  );
  if (!writeRes.ok) {
    throw new Error(`Could not write sync file: ${writeRes.error || 'Unknown error'}`);
  }

  const nowIso = new Date().toISOString();
  const updatedConfig: DriveSyncConfig = {
    ...config,
    localFolderPath: folderPath,
    fileName,
    localLastSyncedAt: nowIso,
    lastSyncedAt: nowIso,
  };
  await saveSyncConfig(profileId, updatedConfig);

  return {
    config: updatedConfig,
    fullPath: writeRes.fullPath || `${folderPath}\\${fileName}`,
    mergedApps,
  };
}
