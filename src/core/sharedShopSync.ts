/**
 * Live two-way short-link sync for shareable supermarket shopping checklists (/shop.html#s=<id>).
 * - When signed into Orbit Cloud (verified email), creates an unguessable 8-char Firestore doc
 *   (/sharedShopLists/{shortId}) so the phone link is ~52 characters and syncs purchases,
 *   edited quantities/units, prices, and newly added items live back to Orbit Hub.
 * - When local-only / offline, falls back to deflate-raw compressed URL hash (#z=...).
 */

import { deleteDoc, doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { getActiveCurrency } from './currency';
import { getFirebaseInstances, isFirebaseConfigured } from './firebaseConfig';
import { logDiagnostic } from './diagnostics';
import type { GroceryCategory, GroceryPantryItem, GroceryQtyUnit } from '../micro-apps/tasks/types';
import {
  formatQuantifiedQty,
  normalizeGroceryCategory,
  normalizeGroceryKey,
  parseQuantifiedQty,
  todayIsoDate,
} from '../micro-apps/tasks/components/homeshop/groceryMaster';

export interface SharedShopItem {
  id: string;
  n: string;
  q: string;
  qv?: number;
  qu?: GroceryQtyUnit;
  c: string;
  p?: number;
  d: boolean;
  isNew?: boolean;
}

export interface SharedShopDoc {
  ownerUid: string;
  title: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
  items: SharedShopItem[];
}

const SHORT_ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function generateShortShopId(len = 8): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let out = '';
  for (let i = 0; i < len; i++) {
    out += SHORT_ID_CHARS[bytes[i] % SHORT_ID_CHARS.length];
  }
  return out;
}

function getWebOrigin(): string {
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return window.location.origin;
  }
  return 'https://orbit-hub-66a1c.web.app';
}

export function buildShortShopUrl(shortId: string): string {
  return `${getWebOrigin()}/shop.html?v=2#s=${shortId}`;
}

export function selectNeedToBuyForLink(items: GroceryPantryItem[]): GroceryPantryItem[] {
  return items.filter((i) => i.stockStatus === 'out_of_stock');
}

export function toSharedShopItems(items: GroceryPantryItem[]): SharedShopItem[] {
  return items.slice(0, 250).map((it) => {
    const pq =
      it.qtyValue !== undefined || it.qtyUnit !== undefined
        ? { qtyValue: it.qtyValue, qtyUnit: (it.qtyUnit || '') as GroceryQtyUnit }
        : parseQuantifiedQty(it.qty);
    const out: SharedShopItem = {
      id: it.id,
      n: it.name,
      q: it.qty,
      c: it.category,
      d: Boolean(it.checked),
    };
    if (pq.qtyValue !== undefined && Number.isFinite(pq.qtyValue)) out.qv = pq.qtyValue;
    if (pq.qtyUnit) out.qu = pq.qtyUnit;
    if (it.estPrice !== undefined && Number.isFinite(it.estPrice) && it.estPrice > 0) out.p = it.estPrice;
    return out;
  });
}

export async function publishSharedShopList(
  items: GroceryPantryItem[],
  title = `Shopping (${todayIsoDate()})`,
  existingShortId?: string
): Promise<{ shortId?: string; url: string; mode: 'cloud' | 'offline' | 'error'; error?: string }> {
  const currency = getActiveCurrency();
  const payloadItems = toSharedShopItems(items);

  if (isFirebaseConfigured()) {
    try {
      const { auth, db } = getFirebaseInstances();
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      }
      const user = auth.currentUser;
      if (user && user.emailVerified) {
        const shortId = existingShortId && /^[a-zA-Z0-9_-]{8,16}$/.test(existingShortId)
          ? existingShortId
          : generateShortShopId(8);
        const nowIso = new Date().toISOString();
        const docData: SharedShopDoc = {
          ownerUid: user.uid,
          title: title.slice(0, 100),
          currency: currency.slice(0, 8),
          createdAt: todayIsoDate(),
          updatedAt: nowIso,
          items: payloadItems,
        };
        await setDoc(doc(db, 'sharedShopLists', shortId), docData);
        return { shortId, url: buildShortShopUrl(shortId), mode: 'cloud' };
      }
    } catch (err) {
      logDiagnostic('sharedShop.publish', err);
      const msg = err instanceof Error ? err.message : 'Cloud publish failed';
      if (existingShortId && /^[a-zA-Z0-9_-]{8,16}$/.test(existingShortId)) {
        return { shortId: existingShortId, url: buildShortShopUrl(existingShortId), mode: 'error', error: msg };
      }
    }
  }

  // Fallback for 100% local / signed-out users: compact deflate-raw hash URL (#z=...)
  if (existingShortId && /^[a-zA-Z0-9_-]{8,16}$/.test(existingShortId)) {
    return {
      shortId: existingShortId,
      url: buildShortShopUrl(existingShortId),
      mode: 'error',
      error: 'Sign in with your verified Orbit Cloud account to update this live short link.',
    };
  }
  const compactUrl = await buildCompressedOfflineUrl(payloadItems, title, currency);
  return { url: compactUrl, mode: 'offline' };
}

