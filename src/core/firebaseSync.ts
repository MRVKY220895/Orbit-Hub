/**
 * Orbit Hub Real-Time Zero-Knowledge Cloud Sync (Firebase Auth + Firestore + Cloud Storage)
 *
 * Security Guarantees:
 * 1. 100% Optional — local-only users (Desktop or Web) never connect to Firebase.
 * 2. Strict per-UID isolation — all docs live under /users/{uid}/orbitDocs/{docId}.
 * 3. Full Client-Side E2EE — every payload is encrypted with AES-256-GCM + PBKDF2-SHA256
 *    (310,000 iterations) in browser/Electron RAM before leaving the device.
 * 4. 100% Free Firebase Spark Plan (NO Cloud Storage / NO credit card needed!) —
 *    encrypted payloads > 600 KB are automatically split into 550 KB Firestore chunks
 *    under /users/{uid}/orbitChunks/{chunkId} so Firestore's 1 MiB limit is never hit.
 * 5. Real-time sync across Web, Windows, and macOS via Firestore onSnapshot.
 */

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from './firebaseConfig';
import { logDiagnostic } from './diagnostics';
import { APP_VERSION } from './version';
import {
  decryptVaultPayload,
  encryptVaultPayload,
  type EncryptedVaultBlob,
} from './vaultCrypto';
import {
  applySingleMicroAppRow,
  exportCompleteOrbitSnapshot,
  exportSingleMicroAppRow,
  hasMicroAppMerger,
  restoreCompleteOrbitSnapshot,
} from './db';
import {
  clearRememberedPassphrase,
  loadRememberedPassphrase,
  saveRememberedPassphrase,
} from './deviceKeyVault';

const INLINE_LIMIT_BYTES = 600_000; // Safe margin well below Firestore's 1 MiB document limit
const CHUNK_CHAR_SIZE = 550_000; // ~550 KB ASCII base64/JSON per Firestore chunk doc
const DEVICE_ID_KEY = 'orbit_cloud_device_id';
const SESSION_PASSPHRASE_KEY = 'orbit_cloud_session_passphrase';

/**
 * Counts real user records inside a single micro-app payload so an empty delta
 * can NEVER overwrite a populated local module!
 */
export function countModulePayloadRecords(payload: unknown): number {
  const p = payload as Record<string, unknown> | null | undefined;
  if (!p || typeof p !== 'object') return 0;
  let score = 0;
  if (Array.isArray(p.transactions)) score += p.transactions.length * 5;
  if (Array.isArray(p.accounts)) score += p.accounts.length * 3;
  if (Array.isArray(p.tasks)) score += p.tasks.length;
  if (Array.isArray(p.habits)) score += p.habits.length;
  if (Array.isArray(p.workoutSessions)) score += p.workoutSessions.length * 2;
  if (Array.isArray(p.bodyWeights)) score += p.bodyWeights.length;
  if (Array.isArray(p.runs)) score += p.runs.length;
  if (Array.isArray(p.calTrackLogs)) score += p.calTrackLogs.length;
  if (p.dailyWellness && typeof p.dailyWellness === 'object') {
    score += Object.keys(p.dailyWellness as Record<string, unknown>).length;
  }
  if (Array.isArray(p.events)) score += p.events.length;
  if (Array.isArray(p.reminders)) score += p.reminders.length;
  if (Array.isArray(p.trips)) score += p.trips.length;
  if (Array.isArray(p.homeStaff)) score += p.homeStaff.length * 2;
  if (Array.isArray(p.subscriptions)) score += p.subscriptions.length * 2;
  if (Array.isArray(p.groceryItems)) score += p.groceryItems.length;
  if (Array.isArray(p.groceryMasterItems)) score += p.groceryMasterItems.length;
  if (Array.isArray(p.recipes)) score += p.recipes.length * 2;
  if (Array.isArray(p.mealPlanEntries)) score += p.mealPlanEntries.length;
  if (Array.isArray(p.mealPlanTemplates)) score += p.mealPlanTemplates.length;
  if (Array.isArray(p.watchlist)) score += p.watchlist.length;
  if (Array.isArray(p.journalEntries)) score += p.journalEntries.length;
  if (Array.isArray(p.goals)) score += p.goals.length;
  if (Array.isArray(p.notePages)) score += p.notePages.length;
  if (Array.isArray(p.noteSections)) score += p.noteSections.length;
  if (Array.isArray(p.reusableChecklists)) score += p.reusableChecklists.length;
  if (Array.isArray(p.wishlistItems)) score += p.wishlistItems.length;
  if (Array.isArray(p.focusSessions)) score += p.focusSessions.length;
  if (p.calendarImages && typeof p.calendarImages === 'object') {
    score += Object.keys(p.calendarImages as Record<string, unknown>).length;
  }
  if (p.encryptedVault && typeof p.encryptedVault === 'object') score += 1;
  return score;
}

/**
 * Counts real user records in a complete Orbit Hub snapshot so an empty device
 * can NEVER overwrite a populated device or cloud snapshot!
 */
