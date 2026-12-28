export type GeminiFeatureId =
  | 'orbis_chat'
  | 'caltrack_scan'
  | 'caltrack_text'
  | 'bill_scan'
  | 'recipe_extract'
  | 'fitness_plan'
  | 'trip_plan'
  | 'gemini_tts'
  | 'other';

export interface GeminiUsageMetaPayload {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

export interface GeminiUsageEvent {
  id: string;
  ts: string; // ISO
  dateKey: string; // YYYY-MM-DD
  feature: GeminiFeatureId;
  model: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimated: boolean;
}

export interface GeminiUsageFeatureBucket {
  calls: number;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface GeminiUsageState {
  dailyBudgetTokens: number;
  todayDateKey: string;
  todayTotalTokens: number;
  todayCalls: number;
  lifetimeTotalTokens: number;
  lifetimeCalls: number;
  byFeatureToday: Partial<Record<GeminiFeatureId, GeminiUsageFeatureBucket>>;
  recent: GeminiUsageEvent[];
}

export const GEMINI_FEATURE_META: Record<
  GeminiFeatureId,
  { label: string; color: string }
> = {
  orbis_chat: { label: 'ORBIS Chat', color: '#10B981' },
  caltrack_scan: { label: 'Diet Photo Scan', color: '#38BDF8' },
  caltrack_text: { label: 'Diet Smart Log', color: '#22D3EE' },
  bill_scan: { label: 'Bill & Receipt Scan', color: '#34D399' },
  recipe_extract: { label: 'Recipe Extractor', color: '#F59E0B' },
  fitness_plan: { label: 'AI Fitness Plan', color: '#818CF8' },
  trip_plan: { label: 'AI Trip Planner', color: '#A855F7' },
  gemini_tts: { label: 'Gemini Voice TTS', color: '#F472B6' },
  other: { label: 'Other Gemini Call', color: '#94A3B8' },
};

const STORAGE_KEY = 'orbit_gemini_token_usage_v1';
const DEFAULT_BUDGET = 250_000;
const MAX_RECENT = 32;

function getTodayKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function estimateTokensFromChars(charCount: number): number {
  if (!Number.isFinite(charCount) || charCount <= 0) return 0;
  return Math.max(1, Math.ceil(charCount / 4));
}

export function formatCompactTokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}K`;
  return String(Math.round(n));
}

function createEmptyState(budget = DEFAULT_BUDGET, now = new Date()): GeminiUsageState {
  return {
    dailyBudgetTokens: budget,
    todayDateKey: getTodayKey(now),
    todayTotalTokens: 0,
    todayCalls: 0,
    lifetimeTotalTokens: 0,
    lifetimeCalls: 0,
    byFeatureToday: {},
    recent: [],
  };
}

let memoryState: GeminiUsageState | null = null;
const listeners = new Set<(state: GeminiUsageState) => void>();

function loadRawState(): GeminiUsageState {
  const today = getTodayKey();
  if (memoryState) {
    if (memoryState.todayDateKey !== today) {
      memoryState = {
        ...memoryState,
        todayDateKey: today,
        todayTotalTokens: 0,
        todayCalls: 0,
        byFeatureToday: {},
      };
    }
    return memoryState;
  }
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) {
      memoryState = createEmptyState();
      return memoryState;
    }
    const parsed = JSON.parse(raw) as Partial<GeminiUsageState>;
    const budget =
      typeof parsed.dailyBudgetTokens === 'number' && parsed.dailyBudgetTokens >= 10_000
        ? parsed.dailyBudgetTokens
        : DEFAULT_BUDGET;
    const isSameDay = parsed.todayDateKey === today;
    memoryState = {
      dailyBudgetTokens: budget,
      todayDateKey: today,
      todayTotalTokens: isSameDay ? Number(parsed.todayTotalTokens) || 0 : 0,
      todayCalls: isSameDay ? Number(parsed.todayCalls) || 0 : 0,
      lifetimeTotalTokens: Number(parsed.lifetimeTotalTokens) || 0,
      lifetimeCalls: Number(parsed.lifetimeCalls) || 0,
      byFeatureToday: isSameDay && parsed.byFeatureToday ? parsed.byFeatureToday : {},
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, MAX_RECENT) : [],
    };
    return memoryState;
  } catch {
    memoryState = createEmptyState();
    return memoryState;
  }
}

function persistAndEmit(next: GeminiUsageState): void {
  memoryState = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((cb) => {
    try {
      cb(next);
    } catch {
      // ignore subscriber error
    }
  });
}

export function getGeminiUsageState(): GeminiUsageState {
  return loadRawState();
}

export function subscribeGeminiUsage(cb: (state: GeminiUsageState) => void): () => void {
  listeners.add(cb);
  cb(loadRawState());
  return () => {
    listeners.delete(cb);
  };
}

export function setGeminiDailyBudget(tokens: number): void {
  const cur = loadRawState();
  const safe = Math.max(10_000, Math.min(10_000_000, Math.round(tokens)));
  persistAndEmit({ ...cur, dailyBudgetTokens: safe });
}

export function resetGeminiUsageToday(): void {
  const cur = loadRawState();
  const today = getTodayKey();
  persistAndEmit({
    ...cur,
    todayDateKey: today,
    todayTotalTokens: 0,
    todayCalls: 0,
    byFeatureToday: {},
    recent: cur.recent.filter((ev) => ev.dateKey !== today),
  });
}

export function recordGeminiUsage(opts: {
  feature: GeminiFeatureId;
  model: string;
  usageMetadata?: GeminiUsageMetaPayload;
  fallbackInputChars?: number;
  fallbackOutputChars?: number;
  now?: Date;
}): GeminiUsageEvent {
  const cur = loadRawState();
  const now = opts.now || new Date();
  const dateKey = getTodayKey(now);
  const meta = opts.usageMetadata;
  const hasReal =
    Boolean(meta) &&
    ((typeof meta?.promptTokenCount === 'number' && meta.promptTokenCount > 0) ||
      (typeof meta?.candidatesTokenCount === 'number' && meta.candidatesTokenCount > 0) ||
      (typeof meta?.totalTokenCount === 'number' && meta.totalTokenCount > 0));

  const promptTokens = hasReal
    ? Math.max(0, Math.round(meta?.promptTokenCount || 0))
    : estimateTokensFromChars(opts.fallbackInputChars || 160);
  const outputTokens = hasReal
    ? Math.max(0, Math.round(meta?.candidatesTokenCount || 0))
    : estimateTokensFromChars(opts.fallbackOutputChars || 80);
  const totalTokens = hasReal
    ? Math.max(promptTokens + outputTokens, Math.round(meta?.totalTokenCount || 0))
    : promptTokens + outputTokens;

  const ev: GeminiUsageEvent = {
    id: `gu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: now.toISOString(),
    dateKey,
    feature: opts.feature,
    model: opts.model || 'gemini-3.5-flash-lite',
    promptTokens,
    outputTokens,
    totalTokens,
    estimated: !hasReal,
  };

  const baseSameDay = cur.todayDateKey === dateKey;
  const prevByFeat = baseSameDay ? cur.byFeatureToday : {};
  const prevBucket = prevByFeat[opts.feature] || {
    calls: 0,
    promptTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  const next: GeminiUsageState = {
    ...cur,
    todayDateKey: dateKey,
    todayTotalTokens: (baseSameDay ? cur.todayTotalTokens : 0) + totalTokens,
    todayCalls: (baseSameDay ? cur.todayCalls : 0) + 1,
    lifetimeTotalTokens: cur.lifetimeTotalTokens + totalTokens,
    lifetimeCalls: cur.lifetimeCalls + 1,
    byFeatureToday: {
      ...prevByFeat,
      [opts.feature]: {
        calls: prevBucket.calls + 1,
        promptTokens: prevBucket.promptTokens + promptTokens,
        outputTokens: prevBucket.outputTokens + outputTokens,
        totalTokens: prevBucket.totalTokens + totalTokens,
      },
    },
    recent: [ev, ...cur.recent].slice(0, MAX_RECENT),
  };

  persistAndEmit(next);
  return ev;
}

export function __resetGeminiUsageMemoryForTests(): void {
  memoryState = null;
}
