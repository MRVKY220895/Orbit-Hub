/**
 * Trusted-device passphrase vault for Zero-Knowledge Cloud Sync ("Keep unlocked on this device").
 *
 * Uses a randomly generated, NON-EXTRACTABLE AES-256-GCM CryptoKey stored in IndexedDB.
 * - Raw key bytes can never be exported via Web Crypto or JavaScript.
 * - The Sync Passphrase is never stored in plain text in localStorage or IndexedDB.
 * - Cleared immediately on Lock Now, Sign Out, or Reset Cloud Vault.
 */

const KEY_DB_NAME = 'orbit_hub_device_keys';
const KEY_STORE = 'keys';
const WRAPPED_ID = 'cloud_sync_passphrase_v1';

interface StoredKeyRecord {
  id: string;
  key: CryptoKey;
  iv: Uint8Array;
  ciphertext: ArrayBuffer;
  savedAt: string;
}

function openKeyDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(KEY_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KEY_STORE)) {
        db.createObjectStore(KEY_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveRememberedPassphrase(passphrase: string): Promise<void> {
  if (typeof indexedDB === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) {
    return;
  }
  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(passphrase);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  const db = await openKeyDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(KEY_STORE, 'readwrite');
    tx.objectStore(KEY_STORE).put({
      id: WRAPPED_ID,
      key,
      iv,
      ciphertext,
      savedAt: new Date().toISOString(),
    } satisfies StoredKeyRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadRememberedPassphrase(): Promise<string | null> {
  if (typeof indexedDB === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) {
    return null;
  }
  try {
    const db = await openKeyDB();
    const record = await new Promise<StoredKeyRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(KEY_STORE, 'readonly');
      const req = tx.objectStore(KEY_STORE).get(WRAPPED_ID);
      req.onsuccess = () => resolve(req.result as StoredKeyRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record?.key || !record.iv || !record.ciphertext) return null;
    const ivCopy = new Uint8Array(record.iv);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivCopy },
      record.key,
      record.ciphertext
    );
    const text = new TextDecoder().decode(decrypted);
    return text.length >= 8 ? text : null;
  } catch {
    return null;
  }
}

export async function clearRememberedPassphrase(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openKeyDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).delete(WRAPPED_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore cleanup errors
  }
}
