export type StopCategory = 'sightseeing' | 'food' | 'nature' | 'shopping' | 'transit' | 'relax';

export interface TripStop {
  id: string;
  dayNumber: number; // 1-based
  placeName: string;
  addressOrQuery?: string;
  visitTime?: string; // e.g., "09:30" or "Sunset"
  durationHrs?: number;
  category: StopCategory;
  distanceFromPrevKm?: number;
  travelMinsFromPrev?: number;
  estimatedCost?: number;
  notes?: string;
  visited?: boolean;
}

export interface TripStay {
  id: string;
  name: string;
  address?: string;
  checkIn: string;
  checkOut: string;
  costTotal: number;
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
  cost: number;
  bookingRef?: string;
  booked: boolean;
}

export interface TripChecklistItem {
  id: string;
  text: string;
  packed: boolean;
}

export interface TravelTrip {
  id: string;
  title: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  numDays: number;
  travelers: number;
  budgetTarget: number;
  status: 'planning' | 'booked' | 'completed';
  stops: TripStop[];
  stays: TripStay[];
  transports: TripTransport[];
  checklist: TripChecklistItem[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TravelDatabase {
  version: number;
  trips: TravelTrip[];
  updatedAt: string;
}
