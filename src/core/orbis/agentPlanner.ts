import { fetchWithTimeout } from '../http';
import { loadTravelDB, saveTravelDB } from '../../micro-apps/travel/store';
import type { TravelTrip, PlannerEvent } from '../../micro-apps/travel/types';
import { loadHabitsDB, saveHabitsDB } from '../../micro-apps/habits/store';
import type { WorkoutPlan } from '../../micro-apps/habits/types';
import { loadFinanceDB, saveFinanceDB } from '../../micro-apps/finance/store';
import type { BudgetEnvelopeItem } from '../../micro-apps/finance/types';
import { loadTasksDB, saveTasksDB } from '../../micro-apps/tasks/store';
import type { GroceryPantryItem, ReusableChecklist } from '../../micro-apps/tasks/types';
import { todayIso } from './parser';
import {
  buildOfflineBudgetEnvelopes,
  buildOfflineChecklist,
  buildOfflineEvent,
  buildOfflineGroceryList,
  buildOfflineTrip,
  buildOfflineWorkoutPlan,
} from './planTemplates';
import { recordGeminiUsage, type GeminiUsageMetaPayload } from './geminiUsage';
import type { OrbisAiConfig } from './types';

export type PlanDomain = 'trip' | 'event' | 'workout' | 'budget' | 'checklist' | 'grocery';

export interface PlanIntentMatch {
  domain: PlanDomain;
  destination?: string;
  origin?: string;
  days?: number;
  travelers?: number;
  budget?: number;
  title?: string;
  people?: number;
  income?: number;
  goal?: string;
  missingPrompt?: string;
  quickReplies?: string[];
}

export interface OrbisPlanDraft {
  id: string;
  domain: PlanDomain;
  targetAppId: 'travel' | 'habits' | 'finance' | 'tasks';
  targetAppLabel: string;
  title: string;
  summary: string;
  sourceEngine: 'gemini' | 'core';
  trip?: TravelTrip;
  event?: PlannerEvent;
  workout?: WorkoutPlan;
  envelopes?: BudgetEnvelopeItem[];
  checklist?: ReusableChecklist;
  groceries?: GroceryPantryItem[];
}

function nextWeekendIso(): string {
  const now = new Date();
  const delta = (6 - now.getDay() + 7) % 7 || 7;
  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta);
  return todayIso(dt);
}

