/**
 * Zero-login shareable trip itineraries (/trip.html#s=<shortId> or offline #z=<compressed>).
 * Strips private booking references & personal payment notes before publishing.
 * Friends in WhatsApp groups can view routes, timings, open/close hours, and tick packing items live.
 */

import { doc, setDoc } from 'firebase/firestore';
import { getActiveCurrency } from './currency';
import { getFirebaseInstances, isFirebaseConfigured } from './firebaseConfig';
import { logDiagnostic } from './diagnostics';
import { generateShortShopId } from './sharedShopSync';
import type { TravelTrip } from '../micro-apps/travel/types';

export interface SharedTripStop {
  d: number; // dayNumber
  f: string; // fromPlace
  p: string; // placeName
  t: string; // visitTime
  h: number; // durationHrs
  km: number; // distanceFromPrevKm
  m: number; // travelMinsFromPrev
  c: number; // estimatedCost
  n: string; // notes (opening/closing hours & tips)
}

export interface SharedTripStay {
  n: string; // name
  ci: string; // checkIn
  co: string; // checkOut
  c: number; // costTotal
  nt: string; // notes
}

export interface SharedTripTransport {
  md: string; // mode
  t: string; // title
  f: string; // fromPlace
  to: string; // toPlace
  dt: string; // dateTime
  c: number; // cost
}

export interface SharedTripChecklistItem {
  id: string;
  t: string; // text
  p: boolean; // packed
}

export interface SharedTripPayload {
  ownerUid: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  numDays: number;
  travelers: number;
  budgetTarget: number;
  currency: string;
  stops: SharedTripStop[];
  stays: SharedTripStay[];
  transports: SharedTripTransport[];
  checklist: SharedTripChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

function getWebOrigin(): string {
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return window.location.origin;
  }
  return 'https://orbit-hub-66a1c.web.app';
}

export function buildShortTripUrl(shortId: string): string {
  return `${getWebOrigin()}/trip.html?v=1#s=${shortId}`;
}

export function sanitizeTripForShare(trip: TravelTrip, ownerUid: string): SharedTripPayload {
  const nowIso = new Date().toISOString();
  return {
    ownerUid,
    title: (trip.title || `${trip.destination} Trip`).slice(0, 100),
    destination: (trip.destination || '').slice(0, 80),
    startDate: trip.startDate || '',
    endDate: trip.endDate || '',
    numDays: Math.max(1, Math.min(30, Number(trip.numDays) || 1)),
    travelers: Math.max(1, Number(trip.travelers) || 1),
    budgetTarget: Math.max(0, Number(trip.budgetTarget) || 0),
    currency: getActiveCurrency().slice(0, 8),
    stops: (trip.stops || [])
      .slice()
      .sort((a, b) => a.dayNumber - b.dayNumber || (a.visitTime || '').localeCompare(b.visitTime || ''))
      .slice(0, 60)
      .map((s) => ({
        d: Math.max(1, Number(s.dayNumber) || 1),
        f: (s.fromPlace || '').slice(0, 80),
        p: (s.placeName || 'Stop').slice(0, 120),
        t: (s.visitTime || '').slice(0, 16),
        h: Number(s.durationHrs) || 0,
        km: Number(s.distanceFromPrevKm) || 0,
        m: Number(s.travelMinsFromPrev) || 0,
        c: Number(s.estimatedCost) || 0,
        n: (s.notes || '').slice(0, 220),
      })),
    stays: (trip.stays || []).slice(0, 10).map((st) => ({
      n: (st.name || '').slice(0, 100),
      ci: st.checkIn || '',
      co: st.checkOut || '',
      c: Number(st.costTotal) || 0,
      nt: (st.notes || '').slice(0, 160),
    })),
    transports: (trip.transports || []).slice(0, 10).map((tr) => ({
      md: (tr.mode || 'car').slice(0, 16),
      t: (tr.title || '').slice(0, 100),
      f: (tr.fromPlace || '').slice(0, 60),
      to: (tr.toPlace || '').slice(0, 60),
      dt: (tr.dateTime || '').slice(0, 32),
      c: Number(tr.cost) || 0,
    })),
    checklist: (trip.checklist || []).slice(0, 60).map((c) => ({
      id: (c.id || `c_${Math.random().toString(36).slice(2, 7)}`).slice(0, 40),
      t: (c.text || '').slice(0, 120),
      p: Boolean(c.packed),
    })),
    createdAt: nowIso.slice(0, 10),
    updatedAt: nowIso,
  };
}

export async function buildCompressedTripUrl(payload: Omit<SharedTripPayload, 'ownerUid' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const json = JSON.stringify({
    title: payload.title,
    destination: payload.destination,
    startDate: payload.startDate,
    endDate: payload.endDate,
    numDays: payload.numDays,
    travelers: payload.travelers,
    budgetTarget: payload.budgetTarget,
    currency: payload.currency,
    stops: payload.stops,
    stays: payload.stays,
    transports: payload.transports,
    checklist: payload.checklist,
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
      return `${getWebOrigin()}/trip.html?v=1#z=${b64url}`;
    }
  } catch (err) {
    logDiagnostic('sharedTrip.compress', err);
  }
  let bin = '';
  for (let i = 0; i < encoded.length; i++) bin += String.fromCharCode(encoded[i]);
  const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${getWebOrigin()}/trip.html?v=1#t=${b64url}`;
}

export async function publishSharedTrip(
  trip: TravelTrip,
  existingShortId?: string
): Promise<{ shortId?: string; url: string; mode: 'cloud' | 'offline' }> {
  if (isFirebaseConfigured()) {
    try {
      const { auth, db } = getFirebaseInstances();
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      }
      const user = auth.currentUser;
      if (user && user.emailVerified) {
        const shortId =
          existingShortId && /^[a-zA-Z0-9_-]{8,16}$/.test(existingShortId)
            ? existingShortId
            : generateShortShopId(8);
        const docData = sanitizeTripForShare(trip, user.uid);
        await setDoc(doc(db, 'sharedTrips', shortId), docData);
        return { shortId, url: buildShortTripUrl(shortId), mode: 'cloud' };
      }
    } catch (err) {
      logDiagnostic('sharedTrip.publish', err);
    }
  }

  const sanitized = sanitizeTripForShare(trip, 'local');
  const url = await buildCompressedTripUrl(sanitized);
  return { url, mode: 'offline' };
}

export function buildTripWhatsAppUrl(trip: Pick<TravelTrip, 'title' | 'destination' | 'numDays' | 'stops'>, shareUrl: string): string {
  const msg =
    `🗺️ *${trip.title}* (${trip.numDays}d in ${trip.destination})\n` +
    `${trip.stops.length} timed stops with routes, opening/closing hours & shared packing checklist — zero login needed:\n${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}
