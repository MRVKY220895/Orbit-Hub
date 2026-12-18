import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const CUSTOM_CONFIG_KEY = 'orbit_firebase_custom_config_v1';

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
  return getEnvFirebaseConfig() || getCustomFirebaseConfig();
}

export function isFirebaseConfigured(): boolean {
  return getActiveFirebaseConfig() !== null;
}

interface FirebaseInstances {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
}

let cachedInstances: FirebaseInstances | null = null;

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

  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp(cfg);
  const auth = getAuth(app);

  let db: Firestore;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  const storage = getStorage(app);
  cachedInstances = { app, auth, db, storage };
  return cachedInstances;
}
