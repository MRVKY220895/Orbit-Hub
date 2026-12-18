/**
 * Orbit Hub App-Level Lock (PIN / Passcode)
 * Stores ONLY a salted PBKDF2-HMAC-SHA256 digest in localStorage — never the plaintext PIN.
 */

const APP_LOCK_KEY = 'orbit_app_lock_v1';
const LOCK_ITERATIONS = 200_000;

export interface AppLockConfig {
  enabled: boolean;
  salt: string;
  hash: string;
  iterations: number;
  /** 0 = Lock on app launch / manual lock only; >0 = auto-lock after N idle minutes */
  idleMinutes: number;
  updatedAt: string;
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function derivePinHash(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return toBase64(new Uint8Array(bits));
}

export function getAppLockConfig(): AppLockConfig | null {
  try {
    const raw = localStorage.getItem(APP_LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppLockConfig;
    if (parsed && parsed.enabled && parsed.salt && parsed.hash) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function isAppLockEnabled(): boolean {
  return getAppLockConfig() !== null;
}

export async function enableAppLock(pin: string, idleMinutes = 0): Promise<void> {
  const trimmed = pin.trim();
  if (trimmed.length < 4) {
    throw new Error('PIN / Passcode must be at least 4 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePinHash(trimmed, salt, LOCK_ITERATIONS);
  const config: AppLockConfig = {
    enabled: true,
    salt: toBase64(salt),
    hash,
    iterations: LOCK_ITERATIONS,
    idleMinutes: Math.max(0, Number(idleMinutes) || 0),
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(APP_LOCK_KEY, JSON.stringify(config));
}

export async function verifyAppLockPin(pin: string): Promise<boolean> {
  const cfg = getAppLockConfig();
  if (!cfg) return true;
  const candidate = await derivePinHash(pin.trim(), fromBase64(cfg.salt), cfg.iterations || LOCK_ITERATIONS);
  // Constant-time string compare
  if (candidate.length !== cfg.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ cfg.hash.charCodeAt(i);
  }
  return diff === 0;
}

export function updateAppLockIdleMinutes(idleMinutes: number): void {
  const cfg = getAppLockConfig();
  if (!cfg) return;
  cfg.idleMinutes = Math.max(0, Number(idleMinutes) || 0);
  cfg.updatedAt = new Date().toISOString();
  localStorage.setItem(APP_LOCK_KEY, JSON.stringify(cfg));
}

export function disableAppLock(): void {
  localStorage.removeItem(APP_LOCK_KEY);
}