export function countSnapshotRecords(snapshotJson: string): number {
  try {
    const parsed = JSON.parse(snapshotJson) as {
      microApps?: Array<{ appId?: string; payload?: Record<string, unknown> }>;
    };
    if (!Array.isArray(parsed?.microApps)) return 0;
    let score = 0;
    for (const row of parsed.microApps) {
      score += countModulePayloadRecords(row?.payload);
    }
    return score;
  } catch {
    return 0;
  }
}

export function toCloudModuleDocId(scopedAppId: string): string {
  const sanitized = scopedAppId
    .replace(/::/g, '__')
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  return `mod_${sanitized.slice(0, 60)}`;
}

function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export interface CloudSyncStatus {
  configured: boolean;
  user: {
    uid: string;
    email: string | null;
    displayName: string | null;
    emailVerified: boolean;
  } | null;
  unlocked: boolean;
  syncing: boolean;
  liveConnected: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  deviceId: string;
  transport: 'long-polling' | 'webchannel';
  remoteDocCount: number;
  lastPullSummary: string | null;
}

interface EncryptedCloudDoc {
  version: number;
  deviceId: string;
  updatedAt: string;
  mode: 'inline' | 'chunked';
  blob?: EncryptedVaultBlob;
  chunkCount?: number;
  byteLength?: number;
}

interface KeyCanaryDoc {
  canary: EncryptedVaultBlob;
  createdAt: string;
}

// Strictly in-memory (RAM only) — NEVER written to localStorage, IndexedDB, or cloud!
let inMemorySyncPassphrase: string | null = null;
let activeSnapshotUnsub: Unsubscribe | null = null;
let authUnsub: Unsubscribe | null = null;
let lastKnownRemoteUpdatedAt = '';
const lastKnownModuleUpdatedAt = new Map<string, string>();
const dirtyModuleKeys = new Set<string>();
let forceFullPushQueued = false;
let pushDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let desktopHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
let reconnectAttempts = 0;
let lastFocusPullAt = 0;
let remoteUpdateCallback: (() => void) | null = null;
let isApplyingRemoteSnapshot = false;

const isElectronEnv =
  typeof window !== 'undefined' && Boolean(window.orbitDesktop?.isElectron);

let statusState: CloudSyncStatus = {
  configured: isFirebaseConfigured(),
  user: null,
  unlocked: false,
  syncing: false,
  liveConnected: false,
  lastSyncedAt: null,
  lastError: null,
  deviceId: '',
  transport: isElectronEnv ? 'long-polling' : 'webchannel',
  remoteDocCount: 0,
  lastPullSummary: null,
};

const statusListeners = new Set<(s: CloudSyncStatus) => void>();

function emitStatus(patch?: Partial<CloudSyncStatus>) {
  if (patch) {
    statusState = { ...statusState, ...patch };
  }
  const snap = { ...statusState };
  statusListeners.forEach((fn) => fn(snap));
}

export function getCloudSyncStatus(): CloudSyncStatus {
  return {
    ...statusState,
    configured: isFirebaseConfigured(),
    deviceId: typeof localStorage !== 'undefined' ? getDeviceId() : '',
  };
}

export function subscribeCloudSyncStatus(listener: (s: CloudSyncStatus) => void): () => void {
  statusListeners.add(listener);
  listener(getCloudSyncStatus());
  return () => {
    statusListeners.delete(listener);
  };
}

export function registerRemoteCloudUpdateHandler(cb: () => void): void {
  remoteUpdateCallback = cb;
}

/**
 * Generates a high-entropy 128-bit Recovery Key (ORBIT-XXXX-XXXX-XXXX-XXXX-XXXX)
 * that users can print/save safely when setting up Zero-Knowledge Cloud Sync.
 */
export function generateRecoveryKey(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `ORBIT-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}-${chars.slice(16, 20)}`;
}

/**
 * Starts listening to Firebase Auth state (only if Firebase is configured).
 */
export function initCloudAuthListener(): void {
  if (!isFirebaseConfigured()) {
    emitStatus({ configured: false, user: null, unlocked: false, liveConnected: false });
    return;
  }
  if (authUnsub) return;

  try {
    const { auth } = getFirebaseInstances();
    authUnsub = onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        emitStatus({
          configured: true,
          user: {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            emailVerified: user.emailVerified,
          },
          lastError: null,
        });
        // Auto-unlock if user already unlocked in this session OR opted into "Keep unlocked on this device"
        if (user.emailVerified && !inMemorySyncPassphrase) {
          const cachedPass = sessionStorage.getItem(SESSION_PASSPHRASE_KEY);
          if (cachedPass && cachedPass.length >= 8) {
            unlockAndStartRealtimeSync(cachedPass).catch(() => {
              sessionStorage.removeItem(SESSION_PASSPHRASE_KEY);
            });
          } else {
            loadRememberedPassphrase()
              .then((remembered) => {
                if (remembered && !inMemorySyncPassphrase) {
                  return unlockAndStartRealtimeSync(remembered, { rememberDevice: true }).catch(() => {
                    void clearRememberedPassphrase();
                  });
                }
              })
              .catch(() => {});
          }
        }
      } else {
        stopRealtimeSync();
        inMemorySyncPassphrase = null;
        sessionStorage.removeItem(SESSION_PASSPHRASE_KEY);
        emitStatus({
          configured: true,
          user: null,
          unlocked: false,
          liveConnected: false,
          syncing: false,
        });
      }
    });
  } catch (err) {
    emitStatus({
      lastError: err instanceof Error ? err.message : 'Failed to initialize Orbit Cloud',
    });
  }
}

