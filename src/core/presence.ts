import { collection, doc, onSnapshot, orderBy, query, setDoc, type Unsubscribe } from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from './firebaseConfig';
import { logDiagnostic } from './diagnostics';
import { APP_VERSION } from './version';

export const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const MIN_PING_INTERVAL_MS = 30_000;

export type PresenceDevice = 'Desktop' | 'Mobile' | 'Web';

export interface PresenceRecord {
  uid: string;
  displayName: string;
  email: string;
  device: PresenceDevice;
  platform: string;
  appVersion: string;
  currentModule: string;
  lastSeenAt: string;
  lastSeenMs: number;
}

let lastPingMs = 0;

function detectDevice(): PresenceDevice {
  if (typeof window !== 'undefined' && window.orbitDesktop?.isElectron) return 'Desktop';
  if (typeof window !== 'undefined' && window.innerWidth < 768) return 'Mobile';
  return 'Web';
}

function detectPlatform(): string {
  if (typeof window !== 'undefined' && window.orbitDesktop?.isElectron) {
    return window.orbitDesktop.platform === 'darwin' ? 'macOS' : 'Windows';
  }
  if (typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)) return 'Android';
  if (typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)) return 'iOS';
  return 'Browser';
}

export async function pingPresence(
  user: { uid: string; email: string | null; displayName: string | null; emailVerified: boolean } | null,
  profileName: string,
  currentModule: string,
  force = false
): Promise<void> {
  if (!user || !user.emailVerified || !isFirebaseConfigured()) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const now = Date.now();
  if (!force && now - lastPingMs < MIN_PING_INTERVAL_MS) return;
  lastPingMs = now;
  try {
    const { db } = getFirebaseInstances();
    const record: PresenceRecord = {
      uid: user.uid,
      displayName: (profileName || user.displayName || user.email?.split('@')[0] || 'Orbit User').slice(0, 48),
      email: (user.email || '').slice(0, 120),
      device: detectDevice(),
      platform: detectPlatform(),
      appVersion: APP_VERSION,
      currentModule: (currentModule || 'hub').slice(0, 32),
      lastSeenAt: new Date(now).toISOString(),
      lastSeenMs: now,
    };
    await setDoc(doc(db, 'presence', user.uid), record, { merge: true });
  } catch (err) {
    logDiagnostic('presence.ping', err);
  }
}

export function subscribePresenceAdmin(
  isAdmin: boolean,
  onUpdate: (records: PresenceRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!isAdmin || !isFirebaseConfigured()) {
    onUpdate([]);
    return () => {};
  }
  const { db } = getFirebaseInstances();
  const q = query(collection(db, 'presence'), orderBy('lastSeenMs', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as PresenceRecord));
    },
    (err) => {
      logDiagnostic('presence.subscribeAdmin', err);
      onError?.(err);
    }
  );
}

export function isUserOnline(rec: PresenceRecord, nowMs = Date.now()): boolean {
  return nowMs - rec.lastSeenMs <= ONLINE_WINDOW_MS;
}

export function formatRelativeTime(isoOrMs: string | number, nowMs = Date.now()): string {
  const ts = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return '—';
  const diffSec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}
