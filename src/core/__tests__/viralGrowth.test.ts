import { describe, expect, it } from 'vitest';
import { buildTripWhatsAppUrl, sanitizeTripForShare } from '../sharedTrip';
import type { TravelTrip } from '../../micro-apps/travel/types';

describe('Shareable trip link sanitization', () => {
  it('sanitizes trip payloads before sharing and strips private booking refs', () => {
    const trip: TravelTrip = {
      id: 'trip_1',
      title: '3-Day Ooty Getaway',
      destination: 'Ooty',
      startDate: '2026-12-26',
      endDate: '2026-12-28',
      numDays: 3,
      travelers: 2,
      budgetTarget: 15000,
      status: 'planning',
      stops: [
        {
          id: 's2',
          dayNumber: 2,
          fromPlace: 'Ooty Town',
          placeName: 'Doddabetta Peak',
          addressOrQuery: 'Doddabetta',
          visitTime: '07:30',
          durationHrs: 1.5,
          category: 'nature',
          distanceFromPrevKm: 9,
          travelMinsFromPrev: 30,
          estimatedCost: 150,
          actualCost: 9999,
          notes: 'Open 7:00 AM – 6:00 PM',
          visited: false,
        },
        {
          id: 's1',
          dayNumber: 1,
          fromPlace: 'Center',
          placeName: 'Botanical Garden',
          addressOrQuery: 'Botanical Garden',
          visitTime: '08:30',
          durationHrs: 2,
          category: 'nature',
          distanceFromPrevKm: 3,
          travelMinsFromPrev: 15,
          estimatedCost: 200,
          notes: 'Open 7:00 AM – 6:30 PM',
          visited: false,
        },
      ],
      stays: [
        {
          id: 'st1',
          name: 'Sterling Fern Hill',
          checkIn: '2026-12-26',
          checkOut: '2026-12-28',
          costTotal: 6000,
          bookingRef: 'SECRET_PNR_999',
          booked: true,
        },
      ],
      transports: [
        {
          id: 'tr1',
          mode: 'car',
          title: 'Chennai → Ooty',
          fromPlace: 'Chennai',
          toPlace: 'Ooty',
          cost: 4000,
          bookingRef: 'SECRET_CAR_REF',
          booked: true,
        },
      ],
      checklist: [{ id: 'c1', text: 'Jacket', packed: false }],
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
    };

    const sanitized = sanitizeTripForShare(trip, 'uid_123');
    expect(sanitized.ownerUid).toBe('uid_123');
    expect(sanitized.stops[0].p).toBe('Botanical Garden');
    expect(sanitized.stops[1].p).toBe('Doddabetta Peak');
    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain('SECRET_PNR_999');
    expect(serialized).not.toContain('SECRET_CAR_REF');
    expect(serialized).not.toContain('9999');

    const wa = buildTripWhatsAppUrl(trip, 'https://orbit-hub-66a1c.web.app/trip.html?v=1#s=AbCd1234');
    expect(wa).toContain('https://wa.me/?text=');
    expect(wa).toContain('Ooty');
  });
});
