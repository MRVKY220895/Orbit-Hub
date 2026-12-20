import { describe, expect, it } from 'vitest';
import {
  buildAgentPlan,
  detectPlanIntent,
  formatPlanWalkthrough,
} from '../agentPlanner';
import {
  buildOfflineBudgetEnvelopes,
  buildOfflineChecklist,
  buildOfflineEvent,
  buildOfflineGroceryList,
  buildOfflineTrip,
  buildOfflineWorkoutPlan,
} from '../planTemplates';

const CORE_CFG = {
  provider: 'core' as const,
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
};

describe('ORBIS Agentic Multi-Tab Planner', () => {
  it('asks clarifying questions with clickable quick replies when trip details are missing', () => {
    const match = detectPlanIntent('Plan a trip to ooty');
    expect(match).not.toBeNull();
    expect(match?.domain).toBe('trip');
    expect(match?.destination).toBe('Ooty');
    expect(match?.missingPrompt).toMatch(/Ooty itinerary/i);
    expect(match?.quickReplies?.length).toBeGreaterThanOrEqual(3);

    // Every quick reply must parse cleanly as a complete plan intent with NO missingPrompt!
    for (const chip of match?.quickReplies || []) {
      const followUp = detectPlanIntent(chip);
      expect(followUp, `chip should parse: ${chip}`).not.toBeNull();
      expect(followUp?.missingPrompt, `chip should be complete: ${chip}`).toBeUndefined();
      expect(followUp?.days).toBeGreaterThanOrEqual(2);
    }
  });

  it('parses full trip details including "N days in Dest" phrasing', () => {
    const full = detectPlanIntent('Plan 3 day trip to Ooty from Chennai, 2 people, ₹15k');
    expect(full?.domain).toBe('trip');
    expect(full?.destination).toBe('Ooty');
    expect(full?.origin).toBe('Chennai');
    expect(full?.days).toBe(3);
    expect(full?.travelers).toBe(2);
    expect(full?.budget).toBe(15000);
    expect(full?.missingPrompt).toBeUndefined();

    const alt = detectPlanIntent('3 days in Coorg from Bangalore, 4 people, Rs 20k');
    expect(alt?.domain).toBe('trip');
    expect(alt?.destination).toBe('Coorg');
    expect(alt?.days).toBe(3);
    expect(alt?.travelers).toBe(4);
    expect(alt?.budget).toBe(20000);
  });

  it('builds rich Ooty itinerary with routes, visit timings, and opening/closing hours', async () => {
    const trip = buildOfflineTrip({
      destination: 'Ooty',
      origin: 'Chennai',
      days: 3,
      travelers: 2,
      budget: 15000,
      startDate: '2026-12-26',
    });
    expect(trip.title).toBe('3-Day Ooty Getaway');
    expect(trip.stops.length).toBeGreaterThanOrEqual(10);
    expect(trip.stops.some((s) => s.placeName.includes('Botanical Garden'))).toBe(true);
    expect(trip.stops.some((s) => s.notes?.includes('7:00 AM – 6:30 PM'))).toBe(true);
    expect(trip.stops.some((s) => Boolean(s.fromPlace) && (s.distanceFromPrevKm || 0) > 0)).toBe(true);
    expect(trip.stays.length).toBeGreaterThanOrEqual(1);
    expect(trip.transports.length).toBeGreaterThanOrEqual(1);
    expect(trip.checklist.length).toBeGreaterThanOrEqual(4);

    const draft = await buildAgentPlan(
      detectPlanIntent('Plan 3 day trip to Ooty from Chennai, 2 people, ₹15k')!,
      CORE_CFG,
      'HDFC'
    );
    expect(draft.targetAppId).toBe('travel');
    expect(draft.sourceEngine).toBe('core');
    const walkthrough = formatPlanWalkthrough(draft);
    expect(walkthrough).toContain('Day 1:');
    expect(walkthrough).toContain('Day 3:');
    expect(walkthrough).toContain('Botanical Garden');
    expect(walkthrough).toContain('Open 7:00 AM – 6:30 PM');
  });

  it('handles event, workout, budget (including 2-digit k), checklist, and grocery intents', () => {
    const evtAsk = detectPlanIntent('plan a birthday party');
    expect(evtAsk?.domain).toBe('event');
    expect(evtAsk?.missingPrompt).toBeDefined();
    for (const q of evtAsk?.quickReplies || []) {
      expect(detectPlanIntent(q)?.missingPrompt).toBeUndefined();
    }

    const wpAsk = detectPlanIntent('create a workout plan');
    expect(wpAsk?.domain).toBe('workout');
    expect(wpAsk?.missingPrompt).toBeDefined();
    for (const q of wpAsk?.quickReplies || []) {
      expect(detectPlanIntent(q)?.missingPrompt).toBeUndefined();
    }

    const budAsk = detectPlanIntent('build a monthly budget');
    expect(budAsk?.domain).toBe('budget');
    expect(budAsk?.missingPrompt).toBeDefined();
    const bud40k = detectPlanIntent('Create monthly budget for ₹40k');
    expect(bud40k?.income).toBe(40000);
    expect(bud40k?.missingPrompt).toBeUndefined();

    expect(detectPlanIntent('make an exam checklist')?.domain).toBe('checklist');
    expect(detectPlanIntent('create weekly grocery list for 4 people')?.people).toBe(4);

    expect(buildOfflineEvent({ title: 'Birthday', date: '2026-12-26', guests: 30, budget: 25000 }).vendors.length).toBe(3);
    expect(buildOfflineWorkoutPlan('Fat Loss', 4).exercises.length).toBeGreaterThanOrEqual(5);
    const envs = buildOfflineBudgetEnvelopes(50000, 'HDFC');
    expect(envs.reduce((acc, e) => acc + e.amount, 0)).toBe(50000);
    expect(buildOfflineChecklist('Exam Day', 'exam').items.length).toBeGreaterThanOrEqual(5);
    expect(buildOfflineGroceryList(4).length).toBeGreaterThanOrEqual(6);
  });
});