function parseNumberHint(raw: string, re: RegExp): number | undefined {
  const m = raw.match(re);
  if (!m) return undefined;
  let val = Number(m[1].replace(/,/g, ''));
  if (m[2] && /k/i.test(m[2])) val *= 1000;
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

/**
 * Detects multi-step Orbit Hub planning intents and checks whether key parameters are missing.
 */
export function detectPlanIntent(raw: string): PlanIntentMatch | null {
  const lower = raw.toLowerCase().trim();

  // --- TRIP PLANNER ---
  const tripTo =
    raw.match(/\b(?:plan|make|create|build|schedule)\b.*?\btrip\s+(?:to|for)\s+([a-z\s]{2,26}?)(?=\s+(?:from|for|with|on|next|this|under|budget|\d)|[,.!?]|$)/i) ||
    raw.match(/\b\d{1,2}\s*(?:day|days|d|night|nights)\s+in\s+([a-z\s]{2,26}?)(?=\s+(?:from|for|with|on|next|this|under|budget|\d)|[,.!?]|$)/i);
  if (tripTo || /\b(?:itinerary|trip)\s+to\s+([a-z]{3,20})/i.test(raw)) {
    const dest = (tripTo?.[1] || raw.match(/\b(?:itinerary|trip)\s+to\s+([a-z]{3,20})/i)?.[1] || '').trim();
    const originM = raw.match(/\bfrom\s+([a-z\s]{2,20}?)(?=\s+(?:to|for|with|under|next|this|\d)|[,.!?]|$)/i);
    const days = parseNumberHint(raw, /\b(\d{1,2})\s*[- ]?(?:day|days|d|night|nights)\b/i);
    const travelers = parseNumberHint(raw, /\b(\d{1,2})\s*(?:people|persons|travelers|pax|friends|members|adults)\b/i);
    const budget = parseNumberHint(raw, /(?:₹|rs\.?|inr|budget(?:\s+of)?)\s*(\d[\d,]*)\s*(k)?\b/i);

    if (!days) {
      const capDest = dest.replace(/\b\w/g, (c) => c.toUpperCase());
      return {
        domain: 'trip',
        destination: capDest,
        origin: originM?.[1]?.trim(),
        travelers,
        budget,
        missingPrompt: `Love that — I can build a complete ${capDest} itinerary directly inside Planner with routes, timings, and opening/closing hours! How many days, starting from where, how many people, and what rough budget?`,
        quickReplies: [
          `Plan 2 day trip to ${capDest} from Chennai, 2 people, ₹10k`,
          `Plan 3 day trip to ${capDest} from Bangalore, 2 people, ₹15k`,
          `Plan 4 day trip to ${capDest} from Chennai, 4 people, ₹25k`,
        ],
      };
    }

    return {
      domain: 'trip',
      destination: dest.replace(/\b\w/g, (c) => c.toUpperCase()),
      origin: originM?.[1]?.trim() || 'Home',
      days,
      travelers: travelers || 2,
      budget: budget || days * 5000,
    };
  }

  // --- EVENT PLANNER ---
  if (/\b(?:plan|organize|create)\b.*?\b(birthday|wedding|party|anniversary|event)\b/i.test(lower)) {
    const guests = parseNumberHint(raw, /\b(\d{1,4})\s*(?:guests|people|members|pax)\b/i);
    const budget = parseNumberHint(raw, /(?:₹|rs\.?|inr|budget(?:\s+of)?)\s*(\d[\d,]*)\s*(k)?\b/i);
    const kind = lower.match(/\b(birthday|wedding|party|anniversary|event)\b/)?.[1] || 'event';
    if (!guests || !budget) {
      return {
        domain: 'event',
        title: `${kind.charAt(0).toUpperCase() + kind.slice(1)} Celebration`,
        missingPrompt: `Sure! I can set up the full ${kind} plan in Planner with vendors, timeline, and budget. About how many guests and what target budget should I plan for?`,
        quickReplies: [
          `Plan ${kind} for 25 guests, ₹20k budget`,
          `Plan ${kind} for 50 guests, ₹50k budget`,
        ],
      };
    }
    return {
      domain: 'event',
      title: `${kind.charAt(0).toUpperCase() + kind.slice(1)} Celebration`,
      travelers: guests,
      budget,
    };
  }

  // --- WORKOUT PLAN (Habits & Fitness) ---
  if (/\b(?:plan|make|create|build)\b.*?\b(workout|gym split|fitness plan|exercise routine)\b/i.test(lower)) {
    const days = parseNumberHint(raw, /\b([2-6])\s*(?:day|days|d)(?:\s*a\s*week|\/wk)?\b/i);
    const goal = /fat|lose|weight/i.test(lower)
      ? 'Fat Loss Workout'
      : /muscle|bulk|strength/i.test(lower)
      ? 'Strength & Muscle Plan'
      : 'Balanced Fitness Plan';
    if (!days) {
      return {
        domain: 'workout',
        goal,
        missingPrompt: 'Happy to build a real workout plan directly in Habits & Fitness! How many days per week can you train, and is your goal fat loss, strength, or general fitness?',
        quickReplies: [
          'Create 3 day fat loss workout plan',
          'Create 4 day muscle workout plan',
          'Create 5 day strength workout plan',
        ],
      };
    }
    return { domain: 'workout', goal, days };
  }

  // --- BUDGET PLAN (Finances) ---
  if (/\b(?:plan|create|build|setup|set up)\b.*?\b(monthly budget|budget plan|salary budget|budget envelopes?|budget buckets?)\b/i.test(lower)) {
    const income =
      parseNumberHint(raw, /(?:₹|rs\.?|inr|salary|income)\s*(\d[\d,]*)\s*(k)?\b/i) ||
      parseNumberHint(raw, /\b(\d[\d,]{2,})\s*(k)?\b/i);
    if (!income) {
      return {
        domain: 'budget',
        missingPrompt: 'I can generate your monthly budget buckets right inside Finances. What monthly income should I split?',
        quickReplies: [
          'Create monthly budget for ₹40k',
          'Create monthly budget for ₹75k',
          'Create monthly budget for ₹120k',
        ],
      };
    }
    return { domain: 'budget', income };
  }

  // --- REUSABLE CHECKLIST (Life Desk) ---
  if (/\b(?:plan|make|create|build)\b.*?\b(exam checklist|packing list|study checklist|travel checklist|routine checklist|checklist)\b/i.test(lower)) {
    const title = /exam|study/i.test(lower)
      ? 'Exam Day Checklist'
      : /pack|travel|trip/i.test(lower)
      ? 'Travel Packing Checklist'
      : 'Daily Leaving Home Checklist';
    return { domain: 'checklist', title };
  }

  // --- WEEKLY GROCERY PLAN (Life Desk) ---
  if (/\b(?:plan|make|create|build)\b.*?\b(weekly grocery|grocery list|shopping plan|meal prep list)\b/i.test(lower)) {
    const people = parseNumberHint(raw, /\b(\d{1,2})\s*(?:people|persons|members)\b/i) || 2;
    return { domain: 'grocery', people };
  }

  return null;
}

function cleanJsonBlock(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
}

async function generateGeminiTrip(
  match: PlanIntentMatch,
  aiCfg: OrbisAiConfig
): Promise<TravelTrip | null> {
  if (!aiCfg.geminiApiKey.trim() || !match.destination) return null;
  const days = match.days || 3;
  const travelers = match.travelers || 2;
  const budget = match.budget || days * 5000;
  const startDate = nextWeekendIso();

  const prompt = [
    `Return ONLY valid raw JSON (no markdown fences) for a ${days}-day trip to ${match.destination} starting ${startDate} from ${match.origin || 'Home'} for ${travelers} travelers with budget ${budget} INR.`,
    'Include realistic Indian opening and closing hours inside each stop\'s "notes", exact sequential "fromPlace" -> "placeName" routes, realistic "visitTime" (HH:mm), "durationHrs", "distanceFromPrevKm", "travelMinsFromPrev", and "estimatedCost".',
    'Schema:',
    '{"title":string,"destination":string,"stops":[{"dayNumber":1,"fromPlace":string,"placeName":string,"visitTime":"09:00","durationHrs":1.5,"category":"nature|sightseeing|food|shopping|transit|relax","distanceFromPrevKm":4,"travelMinsFromPrev":15,"estimatedCost":200,"notes":"Open 7:00 AM – 6:30 PM · tip"}],"stays":[{"name":string,"costTotal":3000,"notes":"Check-in 12 PM"}],"transports":[{"mode":"car|train|bus|flight|cab","title":string,"fromPlace":string,"toPlace":string,"cost":2500}],"checklist":[string]}',
  ].join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    aiCfg.geminiModel
  )}:generateContent`;

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      maxOutputTokens: 2048,
    },
  };

  const res = await fetchWithTimeout(endpoint, {
    method: 'POST',
    timeoutMs: 25_000,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiCfg.geminiApiKey.trim() },
    body: JSON.stringify(body),
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: GeminiUsageMetaPayload;
  };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!raw) return null;
  recordGeminiUsage({
    feature: 'trip_plan',
    model: aiCfg.geminiModel,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: prompt.length,
    fallbackOutputChars: raw.length,
  });

  try {
    const parsed = JSON.parse(cleanJsonBlock(raw)) as {
      title?: string;
      destination?: string;
      stops?: Array<Record<string, unknown>>;
      stays?: Array<Record<string, unknown>>;
      transports?: Array<Record<string, unknown>>;
      checklist?: string[];
    };
    if (!Array.isArray(parsed.stops) || parsed.stops.length === 0) return null;

    const nowIso = new Date().toISOString();
    const id = (p: string) => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const dest = String(parsed.destination || match.destination);
    const [y, m, d] = startDate.split('-').map(Number);
    const endDt = new Date(y, (m || 1) - 1, (d || 1) + days - 1);
    const endDate = todayIso(endDt);

    return {
      id: id('trip'),
      title: String(parsed.title || `${days}-Day ${dest} Trip`),
      destination: dest,
      startDate,
      endDate,
      numDays: days,
      travelers,
      budgetTarget: budget,
      status: 'planning',
      stops: parsed.stops.map((s) => ({
        id: id('stp'),
        dayNumber: Math.max(1, Math.min(days, Number(s.dayNumber) || 1)),
        fromPlace: String(s.fromPlace || ''),
        placeName: String(s.placeName || 'Stop'),
        addressOrQuery: `${String(s.placeName || '')}, ${dest}`,
        visitTime: String(s.visitTime || '09:00'),
        durationHrs: Number(s.durationHrs) || 1.5,
        category: (['sightseeing', 'food', 'nature', 'shopping', 'transit', 'relax'].includes(String(s.category))
          ? String(s.category)
          : 'sightseeing') as TravelTrip['stops'][number]['category'],
        distanceFromPrevKm: Number(s.distanceFromPrevKm) || 0,
        travelMinsFromPrev: Number(s.travelMinsFromPrev) || 0,
        estimatedCost: Number(s.estimatedCost) || 0,
        notes: String(s.notes || ''),
        visited: false,
      })),
      stays: (parsed.stays || []).slice(0, 3).map((st) => ({
        id: id('stay'),
        name: String(st.name || `${dest} Stay`),
        checkIn: startDate,
        checkOut: endDate,
        costTotal: Number(st.costTotal) || Math.round(budget * 0.4),
        booked: false,
        notes: String(st.notes || ''),
      })),
      transports: (parsed.transports || []).slice(0, 3).map((tr) => ({
        id: id('tr'),
        mode: (['flight', 'train', 'bus', 'car', 'cab'].includes(String(tr.mode)) ? String(tr.mode) : 'car') as TravelTrip['transports'][number]['mode'],
        title: String(tr.title || `${match.origin || 'Home'} → ${dest}`),
        fromPlace: String(tr.fromPlace || match.origin || 'Home'),
        toPlace: String(tr.toPlace || dest),
        cost: Number(tr.cost) || Math.round(budget * 0.25),
        booked: false,
      })),
      checklist: (Array.isArray(parsed.checklist) ? parsed.checklist : ['ID Proofs', 'Chargers', 'Clothes', 'Cash & UPI'])
        .slice(0, 12)
        .map((t) => ({ id: id('chk'), text: String(t), packed: false })),
      notes: 'Planned by ORBIS + Gemini with routes, timings & opening hours.',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch {
    return null;
  }
}

export async function buildAgentPlan(
  match: PlanIntentMatch,
  aiCfg: OrbisAiConfig,
  defaultAccount = 'Cash'
): Promise<OrbisPlanDraft> {
  const id = `pln_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  if (match.domain === 'trip') {
    let trip: TravelTrip | null = null;
    let sourceEngine: 'gemini' | 'core' = 'core';
    if (aiCfg.geminiApiKey.trim()) {
      trip = await generateGeminiTrip(match, aiCfg).catch(() => null);
      if (trip) sourceEngine = 'gemini';
    }
    if (!trip) {
      trip = buildOfflineTrip({
        destination: match.destination || 'Ooty',
        origin: match.origin || 'Home',
        days: match.days || 3,
        travelers: match.travelers || 2,
        budget: match.budget || 15000,
        startDate: nextWeekendIso(),
      });
    }
    return {
      id,
      domain: 'trip',
      targetAppId: 'travel',
      targetAppLabel: 'Planner',
      title: trip.title,
      summary: `${trip.numDays} days · ${trip.stops.length} timed stops w/ open/close hours · ${trip.stays.length} stay · ${trip.checklist.length} packing items`,
      sourceEngine,
      trip,
    };
  }

  if (match.domain === 'event') {
    const evt = buildOfflineEvent({
      title: match.title || 'Celebration',
      date: nextWeekendIso(),
      guests: match.travelers || 25,
      budget: match.budget || 25000,
    });
    return {
      id,
      domain: 'event',
      targetAppId: 'travel',
      targetAppLabel: 'Planner',
      title: evt.title,
      summary: `${evt.vendors.length} vendor slots · ${evt.checklist.length} timeline items · Est. ₹${evt.budgetTarget.toLocaleString('en-IN')}`,
      sourceEngine: 'core',
      event: evt,
    };
  }

  if (match.domain === 'workout') {
    const wp = buildOfflineWorkoutPlan(match.goal || 'Balanced Fitness Plan', match.days || 4);
    return {
      id,
      domain: 'workout',
      targetAppId: 'habits',
      targetAppLabel: 'Habits & Fitness',
      title: wp.name,
      summary: `${wp.exercises.length} exercises · ${wp.dayLabel}`,
      sourceEngine: 'core',
      workout: wp,
    };
  }

  if (match.domain === 'budget') {
    const envs = buildOfflineBudgetEnvelopes(match.income || 50000, defaultAccount);
    return {
      id,
      domain: 'budget',
      targetAppId: 'finance',
      targetAppLabel: 'Finances',
      title: `Monthly Budget (₹${(match.income || 50000).toLocaleString('en-IN')})`,
      summary: `${envs.length} balanced budget buckets (Bills, Food, Transport, Fun, Health, Savings)`,
      sourceEngine: 'core',
      envelopes: envs,
    };
  }

  if (match.domain === 'checklist') {
    const kind = /exam/i.test(match.title || '') ? 'exam' : /pack|travel/i.test(match.title || '') ? 'travel' : 'routine';
    const cl = buildOfflineChecklist(match.title || 'Checklist', kind);
    return {
      id,
      domain: 'checklist',
      targetAppId: 'tasks',
      targetAppLabel: 'Life Desk',
      title: cl.title,
      summary: `${cl.items.length} reusable checklist items (${cl.category})`,
      sourceEngine: 'core',
      checklist: cl,
    };
  }

  // grocery
  const groceries = buildOfflineGroceryList(match.people || 2);
  return {
    id,
    domain: 'grocery',
    targetAppId: 'tasks',
    targetAppLabel: 'Life Desk',
    title: `Weekly Grocery List (${match.people || 2} people)`,
    summary: `${groceries.length} items added to Pantry → Need to Buy`,
    sourceEngine: 'core',
    groceries,
  };
}

