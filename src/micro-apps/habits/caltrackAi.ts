import { fetchWithTimeout } from '../../core/http';
import { loadOrbisAiConfig } from '../../core/orbis/geminiEngine';
import { recordGeminiUsage, type GeminiUsageMetaPayload } from '../../core/orbis/geminiUsage';
import { calibrateMealOffline, estimateMealOffline, inferMealSlotByHour } from './caltrackEngine';
import type { MealSlotDiet } from './types';

export interface AnalyzedMealDraft {
  title: string;
  meal: MealSlotDiet;
  ingredientsText?: string;
  unitLabel?: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  note?: string;
  aiCalibrated?: boolean;
  breakdown?: Array<{ name: string; kcal: number; proteinG: number }>;
  source: 'gemini_photo' | 'gemini_text' | 'manual';
}

interface GeminiJsonResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
  usageMetadata?: GeminiUsageMetaPayload;
  error?: { message?: string };
}

function parseMealJson(raw: string, fallbackSlot: MealSlotDiet): Omit<AnalyzedMealDraft, 'source'> | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  const s = candidate.indexOf('{');
  const e = candidate.lastIndexOf('}');
  if (s === -1 || e <= s) return null;
  try {
    const parsed = JSON.parse(candidate.slice(s, e + 1)) as Record<string, unknown>;
    const validMeal =
      parsed.meal === 'Breakfast' || parsed.meal === 'Lunch' || parsed.meal === 'Dinner' || parsed.meal === 'Snack'
        ? parsed.meal
        : fallbackSlot;
    const rawBreakdown = Array.isArray(parsed.breakdown) ? parsed.breakdown : [];
    const breakdown = rawBreakdown
      .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
      .slice(0, 10)
      .map((x) => ({
        name: String(x.name || '').slice(0, 48),
        kcal: Math.max(0, Math.round(Number(x.kcal) || 0)),
        proteinG: Math.max(0, Math.round(Number(x.proteinG) || 0)),
      }))
      .filter((x) => x.name);
    return {
      title: String(parsed.title || 'Logged Meal').slice(0, 80),
      meal: validMeal,
      ingredientsText: typeof parsed.ingredientsText === 'string' ? parsed.ingredientsText.slice(0, 360) : undefined,
      unitLabel: typeof parsed.unitLabel === 'string' ? parsed.unitLabel.slice(0, 20) : undefined,
      kcal: Math.max(0, Math.round(Number(parsed.kcal) || 0)),
      proteinG: Math.max(0, Math.round(Number(parsed.proteinG) || 0)),
      carbsG: Math.max(0, Math.round(Number(parsed.carbsG) || 0)),
      fatG: Math.max(0, Math.round(Number(parsed.fatG) || 0)),
      fiberG: Math.max(0, Math.round(Number(parsed.fiberG) || 0)),
      sugarG: Math.max(0, Math.round(Number(parsed.sugarG) || 0)),
      sodiumMg: Math.max(0, Math.round(Number(parsed.sodiumMg) || 0)),
      note: typeof parsed.note === 'string' ? parsed.note.slice(0, 200) : undefined,
      breakdown: breakdown.length > 0 ? breakdown : undefined,
    };
  } catch {
    return null;
  }
}

