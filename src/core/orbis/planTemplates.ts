import type { TravelTrip, PlannerEvent, TripStop } from '../../micro-apps/travel/types';
import type { WorkoutPlan } from '../../micro-apps/habits/types';
import type { BudgetEnvelopeItem } from '../../micro-apps/finance/types';
import type { GroceryPantryItem, ReusableChecklist } from '../../micro-apps/tasks/types';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function addDays(baseIso: string, offset: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + offset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

interface StopSeed {
  dayNumber: number;
  fromPlace: string;
  placeName: string;
  visitTime: string;
  durationHrs: number;
  category: TripStop['category'];
  distanceKm: number;
  travelMins: number;
  estCost: number;
  hoursNote: string;
}

const CITY_ITINERARIES: Record<string, { label: string; stays: string[]; stops: StopSeed[] }> = {
  ooty: {
    label: 'Ooty',
    stays: ['Zostel / Sterling Ooty Fern Hill', 'Hotel Lakeview or Savoy Ooty'],
    stops: [
      { dayNumber: 1, fromPlace: 'Ooty Town Center', placeName: 'Government Botanical Garden', visitTime: '08:30', durationHrs: 2, category: 'nature', distanceKm: 3, travelMins: 15, estCost: 200, hoursNote: 'Open 7:00 AM – 6:30 PM · Go early to skip crowds' },
      { dayNumber: 1, fromPlace: 'Botanical Garden', placeName: 'Ooty Lake & Boat House', visitTime: '11:00', durationHrs: 1.5, category: 'relax', distanceKm: 3.5, travelMins: 15, estCost: 500, hoursNote: 'Open 9:00 AM – 6:00 PM · Pedal & motor boating available' },
      { dayNumber: 1, fromPlace: 'Ooty Lake', placeName: 'Earl’s Secret / Nahar’s Sidewalk Cafe (Lunch)', visitTime: '13:00', durationHrs: 1.25, category: 'food', distanceKm: 2.5, travelMins: 12, estCost: 800, hoursNote: 'Open 12:00 PM – 10:00 PM · Local & continental menu' },
      { dayNumber: 1, fromPlace: 'Charring Cross', placeName: 'Government Rose Garden', visitTime: '15:00', durationHrs: 1.25, category: 'nature', distanceKm: 2.5, travelMins: 12, estCost: 120, hoursNote: 'Open 7:30 AM – 6:30 PM · Best afternoon light' },
      { dayNumber: 1, fromPlace: 'Rose Garden', placeName: 'Charring Cross Chocolate & Tea Street', visitTime: '17:00', durationHrs: 1.25, category: 'shopping', distanceKm: 1.8, travelMins: 10, estCost: 600, hoursNote: 'Shops open 9:30 AM – 8:30 PM · Homemade chocolates & varkey' },
      { dayNumber: 2, fromPlace: 'Ooty Town', placeName: 'Doddabetta Peak Viewpoint', visitTime: '07:30', durationHrs: 1.5, category: 'nature', distanceKm: 9, travelMins: 30, estCost: 150, hoursNote: 'Open 7:00 AM – 6:00 PM · Highest point in Nilgiris, clearest before 9 AM' },
      { dayNumber: 2, fromPlace: 'Doddabetta Peak', placeName: 'Tea Factory & Chocolate Museum', visitTime: '09:45', durationHrs: 1.25, category: 'sightseeing', distanceKm: 4.5, travelMins: 18, estCost: 150, hoursNote: 'Open 9:00 AM – 6:00 PM · Tasting counter included' },
      { dayNumber: 2, fromPlace: 'Tea Factory', placeName: 'Pine Forest & Shooting Point', visitTime: '12:00', durationHrs: 1, category: 'nature', distanceKm: 12, travelMins: 35, estCost: 100, hoursNote: 'Open 8:00 AM – 6:00 PM · Great photo trail' },
      { dayNumber: 2, fromPlace: 'Pine Forest', placeName: 'Pykara Lake & Waterfalls', visitTime: '14:30', durationHrs: 2, category: 'nature', distanceKm: 11, travelMins: 30, estCost: 450, hoursNote: 'Open 8:30 AM – 5:30 PM · Boat house closes around 5:00 PM' },
      { dayNumber: 3, fromPlace: 'Ooty Station', placeName: 'Nilgiri Mountain Toy Train to Coonoor', visitTime: '09:15', durationHrs: 1.25, category: 'transit', distanceKm: 19, travelMins: 75, estCost: 350, hoursNote: 'Morning departure ~9:15 AM · Book IRCTC tickets early' },
      { dayNumber: 3, fromPlace: 'Coonoor Station', placeName: 'Sim’s Park', visitTime: '11:00', durationHrs: 1.5, category: 'nature', distanceKm: 2, travelMins: 10, estCost: 120, hoursNote: 'Open 9:00 AM – 6:00 PM · Terraced botanical park' },
      { dayNumber: 3, fromPlace: 'Sim’s Park', placeName: 'Dolphin’s Nose & Lamb’s Rock Viewpoint', visitTime: '14:00', durationHrs: 2.25, category: 'sightseeing', distanceKm: 10, travelMins: 35, estCost: 100, hoursNote: 'Open 9:00 AM – 6:00 PM · Tea valley panorama' },
    ],
  },
  coorg: {
    label: 'Coorg',
    stays: ['Madikeri Homestay / Coffee Estate Stay'],
    stops: [
      { dayNumber: 1, fromPlace: 'Madikeri Center', placeName: 'Abbey Falls', visitTime: '08:30', durationHrs: 1.5, category: 'nature', distanceKm: 8, travelMins: 25, estCost: 100, hoursNote: 'Open 9:00 AM – 5:00 PM · Best morning mist' },
      { dayNumber: 1, fromPlace: 'Abbey Falls', placeName: 'Madikeri Fort & Palace', visitTime: '11:00', durationHrs: 1.25, category: 'sightseeing', distanceKm: 8, travelMins: 25, estCost: 50, hoursNote: 'Open 10:00 AM – 5:30 PM · Closed Fridays' },
      { dayNumber: 1, fromPlace: 'Madikeri Fort', placeName: 'Raja’s Seat Sunset Point', visitTime: '17:00', durationHrs: 1.25, category: 'relax', distanceKm: 1.2, travelMins: 8, estCost: 80, hoursNote: 'Open 5:30 AM – 8:00 PM · Musical fountain at dusk' },
      { dayNumber: 2, fromPlace: 'Madikeri', placeName: 'Dubare Elephant Camp', visitTime: '08:00', durationHrs: 2.5, category: 'nature', distanceKm: 28, travelMins: 60, estCost: 400, hoursNote: 'Morning slot 9:00 AM – 11:00 AM · Evening 4:30 – 5:30 PM' },
      { dayNumber: 2, fromPlace: 'Dubare', placeName: 'Namdroling Monastery (Golden Temple)', visitTime: '13:30', durationHrs: 1.5, category: 'sightseeing', distanceKm: 16, travelMins: 35, estCost: 0, hoursNote: 'Open 9:00 AM – 6:00 PM · Dress modestly' },
    ],
  },
  pondicherry: {
    label: 'Pondicherry',
    stays: ['White Town Boutique Stay'],
    stops: [
      { dayNumber: 1, fromPlace: 'White Town', placeName: 'Rock Beach Sunrise Walk', visitTime: '06:30', durationHrs: 1.25, category: 'relax', distanceKm: 1, travelMins: 6, estCost: 0, hoursNote: 'Open 24 hrs · Vehicle-free evenings 6 PM – 7:30 AM' },
      { dayNumber: 1, fromPlace: 'Rock Beach', placeName: 'Sri Aurobindo Ashram', visitTime: '09:00', durationHrs: 1, category: 'sightseeing', distanceKm: 1.2, travelMins: 8, estCost: 0, hoursNote: 'Open 8:00 AM – 12:00 PM & 2:00 PM – 6:00 PM' },
      { dayNumber: 1, fromPlace: 'Ashram', placeName: 'French Quarter & Cafe Hopping', visitTime: '11:30', durationHrs: 2, category: 'food', distanceKm: 0.8, travelMins: 10, estCost: 900, hoursNote: 'Cafes open 8:30 AM – 10:30 PM · Coromandel & Baker Street' },
      { dayNumber: 2, fromPlace: 'White Town', placeName: 'Auroville & Matrimandir Viewing Point', visitTime: '09:00', durationHrs: 2.5, category: 'sightseeing', distanceKm: 12, travelMins: 30, estCost: 150, hoursNote: 'Open 9:00 AM – 4:30 PM · Visitor pass required for inner chamber' },
      { dayNumber: 2, fromPlace: 'Auroville', placeName: 'Paradise Beach (Chunnambar Boat)', visitTime: '14:30', durationHrs: 2.5, category: 'nature', distanceKm: 20, travelMins: 45, estCost: 450, hoursNote: 'Boats run 9:00 AM – 5:00 PM · Last return boat ~5:30 PM' },
    ],
  },
  goa: {
    label: 'Goa',
    stays: ['Candolim / Vagator Boutique Hotel'],
    stops: [
      { dayNumber: 1, fromPlace: 'North Goa Base', placeName: 'Fort Aguada', visitTime: '09:00', durationHrs: 1.5, category: 'sightseeing', distanceKm: 7, travelMins: 20, estCost: 100, hoursNote: 'Open 9:30 AM – 6:00 PM · Sea views & lighthouse' },
      { dayNumber: 1, fromPlace: 'Fort Aguada', placeName: 'Baga & Calangute Beach Strip', visitTime: '15:30', durationHrs: 2.5, category: 'relax', distanceKm: 9, travelMins: 25, estCost: 800, hoursNote: 'Open all day · Water sports 9 AM – 5 PM' },
      { dayNumber: 2, fromPlace: 'North Goa', placeName: 'Basilica of Bom Jesus & Old Goa', visitTime: '09:30', durationHrs: 2, category: 'sightseeing', distanceKm: 18, travelMins: 40, estCost: 100, hoursNote: 'Open 9:00 AM – 6:30 PM (Sun 10:30 AM open)' },
      { dayNumber: 2, fromPlace: 'Old Goa', placeName: 'Chapora Fort & Vagator Sunset', visitTime: '16:30', durationHrs: 2, category: 'nature', distanceKm: 22, travelMins: 50, estCost: 300, hoursNote: 'Open 9:30 AM – 5:30 PM · Steep 10-min walk up' },
    ],
  },
  munnar: {
    label: 'Munnar',
    stays: ['Tea Valley Resort / Pallivasal Homestay'],
    stops: [
      { dayNumber: 1, fromPlace: 'Munnar Town', placeName: 'Eravikulam National Park', visitTime: '08:00', durationHrs: 2.5, category: 'nature', distanceKm: 10, travelMins: 30, estCost: 400, hoursNote: 'Open 7:30 AM – 4:00 PM · Book tickets online' },
      { dayNumber: 1, fromPlace: 'Eravikulam', placeName: 'Tea Museum (Kannan Devan)', visitTime: '11:30', durationHrs: 1.5, category: 'sightseeing', distanceKm: 9, travelMins: 25, estCost: 250, hoursNote: 'Open 9:00 AM – 4:00 PM · Closed Mondays' },
      { dayNumber: 2, fromPlace: 'Munnar', placeName: 'Mattupetty Dam & Echo Point', visitTime: '09:00', durationHrs: 2.5, category: 'nature', distanceKm: 13, travelMins: 35, estCost: 300, hoursNote: 'Open 9:30 AM – 5:00 PM · Boating available' },
      { dayNumber: 2, fromPlace: 'Echo Point', placeName: 'Top Station Viewpoint', visitTime: '13:30', durationHrs: 2, category: 'sightseeing', distanceKm: 19, travelMins: 45, estCost: 150, hoursNote: 'Open 6:00 AM – 6:00 PM · Clear valley views' },
    ],
  },
};

export function buildOfflineTrip(params: {
  destination: string;
  origin: string;
  days: number;
  travelers: number;
  budget: number;
  startDate: string;
}): TravelTrip {
  const days = Math.max(1, Math.min(7, params.days || 3));
  const key = params.destination.toLowerCase().trim();
  const matchedKey = Object.keys(CITY_ITINERARIES).find((k) => key.includes(k));
  const template = matchedKey ? CITY_ITINERARIES[matchedKey] : null;
  const destLabel = template?.label || params.destination.trim().replace(/\b\w/g, (c) => c.toUpperCase());
  const startDate = params.startDate;
  const endDate = addDays(startDate, days - 1);
  const nowIso = new Date().toISOString();

  let rawStops: StopSeed[];
  if (template) {
    rawStops = template.stops.filter((s) => s.dayNumber <= days);
    // Pad extra days if requested beyond template length
    const maxDay = Math.max(...rawStops.map((s) => s.dayNumber), 0);
    for (let d = maxDay + 1; d <= days; d++) {
      rawStops.push({
        dayNumber: d,
        fromPlace: `${destLabel} Stay`,
        placeName: `${destLabel} Local Market & Scenic Drive`,
        visitTime: '09:30',
        durationHrs: 2.5,
        category: 'sightseeing',
        distanceKm: 6,
        travelMins: 20,
        estCost: 400,
        hoursNote: 'Open 9:00 AM – 7:00 PM · Check local timings',
      });
    }
  } else {
    rawStops = Array.from({ length: days }, (_, idx) => [
      {
        dayNumber: idx + 1,
        fromPlace: idx === 0 ? params.origin || 'Stay' : `${destLabel} Base`,
        placeName: idx === 0 ? `${destLabel} Old Town & Landmark Walk` : `${destLabel} Viewpoint & Heritage Trail (Day ${idx + 1})`,
        visitTime: '09:00',
        durationHrs: 2.5,
        category: 'sightseeing' as const,
        distanceKm: 6,
        travelMins: 20,
        estCost: 350,
        hoursNote: 'Typical hours 8:30 AM – 6:00 PM · Verify locally',
      },
      {
        dayNumber: idx + 1,
        fromPlace: `${destLabel} Center`,
        placeName: `${destLabel} Local Food & Evening Market`,
        visitTime: '16:30',
        durationHrs: 2,
        category: 'food' as const,
        distanceKm: 3,
        travelMins: 15,
        estCost: 600,
        hoursNote: 'Typical hours 4:00 PM – 9:30 PM',
      },
    ]).flat();
  }

  const stops: TripStop[] = rawStops.map((s) => ({
    id: uid('stp'),
    dayNumber: s.dayNumber,
    fromPlace: s.fromPlace,
    placeName: s.placeName,
    addressOrQuery: `${s.placeName}, ${destLabel}`,
    visitTime: s.visitTime,
    durationHrs: s.durationHrs,
    category: s.category,
    distanceFromPrevKm: s.distanceKm,
    travelMinsFromPrev: s.travelMins,
    estimatedCost: s.estCost * Math.max(1, Math.ceil(params.travelers / 2)),
    notes: s.hoursNote,
    visited: false,
  }));

  const stayBudget = Math.round(params.budget * 0.4);
  const transitBudget = Math.round(params.budget * 0.25);

  return {
    id: uid('trip'),
    title: `${days}-Day ${destLabel} Getaway`,
    destination: destLabel,
    startDate,
    endDate,
    numDays: days,
    travelers: Math.max(1, params.travelers || 2),
    budgetTarget: Math.max(2000, params.budget || 15000),
    status: 'planning',
    stops,
    stays: [
      {
        id: uid('stay'),
        name: template?.stays[0] || `${destLabel} Boutique Stay`,
        checkIn: startDate,
        checkOut: endDate,
        costTotal: stayBudget,
        booked: false,
        notes: 'Check-in 12:00 PM · Check-out 11:00 AM',
      },
    ],
    transports: [
      {
        id: uid('tr'),
        mode: 'car',
        title: `${params.origin || 'Home'} → ${destLabel} Round Trip`,
        fromPlace: params.origin || 'Home',
        toPlace: destLabel,
        dateTime: `${startDate} 06:00`,
        cost: transitBudget,
        booked: false,
      },
    ],
    checklist: [
      'ID Proofs & Booking Confirmations',
      'Light Jacket / Rain Layer',
      'Power Bank & Chargers',
      'Comfortable Walking Shoes',
      'First-aid & Regular Meds',
      'Cash + UPI Backup',
    ].map((text) => ({ id: uid('chk'), text, packed: false })),
    notes: `Planned by ORBIS for ${params.travelers} traveler(s) with opening/closing timings and routes.`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildOfflineEvent(params: {
  title: string;
  date: string;
  guests: number;
  budget: number;
}): PlannerEvent {
  const nowIso = new Date().toISOString();
  return {
    id: uid('evt'),
    title: params.title,
    kind: /birthday/i.test(params.title) ? 'birthday' : /wedding/i.test(params.title) ? 'wedding' : 'party',
    date: params.date,
    time: '18:00',
    venue: 'Confirm Venue',
    budgetTarget: params.budget,
    guests: [],
    vendors: [
      { id: uid('v'), role: 'Venue', name: 'Shortlist Venue', estimatedCost: Math.round(params.budget * 0.35), paid: false },
      { id: uid('v'), role: 'Catering', name: `Catering (${params.guests} guests)`, estimatedCost: Math.round(params.budget * 0.4), paid: false },
      { id: uid('v'), role: 'Decor', name: 'Lights & Backdrop', estimatedCost: Math.round(params.budget * 0.15), paid: false },
    ],
    checklist: [
      { id: uid('ec'), time: '14:00', text: 'Finalize guest list & RSVPs', done: false },
      { id: uid('ec'), time: '16:00', text: 'Venue & decor setup', done: false },
      { id: uid('ec'), time: '18:00', text: 'Welcome guests & start event', done: false },
      { id: uid('ec'), time: '20:30', text: 'Dinner & cake / toast', done: false },
    ],
    notes: `Estimated for ${params.guests} guests. Created by ORBIS.`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildOfflineWorkoutPlan(goal: string, daysPerWeek: number): WorkoutPlan {
  return {
    id: uid('wp'),
    name: `${goal} (${daysPerWeek}d/wk)`,
    dayLabel: daysPerWeek >= 5 ? 'Mon – Fri' : daysPerWeek === 4 ? 'Mon / Tue / Thu / Fri' : 'Mon / Wed / Fri',
    exercises: [
      { id: uid('ex'), name: 'Barbell / Goblet Squats', muscleGroup: 'Legs', targetSets: 3, targetReps: '10-12', restSec: 90 },
      { id: uid('ex'), name: 'Push-Ups / Bench Press', muscleGroup: 'Chest', targetSets: 3, targetReps: '8-12', restSec: 75 },
      { id: uid('ex'), name: 'Seated / Dumbbell Row', muscleGroup: 'Back', targetSets: 3, targetReps: '10-12', restSec: 75 },
      { id: uid('ex'), name: 'Overhead Shoulder Press', muscleGroup: 'Shoulders', targetSets: 3, targetReps: '10', restSec: 75 },
      { id: uid('ex'), name: 'Plank Core Hold', muscleGroup: 'Core', targetSets: 3, targetReps: '45-60s', restSec: 60 },
      { id: uid('ex'), name: 'Brisk Walk / Intervals', muscleGroup: 'Cardio', targetSets: 1, targetReps: '15 min', restSec: 0 },
    ],
  };
}

export function buildOfflineBudgetEnvelopes(income: number, defaultAccount: string): BudgetEnvelopeItem[] {
  const safe = Math.max(5000, income);
  return [
    { id: uid('env'), label: 'Rent & Bills', account: defaultAccount, category: 'Bills', amount: Math.round(safe * 0.3), mode: 'stay' },
    { id: uid('env'), label: 'Food & Groceries', account: defaultAccount, category: 'Food', amount: Math.round(safe * 0.2), mode: 'stay' },
    { id: uid('env'), label: 'Transport', account: defaultAccount, category: 'Transport', amount: Math.round(safe * 0.08), mode: 'stay' },
    { id: uid('env'), label: 'Lifestyle & Fun', account: defaultAccount, category: 'Entertainment', amount: Math.round(safe * 0.12), mode: 'stay' },
    { id: uid('env'), label: 'Health & Misc', account: defaultAccount, category: 'Health', amount: Math.round(safe * 0.1), mode: 'stay' },
    { id: uid('env'), label: 'Savings / SIP', account: defaultAccount, category: 'Savings', amount: Math.round(safe * 0.2), mode: 'transfer', rollover: true },
  ];
}

export function buildOfflineChecklist(title: string, kind: 'exam' | 'travel' | 'routine'): ReusableChecklist {
  const rows =
    kind === 'exam'
      ? ['Hall ticket & printed admit card', 'Photo ID (Aadhaar / Passport)', '2 black/blue ballpoint pens + pencil', 'Transparent water bottle', 'Watch (non-smart)', 'Quick revision sheet']
      : kind === 'travel'
      ? ['ID proofs & tickets', 'Phone charger & power bank', 'Toothbrush & toiletries', 'Extra pair of clothes', 'Medications & band-aids', 'Sunglasses / umbrella']
      : ['Check keys & wallet', 'Switch off stove / gas knob', 'Turn off AC & lights', 'Close windows & balcony', 'Lock main door'];

  return {
    id: uid('rcl'),
    title,
    category: kind === 'travel' ? 'Travel' : kind === 'exam' ? 'Work' : 'Routine',
    items: rows.map((text) => ({ id: uid('rci'), text, done: false })),
    updatedAt: new Date().toISOString(),
  };
}

export function buildOfflineGroceryList(people: number): GroceryPantryItem[] {
  const scale = Math.max(1, Math.round(people / 2));
  const nowIso = new Date().toISOString();
  const list: Array<[string, string, GroceryPantryItem['category']]> = [
    ['Rice / Arisi', `${scale * 2} kg`, 'Food'],
    ['Toor Dal / Thoram Parupu', `${scale} kg`, 'Food'],
    ['Cooking Oil', `${scale} L`, 'Food'],
    ['Milk', `${scale * 2} L`, 'Food'],
    ['Eggs / Paneer', `${scale * 12} nos`, 'Food'],
    ['Onions & Tomatoes', `${scale * 2} kg`, 'Food'],
    ['Mixed Vegetables', `${scale * 2} kg`, 'Food'],
    ['Fruits (Banana / Apple)', `${scale} kg`, 'Food'],
  ];
  return list.map(([name, qty, category]) => ({
    id: uid('grc'),
    name,
    qty,
    category,
    stockStatus: 'out_of_stock',
    checked: false,
    updatedAt: nowIso,
  }));
}