function formatFriendlyAuthError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err || 'Authentication failed');
  if (raw.includes('auth/operation-not-allowed')) {
    return new Error(
      'This sign-in provider is not enabled yet in Firebase Console. Enable Email/Password (and Google) under Authentication → Sign-in method: https://console.firebase.google.com/project/orbit-hub-66a1c/authentication/providers'
    );
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return new Error(
      'This domain is not authorized in Firebase Auth. Add it under Firebase Console → Authentication → Settings → Authorized domains.'
    );
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return new Error('Incorrect email or password. If you are new, click "Create Account" / "Sign Up" first.');
  }
  if (raw.includes('auth/email-already-in-use')) {
    return new Error('An account with this email already exists — switch to Sign In.');
  }
  return err instanceof Error ? err : new Error(raw);
}

export async function signUpWithEmail(email: string, password: string): Promise<void> {
  try {
    const { auth } = getFirebaseInstances();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user && !cred.user.emailVerified) {
      await sendEmailVerification(cred.user);
    }
    emitStatus({
      user: {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
        emailVerified: cred.user.emailVerified,
      },
      lastError: null,
    });
  } catch (err) {
    throw formatFriendlyAuthError(err);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  try {
    const { auth } = getFirebaseInstances();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    emitStatus({
      user: {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
        emailVerified: cred.user.emailVerified,
      },
      lastError: null,
    });
  } catch (err) {
    throw formatFriendlyAuthError(err);
  }
}

export async function signInWithGoogleCloud(): Promise<void> {
  try {
    const { auth } = getFirebaseInstances();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    emitStatus({
      user: {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
        emailVerified: cred.user.emailVerified,
      },
      lastError: null,
    });
  } catch (err) {
    throw formatFriendlyAuthError(err);
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { auth } = getFirebaseInstances();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  const { auth } = getFirebaseInstances();
  if (auth.currentUser && !auth.currentUser.emailVerified) {
    await sendEmailVerification(auth.currentUser);
  }
}

export async function refreshAuthUser(): Promise<boolean> {
  const { auth } = getFirebaseInstances();
  if (!auth.currentUser) return false;
  await auth.currentUser.reload();
  // Force-refresh Firebase JWT ID token so Firestore rules immediately see email_verified == true!
  await auth.currentUser.getIdToken(true);
  const u = auth.currentUser;
  emitStatus({
    user: {
      uid: u.uid,
      email: u.email,
      displayName: u.displayName,
      emailVerified: u.emailVerified,
    },
  });
  return u.emailVerified;
}

export async function signOutCloud(): Promise<void> {
  stopRealtimeSync();
  inMemorySyncPassphrase = null;
  sessionStorage.removeItem(SESSION_PASSPHRASE_KEY);
  void clearRememberedPassphrase();
  lastKnownRemoteUpdatedAt = '';
  lastKnownModuleUpdatedAt.clear();
  dirtyModuleKeys.clear();
  forceFullPushQueued = false;
  reconnectAttempts = 0;
  if (isFirebaseConfigured()) {
    const { auth } = getFirebaseInstances();
    await signOut(auth);
  }
  emitStatus({
    user: null,
    unlocked: false,
    liveConnected: false,
    syncing: false,
    lastError: null,
  });
}

export function lockCloudSyncKey(): void {
  stopRealtimeSync();
  inMemorySyncPassphrase = null;
  lastKnownRemoteUpdatedAt = '';
  lastKnownModuleUpdatedAt.clear();
  dirtyModuleKeys.clear();
  forceFullPushQueued = false;
  reconnectAttempts = 0;
  sessionStorage.removeItem(SESSION_PASSPHRASE_KEY);
  void clearRememberedPassphrase();
  emitStatus({ unlocked: false, liveConnected: false });
}

export function stopRealtimeSync(): void {
  if (activeSnapshotUnsub) {
    activeSnapshotUnsub();
    activeSnapshotUnsub = null;
  }
  if (pushDebounceTimer) {
    clearTimeout(pushDebounceTimer);
    pushDebounceTimer = null;
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (desktopHeartbeatTimer) {
    clearInterval(desktopHeartbeatTimer);
    desktopHeartbeatTimer = null;
  }
}

/**
 * Unlocks Zero-Knowledge Cloud Sync with the user's Sync Passphrase.
 * - First-time user: creates an encrypted canary verifier in Firestore and uploads initial encrypted snapshot.
 * - Returning user on any device: verifies passphrase against the canary BEFORE syncing so a wrong
 *   passphrase can never corrupt or overwrite cloud data.
 */
export async function unlockAndStartRealtimeSync(
  passphrase: string,
  options?: { rememberDevice?: boolean }
): Promise<{ isNewCloudVault: boolean }> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 8) {
    throw new Error('Sync Passphrase must be at least 8 characters for strong zero-knowledge encryption.');
  }

  const { auth, db } = getFirebaseInstances();
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to Orbit Cloud first.');
  await user.reload();
  if (!user.emailVerified) {
    throw new Error('Please verify your email address first (check your inbox), then click Refresh Status.');
  }
  // Force fresh JWT token so Firestore Security Rules immediately see email_verified: true
  await user.getIdToken(true);

  emitStatus({ syncing: true, lastError: null });
  try {
    const canaryRef = doc(db, 'users', user.uid, 'orbitMeta', 'keyCanary');
    const canarySnap = await getDoc(canaryRef);
    let isNewCloudVault = false;

    if (canarySnap.exists()) {
      const data = canarySnap.data() as KeyCanaryDoc;
      const decrypted = await decryptVaultPayload<{ magic: string }>(data.canary, trimmed);
      if (decrypted?.magic !== 'ORBIT_E2EE_OK_V1') {
        throw new Error('Incorrect Sync Passphrase.');
      }
    } else {
      const canaryBlob = await encryptVaultPayload({ magic: 'ORBIT_E2EE_OK_V1' }, trimmed);
      await setDoc(canaryRef, {
        canary: canaryBlob,
        createdAt: new Date().toISOString(),
      } satisfies KeyCanaryDoc);
      isNewCloudVault = true;
    }

    inMemorySyncPassphrase = trimmed;
    try {
      sessionStorage.setItem(SESSION_PASSPHRASE_KEY, trimmed);
    } catch (err) {
      logDiagnostic('firebaseSync.cacheSessionPassphrase', err);
    }
    if (options?.rememberDevice) {
      await saveRememberedPassphrase(trimmed).catch((err) =>
        logDiagnostic('firebaseSync.rememberDevice', err)
      );
    }
    emitStatus({ unlocked: true, syncing: false, lastError: null });

    // Start real-time snapshot listener across Web / Windows / macOS
    startRealtimeListener(user.uid);

    if (isNewCloudVault) {
      await pushEncryptedSnapshotToCloud();
    } else {
      // Force an authoritative server pull right after unlock so stale persistentLocalCache
      // on mobile browsers / Electron can never leave the device behind other devices.
      void pullEncryptedSnapshotFromCloud(true).catch((err) =>
        logDiagnostic('firebaseSync.unlockForcePull', err)
      );
    }

    return { isNewCloudVault };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to unlock Orbit Cloud Sync';
    emitStatus({ syncing: false, unlocked: false, lastError: msg });
    throw err;
  }
}

