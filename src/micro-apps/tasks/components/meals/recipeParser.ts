import { loadOrbisAiConfig } from '../../../../core/orbis/geminiEngine';
import type {
  RecipeIngredient,
  RecipeItem,
  RecipeSourcePlatform,
  RecipeStepItem,
} from '../../types';
import { extractTimerMins, parseIngredientQtyToken } from './mealMeta';

export interface ParsedRecipeDraft {
  name: string;
  mealType: RecipeItem['mealType'];
  diet: RecipeItem['diet'];
  cuisine: string;
  prepMins: number;
  cookMins: number;
  servings: number;
  sourcePlatform: RecipeSourcePlatform;
  creatorHandle: string;
  link: string;
  ingredients: RecipeIngredient[];
  stepItems: RecipeStepItem[];
  vibeQtyCount: number;
  hasPrepAhead: boolean;
}

export function detectSourcePlatform(url: string): RecipeSourcePlatform {
  const lower = url.toLowerCase();
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) return 'instagram';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.startsWith('http')) return 'blog';
  return 'manual';
}

function detectDiet(text: string): RecipeItem['diet'] {
  const lower = text.toLowerCase();
  if (/\b(chicken|mutton|fish|prawn|shrimp|beef|pork|crab|squid|lamb|salmon|tuna)\b/.test(lower)) {
    return 'non-veg';
  }
  if (/\b(egg|eggs|omelette|anda|muttai)\b/.test(lower)) return 'egg';
  if (/\b(vegan|plant[- ]based|tofu)\b/.test(lower)) return 'vegan';
  return 'veg';
}

function detectMealType(text: string): RecipeItem['mealType'] {
  const lower = text.toLowerCase();
  if (/\b(breakfast|idli|dosa|pongal|upma|sevai|oats|poha|paratha|omelette|pancake)\b/.test(lower)) {
    return 'Breakfast';
  }
  if (/\b(dessert|cake|payasam|halwa|smoothie|shake|juice|coffee|tea|drink|lassi)\b/.test(lower)) {
    return 'Drink / Dessert';
  }
  if (/\b(snack|bonda|bajji|pakoda|chaat|fries|sandwich|cutlet|prawn fry)\b/.test(lower)) {
    return 'Snack';
  }
  if (/\b(sambar|rasam|kootu|poriyal|lunch|biryani|pulao|dal|thali)\b/.test(lower)) {
    return 'Lunch';
  }
  return 'Dinner';
}

function parseIngredientRawLine(line: string): RecipeIngredient {
  const clean = line.replace(/^[-*•\d.)]+\s*/, '').trim();
  // Format 1: "Paneer - 250g" or "Tomatoes : 3 nos"
  const dashSplit = clean.split(/\s*(?:[-–—:]|\|)\s*/);
  if (dashSplit.length >= 2 && dashSplit[0].length > 0) {
    const left = dashSplit[0].trim();
    const right = dashSplit.slice(1).join(' ').trim();
    const qtyLeft = parseIngredientQtyToken(left);
    const qtyRight = parseIngredientQtyToken(right);
    if (!qtyLeft.scalable && (qtyRight.scalable || right.length <= 20)) {
      return {
        name: left,
        qty: right,
        qtyValue: qtyRight.qtyValue,
        qtyUnit: qtyRight.qtyUnit,
        scalable: qtyRight.scalable,
      };
    }
  }
  // Format 2: "500g chicken" / "2 tbsp black pepper"
  const leadMatch = clean.match(
    /^((?:\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s*(?:kg|kgs|g|gm|gms|grm|grams?|L|ltr|litre|liter|ml|tbsp|tsp|cups?|nos|pcs?|pkts?|packets?|doz|pinch|cloves?|sprigs?|inch)?)\s+(?:of\s+)?(.+)$/i
  );
  if (leadMatch) {
    const qtyRaw = leadMatch[1].trim();
    const name = leadMatch[2].trim();
    const p = parseIngredientQtyToken(qtyRaw);
    return {
      name,
      qty: qtyRaw,
      qtyValue: p.qtyValue,
      qtyUnit: p.qtyUnit,
      scalable: p.scalable,
    };
  }
  // Format 3: "salt to taste" / "curry leaves"
  const isVibe = /\b(to\s*taste|as\s*needed|as\s*required|handful|little|konjam|pinch)\b/i.test(clean);
  if (isVibe) {
    const vibeMatch = clean.match(/\b(to\s*taste|as\s*needed|as\s*required|handful|a\s*little|little|konjam|pinch)\b/i);
    const qty = vibeMatch ? vibeMatch[0] : 'to taste';
    const name = clean.replace(qty, '').replace(/[,–—-]+$/g, '').trim() || clean;
    return { name, qty, scalable: false };
  }
  return { name: clean, qty: '', scalable: false };
}

