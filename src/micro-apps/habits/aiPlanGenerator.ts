import { fetchWithTimeout } from '../../core/http';
import { loadOrbisAiConfig } from '../../core/orbis/geminiEngine';
import { recordGeminiUsage, type GeminiUsageMetaPayload } from '../../core/orbis/geminiUsage';
import {
  generateLocalNeuralCompletion,
  isNeuralReady,
} from '../../core/orbis/neuralEngine';
import {
  buildSuggestedSchedule,
  deviseFitnessPlan,
  type DevisePlanInput,
  type DevisedPlanResult,
} from './goalPlanEngine';
import type { FitnessPlanTargets, WeekdayShort } from './types';

export type PlanAiEngine = 'formula' | 'gemini' | 'local';

interface AiPlanJson {
  weeklyWorkouts?: number;
  weeklyRunKm?: number;
  monthlyRunKm?: number;
  weeklyActiveMin?: number;
  weeklyVolumeKg?: number;
  dailySteps?: number;
  dailyCaloriesKcal?: number;
  dailyProteinG?: number;
  dailyWaterL?: number;
  weeklyKgDelta?: number;
  targetDate?: string;
  splitBlueprint?: string;
  notes?: string;
  rationale?: string;
  suggestedSchedule?: Partial<Record<WeekdayShort, string>>;
}

const WEEKDAYS: WeekdayShort[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function extractJsonObject(raw: string): AiPlanJson | null {
  const trimmed = (raw || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as AiPlanJson;
  } catch {
    return null;
  }
}

/**
 * Validates and clamps any AI-returned JSON plan safely against physiological floors
 * and the user's actual workout plan IDs so bad LLM output can never corrupt state.
 */
export function mergeAndValidateAiPlan(
  rawText: string,
  input: DevisePlanInput,
  providerLabel: string
): DevisedPlanResult {
  const baseline = deviseFitnessPlan(input);
  const parsed = extractJsonObject(rawText);
  if (!parsed) {
    throw new Error(`${providerLabel} did not return a valid plan format. Try again or use Smart Formula.`);
  }

  const safeFloor = input.sex === 'female' ? 1250 : 1500;
  const weeklyWorkouts = Math.round(clampNum(parsed.weeklyWorkouts, 1, 7, baseline.plan.weeklyWorkouts));
  const weeklyRunKm = Math.round(clampNum(parsed.weeklyRunKm, 0, 120, baseline.plan.weeklyRunKm) * 10) / 10;
  const monthlyRunKm = Math.round(clampNum(parsed.monthlyRunKm, 0, 500, Math.round(weeklyRunKm * 4.3)));
  const weeklyActiveMin = Math.round(clampNum(parsed.weeklyActiveMin, 30, 900, baseline.plan.weeklyActiveMin));
  const weeklyVolumeKg = Math.round(clampNum(parsed.weeklyVolumeKg, 0, 150000, baseline.plan.weeklyVolumeKg));
  const dailySteps = Math.round(clampNum(parsed.dailySteps, 1000, 35000, baseline.plan.dailySteps));
  const dailyCaloriesKcal = Math.round(
    clampNum(parsed.dailyCaloriesKcal, safeFloor, 5500, baseline.plan.dailyCaloriesKcal || 2000) / 10
  ) * 10;
  const dailyProteinG = Math.round(clampNum(parsed.dailyProteinG, 40, 350, baseline.plan.dailyProteinG || 120));
  const dailyWaterL = Math.round(clampNum(parsed.dailyWaterL, 1.0, 8.0, baseline.plan.dailyWaterL || 3.0) * 10) / 10;
  const weeklyKgDelta = Math.round(clampNum(parsed.weeklyKgDelta, -0.95, 0.6, baseline.plan.weeklyKgDelta || 0) * 100) / 100;

  const validDate =
    typeof parsed.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.targetDate.trim())
      ? parsed.targetDate.trim()
      : baseline.plan.targetDate;

  const validPlanIds = new Set(input.availablePlans.map((p) => p.id));
  let suggestedSchedule: Partial<Record<WeekdayShort, string>> = buildSuggestedSchedule(
    input.availablePlans,
    weeklyWorkouts
  );
  if (parsed.suggestedSchedule && typeof parsed.suggestedSchedule === 'object') {
    const cleanSched: Partial<Record<WeekdayShort, string>> = {};
    let accepted = 0;
    for (const day of WEEKDAYS) {
      const v = parsed.suggestedSchedule[day];
      if (v === 'rest' || (typeof v === 'string' && validPlanIds.has(v))) {
        cleanSched[day] = v;
        accepted += 1;
      }
    }
    if (accepted >= 5) suggestedSchedule = { ...suggestedSchedule, ...cleanSched };
  }

  const plan: FitnessPlanTargets = {
    ...baseline.plan,
    targetDate: validDate,
    weeklyWorkouts,
    weeklyRunKm,
    monthlyRunKm,
    weeklyActiveMin,
    weeklyVolumeKg,
    dailySteps,
    dailyCaloriesKcal,
    dailyProteinG,
    dailyWaterL,
    weeklyKgDelta,
    splitBlueprint:
      typeof parsed.splitBlueprint === 'string' && parsed.splitBlueprint.trim()
        ? parsed.splitBlueprint.trim().slice(0, 80)
        : baseline.plan.splitBlueprint,
    suggestedSchedule,
    notes:
      typeof parsed.notes === 'string' && parsed.notes.trim()
        ? parsed.notes.trim().slice(0, 320)
        : baseline.plan.notes,
    customized: false,
    updatedAt: new Date().toISOString(),
  };

  const rationale =
    typeof parsed.rationale === 'string' && parsed.rationale.trim()
      ? `${providerLabel}: ${parsed.rationale.trim().slice(0, 220)}`
      : `${providerLabel} tailored your plan around est. TDEE ${baseline.estimatedTdee.toLocaleString()} kcal/day.`;

  return {
    plan,
    estimatedTdee: baseline.estimatedTdee,
    rationale,
    warning: baseline.warning,
  };
}