async function decodeCloudDoc<T = { snapshotJson: string }>(
  uid: string,
  docId: string,
  cloudDoc: EncryptedCloudDoc,
  passphrase: string,
  preferServer = false
): Promise<T> {
  const { db } = getFirebaseInstances();
  let blob: EncryptedVaultBlob;

  if (cloudDoc.mode === 'chunked' && cloudDoc.chunkCount && cloudDoc.chunkCount > 0) {
    const chunkPromises = Array.from({ length: cloudDoc.chunkCount }, async (_, idx) => {
      const ref = doc(db, 'users', uid, 'orbitChunks', `${docId}_${idx}`);
      if (preferServer) {
        try {
          return await getDocFromServer(ref);
        } catch {
          return getDoc(ref);
        }
      }
      return getDoc(ref);
    });
    const chunkSnaps = await Promise.all(chunkPromises);
    const parts = chunkSnaps.map((s, idx) => {
      if (!s.exists()) throw new Error(`Missing encrypted cloud chunk #${idx}`);
      return String((s.data() as { data?: string }).data || '');
    });
    blob = JSON.parse(parts.join('')) as EncryptedVaultBlob;
  } else if (cloudDoc.blob) {
    blob = cloudDoc.blob;
  } else {
    throw new Error('Invalid cloud snapshot format.');
  }

  return decryptVaultPayload<T>(blob, passphrase);
}

async function writeEncryptedDoc(
  uid: string,
  docId: string,
  plainObj: unknown,
  passphrase: string
): Promise<string> {
  const { db } = getFirebaseInstances();
  const encryptedBlob = await encryptVaultPayload(plainObj, passphrase);
  const serializedBlob = JSON.stringify(encryptedBlob);
  const byteLength = new TextEncoder().encode(serializedBlob).byteLength;
  const nowIso = new Date().toISOString();
  const deviceId = getDeviceId();
  const targetRef = doc(db, 'users', uid, 'orbitDocs', docId);

  if (byteLength > INLINE_LIMIT_BYTES) {
    const chunks: string[] = [];
    for (let i = 0; i < serializedBlob.length; i += CHUNK_CHAR_SIZE) {
      chunks.push(serializedBlob.slice(i, i + CHUNK_CHAR_SIZE));
    }
    await Promise.all(
      chunks.map((chunkData, idx) =>
        setDoc(doc(db, 'users', uid, 'orbitChunks', `${docId}_${idx}`), {
          index: idx,
          updatedAt: nowIso,
          data: chunkData,
        })
      )
    );
    const payload: EncryptedCloudDoc = {
      version: 1,
      deviceId,
      updatedAt: nowIso,
      mode: 'chunked',
      chunkCount: chunks.length,
      byteLength,
    };
    await setDoc(targetRef, payload);
  } else {
    const payload: EncryptedCloudDoc = {
      version: 1,
      deviceId,
      updatedAt: nowIso,
      mode: 'inline',
      blob: encryptedBlob,
      byteLength,
    };
    await setDoc(targetRef, payload);
  }
  return nowIso;
}

