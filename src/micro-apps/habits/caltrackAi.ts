import { loadOrbisAiConfig } from '../../core/orbis/geminiEngine';
import { recordGeminiUsage, type GeminiUsageMetaPayload } from '../../core/orbis/geminiUsage';
import { estimateMealOffline, inferMealSlotByHour } from './caltrackEngine';
import type { MealSlotDiet } from './types';

export interface AnalyzedMealDraft {
  title: string;
  meal: MealSlotDiet;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  note?: string;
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
    return {
      title: String(parsed.title || 'Logged Meal').slice(0, 80),
      meal: validMeal,
      kcal: Math.max(0, Math.round(Number(parsed.kcal) || 0)),
      proteinG: Math.max(0, Math.round(Number(parsed.proteinG) || 0)),
      carbsG: Math.max(0, Math.round(Number(parsed.carbsG) || 0)),
      fatG: Math.max(0, Math.round(Number(parsed.fatG) || 0)),
      fiberG: Math.max(0, Math.round(Number(parsed.fiberG) || 0)),
      sugarG: Math.max(0, Math.round(Number(parsed.sugarG) || 0)),
      sodiumMg: Math.max(0, Math.round(Number(parsed.sodiumMg) || 0)),
      note: typeof parsed.note === 'string' ? parsed.note.slice(0, 140) : undefined,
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
  'Analyze the meal (photo or text) and return ONLY valid JSON with these exact keys:',
  '{"title":"Concise dish name","meal":"Breakfast|Lunch|Dinner|Snack","kcal":480,"proteinG":32,"carbsG":52,"fatG":14,"fiberG":7,"sugarG":4,"sodiumMg":520,"note":"Brief portion & assumption note"}',
  'Recognize South Indian, North Indian, and global foods accurately. Keep numbers realistic.',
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
        ? `Estimate nutrition for this meal. Extra context: ${hint.trim()}`
        : 'Identify the foods and estimate total portion nutrition for this meal.',
    },
  ];

  const model = cfg.geminiModel || 'gemini-3.5-flash-lite';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: MEAL_SYSTEM }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 320,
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
  description: string
): Promise<AnalyzedMealDraft> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  const fallbackSlot = inferMealSlotByHour();

  if (!apiKey) {
    const est = estimateMealOffline(description);
    return {
      title: est.title,
      meal: fallbackSlot,
      kcal: est.kcal || 300,
      proteinG: est.proteinG,
      carbsG: est.carbsG,
      fatG: est.fatG,
      fiberG: est.fiberG,
      sugarG: est.sugarG,
      sodiumMg: est.sodiumMg,
      note: est.matched.length > 0
        ? `Offline estimate (${est.matched.join(', ')}). Connect Gemini for exact macros.`
        : 'Offline estimate — tweak macros freely or connect Gemini in Settings.',
      source: 'manual',
    };
  }

  const model = cfg.geminiModel || 'gemini-3.5-flash-lite';
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: MEAL_SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: `Estimate nutrition for: ${description.trim()}` }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 280,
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
  return { ...parsed, source: 'gemini_text' };
}

export async function askGeminiNutritionCoach(summary: string): Promise<string> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('Connect your Gemini API key in App Settings → ORBIS AI for personalized coaching.');
  }
  const model = cfg.geminiModel || 'gemini-3.5-flash-lite';
  const prompt = `Give 2 concise, encouraging, practical sentences suggesting the best next meal & hydration step based on today's nutrition:\n${summary}`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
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