export async function buildCompressedOfflineUrl(
  items: SharedShopItem[],
  title: string,
  currency: string
): Promise<string> {
  const json = JSON.stringify({
    title,
    currency,
    createdAt: todayIsoDate(),
    items: items.map((i) => ({
      n: i.n,
      q: i.q,
      c: i.c,
      ...(i.p ? { p: i.p } : {}),
      ...(i.d ? { d: 1 } : {}),
    })),
  });
  const encoded = new TextEncoder().encode(json);
  try {
    if (typeof CompressionStream !== 'undefined') {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(encoded);
      writer.close();
      const buf = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return `${getWebOrigin()}/shop.html?v=2#z=${b64url}`;
    }
  } catch (err) {
    logDiagnostic('sharedShop.compress', err);
  }
  let bin = '';
  for (let i = 0; i < encoded.length; i++) bin += String.fromCharCode(encoded[i]);
  const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${getWebOrigin()}/shop.html?v=2#list=${b64url}`;
}

export function mergeSharedItemsIntoPantry(
  current: GroceryPantryItem[],
  remoteItems: SharedShopItem[]
): { next: GroceryPantryItem[]; changed: boolean } {
  const byId = new Map(current.map((it) => [it.id, it]));
  const byKey = new Map(current.map((it) => [normalizeGroceryKey(it.name), it]));
  const next = current.slice();
  let changed = false;
  const nowIso = new Date().toISOString();
  const today = todayIsoDate();

  for (const r of remoteItems) {
    const cleanName = (r.n || '').trim();
    if (!cleanName) continue;
    const key = normalizeGroceryKey(cleanName);
    const match = (r.id && byId.get(r.id)) || byKey.get(key);
    const nextQty =
      r.qv !== undefined && Number.isFinite(r.qv)
        ? formatQuantifiedQty(r.qv, r.qu || '')
        : (r.q || '').trim();
    const nextPrice = r.p !== undefined && Number.isFinite(r.p) && r.p > 0 ? r.p : undefined;
    const nextChecked = Boolean(r.d);

    if (match) {
      const idx = next.findIndex((x) => x.id === match.id);
      if (idx < 0) continue;
      const qtyDiff = next[idx].qty !== nextQty;
      const priceDiff = next[idx].estPrice !== nextPrice;
      const checkDiff = next[idx].checked !== nextChecked;
      if (qtyDiff || priceDiff || checkDiff) {
        const nextStock = nextChecked
          ? 'in_pantry'
          : checkDiff && next[idx].stockStatus === 'in_pantry'
          ? 'out_of_stock'
          : next[idx].stockStatus;
        next[idx] = {
          ...next[idx],
          qty: nextQty,
          qtyValue: r.qv !== undefined && Number.isFinite(r.qv) ? r.qv : undefined,
          qtyUnit: r.qu || undefined,
          estPrice: nextPrice,
          checked: nextChecked,
          stockStatus: nextStock,
          lastCheckedOn: checkDiff ? today : next[idx].lastCheckedOn,
          updatedAt: nowIso,
        };
        changed = true;
      }
    } else {
      const pq =
        r.qv !== undefined && Number.isFinite(r.qv)
          ? { qtyValue: r.qv, qtyUnit: (r.qu || '') as GroceryQtyUnit, qty: nextQty }
          : parseQuantifiedQty(nextQty);
      const created: GroceryPantryItem = {
        id: r.id || `groc_s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: cleanName,
        qty: pq.qty,
        qtyValue: pq.qtyValue,
        qtyUnit: pq.qtyUnit,
        category: normalizeGroceryCategory(r.c) as GroceryCategory,
        stockStatus: nextChecked ? 'in_pantry' : 'out_of_stock',
        lastCheckedOn: today,
        checked: nextChecked,
        estPrice: nextPrice,
        updatedAt: nowIso,
      };
      next.unshift(created);
      byId.set(created.id, created);
      byKey.set(key, created);
      changed = true;
    }
  }

  return { next, changed };
}

export function subscribeSharedShopList(
  shortId: string,
  onUpdate: (docData: SharedShopDoc) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured() || !/^[a-zA-Z0-9_-]{8,16}$/.test(shortId)) return null;
  try {
    const { db } = getFirebaseInstances();
    return onSnapshot(
      doc(db, 'sharedShopLists', shortId),
      (snap) => {
        if (snap.exists()) {
          onUpdate(snap.data() as SharedShopDoc);
        }
      },
      (err) => logDiagnostic('sharedShop.subscribe', err)
    );
  } catch (err) {
    logDiagnostic('sharedShop.subscribeInit', err);
    return null;
  }
}

export async function deleteSharedShopList(shortId: string): Promise<void> {
  if (!isFirebaseConfigured() || !/^[a-zA-Z0-9_-]{8,16}$/.test(shortId)) return;
  try {
    const { db } = getFirebaseInstances();
    await deleteDoc(doc(db, 'sharedShopLists', shortId));
  } catch (err) {
    logDiagnostic('sharedShop.delete', err);
  }
}