function dataUrlToInlinePart(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

const MEAL_SYSTEM = [
  'You are an accurate clinical nutritionist & portion estimator.',
  'Analyze the meal (photo, name, and/or ingredients) and return ONLY valid JSON with these exact keys:',
  '{"title":"Concise dish name","meal":"Breakfast|Lunch|Dinner|Snack","unitLabel":"serving","ingredientsText":"comma-separated detected ingredients with quantities","kcal":480,"proteinG":32,"carbsG":52,"fatG":14,"fiberG":7,"sugarG":4,"sodiumMg":520,"note":"Brief portion & assumption note","breakdown":[{"name":"Item","kcal":240,"proteinG":16}]}',
  'Recognize South Indian, North Indian, and global foods accurately. Always include visible oil/ghee/chutney/accompaniments.',
].join('\n');

const CALIBRATE_SYSTEM = [
  'You are a clinical dietitian calibrating an existing nutrition estimate.',
  'Re-check the Recipe Name, Ingredients list, Photo (if attached), and Current Estimates.',
  'Audit every single ingredient (including cooking oil, ghee, coconut chutney, milk, sauces, portion sizes).',
  'Ensure kcal roughly aligns with 4*proteinG + 4*carbsG + 9*fatG (within ~10%).',
  'Return ONLY valid JSON with exact keys:',
  '{"title":"Dish name","meal":"Breakfast|Lunch|Dinner|Snack","unitLabel":"serving","ingredientsText":"clean comma-separated ingredients","kcal":380,"proteinG":12,"carbsG":62,"fatG":9,"fiberG":7,"sugarG":4,"sodiumMg":580,"note":"Concise delta note explaining what changed (e.g. +50 kcal, +4g fat for chutney & tempering oil)","breakdown":[{"name":"Item","kcal":180,"proteinG":6}]}',
].join('\n');

export async function analyzeMealPhotoWithGemini(
  dataUrl: string,
  hint = ''
): Promise<AnalyzedMealDraft> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('Add your Gemini API key in App Settings → ORBIS AI to enable Photo Vision scanning.');
  }
  const inline = dataUrlToInlinePart(dataUrl);
  if (!inline) {
    throw new Error('Invalid image format — try another JPEG, PNG, or WebP photo.');
  }

  const parts: Array<Record<string, unknown>> = [
    { inline_data: { mime_type: inline.mimeType, data: inline.data } },
    {
      text: hint.trim()
        ? `Estimate nutrition for 1 serving of this meal. Extra context/ingredients: ${hint.trim()}`
        : 'Identify the foods, list the detected ingredients, and estimate total portion nutrition for this meal.',
    },
  ];

  const model = cfg.geminiModel || 'gemini-3.5-flash-lite';
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      timeoutMs: 30_000,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: MEAL_SYSTEM }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 480,
        },
      }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as GeminiJsonResponse;
  if (!res.ok) {
    throw new Error(data.error?.message?.slice(0, 180) || `Gemini Vision returned HTTP ${res.status}`);
  }
  const text =
    data.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text || '')
      .join('')
      .trim() || '';

  recordGeminiUsage({
    feature: 'caltrack_scan',
    model,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: MEAL_SYSTEM.length + 1024,
    fallbackOutputChars: text.length,
  });

  const parsed = parseMealJson(text, inferMealSlotByHour());
  if (!parsed) throw new Error('Could not parse nutrition details from photo. Try adding a short hint.');
  return { ...parsed, source: 'gemini_photo' };
}

export async function analyzeMealTextWithGeminiOrOffline(
  description: string,
  preferredSlot?: MealSlotDiet
): Promise<AnalyzedMealDraft> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  const fallbackSlot = preferredSlot || inferMealSlotByHour();

  if (!apiKey) {
    const est = estimateMealOffline(description);
    return {
      title: est.title,
      meal: fallbackSlot,
      ingredientsText: description.trim(),
      kcal: est.kcal || 300,
      proteinG: est.proteinG,
      carbsG: est.carbsG,
      fatG: est.fatG,
      fiberG: est.fiberG,
      sugarG: est.sugarG,
      sodiumMg: est.sodiumMg,
      breakdown: est.breakdown,
      note: est.matched.length > 0
        ? `Offline estimate (${est.matched.join(', ')}). Connect Gemini for exact macros.`
        : 'Offline estimate — tweak macros freely or connect Gemini in Settings.',
      source: 'manual',
    };
  }

  const model = cfg.geminiModel || 'gemini-3.5-flash-lite';
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      timeoutMs: 30_000,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: MEAL_SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: `Estimate nutrition for: ${description.trim()}` }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 440,
        },
      }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as GeminiJsonResponse;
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
    feature: 'caltrack_text',
    model,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: MEAL_SYSTEM.length + description.length,
    fallbackOutputChars: text.length,
  });

  const parsed = parseMealJson(text, fallbackSlot);
  if (!parsed) throw new Error('Gemini returned an unexpected format. Try rephrasing the meal.');
  return { ...parsed, ingredientsText: parsed.ingredientsText || description.trim(), source: 'gemini_text' };
}