export async function commitAgentPlan(
  profileId: string,
  profileName: string,
  currency: string,
  plan: OrbisPlanDraft
): Promise<string> {
  if (plan.domain === 'trip' && plan.trip) {
    const db = await loadTravelDB(profileId);
    await saveTravelDB(profileId, { ...db, trips: [plan.trip, ...db.trips] });
    return `Your ${plan.title} is now saved in Planner with ${plan.trip.stops.length} timed stops (including opening and closing hours), routes, stay details, and your packing checklist. Would you like me to open Planner now or walk you through the trip day by day?`;
  }
  if (plan.domain === 'event' && plan.event) {
    const db = await loadTravelDB(profileId);
    await saveTravelDB(profileId, { ...db, events: [plan.event, ...(db.events || [])] });
    return `All set! "${plan.title}" is saved inside Planner with vendor budgets and timeline tasks. Want me to open Planner or walk you through the run sheet?`;
  }
  if (plan.domain === 'workout' && plan.workout) {
    const db = await loadHabitsDB(profileId);
    await saveHabitsDB(profileId, { ...db, workoutPlans: [plan.workout, ...db.workoutPlans] });
    return `Saved "${plan.title}" directly in Habits & Fitness with ${plan.workout.exercises.length} exercises. Want to open Habits & Fitness or walk through each exercise?`;
  }
  if (plan.domain === 'budget' && plan.envelopes) {
    const fin = await loadFinanceDB(profileId, profileName, currency);
    const existing = fin.paydayPlan || {
      hubAccount: fin.accounts[0]?.name || 'Cash',
      contributors: [],
      envelopes: [],
      completedTransfers: {},
      updatedAt: new Date().toISOString(),
    };
    await saveFinanceDB(profileId, {
      ...fin,
      paydayPlan: {
        ...existing,
        envelopes: [...plan.envelopes, ...existing.envelopes],
        updatedAt: new Date().toISOString(),
      },
    });
    return `Done! I added ${plan.envelopes.length} monthly budget buckets to Finances. Want me to open Finances or walk through the split?`;
  }
  if (plan.domain === 'checklist' && plan.checklist) {
    const tdb = await loadTasksDB(profileId);
    await saveTasksDB(profileId, {
      ...tdb,
      reusableChecklists: [plan.checklist, ...(tdb.reusableChecklists || [])],
    });
    return `Saved "${plan.title}" as a reusable checklist in Life Desk. Want me to open it or read through every item?`;
  }
  if (plan.domain === 'grocery' && plan.groceries) {
    const tdb = await loadTasksDB(profileId);
    await saveTasksDB(profileId, {
      ...tdb,
      groceryItems: [...plan.groceries, ...(tdb.groceryItems || [])],
    });
    return `Added ${plan.groceries.length} items to your Grocery list in Life Desk under Need to Buy. Want me to open it or walk through the list?`;
  }
  return 'Plan saved!';
}

