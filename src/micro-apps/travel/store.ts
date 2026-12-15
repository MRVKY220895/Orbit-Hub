import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import { loadFinanceDB, saveFinanceDB } from '../finance/store';
import type { SplitExpense, SplitGroup } from '../finance/types';
import type { TravelDatabase, TravelTrip, TripSplitExpense, TripStop } from './types';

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

export function buildGoogleMapsLegUrl(fromQuery: string, toQuery: string): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    fromQuery
  )}&destination=${encodeURIComponent(toQuery)}&travelmode=driving`;
}

export function buildGoogleMapsDayRouteUrl(stops: TripStop[], destination: string): string | null {
  if (stops.length === 0) return null;
  const points: string[] = [];
  if (stops[0].fromPlace?.trim()) {
    points.push(`${stops[0].fromPlace.trim()}, ${destination}`);
  }
  for (const s of stops) {
    points.push((s.addressOrQuery?.trim() || `${s.placeName}, ${destination}`).trim());
  }
  if (points.length === 1) {
    return buildGoogleMapsPlaceUrl(points[0]);
  }
  const origin = encodeURIComponent(points[0]);
  const dest = encodeURIComponent(points[points.length - 1]);
  const mid = points.slice(1, -1).map(encodeURIComponent).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${
    mid ? `&waypoints=${mid}` : ''
  }&travelmode=driving`;
}

export interface SettlementRow {
  from: string;
  to: string;
  amount: number;
}

export function computeTripSettlements(
  members: string[],
  expenses: TripSplitExpense[]
): { balances: Record<string, number>; settlements: SettlementRow[]; totalSpent: number } {
  const balances: Record<string, number> = {};
  for (const m of members) balances[m] = 0;

  let totalSpent = 0;
  for (const exp of expenses) {
    totalSpent += exp.amount;
    if (!(exp.paidBy in balances)) balances[exp.paidBy] = 0;
    balances[exp.paidBy] += exp.amount;
    for (const [m, share] of Object.entries(exp.shares)) {
      if (!(m in balances)) balances[m] = 0;
      balances[m] -= share;
    }
  }

  const debtors = Object.entries(balances)
    .filter(([, v]) => v < -0.5)
    .map(([name, v]) => ({ name, amt: Math.abs(v) }))
    .sort((a, b) => b.amt - a.amt);

  const creditors = Object.entries(balances)
    .filter(([, v]) => v > 0.5)
    .map(([name, v]) => ({ name, amt: v }))
    .sort((a, b) => b.amt - a.amt);

  const settlements: SettlementRow[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amt, creditors[j].amt);
    if (pay >= 1) {
      settlements.push({
        from: debtors[i].name,
        to: creditors[j].name,
        amount: Math.round(pay),
      });
    }
    debtors[i].amt -= pay;
    creditors[j].amt -= pay;
    if (debtors[i].amt < 0.5) i++;
    if (creditors[j].amt < 0.5) j++;
  }

  return { balances, settlements, totalSpent };
}

/**
 * Copies / updates this trip's split group directly into the Finances micro-app's Splits tab
 * so it is immediately tracked and settleable inside Finances!
 */
export async function copyTripSplitsToFinances(
  profileId: string,
  trip: TravelTrip
): Promise<string> {
  const finDb = await loadFinanceDB(profileId);
  const members =
    trip.splitMembers && trip.splitMembers.length > 0 ? trip.splitMembers : ['Me'];
  const groupId = trip.syncedFinanceSplitGroupId || `spl_trip_${trip.id}`;

  const mappedExpenses: SplitExpense[] = (trip.splitExpenses || []).map((e) => ({
    id: e.id,
    title: e.title,
    amount: e.amount,
    paidBy: e.paidBy,
    date: e.date,
    splitMode: 'equal',
    shares: e.shares,
    notes: e.notes || `Imported from Travel Planner: ${trip.title}`,
  }));

  const now = new Date().toISOString();
  const existingGroups = finDb.splitGroups || [];
  const exists = existingGroups.some((g) => g.id === groupId);

  const newGroup: SplitGroup = {
    id: groupId,
    name: `${trip.title} (${trip.destination})`,
    tag: 'Trip',
    date: trip.startDate,
    members,
    myName: members[0] || 'Me',
    expenses: mappedExpenses,
    settlements: exists
      ? existingGroups.find((g) => g.id === groupId)?.settlements || []
      : [],
    createdAt: exists
      ? existingGroups.find((g) => g.id === groupId)?.createdAt || now
      : now,
    updatedAt: now,
  };

  const nextGroups = exists
    ? existingGroups.map((g) => (g.id === groupId ? newGroup : g))
    : [newGroup, ...existingGroups];

  await saveFinanceDB(profileId, {
    ...finDb,
    splitGroups: nextGroups,
  });

  return groupId;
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
