import { openDB, type IDBPDatabase } from 'idb';
import { logDiagnostic } from './diagnostics';
import type { DriveSyncConfig, UserProfile } from './types';

const DB_NAME = 'orbit_hub_db';
const DB_VERSION = 1;

interface OrbitDBSchema {
  microApps: {
    key: string;
    value: {
      appId: string;
      payload: unknown;
      updatedAt: string;
    };
  };
  settings: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<OrbitDBSchema>> | null = null;
// Write-through in-memory cache for rarely changing settings/menus/profiles (0ms repeated reads)
const settingsCache = new Map<string, unknown>();
const SETTINGS_MISS = Symbol('settings_miss');

function cacheGetSetting(key: string): unknown {
  return settingsCache.has(key) ? settingsCache.get(key) : SETTINGS_MISS;
}

function cacheSetSetting(key: string, value: unknown): void {
  settingsCache.set(key, value);
}

export function clearSettingsCache(key?: string): void {
  if (key) settingsCache.delete(key);
  else settingsCache.clear();
}

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<OrbitDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('microApps')) {
          db.createObjectStore('microApps', { keyPath: 'appId' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
      },
    });
  }
  return dbPromise;
}

const PROFILE_COLORS = ['#10B981', '#6366F1', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'];

function scopedKey(profileId: string, appId: string): string {
  return `${profileId}::${appId}`;
}

/**
 * Load all user profiles.
 * Seamless migration: if legacy unscoped 'finance' data exists from v1.x,
 * it is automatically migrated into a default profile so existing data is preserved;
 * on a brand-new installation, returns an empty list so the user starts clean!
 */
export async function loadProfiles(): Promise<UserProfile[]> {
  const db = await getDB();
  const stored = (await db.get('settings', 'userProfiles')) as UserProfile[] | undefined;
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }

  // Check for legacy v1.x unscoped finance data to migrate cleanly
  const legacyFinance = await db.get('microApps', 'finance');
  if (legacyFinance) {
    const defaultProfile: UserProfile = {
      id: 'prof_primary',
      name: 'Primary',
      avatarColor: '#10B981',
      currency: 'INR',
      createdAt: new Date().toISOString(),
    };
    await db.put('microApps', {
      appId: scopedKey(defaultProfile.id, 'finance'),
      payload: legacyFinance.payload,
      updatedAt: legacyFinance.updatedAt,
    });
    await db.delete('microApps', 'finance');

    // Migrate legacy driveSyncConfig if present
    const legacySync = await db.get('settings', 'driveSyncConfig');
    if (legacySync) {
      await db.put('settings', legacySync, `driveSyncConfig::${defaultProfile.id}`);
    }

    await db.put('settings', [defaultProfile], 'userProfiles');
    await db.put('settings', defaultProfile.id, 'activeProfileId');
    return [defaultProfile];
  }

  return [];
}

export async function saveProfiles(profiles: UserProfile[]): Promise<void> {
  const db = await getDB();
  await db.put('settings', profiles, 'userProfiles');
  cacheSetSetting('userProfiles', profiles);
}

