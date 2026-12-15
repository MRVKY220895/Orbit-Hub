import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import { loadFinanceDB, saveFinanceDB } from '../finance/store';
import type { SplitExpense, SplitGroup } from '../finance/types';
import { loadTasksDB, saveTasksDB } from '../tasks/store';
import type { CalendarReminder } from '../tasks/types';
import type { PlannerEvent, TravelDatabase, TravelTrip, TripSplitExpense, TripStop } from './types';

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

export function classifyTripBucket(trip: TravelTrip): 'active' | 'planned' | 'inactive' {
  if (trip.status === 'inactive' || trip.status === 'completed') return 'inactive';
  const today = new Date().toISOString().slice(0, 10);
  if (trip.status === 'active') return 'active';
  if (trip.startDate <= today && trip.endDate >= today) return 'active';
  if (trip.endDate < today) return 'inactive';
  return 'planned';
}

export function daysUntilTrip(startDate: string): number {
  const today = new Date();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startMid = new Date(`${startDate}T00:00:00`).getTime();
  return Math.round((startMid - todayMid) / 86400000);
}

/**
 * Syncs a trip's departure date + 2-day pre-trip packing reminder into Life Desk -> Calendar & Reminders.
 */
export async function syncTripToCalendar(profileId: string, trip: TravelTrip): Promise<void> {
  const tasksDb = await loadTasksDB(profileId);
  const existing = tasksDb.reminders || [];
  const startId = `rem_trip_${trip.id}`;
  const packId = `rem_trip_pack_${trip.id}`;

  const travelersText =
    trip.travelerNames && trip.travelerNames.length > 0
      ? ` · Travelers: ${trip.travelerNames.join(', ')}`
      : ` · ${trip.travelers} traveler(s)`;

  const startRem: CalendarReminder = {
    id: startId,
    title: `Trip: ${trip.title} (${trip.destination})`,
    date: trip.startDate,
    endDate: trip.endDate,
    time: '08:00',
    repeat: 'none',
    category: 'personal',
    icon: 'vacation',
    sourceType: 'trip',
    sourceId: trip.id,
    notes: `${trip.numDays} Days (${trip.startDate} to ${trip.endDate})${travelersText}`,
    done: false,
    createdAt: new Date().toISOString(),
  };

  const packDateObj = new Date(`${trip.startDate}T00:00:00`);
  packDateObj.setDate(packDateObj.getDate() - 2);
  const packDate = `${packDateObj.getFullYear()}-${String(packDateObj.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(packDateObj.getDate()).padStart(2, '0')}`;

  const packRem: CalendarReminder = {
    id: packId,
    title: `Pack & Confirm Bookings: ${trip.title}`,
    date: packDate,
    time: '18:00',
    repeat: 'none',
    category: 'personal',
    icon: 'vacation',
    sourceType: 'trip',
    sourceId: trip.id,
    notes: `2 days before ${trip.destination} trip (${trip.stays.length} stays, ${trip.transports.length} transit items)`,
    done: false,
    createdAt: new Date().toISOString(),
  };

  const filtered = existing.filter((r) => r.id !== startId && r.id !== packId);
  await saveTasksDB(profileId, {
    ...tasksDb,
    reminders: [startRem, packRem, ...filtered],
  });
}

export async function removeTripFromCalendar(profileId: string, tripId: string): Promise<void> {
  const tasksDb = await loadTasksDB(profileId);
  const startId = `rem_trip_${tripId}`;
  const packId = `rem_trip_pack_${tripId}`;
  await saveTasksDB(profileId, {
    ...tasksDb,
    reminders: (tasksDb.reminders || []).filter(
      (r) => r.id !== startId && r.id !== packId && r.sourceId !== tripId
    ),
  });
}

export async function syncEventToCalendar(profileId: string, ev: PlannerEvent): Promise<void> {
  const tasksDb = await loadTasksDB(profileId);
  const remId = `rem_event_${ev.id}`;
  const rem: CalendarReminder = {
    id: remId,
    title: `Event: ${ev.title}`,
    date: ev.date,
    time: ev.time || '18:00',
    repeat: 'none',
    category: ev.kind === 'birthday' ? 'birthday' : 'personal',
    icon: ev.kind === 'birthday' ? 'birthday' : 'event',
    sourceType: 'event',
    sourceId: ev.id,
    notes: `${ev.venue ? `Venue: ${ev.venue} · ` : ''}${ev.guests.length} guests invited`,
    done: false,
    createdAt: new Date().toISOString(),
  };
  const filtered = (tasksDb.reminders || []).filter((r) => r.id !== remId);
  await saveTasksDB(profileId, {
    ...tasksDb,
    reminders: [rem, ...filtered],
  });
}

export async function removeEventFromCalendar(profileId: string, eventId: string): Promise<void> {
  const tasksDb = await loadTasksDB(profileId);
  const remId = `rem_event_${eventId}`;
  await saveTasksDB(profileId, {
    ...tasksDb,
    reminders: (tasksDb.reminders || []).filter((r) => r.id !== remId && r.sourceId !== eventId),
  });
}

/**
 * Logs a Trip or Event expense directly into Finances -> Ledger as an Expense transaction.
 */
export async function logPlannerExpenseToFinances(
  profileId: string,
  payload: {
    title: string;
    amount: number;
    category?: string;
    date?: string;
    notes?: string;
  }
): Promise<{ accountName: string }> {
  const finDb = await loadFinanceDB(profileId);
  const defaultAccount = finDb.accounts?.[0]?.name || 'Bank';
  const now = new Date();
  const dateObj = payload.date ? new Date(`${payload.date}T12:00:00`) : now;
  const iso = dateObj.toISOString();
  const displayTime = dateObj.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const tx = {
    id: `tx_pln_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    timestamp: iso,
    displayTime,
    type: 'expense' as const,
    amount: Math.abs(payload.amount),
    account: defaultAccount,
    category: payload.category || 'Travel',
    notes: `${payload.title}${payload.notes ? ` · ${payload.notes}` : ''}`,
    updatedAt: now.toISOString(),
  };

  await saveFinanceDB(profileId, {
    ...finDb,
    transactions: [tx, ...(finDb.transactions || [])],
  });

  return { accountName: defaultAccount };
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