export async function pullEncryptedSnapshotFromCloud(force = false): Promise<boolean> {
  if (!inMemorySyncPassphrase) return false;
  const { auth, db } = getFirebaseInstances();
  const user = auth.currentUser;
  if (!user) return false;

  emitStatus({ syncing: true, lastError: null });
  try {
    const docsCol = collection(db, 'users', user.uid, 'orbitDocs');
    let colSnap;
    if (force) {
      // Force-bypass Firestore persistentLocalCache so manual Refresh always sees latest server edits
      try {
        await user.getIdToken(true);
      } catch (err) {
        logDiagnostic('firebaseSync.forceRefreshToken', err);
      }
      try {
        colSnap = await getDocsFromServer(docsCol);
      } catch {
        colSnap = await getDocs(docsCol);
      }
      if (!activeSnapshotUnsub || !statusState.liveConnected) {
        startRealtimeListener(user.uid);
      }
    } else {
      colSnap = await getDocs(docsCol);
    }
    if (colSnap.empty) {
      await pushEncryptedSnapshotToCloud();
      return false;
    }

    const orderedDocs = [...colSnap.docs].sort((a, b) => {
      const aIsBase = a.id === 'workspace_snapshot' ? 0 : 1;
      const bIsBase = b.id === 'workspace_snapshot' ? 0 : 1;
      if (aIsBase !== bIsBase) return aIsBase - bIsBase;
      const aTs = new Date((a.data() as EncryptedCloudDoc)?.updatedAt || 0).getTime();
      const bTs = new Date((b.data() as EncryptedCloudDoc)?.updatedAt || 0).getTime();
      return aTs - bTs;
    });

    let anyChanged = false;
    let decryptedCount = 0;
    const keysToPushBack = new Set<string>();

    for (const d of orderedDocs) {
      const docId = d.id;
      const cloudDoc = d.data() as EncryptedCloudDoc;
      if (docId === 'workspace_snapshot') {
        if (!force && cloudDoc.updatedAt === lastKnownRemoteUpdatedAt) continue;
        const dec = await decodeCloudDoc<{ snapshotJson: string }>(
          user.uid,
          'workspace_snapshot',
          cloudDoc,
          inMemorySyncPassphrase,
          force
        );
        const localJson = await exportCompleteOrbitSnapshot(APP_VERSION);
        const localScore = countSnapshotRecords(localJson);
        const remoteScore = countSnapshotRecords(dec.snapshotJson);
        // Zero Data-Loss Guard: NEVER overwrite a populated local device with an empty cloud snapshot!
        if (localScore > 0 && remoteScore === 0) {
          await pushEncryptedSnapshotToCloud();
          continue;
        }
        isApplyingRemoteSnapshot = true;
        let res: { needsPushBackKeys: string[] };
        try {
          res = await restoreCompleteOrbitSnapshot(dec.snapshotJson, { preserveNewerRows: true });
        } finally {
          isApplyingRemoteSnapshot = false;
        }
        res.needsPushBackKeys.forEach((k) => keysToPushBack.add(k));
        lastKnownRemoteUpdatedAt = cloudDoc.updatedAt;
        decryptedCount++;
        anyChanged = true;
      } else if (docId.startsWith('mod_')) {
        if (!force && cloudDoc.updatedAt === lastKnownModuleUpdatedAt.get(docId)) continue;
        const dec = await decodeCloudDoc<{
          row: { appId: string; payload: unknown; updatedAt: string };
        }>(user.uid, docId, cloudDoc, inMemorySyncPassphrase, force);
        const row = dec?.row;
        if (!row?.appId) continue;

        const existingRow = await exportSingleMicroAppRow(row.appId);
        const localCount = existingRow ? countModulePayloadRecords(existingRow.payload) : 0;
        const remoteCount = countModulePayloadRecords(row.payload);
        if (localCount > 0 && remoteCount === 0) {
          keysToPushBack.add(row.appId);
          continue;
        }
        if (
          existingRow &&
          !hasMicroAppMerger(row.appId) &&
          !(localCount === 0 && remoteCount > 0) &&
          new Date(existingRow.updatedAt || 0).getTime() > new Date(row.updatedAt || 0).getTime()
        ) {
          lastKnownModuleUpdatedAt.set(docId, cloudDoc.updatedAt);
          keysToPushBack.add(row.appId);
          continue;
        }

        isApplyingRemoteSnapshot = true;
        let applied: { changedLocal: boolean; needsPushBack: boolean };
        try {
          applied = await applySingleMicroAppRow(row);
        } finally {
          isApplyingRemoteSnapshot = false;
        }
        if (applied.changedLocal) anyChanged = true;
        if (applied.needsPushBack) keysToPushBack.add(row.appId);
        decryptedCount++;
        lastKnownModuleUpdatedAt.set(docId, cloudDoc.updatedAt);
      }
    }

    const summary = `${colSnap.size} cloud doc${colSnap.size === 1 ? '' : 's'} checked · ${decryptedCount} decrypted · ${anyChanged ? 'updated local' : 'up to date'}`;
    emitStatus({
      syncing: false,
      lastSyncedAt: new Date().toISOString(),
      lastError: null,
      remoteDocCount: colSnap.size,
      lastPullSummary: summary,
    });
    if (anyChanged || force) remoteUpdateCallback?.();
    for (const k of keysToPushBack) scheduleCloudPush(1800, k);
    return anyChanged;
  } catch (err) {
    emitStatus({
      syncing: false,
      lastError: err instanceof Error ? err.message : 'Cloud pull failed',
    });
    return false;
  }
}