/**
 * Instant, $0 local parser for pasted Reel/Short captions, WhatsApp forwards, or PDF text.
 */
export function parseRecipeTextLocally(rawText: string, sourceUrl = ''): ParsedRecipeDraft {
  const link = sourceUrl.trim() || rawText.match(/https?:\/\/[^\s]+/i)?.[0] || '';
  const platform = detectSourcePlatform(link);
  const handleMatch = rawText.match(/@[a-zA-Z0-9._]{2,30}/);
  const creatorHandle = handleMatch ? handleMatch[0] : '';

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^https?:\/\//i.test(l));

  let name = lines[0]?.replace(/[#*]/g, '').replace(/by\s+@\S+/i, '').trim().slice(0, 80) || 'Untitled Recipe';
  if (name.length < 3 && lines[1]) name = lines[1].slice(0, 80);

  let mode: 'auto' | 'ingredients' | 'steps' = 'auto';
  const ingLines: string[] = [];
  const stepLines: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^(serves|servings?|yield|prep(?:\s*time)?|cook(?:\s*time)?|total(?:\s*time)?)\s*[:=-]?\s*\d+/i.test(line)) {
      continue;
    }
    if (/^(ingredients|what you need|items)\s*:?$/i.test(line)) {
      mode = 'ingredients';
      continue;
    }
    if (/^(steps|method|instructions|directions|how to make|preparation|procedure)\s*:?$/i.test(line)) {
      mode = 'steps';
      continue;
    }
    if (mode === 'ingredients') {
      ingLines.push(line);
    } else if (mode === 'steps') {
      stepLines.push(line);
    } else {
      const looksStep =
        /^\d+[.):-]\s+/.test(line) && line.length > 28 ||
        /\b(roast|saut[eé]|simmer|boil|blend|grind|fry|heat|pressure cook|mix|toss|bake|whisk|temper|add\s+water)\b/i.test(line);
      if (looksStep) stepLines.push(line);
      else if (line.length <= 65 && !/[.!?]\s+[A-Z]/.test(line)) {
        // Split inline comma-separated caption ingredients cleanly
        if (line.includes(',') && line.split(',').length >= 3) {
          for (const part of line.split(',')) {
            if (part.trim()) ingLines.push(part.trim());
          }
        } else {
          ingLines.push(line);
        }
      } else {
        stepLines.push(line);
      }
    }
  }

  const ingredients = ingLines
    .map(parseIngredientRawLine)
    .filter((i) => i.name.length > 0 && !i.name.startsWith('#'))
    .slice(0, 40);

  const stepItems: RecipeStepItem[] = stepLines
    .map((l) => l.replace(/^\s*(?:\d+[.):-]|[-*•])\s*/, '').trim())
    .filter((l) => l.length > 3 && !l.startsWith('#'))
    .slice(0, 30)
    .map((text) => ({ text, timerMins: extractTimerMins(text) }));

  const totalStepMins = stepItems.reduce((s, st) => s + (st.timerMins || 0), 0);
  const prepMatch = rawText.match(/prep\s*(?:time)?\s*[:=-]?\s*(\d+)\s*(?:m|min)/i);
  const cookMatch = rawText.match(/cook\s*(?:time)?\s*[:=-]?\s*(\d+)\s*(?:m|min)/i);
  const servMatch = rawText.match(/(?:serves|servings?|yield)\s*[:=-]?\s*(\d+)/i);

  const vibeQtyCount = ingredients.filter((i) => i.scalable === false && i.qty.trim().length > 0).length;
  const fullText = `${name}\n${rawText}`;

  return {
    name,
    mealType: detectMealType(fullText),
    diet: detectDiet(fullText),
    cuisine: /\b(chettinad|sambar|rasam|dosa|idli|sevai|pongal|tamil)\b/i.test(fullText)
      ? 'South Indian'
      : /\b(paneer|butter masala|tikka|naan|dal makhani|punjabi)\b/i.test(fullText)
      ? 'North Indian'
      : 'Home Style',
    prepMins: prepMatch ? Number(prepMatch[1]) : 10,
    cookMins: cookMatch ? Number(cookMatch[1]) : Math.max(5, totalStepMins || 15),
    servings: servMatch ? Math.max(1, Number(servMatch[1])) : 2,
    sourcePlatform: platform,
    creatorHandle,
    link,
    ingredients,
    stepItems,
    vibeQtyCount,
    hasPrepAhead: /\b(overnight|soak|marinat|ferment)\b/i.test(fullText),
  };
}

/**
 * Extracts plain text locally from a recipe PDF using the already-bundled pdfjs-dist library.
 * Zero server uploads!
 */
