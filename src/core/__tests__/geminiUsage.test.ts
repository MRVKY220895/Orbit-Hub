import { beforeEach, describe, expect, it } from 'vitest';
import {
  __resetGeminiUsageMemoryForTests,
  formatCompactTokens,
  getGeminiUsageState,
  recordGeminiUsage,
  resetGeminiUsageToday,
  setGeminiDailyBudget,
} from '../orbis/geminiUsage';

describe('Gemini AI Token Usage Tracker', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') localStorage.clear();
    __resetGeminiUsageMemoryForTests();
  });

  it('records real usageMetadata tokens and aggregates per feature bucket', () => {
    recordGeminiUsage({
      feature: 'orbis_chat',
      model: 'gemini-3.5-flash-lite',
      usageMetadata: { promptTokenCount: 420, candidatesTokenCount: 180, totalTokenCount: 600 },
    });
    recordGeminiUsage({
      feature: 'caltrack_scan',
      model: 'gemini-3.5-flash-lite',
      usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 240, totalTokenCount: 1440 },
    });
    const st = getGeminiUsageState();
    expect(st.todayTotalTokens).toBe(2040);
    expect(st.todayCalls).toBe(2);
    expect(st.byFeatureToday.orbis_chat?.totalTokens).toBe(600);
    expect(st.byFeatureToday.caltrack_scan?.calls).toBe(1);
    expect(st.recent[0].estimated).toBe(false);
  });

  it('falls back to char estimation when usageMetadata is missing and supports budget/reset', () => {
    recordGeminiUsage({
      feature: 'gemini_tts',
      model: 'gemini-3.8-flash-lite-tts',
      fallbackInputChars: 400,
      fallbackOutputChars: 120,
    });
    const st = getGeminiUsageState();
    expect(st.todayTotalTokens).toBe(130);
    expect(st.recent[0].estimated).toBe(true);

    setGeminiDailyBudget(500_000);
    expect(getGeminiUsageState().dailyBudgetTokens).toBe(500_000);

    resetGeminiUsageToday();
    expect(getGeminiUsageState().todayTotalTokens).toBe(0);
    expect(getGeminiUsageState().lifetimeTotalTokens).toBe(130);
    expect(formatCompactTokens(12_400)).toBe('12.4K');
    expect(formatCompactTokens(1_500_000)).toBe('1.5M');
  });
});