/**
 * Fast per-module delta push — encrypts & uploads ONLY the changed micro-app
 * (e.g. ~20 KB finance instead of 8.8 MB full snapshot!), dramatically cutting
 * latency, mobile battery drain, and Firestore free-tier daily write usage.
 */
export async function pushModuleDeltaToCloud(scopedAppId: string): Promise<boolean> {
  if (!inMemorySyncPassphrase) return false;
  const { auth } = getFirebaseInstances();
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const row = await exportSingleMicroAppRow(scopedAppId);
  if (!row) return false;

  const docId = toCloudModuleDocId(scopedAppId);
  emitStatus({ syncing: true, lastError: null });
  try {
    const nowIso = await writeEncryptedDoc(user.uid, docId, { row }, inMemorySyncPassphrase);
    lastKnownModuleUpdatedAt.set(docId, nowIso);
    emitStatus({ syncing: false, lastSyncedAt: nowIso, lastError: null });
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
      try {
        await user.getIdToken(true);
        const nowIso = await writeEncryptedDoc(user.uid, docId, { row }, inMemorySyncPassphrase);
        lastKnownModuleUpdatedAt.set(docId, nowIso);
        emitStatus({ syncing: false, lastSyncedAt: nowIso, lastError: null });
        return true;
      } catch (retryErr) {
        logDiagnostic('firebaseSync.deltaPushRetry', retryErr);
      }
    }
    emitStatus({ syncing: false, lastError: msg || 'Delta cloud push failed' });
    return false;
  }
}

export async function pushEncryptedSnapshotToCloud(): Promise<boolean> {
  if (!inMemorySyncPassphrase) return false;
  const { auth } = getFirebaseInstances();
  const user = auth.currentUser;
  if (!user) return false;
  await user.reload();
  if (!user.emailVerified) return false;
  await user.getIdToken(true);

  emitStatus({ syncing: true, lastError: null });
  try {
    const snapshotJson = await exportCompleteOrbitSnapshot(APP_VERSION);
    const nowIso = await writeEncryptedDoc(
      user.uid,
      'workspace_snapshot',
      { snapshotJson },
      inMemorySyncPassphrase
    );
    lastKnownRemoteUpdatedAt = nowIso;
    emitStatus({ syncing: false, lastSyncedAt: nowIso, lastError: null });
    return true;
  } catch (err) {
    emitStatus({
      syncing: false,
      lastError: err instanceof Error ? err.message : 'Cloud push failed',
    });
    return false;
  }
}

/**
 * Resets the user's Zero-Knowledge Cloud Vault (deletes keyCanary + encrypted docs/deltas)
 * so a user who forgot their Sync Passphrase can start fresh with a new passphrase from this device.
 * Local data on this device is NEVER deleted.
 */
export async function resetCloudVault(): Promise<void> {
  const { auth, db } = getFirebaseInstances();
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to Orbit Cloud first.');
  stopRealtimeSync();
  inMemorySyncPassphrase = null;
  sessionStorage.removeItem(SESSION_PASSPHRASE_KEY);
  void clearRememberedPassphrase();
  lastKnownRemoteUpdatedAt = '';
  lastKnownModuleUpdatedAt.clear();
  dirtyModuleKeys.clear();
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'orbitMeta', 'keyCanary'));
  } catch (err) {
    logDiagnostic('firebaseSync.resetCanary', err);
  }
  try {
    const snap = await getDocs(collection(db, 'users', user.uid, 'orbitDocs'));
    await Promise.all(
      snap.docs.map((d) =>
        deleteDoc(d.ref).catch((err) => logDiagnostic('firebaseSync.resetDoc', err))
      )
    );
  } catch (err) {
    logDiagnostic('firebaseSync.resetDocsList', err);
  }
  emitStatus({
    unlocked: false,
    liveConnected: false,
    syncing: false,
    lastSyncedAt: null,
    lastError: null,
  });
}

