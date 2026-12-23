import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { logDiagnostic } from './diagnostics';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  getFirestore,
  connectFirestoreEmulator,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const CUSTOM_CONFIG_KEY = 'orbit_firebase_custom_config_v1';

export function isFirebaseEmulatorMode(): boolean {
  if (import.meta.env.VITE_USE_FIREBASE_EMULATOR !== 'true') return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === '127.0.0.1' || host === 'localhost';
}

const EMULATOR_DEMO_CONFIG: FirebaseClientConfig = {
  apiKey: 'demo-emulator-api-key',
  authDomain: 'orbit-hub-66a1c.firebaseapp.com',
  projectId: 'orbit-hub-66a1c',
  storageBucket: 'orbit-hub-66a1c.firebasestorage.app',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:emulator',
};

export function getEnvFirebaseConfig(): FirebaseClientConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '';
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '';
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '';
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '';
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '';

  if (!apiKey || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: storageBucket || `${projectId}.firebasestorage.app`,
    messagingSenderId,
    appId,
  };
}

export function getCustomFirebaseConfig(): FirebaseClientConfig | null {
  try {
    const raw = localStorage.getItem(CUSTOM_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseClientConfig>;
    if (!parsed.apiKey || !parsed.projectId || !parsed.appId) return null;
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: (parsed.authDomain || `${parsed.projectId}.firebaseapp.com`).trim(),
      projectId: parsed.projectId.trim(),
      storageBucket: (parsed.storageBucket || `${parsed.projectId}.firebasestorage.app`).trim(),
      messagingSenderId: (parsed.messagingSenderId || '').trim(),
      appId: parsed.appId.trim(),
    };
  } catch {
    return null;
  }
}

export function saveCustomFirebaseConfig(cfg: FirebaseClientConfig): void {
  localStorage.setItem(CUSTOM_CONFIG_KEY, JSON.stringify(cfg));
  cachedInstances = null;
}

export function clearCustomFirebaseConfig(): void {
  localStorage.removeItem(CUSTOM_CONFIG_KEY);
  cachedInstances = null;
}

export function getActiveFirebaseConfig(): FirebaseClientConfig | null {
  return getEnvFirebaseConfig() || getCustomFirebaseConfig() || (isFirebaseEmulatorMode() ? EMULATOR_DEMO_CONFIG : null);
}

export function isFirebaseConfigured(): boolean {
  return getActiveFirebaseConfig() !== null;
}

interface FirebaseInstances {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let cachedInstances: FirebaseInstances | null = null;
let emulatorsConnected = false;
let appCheckInitialized = false;

/**
 * Optional Firebase App Check hook (free reCAPTCHA v3 by default, or Enterprise via env).
 * Activates automatically on Web http(s) origins when VITE_FIREBASE_APPCHECK_SITE_KEY is set.
 * Skipped on Electron file:// desktop & emulator mode so desktop users are never blocked.
 */
function initOptionalAppCheck(app: FirebaseApp, useEmulator: boolean): void {
  if (appCheckInitialized || useEmulator) return;
  if (typeof window === 'undefined') return;
  if (window.orbitDesktop?.isElectron) return;
  if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return;
  const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY?.trim();
  if (!siteKey) return;
  appCheckInitialized = true;
  const useEnterprise = import.meta.env.VITE_FIREBASE_APPCHECK_PROVIDER === 'enterprise';
  import('firebase/app-check')
    .then(({ initializeAppCheck, ReCaptchaV3Provider, ReCaptchaEnterpriseProvider }) => {
      initializeAppCheck(app, {
        provider: useEnterprise
          ? new ReCaptchaEnterpriseProvider(siteKey)
          : new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    })
    .catch((err) => {
      logDiagnostic('firebase.appCheck', err);
      appCheckInitialized = false;
    });
}

/**
 * Lazily initializes Firebase ONLY when configured and explicitly invoked.
 * 100% Local/Offline users never trigger any Firebase network traffic.
 */
export function getFirebaseInstances(): FirebaseInstances {
  if (cachedInstances) return cachedInstances;
  const cfg = getActiveFirebaseConfig();
  if (!cfg) {
    throw new Error('Orbit Cloud (Firebase) is not configured yet.');
  }

  const useEmulator = isFirebaseEmulatorMode();
  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp(cfg);
  initOptionalAppCheck(app, useEmulator);
  const auth = getAuth(app);

  let db: Firestore;
  if (useEmulator) {
    db = getFirestore(app);
  } else {
    const isElectron = typeof window !== 'undefined' && Boolean(window.orbitDesktop?.isElectron);
    try {
      db = initializeFirestore(app, {
        // Electron file:// and mobile cellular/NAT browsers can stall WebChannel streams; auto-detect long-polling fixes real-time sync everywhere.
        experimentalAutoDetectLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: isElectron
            ? persistentSingleTabManager({ forceOwnership: true })
            : persistentMultipleTabManager(),
        }),
      });
    } catch {
      db = getFirestore(app);
    }
  }

  if (useEmulator && !emulatorsConnected) {
    emulatorsConnected = true;
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  cachedInstances = { app, auth, db };
  return cachedInstances;
}
