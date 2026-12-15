import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import type { TravelDatabase, TripStop } from './types';

export const TRAVEL_APP_ID = 'travel';

export function createEmptyTravelDB(): TravelDatabase {
  return {
    version: 1,
    trips: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function loadTravelDB(profileId: string): Promise<TravelDatabase> {
  const existing = await loadMicroAppData<TravelDatabase>(profileId, TRAVEL_APP_ID);
  if (existing && Array.isArray(existing.trips)) {
    return existing;
  }
  const clean = createEmptyTravelDB();
  await saveMicroAppData(profileId, TRAVEL_APP_ID, clean);
  return clean;
}

export async function saveTravelDB(profileId: string, db: TravelDatabase): Promise<TravelDatabase> {
  const next: TravelDatabase = {
    ...db,
    updatedAt: new Date().toISOString(),
  };
  await saveMicroAppData(profileId, TRAVEL_APP_ID, next);
  return next;
}

export function calcDaysBetween(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const s = new Date(`${startDate}T00:00:00`).getTime();
  const e = new Date(`${endDate}T00:00:00`).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 1;
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

export function buildGoogleMapsPlaceUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildGoogleMapsDayRouteUrl(stops: TripStop[], destination: string): string | null {
  if (stops.length === 0) return null;
  const queries = stops.map((s) =>
    (s.addressOrQuery?.trim() || `${s.placeName}, ${destination}`).trim()
  );
  if (queries.length === 1) {
    return buildGoogleMapsPlaceUrl(queries[0]);
  }
  const origin = encodeURIComponent(queries[0]);
  const dest = encodeURIComponent(queries[queries.length - 1]);
  const mid = queries.slice(1, -1).map(encodeURIComponent).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${
    mid ? `&waypoints=${mid}` : ''
  }&travelmode=driving`;
}

export const ESSENTIAL_PACKING_ITEMS = [
  'ID Proof / Passport & Tickets',
  'Phone Charger & Power Bank',
  'Universal Travel Adapter',
  'Toiletries & Sunscreen',
  'First-Aid & Personal Medicines',
  'Comfortable Walking Shoes',
  'Sunglasses & Hat / Umbrella',
  'Water Bottle & Day Backpack',
];