/**
 * Schedules a debounced encrypted delta push (when changedKey is provided)
 * or full snapshot push (for profile/settings changes).
 */
export function flushPendingCloudPush(): void {
  if (!inMemorySyncPassphrase || !statusState.user || !statusState.unlocked) return;
  if (!forceFullPushQueued && dirtyModuleKeys.size === 0) return;
  if (pushDebounceTimer) {
    clearTimeout(pushDebounceTimer);
    pushDebounceTimer = null;
  }
  if (forceFullPushQueued) {
    forceFullPushQueued = false;
    dirtyModuleKeys.clear();
    void pushEncryptedSnapshotToCloud().catch(() => {});
    return;
  }
  const keys = Array.from(dirtyModuleKeys);
  dirtyModuleKeys.clear();
  for (const k of keys) {
    void pushModuleDeltaToCloud(k).catch(() => {});
  }
}

export function scheduleCloudPush(delayMs = 2000, changedKey?: string): void {
  if (isApplyingRemoteSnapshot) return;
  if (!inMemorySyncPassphrase || !statusState.user || !statusState.unlocked) return;

  if (changedKey) {
    dirtyModuleKeys.add(changedKey);
  } else {
    forceFullPushQueued = true;
  }

  if (pushDebounceTimer) clearTimeout(pushDebounceTimer);
  pushDebounceTimer = setTimeout(() => {
    pushDebounceTimer = null;
    flushPendingCloudPush();
  }, delayMs);
}

export async function flushPendingCloudPushAndWait(): Promise<void> {
  if (!inMemorySyncPassphrase || !statusState.user || !statusState.unlocked) return;
  if (!forceFullPushQueued && dirtyModuleKeys.size === 0) return;
  if (pushDebounceTimer) {
    clearTimeout(pushDebounceTimer);
    pushDebounceTimer = null;
  }
  if (forceFullPushQueued) {
    forceFullPushQueued = false;
    dirtyModuleKeys.clear();
    await pushEncryptedSnapshotToCloud().catch(() => {});
    return;
  }
  const keys = Array.from(dirtyModuleKeys);
  dirtyModuleKeys.clear();
  for (const k of keys) {
    await pushModuleDeltaToCloud(k).catch(() => {});
  }
}

/**
 * Ensures real-time sync stays live after laptop sleep/wake, browser tab switches,
 * or transient network drops (throttled to avoid unnecessary Firestore reads).
 */
export async function refreshCloudSyncNow(options?: { force?: boolean; minIntervalMs?: number }): Promise<{
  status: 'synced' | 'locked' | 'signed_out' | 'offline' | 'error' | 'throttled';
  changed: boolean;
}> {
  if (!isFirebaseConfigured()) return { status: 'signed_out', changed: false };
  if (!navigator.onLine) return { status: 'offline', changed: false };
  const { auth } = getFirebaseInstances();
  const user = auth.currentUser;
  if (!user) return { status: 'signed_out', changed: false };
  if (!inMemorySyncPassphrase || !statusState.unlocked) return { status: 'locked', changed: false };

  const force = Boolean(options?.force);
  const minInterval = options?.minIntervalMs ?? 0;
  const now = Date.now();
  if (!force && minInterval > 0 && now - lastFocusPullAt < minInterval) {
    return { status: 'throttled', changed: false };
  }
  lastFocusPullAt = now;

  try {
    await flushPendingCloudPushAndWait();
    const changed = await pullEncryptedSnapshotFromCloud(force);
    if (!activeSnapshotUnsub || !statusState.liveConnected) {
      startRealtimeListener(user.uid);
    }
    return { status: 'synced', changed };
  } catch (err) {
    emitStatus({
      syncing: false,
      lastError: err instanceof Error ? err.message : 'Cloud refresh failed',
    });
    return { status: 'error', changed: false };
  }
}

function scheduleListenerReconnect(uid: string): void {
  if (reconnectTimer || !inMemorySyncPassphrase) return;
  const delayMs = Math.min(30_000, 3_000 * Math.pow(2, reconnectAttempts));
  reconnectAttempts = Math.min(reconnectAttempts + 1, 5);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (!inMemorySyncPassphrase || !navigator.onLine) return;
    const { auth } = getFirebaseInstances();
    if (auth.currentUser?.uid !== uid) return;
    auth.currentUser
      .getIdToken(true)
      .catch(() => {})
      .finally(() => {
        if (inMemorySyncPassphrase && auth.currentUser?.uid === uid) {
          startRealtimeListener(uid);
        }
      });
  }, delayMs);
}