function buildPlanPrompts(input: DevisePlanInput, userConstraints: string): {
  systemPrompt: string;
  userPrompt: string;
} {
  const splitList = input.availablePlans
    .map((p) => `${p.id}: "${p.name}"`)
    .join(', ');
  const baseline = deviseFitnessPlan(input);

  const systemPrompt = [
    'You are an evidence-based strength & conditioning coach inside Orbit Hub.',
    'Return ONLY valid minified JSON with these exact keys (no markdown prose):',
    '{"weeklyWorkouts":4,"weeklyRunKm":15,"monthlyRunKm":64,"weeklyActiveMin":200,"weeklyVolumeKg":14000,"dailySteps":9500,"dailyCaloriesKcal":2050,"dailyProteinG":150,"dailyWaterL":3.2,"weeklyKgDelta":-0.4,"targetDate":"YYYY-MM-DD","splitBlueprint":"short summary","notes":"practical coaching tips respecting user constraints","rationale":"1 concise sentence explaining why","suggestedSchedule":{"Mon":"planId_or_rest","Tue":"...","Wed":"...","Thu":"...","Fri":"...","Sat":"...","Sun":"rest"}}',
    'Rules: Respect safe calorie minimums (1250 female, 1500 male) and realistic weekly weight change (-0.9 to +0.55 kg/wk). Use ONLY the exact split IDs listed or "rest".',
  ].join('\n');

  const userPrompt = [
    `Goal: ${input.goalType}`,
    `Current weight: ${input.currentWeightKg ?? 'unspecified'} kg | Goal weight: ${input.goalWeightKg ?? 'maintain'} kg`,
    `Height: ${input.heightCm ?? 172} cm | Age: ${input.age ?? 28} | Sex: ${input.sex ?? 'male'} | Activity: ${input.activityLevel ?? 'moderate'}`,
    `Preferred target date: ${input.targetDate || baseline.plan.targetDate}`,
    `Baseline TDEE: ${baseline.estimatedTdee} kcal/day`,
    `Recent weekly volume baseline: ${input.recentAvgWeeklyVolumeKg || 0} kg`,
    `Available workout split IDs: ${splitList || 'none'}`,
    userConstraints.trim()
      ? `User preferences / constraints: ${userConstraints.trim()}`
      : 'User preferences / constraints: Balanced sustainable schedule.',
  ].join('\n');

  return { systemPrompt, userPrompt };
}

export async function generateGeminiFitnessPlan(
  input: DevisePlanInput,
  userConstraints: string
): Promise<DevisedPlanResult> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('No Gemini API key found. Add your key in App Settings → ORBIS AI first.');
  }

  const { systemPrompt, userPrompt } = buildPlanPrompts(input, userConstraints);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cfg.geminiModel
  )}:generateContent`;

  const isGemini3 = /^gemini-3/i.test(cfg.geminiModel);
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: 700,
    responseMimeType: 'application/json',
  };
  if (!isGemini3) generationConfig.temperature = 0.4;

  const res = await fetchWithTimeout(endpoint, {
    method: 'POST',
    timeoutMs: 25_000,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    usageMetadata?: GeminiUsageMetaPayload;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message?.slice(0, 180) || `Gemini returned HTTP ${res.status}`);
  }
  const text =
    data.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text || '')
      .join('')
      .trim() || '';
  recordGeminiUsage({
    feature: 'fitness_plan',
    model: cfg.geminiModel,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: systemPrompt.length + userPrompt.length,
    fallbackOutputChars: text.length,
  });

  return mergeAndValidateAiPlan(text, input, `Gemini (${cfg.geminiModel})`);
}

export async function generateLocalAiFitnessPlan(
  input: DevisePlanInput,
  userConstraints: string
): Promise<DevisedPlanResult> {
  if (!isNeuralReady()) {
    throw new Error('Local AI model is not loaded yet. Tap "Load Local Model" below first.');
  }
  const { systemPrompt, userPrompt } = buildPlanPrompts(input, userConstraints);
  const raw = await generateLocalNeuralCompletion(systemPrompt, userPrompt, 480);
  return mergeAndValidateAiPlan(raw, input, 'Local AI (On-Device)');
}