export async function createProfile(name: string, currency = 'INR', email?: string): Promise<UserProfile> {
  const existing = await loadProfiles();
  const profile: UserProfile = {
    id: `prof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'User',
    email: email?.trim() || undefined,
    role: 'member',
    avatarColor: PROFILE_COLORS[existing.length % PROFILE_COLORS.length],
    currency,
    createdAt: new Date().toISOString(),
  };
  await saveProfiles([...existing, profile]);
  await setActiveProfileId(profile.id);
  return profile;
}

export async function updateProfileMeta(updated: UserProfile): Promise<UserProfile[]> {
  const existing = await loadProfiles();
  const next = existing.map((p) => (p.id === updated.id ? updated : p));
  await saveProfiles(next);
  return next;
}

export async function deleteProfile(profileId: string): Promise<UserProfile[]> {
  const db = await getDB();
  const existing = await loadProfiles();
  const next = existing.filter((p) => p.id !== profileId);
  await saveProfiles(next);

  // Clean up all micro-app records for this profile
  const allRows = await db.getAll('microApps');
  const prefix = `${profileId}::`;
  for (const row of allRows) {
    if (row.appId.startsWith(prefix)) {
      await db.delete('microApps', row.appId);
    }
  }
  await db.delete('settings', `driveSyncConfig::${profileId}`);
  localStorage.removeItem(`orbit_gdrive_token_${profileId}`);

  if (next.length > 0) {
    await setActiveProfileId(next[0].id);
  } else {
    await db.delete('settings', 'activeProfileId');
  }
  return next;
}

export async function getActiveProfileId(): Promise<string | null> {
  const db = await getDB();
  const id = (await db.get('settings', 'activeProfileId')) as string | undefined;
  return id || null;
}

export async function setActiveProfileId(profileId: string): Promise<void> {
  const db = await getDB();
  await db.put('settings', profileId, 'activeProfileId');
  cacheSetSetting('activeProfileId', profileId);
}

export async function loadMicroAppData<T>(profileId: string, appId: string): Promise<T | null> {
  const db = await getDB();
  const row = await db.get('microApps', scopedKey(profileId, appId));
  return row ? (row.payload as T) : null;
}

const localMutationListeners = new Set<(changedKey?: string) => void>();

export function subscribeLocalDataMutations(listener: (changedKey?: string) => void): () => void {
  localMutationListeners.add(listener);
  return () => {
    localMutationListeners.delete(listener);
  };
}

function notifyLocalDataMutated(changedKey?: string) {
  localMutationListeners.forEach((fn) => {
    try {
      fn(changedKey);
    } catch (err) {
      logDiagnostic('db.notifyLocalDataMutated', err);
    }
  });
}

export async function saveMicroAppData<T>(profileId: string, appId: string, payload: T): Promise<void> {
  const db = await getDB();
  const key = scopedKey(profileId, appId);
  await db.put('microApps', {
    appId: key,
    payload,
    updatedAt: new Date().toISOString(),
  });
  notifyLocalDataMutated(key);
}

export async function exportSingleMicroAppRow(appId: string): Promise<{
  appId: string;
  payload: unknown;
  updatedAt: string;
} | null> {
  const db = await getDB();
  const row = await db.get('microApps', appId);
  if (!row) return null;
  return {
    appId: row.appId,
    payload: row.payload,
    updatedAt: row.updatedAt || new Date().toISOString(),
  };
}

export type MicroAppRowMerger = (localPayload: unknown, remotePayload: unknown) => unknown;

const microAppMergers = new Map<string, MicroAppRowMerger>();

export function registerMicroAppMerger(appIdSuffix: string, merger: MicroAppRowMerger): void {
  microAppMergers.set(appIdSuffix, merger);
}

export function hasMicroAppMerger(scopedAppId: string): boolean {
  const idx = scopedAppId.indexOf('::');
  const suffix = idx >= 0 ? scopedAppId.slice(idx + 2) : scopedAppId;
  return microAppMergers.has(suffix);
}

function getMicroAppMerger(scopedAppId: string): MicroAppRowMerger | undefined {
  const idx = scopedAppId.indexOf('::');
  const suffix = idx >= 0 ? scopedAppId.slice(idx + 2) : scopedAppId;
  return microAppMergers.get(suffix);
}

function stablePayloadStringify(val: unknown, isRoot = true): string {
  if (val === null || val === undefined || typeof val !== 'object') {
    return JSON.stringify(val);
  }
  if (Array.isArray(val)) {
    return `[${val.map((item) => stablePayloadStringify(item, false)).join(',')}]`;
  }
  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => !(isRoot && k === 'updatedAt'))
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stablePayloadStringify(obj[k], false)}`)
    .join(',')}}`;
}

export interface ApplyRowResult {
  changedLocal: boolean;
  needsPushBack: boolean;
}

const REAL_RECORD_KEYS = [
  'transactions', 'accounts', 'tasks', 'habits', 'workoutSessions', 'bodyWeights', 'runs', 'calTrackLogs',
  'events', 'reminders',
  'trips', 'homeStaff', 'subscriptions', 'groceryItems', 'groceryMasterItems',
  'recipes', 'mealPlanEntries', 'watchlist', 'journalEntries', 'goals',
  'notePages', 'reusableChecklists', 'wishlistItems', 'focusSessions',
];

function hasRealModuleRecords(payload: unknown): boolean {
  const p = payload as Record<string, unknown> | null | undefined;
  if (!p || typeof p !== 'object') return false;
  return (
    REAL_RECORD_KEYS.some((key) => Array.isArray(p[key]) && (p[key] as unknown[]).length > 0) ||
    Boolean(p.encryptedVault && typeof p.encryptedVault === 'object')
  );
}

/**
 * If the currently active profile is an empty onboarding shell (zero real user records)
 * and the incoming cloud profile exists in userProfiles and has real data, adopt it seamlessly.
 */
async function maybeAdoptPopulatedProfile(
  db: IDBPDatabase<OrbitDBSchema>,
  incomingProfileId: string
): Promise<boolean> {
  if (!incomingProfileId) return false;
  const curActive = (await db.get('settings', 'activeProfileId')) as string | undefined;
  const curProfiles = (await db.get('settings', 'userProfiles')) as UserProfile[] | undefined;
  if (!curActive || curActive === incomingProfileId) return false;
  if (!Array.isArray(curProfiles) || !curProfiles.some((p) => p.id === incomingProfileId)) {
    return false;
  }
  const curPrefix = `${curActive}::`;
  const incomingPrefix = `${incomingProfileId}::`;
  const allLocalRows = await db.getAll('microApps');
  const curHasData = allLocalRows.some(
    (r) => r.appId.startsWith(curPrefix) && hasRealModuleRecords(r.payload)
  );
  const incomingHasData = allLocalRows.some(
    (r) => r.appId.startsWith(incomingPrefix) && hasRealModuleRecords(r.payload)
  );
  if (!curHasData && incomingHasData) {
    await db.put('settings', incomingProfileId, 'activeProfileId');
    cacheSetSetting('activeProfileId', incomingProfileId);
    return true;
  }
  return false;
}

export async function applySingleMicroAppRow(row: {
  appId: string;
  payload: unknown;
  updatedAt: string;
}): Promise<ApplyRowResult> {
  if (!row || typeof row.appId !== 'string') {
    return { changedLocal: false, needsPushBack: false };
  }
  const db = await getDB();
  const existing = await db.get('microApps', row.appId);
  const merger = getMicroAppMerger(row.appId);
  const sepIdx = row.appId.indexOf('::');
  const incomingProfileId = sepIdx > 0 ? row.appId.slice(0, sepIdx) : '';

  if (existing && merger && existing.payload && row.payload) {
    const mergedPayload = merger(existing.payload, row.payload);
    const localFp = stablePayloadStringify(existing.payload);
    const remoteFp = stablePayloadStringify(row.payload);
    const mergedFp = stablePayloadStringify(mergedPayload);
    const changedLocal = mergedFp !== localFp;
    const needsPushBack = mergedFp !== remoteFp;
    if (changedLocal) {
      const nextUpdatedAt = new Date(
        Math.max(
          Date.now(),
          new Date(existing.updatedAt || 0).getTime(),
          new Date(row.updatedAt || 0).getTime()
        )
      ).toISOString();
      await db.put('microApps', {
        appId: row.appId,
        payload: mergedPayload,
        updatedAt: nextUpdatedAt,
      });
    }
    const adopted = await maybeAdoptPopulatedProfile(db, incomingProfileId);
    return { changedLocal: changedLocal || adopted, needsPushBack };
  }

  const changedLocal =
    !existing || stablePayloadStringify(existing.payload) !== stablePayloadStringify(row.payload);
  await db.put('microApps', row);
  const adopted = await maybeAdoptPopulatedProfile(db, incomingProfileId);
  return { changedLocal: changedLocal || adopted, needsPushBack: false };
}

export async function getAllMicroAppPayloads(profileId: string): Promise<Record<string, unknown>> {
  const db = await getDB();
  const all = await db.getAll('microApps');
  const prefix = `${profileId}::`;
  const map: Record<string, unknown> = {};
  for (const row of all) {
    if (row.appId.startsWith(prefix)) {
      map[row.appId.slice(prefix.length)] = row.payload;
    }
  }
  return map;
}

const DEFAULT_SYNC_CONFIG: DriveSyncConfig = {
  clientId: '',
  autoSync: true,
  folderPath: 'Orbit Hub',
  fileName: 'orbit-hub-database.json',
};

export async function loadSyncConfig(profileId: string): Promise<DriveSyncConfig> {
  const db = await getDB();
  const stored = (await db.get('settings', `driveSyncConfig::${profileId}`)) as Partial<DriveSyncConfig> | undefined;
  // Share OAuth Client ID globally as a convenience default if the user already entered one on this device
  const sharedClientId = (await db.get('settings', 'sharedOAuthClientId')) as string | undefined;
  return {
    ...DEFAULT_SYNC_CONFIG,
    clientId: stored?.clientId || sharedClientId || '',
    ...(stored || {}),
  };
}

export async function saveSyncConfig(profileId: string, config: DriveSyncConfig): Promise<void> {
  const db = await getDB();
  await db.put('settings', config, `driveSyncConfig::${profileId}`);
  cacheSetSetting(`driveSyncConfig::${profileId}`, config);
  if (config.clientId.trim()) {
    await db.put('settings', config.clientId.trim(), 'sharedOAuthClientId');
    cacheSetSetting('sharedOAuthClientId', config.clientId.trim());
  }
}

export async function loadSetting<T>(key: string, fallback: T): Promise<T> {
  const cached = cacheGetSetting(key);
  if (cached !== SETTINGS_MISS) {
    return (cached !== undefined ? cached : fallback) as T;
  }
  const db = await getDB();
  const val = await db.get('settings', key);
  cacheSetSetting(key, val);
  return val !== undefined ? (val as T) : fallback;
}

export async function saveSetting<T>(key: string, value: T): Promise<void> {
  const db = await getDB();
  await db.put('settings', value, key);
  cacheSetSetting(key, value);
}

/**
 * Export 100% of Orbit Hub (all profiles, all micro-app databases, all settings & preferences)
 * into a single portable JSON snapshot for full system backup / migration to a new PC.
 */
export const SYNCED_PREF_KEYS = [
  'orbitWeatherLocation_v1',
  'orbitWeatherUnit_v1',
  'orbit_cupboard_align',
  'orbitTabOrderPrefs',
  'orbitCalendarLayers_v1',
] as const;

export async function persistLocalPrefForSync(key: string): Promise<void> {
  try {
    const val = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    if (val === null || val === '') return;
    const db = await getDB();
    await db.put('settings', val, `pref::${key}`);
    notifyLocalDataMutated();
  } catch (err) {
    logDiagnostic('db.persistLocalPrefForSync', err);
  }
}

export async function exportCompleteOrbitSnapshot(appVersion: string): Promise<string> {
  const db = await getDB();
  const [microApps, settingKeys] = await Promise.all([
    db.getAll('microApps'),
    db.getAllKeys('settings'),
  ]);
  // Read all settings in parallel instead of sequential N+1 awaiting inside a loop
  const settingValues = await Promise.all(settingKeys.map((key) => db.get('settings', key)));
  const settings: Record<string, unknown> = {};
  for (let i = 0; i < settingKeys.length; i++) {
    settings[String(settingKeys[i])] = settingValues[i];
  }
  if (typeof localStorage !== 'undefined') {
    for (const prefKey of SYNCED_PREF_KEYS) {
      try {
        const val = localStorage.getItem(prefKey);
        if (val !== null && val !== '') {
          settings[`pref::${prefKey}`] = val;
        }
      } catch {
        // ignore storage errors
      }
    }
  }
  return JSON.stringify(
    {
      format: 'orbit-hub-complete-backup-v1',
      appVersion,
      backedUpAt: new Date().toISOString(),
      microApps,
      settings,
    },
    null,
    2
  );
}

/**
 * Restore a complete Orbit Hub backup snapshot (profiles + all micro-app data + settings)
 * onto this machine.
 */
export async function restoreCompleteOrbitSnapshot(
  jsonText: string,
  options?: { preserveNewerRows?: boolean }
): Promise<{
  profileCount: number;
  microAppCount: number;
  needsPushBackKeys: string[];
}> {
  const parsed = JSON.parse(jsonText);
  if (parsed?.format !== 'orbit-hub-complete-backup-v1' || !Array.isArray(parsed.microApps)) {
    throw new Error('Invalid Orbit Hub full backup file.');
  }
  const db = await getDB();
  const needsPushBackKeys: string[] = [];
  for (const row of parsed.microApps) {
    if (row && typeof row.appId === 'string') {
      if (options?.preserveNewerRows) {
        const existing = await db.get('microApps', row.appId);
        if (existing) {
          const merger = getMicroAppMerger(row.appId);
          if (merger && existing.payload && row.payload) {
            const mergedPayload = merger(existing.payload, row.payload);
            const localFp = stablePayloadStringify(existing.payload);
            const remoteFp = stablePayloadStringify(row.payload);
            const mergedFp = stablePayloadStringify(mergedPayload);
            if (mergedFp !== localFp) {
              const nextUpdatedAt = new Date(
                Math.max(
                  Date.now(),
                  new Date(existing.updatedAt || 0).getTime(),
                  new Date(row.updatedAt || 0).getTime()
                )
              ).toISOString();
              await db.put('microApps', {
                appId: row.appId,
                payload: mergedPayload,
                updatedAt: nextUpdatedAt,
              });
            }
            if (mergedFp !== remoteFp) needsPushBackKeys.push(row.appId);
            continue;
          }

          const existingTs = new Date(existing.updatedAt || 0).getTime();
          const incomingTs = new Date(row.updatedAt || 0).getTime();
          const existingHasData =
            existing.payload &&
            typeof existing.payload === 'object' &&
            Object.values(existing.payload as Record<string, unknown>).some(
              (v) => Array.isArray(v) && v.length > 0
            );
          const incomingHasData =
            row.payload &&
            typeof row.payload === 'object' &&
            Object.values(row.payload as Record<string, unknown>).some(
              (v) => Array.isArray(v) && v.length > 0
            );
          if (existingTs > incomingTs && !(incomingHasData && !existingHasData)) {
            needsPushBackKeys.push(row.appId);
            continue;
          }
        }
      }
      await db.put('microApps', row);
    }
  }
  let syncedPrefsApplied = false;
  if (parsed.settings && typeof parsed.settings === 'object') {
    for (const [k, v] of Object.entries(parsed.settings)) {
      if (k.startsWith('pref::')) {
        const realKey = k.slice(6);
        if (typeof v === 'string' && v !== '') {
          await db.put('settings', v, k);
          if (typeof localStorage !== 'undefined') {
            try {
              const prev = localStorage.getItem(realKey);
              if (prev !== v) {
                localStorage.setItem(realKey, v);
                syncedPrefsApplied = true;
              }
            } catch {
              // ignore storage errors
            }
          }
        }
        continue;
      }
      if (options?.preserveNewerRows && k === 'userProfiles' && Array.isArray(v)) {
        // Union-merge profiles by ID so Desktop & Web never silently lose a profile during sync
        const existingProfiles = (await db.get('settings', 'userProfiles')) as UserProfile[] | undefined;
        const map = new Map<string, UserProfile>();
        for (const p of existingProfiles || []) {
          if (p && typeof p.id === 'string') map.set(p.id, p);
        }
        for (const p of v as UserProfile[]) {
          if (p && typeof p.id === 'string') map.set(p.id, p);
        }
        await db.put('settings', Array.from(map.values()), 'userProfiles');
        continue;
      }
      if (options?.preserveNewerRows && k === 'activeProfileId') {
        const curActive = (await db.get('settings', 'activeProfileId')) as string | undefined;
        const curProfiles = (await db.get('settings', 'userProfiles')) as UserProfile[] | undefined;
        if (curActive && Array.isArray(curProfiles) && curProfiles.some((p) => p.id === curActive)) {
          const incomingActive = typeof v === 'string' ? v : '';
          await maybeAdoptPopulatedProfile(db, incomingActive);
          continue;
        }
      }
      await db.put('settings', v, k);
      cacheSetSetting(k, v);
    }
  }
  clearSettingsCache();
  if (syncedPrefsApplied && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('orbit-prefs-synced'));
  }
  const profiles = Array.isArray(parsed.settings?.userProfiles) ? parsed.settings.userProfiles : [];
  return {
    profileCount: profiles.length,
    microAppCount: parsed.microApps.length,
    needsPushBackKeys,
  };
}