/**
 * Re-check & calibrate macros against recipe name, edited ingredients, photo & current values.
 * Falls back cleanly to enhanced offline ingredient calibration when Gemini key is absent.
 */
export async function calibrateMealWithGeminiOrOffline(opts: {
  title: string;
  ingredientsText: string;
  meal: MealSlotDiet;
  photoDataUrl?: string;
  current: { kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; sugarG?: number; sodiumMg?: number };
}): Promise<AnalyzedMealDraft> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();

  if (!apiKey) {
    const off = calibrateMealOffline({
      title: opts.title,
      ingredientsText: opts.ingredientsText,
      current: opts.current,
    });
    return {
      title: opts.title.trim() || 'Calibrated Meal',
      meal: opts.meal,
      ingredientsText: opts.ingredientsText.trim(),
      kcal: off.kcal,
      proteinG: off.proteinG,
      carbsG: off.carbsG,
      fatG: off.fatG,
      fiberG: off.fiberG,
      sugarG: off.sugarG,
      sodiumMg: off.sodiumMg,
      note: off.note,
      breakdown: off.breakdown,
      aiCalibrated: true,
      source: 'manual',
    };
  }

  const promptText = [
    `Recipe / Meal Name: ${opts.title.trim() || 'Unnamed dish'}`,
    `Ingredients & Prep Details: ${opts.ingredientsText.trim() || 'Not specified — estimate standard recipe'}`,
    `Current Estimate (per 1 serving): ${opts.current.kcal} kcal, ${opts.current.proteinG}g P, ${opts.current.carbsG}g C, ${opts.current.fatG}g F, ${opts.current.fiberG}g Fiber`,
    'Re-check each ingredient carefully, fix discrepancies, and explain the delta briefly in "note".',
  ].join('\n');

  const parts: Array<Record<string, unknown>> = [{ text: promptText }];
  const inline = opts.photoDataUrl ? dataUrlToInlinePart(opts.photoDataUrl) : null;
  if (inline) {
    parts.unshift({ inline_data: { mime_type: inline.mimeType, data: inline.data } });
  }

  const model = cfg.geminiModel || 'gemini-3.5-flash-lite';
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      timeoutMs: 30_000,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: CALIBRATE_SYSTEM }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 520,
        },
      }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as GeminiJsonResponse;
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
    feature: inline ? 'caltrack_scan' : 'caltrack_text',
    model,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: CALIBRATE_SYSTEM.length + promptText.length + (inline ? 1024 : 0),
    fallbackOutputChars: text.length,
  });

  const parsed = parseMealJson(text, opts.meal);
  if (!parsed) throw new Error('Could not parse calibration response. Try listing ingredients more clearly.');
  return {
    ...parsed,
    ingredientsText: parsed.ingredientsText || opts.ingredientsText.trim(),
    aiCalibrated: true,
    source: inline ? 'gemini_photo' : 'gemini_text',
  };
}

export async function askGeminiNutritionCoach(summary: string): Promise<string> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('Connect your Gemini API key in App Settings → ORBIS AI for personalized coaching.');
  }
  const model = cfg.geminiModel || 'gemini-3.5-flash-lite';
  const prompt = `Give 2 concise, encouraging, practical sentences suggesting the best next meal & hydration step based on today's nutrition:\n${summary}`;
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      timeoutMs: 30_000,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 160 },
      }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as GeminiJsonResponse;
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
    feature: 'caltrack_text',
    model,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: prompt.length,
    fallbackOutputChars: text.length,
  });
  return text || 'Keep prioritizing lean protein and water for the rest of the day!';
}