/** Conversational stop-by-stop / item-by-item walkthrough after saving any plan */
export function formatPlanWalkthrough(plan: OrbisPlanDraft): string {
  if (plan.domain === 'trip' && plan.trip) {
    const days = Array.from(new Set(plan.trip.stops.map((s) => s.dayNumber))).sort((a, b) => a - b);
    const sections = days.map((d) => {
      const stops = plan.trip!.stops.filter((s) => s.dayNumber === d);
      const lines = stops.map(
        (s) =>
          `  ${s.visitTime || ''} ${s.placeName}${s.fromPlace ? ` (from ${s.fromPlace})` : ''}${
            s.distanceFromPrevKm ? ` · ${s.distanceFromPrevKm} km` : ''
          }${s.notes ? ` — ${s.notes}` : ''}`
      );
      return `Day ${d}:\n${lines.join('\n')}`;
    });
    return `Here is your ${plan.trip.title} walkthrough:\n${sections.join('\n\n')}`;
  }
  if (plan.domain === 'event' && plan.event) {
    return `${plan.event.title} walkthrough:\nVendors: ${plan.event.vendors.map((v) => `${v.role} (₹${v.estimatedCost})`).join(', ')}.\nSchedule: ${plan.event.checklist.map((c) => `${c.time || ''} ${c.text}`).join('; ')}.`;
  }
  if (plan.domain === 'workout' && plan.workout) {
    return `${plan.workout.name} walkthrough:\n${plan.workout.exercises.map((e) => `${e.name} — ${e.targetSets}×${e.targetReps} (${e.muscleGroup})`).join('\n')}`;
  }
  if (plan.domain === 'budget' && plan.envelopes) {
    return `${plan.title} walkthrough:\n${plan.envelopes.map((e) => `${e.label}: ₹${e.amount.toLocaleString('en-IN')}`).join('\n')}`;
  }
  if (plan.domain === 'checklist' && plan.checklist) {
    return `${plan.checklist.title}: ${plan.checklist.items.map((i) => i.text).join(', ')}.`;
  }
  if (plan.domain === 'grocery' && plan.groceries) {
    return `${plan.title}: ${plan.groceries.map((g) => `${g.name} (${g.qty})`).join(', ')}.`;
  }
  return plan.summary;
}
