export type StopCategory = 'sightseeing' | 'food' | 'nature' | 'shopping' | 'transit' | 'relax';

export interface TripStop {
  id: string;
  dayNumber: number; // 1-based
  /** Starting point for this leg (e.g., hotel or previous stop) */
  fromPlace?: string;
  placeName: string;
  addressOrQuery?: string;
  /** Optional custom Google Maps URL pasted by user */
  mapLink?: string;
  visitTime?: string; // e.g., "09:30" or "Sunset"
  durationHrs?: number;
  category: StopCategory;
  distanceFromPrevKm?: number;
  travelMinsFromPrev?: number;
  estimatedCost?: number;
  actualCost?: number;
  notes?: string;
  visited?: boolean;
}

export interface TripStay {
  id: string;
  name: string;
  address?: string;
  mapLink?: string;
  checkIn: string;
  checkOut: string;
  costTotal: number; // Estimated
  actualCost?: number;
  bookingRef?: string;
  booked: boolean;
  notes?: string;
}

export interface TripTransport {
  id: string;
  mode: 'flight' | 'train' | 'bus' | 'car' | 'cab';
  title: string;
  fromPlace: string;
  toPlace: string;
  dateTime?: string;
  cost: number; // Estimated
  actualCost?: number;
  bookingRef?: string;
  booked: boolean;
}

export interface TripChecklistItem {
  id: string;
  text: string;
  packed: boolean;
}

export interface TripSplitExpense {
  id: string;
  title: string;
  amount: number;
  paidBy: string;
  date: string;
  shares: Record<string, number>;
  notes?: string;
}

export interface TravelTrip {
  id: string;
  title: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  numDays: number;
  travelers: number;
  /** Named list of travelers (auto-syncs with Trip Splits members) */
  travelerNames?: string[];
  budgetTarget: number;
  status: 'active' | 'planning' | 'booked' | 'completed' | 'inactive';
  stops: TripStop[];
  stays: TripStay[];
  transports: TripTransport[];
  checklist: TripChecklistItem[];
  /** Trip expense splitting synced to Finances Splits on 1 click */
  splitMembers?: string[];
  splitExpenses?: TripSplitExpense[];
  syncedFinanceSplitGroupId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type EventKind = 'birthday' | 'wedding' | 'party' | 'family' | 'corporate' | 'other';

export interface EventGuest {
  id: string;
  name: string;
  phone?: string;
  partySize: number;
  rsvp: 'invited' | 'confirmed' | 'declined';
  note?: string;
}

export interface EventVendor {
  id: string;
  role: string; // e.g., Venue, Catering, Decor, Photography
  name: string;
  contact?: string;
  estimatedCost: number;
  actualCost?: number;
  paid: boolean;
}

export interface EventChecklistItem {
  id: string;
  time?: string;
  text: string;
  done: boolean;
}

export interface PlannerEvent {
  id: string;
  title: string;
  kind: EventKind;
  date: string; // YYYY-MM-DD
  time?: string;
  venue: string;
  budgetTarget: number;
  guests: EventGuest[];
  vendors: EventVendor[];
  checklist: EventChecklistItem[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TravelDatabase {
  version: number;
  trips: TravelTrip[];
  events?: PlannerEvent[];
  updatedAt: string;
}