function startRealtimeListener(uid: string): void {
  stopRealtimeSync();
  const { db } = getFirebaseInstances();
  const docsCol = collection(db, 'users', uid, 'orbitDocs');
  const myDeviceId = getDeviceId();

  if (!desktopHeartbeatTimer) {
    desktopHeartbeatTimer = setInterval(() => {
      if (!inMemorySyncPassphrase || !navigator.onLine) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (!activeSnapshotUnsub || !statusState.liveConnected) {
        void refreshCloudSyncNow({ force: true });
      }
    }, 25_000);
  }

  activeSnapshotUnsub = onSnapshot(
    docsCol,
    async (snapshot) => {
      reconnectAttempts = 0;
      emitStatus({ liveConnected: true, remoteDocCount: snapshot.size });
      if (!inMemorySyncPassphrase) return;

      // Always apply workspace_snapshot FIRST, then mod_* deltas sorted oldest -> newest,
      // so a base snapshot can never overwrite newer per-module delta updates.
      const orderedChanges = snapshot
        .docChanges()
        .filter((c) => c.type === 'added' || c.type === 'modified')
        .sort((a, b) => {
          const aIsBase = a.doc.id === 'workspace_snapshot' ? 0 : 1;
          const bIsBase = b.doc.id === 'workspace_snapshot' ? 0 : 1;
          if (aIsBase !== bIsBase) return aIsBase - bIsBase;
          const aTs = new Date((a.doc.data() as EncryptedCloudDoc)?.updatedAt || 0).getTime();
          const bTs = new Date((b.doc.data() as EncryptedCloudDoc)?.updatedAt || 0).getTime();
          return aTs - bTs;
        });

      for (const change of orderedChanges) {
        const docId = change.doc.id;
        const cloudDoc = change.doc.data() as EncryptedCloudDoc;

        if (docId === 'workspace_snapshot') {
          if (cloudDoc.deviceId === myDeviceId || cloudDoc.updatedAt === lastKnownRemoteUpdatedAt) {
            continue;
          }
          try {
            emitStatus({ syncing: true });
            const dec = await decodeCloudDoc<{ snapshotJson: string }>(
              uid,
              docId,
              cloudDoc,
              inMemorySyncPassphrase
            );
            const localJson = await exportCompleteOrbitSnapshot(APP_VERSION);
            if (countSnapshotRecords(localJson) > 0 && countSnapshotRecords(dec.snapshotJson) === 0) {
              emitStatus({ syncing: false, lastError: null });
              continue;
            }
            isApplyingRemoteSnapshot = true;
            let res: { needsPushBackKeys: string[] };
            try {
              res = await restoreCompleteOrbitSnapshot(dec.snapshotJson, { preserveNewerRows: true });
            } finally {
              isApplyingRemoteSnapshot = false;
            }
            lastKnownRemoteUpdatedAt = cloudDoc.updatedAt;
            emitStatus({ syncing: false, lastSyncedAt: new Date().toISOString(), lastError: null });
            remoteUpdateCallback?.();
            for (const k of res.needsPushBackKeys) scheduleCloudPush(2200, k);
          } catch (err) {
            emitStatus({
              syncing: false,
              lastError: err instanceof Error ? err.message : 'Real-time decrypt failed',
            });
          }
        } else if (docId.startsWith('mod_')) {
          if (cloudDoc.deviceId === myDeviceId || cloudDoc.updatedAt === lastKnownModuleUpdatedAt.get(docId)) {
            continue;
          }
          try {
            emitStatus({ syncing: true });
            const dec = await decodeCloudDoc<{
              row: { appId: string; payload: unknown; updatedAt: string };
            }>(uid, docId, cloudDoc, inMemorySyncPassphrase);
            const row = dec?.row;
            if (!row?.appId) continue;

            // Per-module Zero Data-Loss Guard
            const existingRow = await exportSingleMicroAppRow(row.appId);
            const localCount = existingRow ? countModulePayloadRecords(existingRow.payload) : 0;
            const remoteCount = countModulePayloadRecords(row.payload);
            if (localCount > 0 && remoteCount === 0) {
              emitStatus({ syncing: false, lastError: null });
              scheduleCloudPush(2200, row.appId);
              continue;
            }
            if (
              existingRow &&
              !hasMicroAppMerger(row.appId) &&
              !(localCount === 0 && remoteCount > 0) &&
              new Date(existingRow.updatedAt || 0).getTime() > new Date(row.updatedAt || 0).getTime()
            ) {
              lastKnownModuleUpdatedAt.set(docId, cloudDoc.updatedAt);
              emitStatus({ syncing: false, lastError: null });
              scheduleCloudPush(2200, row.appId);
              continue;
            }

            isApplyingRemoteSnapshot = true;
            let applied: { changedLocal: boolean; needsPushBack: boolean };
            try {
              applied = await applySingleMicroAppRow(row);
            } finally {
              isApplyingRemoteSnapshot = false;
            }
            lastKnownModuleUpdatedAt.set(docId, cloudDoc.updatedAt);
            emitStatus({ syncing: false, lastSyncedAt: new Date().toISOString(), lastError: null });
            if (applied.changedLocal) remoteUpdateCallback?.();
            if (applied.needsPushBack) scheduleCloudPush(2200, row.appId);
          } catch (err) {
            emitStatus({
              syncing: false,
              lastError: err instanceof Error ? err.message : 'Delta sync decrypt failed',
            });
          }
        }
      }
    },
    (err) => {
      activeSnapshotUnsub = null;
      emitStatus({
        liveConnected: false,
        lastError: err?.message || 'Real-time sync disconnected',
      });
      scheduleListenerReconnect(uid);
    }
  );
}
