import { describe, expect, it } from 'vitest';
import { buildMonthlyReceiptData, listReceiptMonths } from '../receiptCard';
import { buildTripWhatsAppUrl, sanitizeTripForShare } from '../sharedTrip';
import type { FinanceDatabase } from '../../micro-apps/finance/types';
import type { HabitsDatabase } from '../../micro-apps/habits/types';
import type { TasksDatabase } from '../../micro-apps/tasks/types';
import type { TravelTrip } from '../../micro-apps/travel/types';

describe('Viral growth utilities (Receipt Card + Shareable Trip Links)', () => {
  it('computes Monthly Receipt percentages and witty roast lines accurately', () => {
    const fin: FinanceDatabase = {
      version: 3,
      currency: 'INR',
      customCategories: ['Food', 'Bills'],
      accounts: [{ name: 'HDFC', openingBalance: 10000, color: '#10B981', group: 'bank', updatedAt: '2026-12-01' }],
      budgets: [],
      transactions: [
        {
          id: 't1',
          timestamp: '2026-12-10T10:00:00Z',
          displayTime: 'Dec 10',
          type: 'expense',
          amount: 4000,
          category: 'Food',
          account: 'HDFC',
          notes: 'Snacks',
          updatedAt: '2026-12-10',
        },
        {
          id: 't2',
          timestamp: '2026-12-12T10:00:00Z',
          displayTime: 'Dec 12',
          type: 'expense',
          amount: 6000,
          category: 'Bills',
          account: 'HDFC',
          notes: 'EB',
          updatedAt: '2026-12-12',
        },
      ],
      updatedAt: '2026-12-12',
    };
    const habits: HabitsDatabase = {
      version: 1,
      habits: [
        { id: 'h1', name: 'Read', color: '#10B981', targetPerWeek: 7, completedDates: ['2026-12-01', '2026-12-02'], createdAt: '2026-12-01' },
      ],
      workoutPlans: [],
      workoutSessions: [],
      bodyWeights: [],
      runs: [{ id: 'r1', date: '2026-12-05', distanceKm: 6, durationMin: 35, paceMinPerKm: 5.8, effort: 'moderate', createdAt: '2026-12-05' }],
      monthlyRunGoalKm: 50,
      updatedAt: '2026-12-05',
    };
    const tasks: TasksDatabase = {
      version: 1,
      tasks: [],
      reminders: [],
      groceryItems: [],
      updatedAt: '2026-12-05',
    };

    const receipt = buildMonthlyReceiptData({
      profileName: 'Vignesh R',
      currency: 'INR',
      fin,
      habits,
      tasks,
      travel: null,
      now: new Date(2026, 11, 20, 12, 0, 0),
    });

    expect(receipt.profileFirstName).toBe('Vignesh');
    expect(receipt.topCategories[0]).toEqual({ category: 'Bills', amount: 6000, pct: 60 });
    expect(receipt.topCategories[1]).toEqual({ category: 'Food', amount: 4000, pct: 40 });
    expect(receipt.totalSpent).toBe(10000);
    expect(receipt.runKm).toBe(6);
    expect(receipt.roastLine.length).toBeGreaterThan(10);
    expect(receipt.cleanLine).toContain('60%');

    // Full-summary check: Income, Savings Rate, Credit Card util, EMIs, Subs, Staff, and >5 category rollup
    const fullFin: FinanceDatabase = {
      ...fin,
      accounts: [
        { name: 'HDFC Bank', openingBalance: 50000, color: '#10B981', group: 'bank', updatedAt: '2026-12-01' },
        { name: 'HDFC Card', openingBalance: -5000, color: '#06B6D4', group: 'credit_card', creditLimit: 100000, updatedAt: '2026-12-01' },
      ],
      transactions: [
        { id: 'inc1', timestamp: '2026-12-01T10:00:00Z', displayTime: 'Dec 1', type: 'income', amount: 80000, category: 'Salary', account: 'HDFC Bank', notes: 'Salary', updatedAt: '2026-12-01' },
        { id: 'e1', timestamp: '2026-12-02T10:00:00Z', displayTime: 'Dec 2', type: 'expense', amount: 10000, category: 'Bills', account: 'HDFC Bank', notes: '', updatedAt: '2026-12-02' },
        { id: 'e2', timestamp: '2026-12-03T10:00:00Z', displayTime: 'Dec 3', type: 'expense', amount: 5000, category: 'Food', account: 'HDFC Card', notes: '', updatedAt: '2026-12-03' },
        { id: 'e3', timestamp: '2026-12-04T10:00:00Z', displayTime: 'Dec 4', type: 'expense', amount: 4000, category: 'Grocery', account: 'HDFC Card', notes: '', updatedAt: '2026-12-04' },
        { id: 'e4', timestamp: '2026-12-05T10:00:00Z', displayTime: 'Dec 5', type: 'expense', amount: 3000, category: 'Transport', account: 'HDFC Bank', notes: '', updatedAt: '2026-12-05' },
        { id: 'e5', timestamp: '2026-12-06T10:00:00Z', displayTime: 'Dec 6', type: 'expense', amount: 2000, category: 'Health', account: 'HDFC Bank', notes: '', updatedAt: '2026-12-06' },
        { id: 'e6', timestamp: '2026-12-07T10:00:00Z', displayTime: 'Dec 7', type: 'expense', amount: 1000, category: 'Shopping', account: 'HDFC Card', notes: '', updatedAt: '2026-12-07' },
        { id: 'e7', timestamp: '2026-12-08T10:00:00Z', displayTime: 'Dec 8', type: 'expense', amount: 500, category: 'Others', account: 'HDFC Bank', notes: '', updatedAt: '2026-12-08' },
      ],
      subscriptions: [
        { id: 's1', name: 'Netflix', category: 'OTT / Streaming', amount: 600, billingCycle: 'monthly', nextRenewalDate: '2026-12-28', status: 'active', updatedAt: '2026-12-01' },
      ],
      homeStaff: [
        { id: 'st1', name: 'Cook', role: 'Cook', monthlySalary: 4000, payDay: 5, active: true, payments: [], updatedAt: '2026-12-01' },
      ],
      wealthProfile: {
        householdName: 'Vignesh',
        members: [],
        expectedSipReturnPct: 12,
        sips: [],
        assets: [],
        insurances: [],
        liabilities: [
          { id: 'l1', name: 'Car Loan', outstandingPrincipal: 200000, monthlyEmi: 8000, interestRate: 9, owner: 'Vignesh', paymentAccount: 'HDFC Bank' },
        ],
        updatedAt: '2026-12-01',
      },
    };
    const fullReceipt = buildMonthlyReceiptData({
      profileName: 'Vignesh R',
      currency: 'INR',
      fin: fullFin,
      habits,
      tasks,
      travel: null,
      now: new Date(2026, 11, 20, 12, 0, 0),
    });
    expect(fullReceipt.totalIncome).toBe(80000);
    expect(fullReceipt.totalSpent).toBe(25500);
    expect(fullReceipt.netSaved).toBe(54500);
    expect(fullReceipt.savingsRatePct).toBe(68);
    expect(fullReceipt.cardDuesTotal).toBe(15000); // -5k opening + -5k Food + -4k Grocery + -1k Shopping
    expect(fullReceipt.monthlyEmiTotal).toBe(8000);
    expect(fullReceipt.subsMonthlyBurn).toBe(600);
    expect(fullReceipt.staffMonthlyPayroll).toBe(4000);
    expect(fullReceipt.fixedMonthlyTotal).toBe(12600);
    expect(fullReceipt.topCategories.length).toBe(6);
    expect(fullReceipt.topCategories[5].category).toBe('Other (2 more)');
    expect(listReceiptMonths(fullFin, new Date(2026, 11, 20))).toEqual(['2026-12']);
  });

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