export async function extractTextFromPdfFile(file: File): Promise<string> {
  const [pdfjs, workerMod] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const maxPages = Math.min(doc.numPages, 12);
  const pages: string[] = [];
  for (let i = 1; i <= maxPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item) => ('str' in item ? String(item.str) : ''))
      .join(' ')
      .replace(/\s{2,}/g, '\n');
    pages.push(lines.trim());
  }
  return pages.filter(Boolean).join('\n\n');
}

function buildGeminiRecipePrompt(rawText: string): string {
  return [
    'Extract ONE clean structured recipe as STRICT JSON (no markdown fences) with these exact keys:',
    '{"name":"","mealType":"Breakfast|Lunch|Dinner|Snack|Festive|Drink / Dessert","diet":"veg|non-veg|egg|vegan","cuisine":"","prepMins":10,"cookMins":20,"servings":2,"creatorHandle":"","ingredients":[{"name":"","qty":"","qtyValue":0,"qtyUnit":"","scalable":true}],"stepItems":[{"text":"","timerMins":0}]}',
    'Rules: Keep objective step wording (do not copy blog life stories). For vague quantities like "to taste" or "as needed", set scalable=false and qty="to taste". Include timerMins per step when duration is mentioned.',
    'INPUT:',
    rawText.slice(0, 12000),
  ].join('\n');
}

async function callGeminiJson(parts: Array<Record<string, unknown>>): Promise<Partial<ParsedRecipeDraft>> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('No Gemini API key configured. Add a free key in Profile → App Settings → ORBIS AI → Advanced, or use Parse Free.');
  }
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cfg.geminiModel || 'gemini-3.5-flash-lite'
  )}:generateContent`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    }),
  });
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(data.error?.message || `Gemini request failed (${res.status})`);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  return JSON.parse(text) as Partial<ParsedRecipeDraft>;
}

function hydrateGeminiDraft(
  parsed: Partial<ParsedRecipeDraft>,
  fallback: ParsedRecipeDraft
): ParsedRecipeDraft {
  const ingredients: RecipeIngredient[] = Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0
    ? parsed.ingredients.map((i) => ({
        name: String(i.name || '').trim(),
        qty: String(i.qty || '').trim(),
        qtyValue: typeof i.qtyValue === 'number' && i.qtyValue > 0 ? i.qtyValue : undefined,
        qtyUnit: i.qtyUnit || undefined,
        scalable: i.scalable !== false,
      })).filter((i) => i.name.length > 0)
    : fallback.ingredients;
  const stepItems: RecipeStepItem[] = Array.isArray(parsed.stepItems) && parsed.stepItems.length > 0
    ? parsed.stepItems.map((s) => ({
        text: String(s.text || '').trim(),
        timerMins: typeof s.timerMins === 'number' && s.timerMins > 0 ? s.timerMins : extractTimerMins(String(s.text || '')),
      })).filter((s) => s.text.length > 0)
    : fallback.stepItems;

  return {
    name: String(parsed.name || fallback.name).trim(),
    mealType: parsed.mealType || fallback.mealType,
    diet: parsed.diet || fallback.diet,
    cuisine: String(parsed.cuisine || fallback.cuisine).trim(),
    prepMins: Number(parsed.prepMins) || fallback.prepMins,
    cookMins: Number(parsed.cookMins) || fallback.cookMins,
    servings: Math.max(1, Number(parsed.servings) || fallback.servings),
    sourcePlatform: fallback.sourcePlatform,
    creatorHandle: String(parsed.creatorHandle || fallback.creatorHandle).trim(),
    link: fallback.link,
    ingredients,
    stepItems,
    vibeQtyCount: ingredients.filter((i) => i.scalable === false && i.qty.trim()).length,
    hasPrepAhead: /\b(overnight|soak|marinat|ferment)\b/i.test(stepItems.map((s) => s.text).join(' ')),
  };
}

export async function cleanRecipeWithGemini(
  rawText: string,
  sourceUrl = ''
): Promise<ParsedRecipeDraft> {
  const fallback = parseRecipeTextLocally(rawText, sourceUrl);
  const parsed = await callGeminiJson([{ text: buildGeminiRecipePrompt(rawText) }]);
  return hydrateGeminiDraft(parsed, fallback);
}

export async function extractRecipeFromImageWithGemini(
  dataUrl: string,
  sourceUrl = ''
): Promise<ParsedRecipeDraft> {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('Invalid image format.');
  const fallback = parseRecipeTextLocally('', sourceUrl);
  fallback.sourcePlatform = 'photo';
  const parsed = await callGeminiJson([
    { text: buildGeminiRecipePrompt('Transcribe this handwritten/printed recipe card or cooking screenshot accurately.') },
    { inlineData: { mimeType: match[1], data: match[2] } },
  ]);
  return hydrateGeminiDraft(parsed, fallback);
}
