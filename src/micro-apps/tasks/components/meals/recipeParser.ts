import { fetchWithTimeout } from '../../../../core/http';
import { loadOrbisAiConfig } from '../../../../core/orbis/geminiEngine';
import { recordGeminiUsage, type GeminiUsageMetaPayload } from '../../../../core/orbis/geminiUsage';
import type {
  RecipeIngredient,
  RecipeItem,
  RecipeSourcePlatform,
  RecipeStepItem,
} from '../../types';
import { extractTimerMins, parseIngredientQtyToken } from './mealMeta';

export interface ParsedRecipeDraft {
  name: string;
  summary?: string;
  servingNote?: string;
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

export const RECIPE_EXTRACTOR_SYSTEM_INSTRUCTION = `You are an expert culinary extractor. Your job is to convert raw video transcripts or text into a crystal-clear, cook-ready recipe.

Follow these strict rules:
1. Language & Translation: Output the entire recipe in clear, natural English. If the source mentions regional/local ingredient names (e.g., Tamil, Hindi), keep the English name first with the local name in parentheses, e.g., "Stone flower (Kalpasi)" or "Fennel seeds (Sombu)".
2. Exactness & No Hallucination: Extract every ingredient, quantity, cook time, and whistle/flame cue mentioned in the source. If a quantity isn't specified, write "to taste" or "as needed". Never invent ingredients.
3. Group Ingredients by Cooking Phase: Do NOT output one flat ingredient list. Group them logically based on how they are used (e.g., "For Boiling / Prep", "For the Ground Paste / Marinade", "For the Gravy / Tempering").
4. Ingredient Names & Inline Notes: Put the clean ingredient name in "name", the exact quantity in "quantity", and any substitute, optional tag, or prep note in "note".
5. Actionable, Numbered Steps: Write step-by-step instructions in chronological order. Give every step a concise 2–4 word action header in "title" (e.g., "Sauté the whole spices") and concise, punchy directions in "instruction" keeping critical cues (like 5 whistles, 6–8 minutes, 2–4 minutes, flame level) explicit. Set "timerMins" to an integer minute duration when a wait/cook time is mentioned, else 0.
6. Practical Tips: Include any pro-tips, serving suggestions, or consistency notes mentioned in the source directly inside the relevant step or in "serving_note" / "summary".
7. Zero Fluff: Omit channel intros, subscribe requests, ads, and conversational filler. Start immediately with the dish title and a 1-sentence summary.`;

const RECIPE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['title', 'summary', 'ingredient_groups', 'steps'],
  properties: {
    title: { type: 'STRING' },
    summary: { type: 'STRING' },
    mealType: {
      type: 'STRING',
      enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Festive', 'Drink / Dessert'],
    },
    diet: {
      type: 'STRING',
      enum: ['veg', 'non-veg', 'egg', 'vegan'],
    },
    cuisine: { type: 'STRING' },
    prepMins: { type: 'INTEGER' },
    cookMins: { type: 'INTEGER' },
    servings: { type: 'INTEGER' },
    creatorHandle: { type: 'STRING' },
    ingredient_groups: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['phase', 'items'],
        properties: {
          phase: { type: 'STRING' },
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['name', 'quantity'],
              properties: {
                name: { type: 'STRING' },
                quantity: { type: 'STRING' },
                note: { type: 'STRING' },
              },
            },
          },
        },
      },
    },
    steps: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['title', 'instruction'],
        properties: {
          title: { type: 'STRING' },
          instruction: { type: 'STRING' },
          timerMins: { type: 'INTEGER' },
        },
      },
    },
    serving_note: { type: 'STRING' },
  },
};

interface GeminiStructuredRecipe {
  title?: string;
  name?: string;
  summary?: string;
  serving_note?: string;
  mealType?: RecipeItem['mealType'];
  diet?: RecipeItem['diet'];
  cuisine?: string;
  prepMins?: number;
  cookMins?: number;
  servings?: number;
  creatorHandle?: string;
  ingredient_groups?: Array<{
    phase?: string;
    items?: Array<{ name?: string; quantity?: string; note?: string }>;
  }>;
  ingredients?: Array<{
    name?: string;
    qty?: string;
    qtyValue?: number;
    qtyUnit?: RecipeIngredient['qtyUnit'];
    scalable?: boolean;
    group?: string;
    note?: string;
  }>;
  steps?: Array<{ title?: string; instruction?: string; timerMins?: number }>;
  stepItems?: Array<{ title?: string; text?: string; timerMins?: number }>;
}

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '0.5',
  '¼': '0.25',
  '¾': '0.75',
  '⅓': '0.33',
  '⅔': '0.67',
  '⅛': '0.125',
};

export function normalizeUnicodeFractions(raw: string): string {
  let out = raw.trim();
  // Convert mixed numbers like "1½" -> "1.5"
  out = out.replace(/(\d)\s*([½¼¾⅓⅔⅛])/g, (_m, whole: string, frac: string) => {
    const num = Number(whole) + Number(UNICODE_FRACTIONS[frac] || 0);
    return String(Math.round(num * 100) / 100);
  });
  for (const [sym, dec] of Object.entries(UNICODE_FRACTIONS)) {
    out = out.replaceAll(sym, dec);
  }
  return out;
}

export function isYouTubeUrl(url: string): boolean {
  return /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)[\w-]+/i.test(
    url.trim()
  );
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

function buildGeminiRecipePrompt(rawText: string, sourceUrl = ''): string {
  const parts: string[] = [];
  if (sourceUrl.trim()) {
    parts.push(`Source URL: ${sourceUrl.trim()}`);
  }
  if (rawText.trim()) {
    parts.push('Convert the following recipe transcript/text into the structured JSON schema:');
    parts.push(rawText.slice(0, 14000));
  } else if (isYouTubeUrl(sourceUrl)) {
    parts.push(
      'Watch/read this YouTube cooking video completely and extract the full, phase-grouped, cook-ready recipe into the structured JSON schema.'
    );
  } else {
    parts.push('Transcribe this recipe image accurately into the structured JSON schema.');
  }
  return parts.join('\n');
}

async function callGeminiJson(parts: Array<Record<string, unknown>>): Promise<GeminiStructuredRecipe> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('No Gemini API key configured. Add a free key in Profile → App Settings → ORBIS AI → Advanced, or use Parse Free.');
  }
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cfg.geminiModel || 'gemini-3.5-flash-lite'
  )}:generateContent`;
  const res = await fetchWithTimeout(endpoint, {
    method: 'POST',
    timeoutMs: 30_000,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: RECIPE_EXTRACTOR_SYSTEM_INSTRUCTION }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: RECIPE_RESPONSE_SCHEMA,
        temperature: 0.1,
      },
    }),
  });
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: GeminiUsageMetaPayload;
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(data.error?.message || `Gemini request failed (${res.status})`);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  recordGeminiUsage({
    feature: 'recipe_extract',
    model: cfg.geminiModel || 'gemini-3.5-flash-lite',
    usageMetadata: data.usageMetadata,
    fallbackInputChars: RECIPE_EXTRACTOR_SYSTEM_INSTRUCTION.length + JSON.stringify(parts).length,
    fallbackOutputChars: text.length,
  });
  return JSON.parse(text) as GeminiStructuredRecipe;
}

export function hydrateGeminiDraft(
  parsed: GeminiStructuredRecipe,
  fallback: ParsedRecipeDraft
): ParsedRecipeDraft {
  const ingredients: RecipeIngredient[] = [];
  if (Array.isArray(parsed.ingredient_groups) && parsed.ingredient_groups.length > 0) {
    for (const grp of parsed.ingredient_groups) {
      const phase = String(grp.phase || '').trim() || undefined;
      for (const item of grp.items || []) {
        const name = String(item.name || '').trim();
        if (!name) continue;
        const qtyDisplay = String(item.quantity || '').trim();
        const note = String(item.note || '').trim() || undefined;
        const parsedQty = parseIngredientQtyToken(normalizeUnicodeFractions(qtyDisplay));
        const isVibe = /\b(to\s*taste|as\s*needed|as\s*required|optional|pinch|handful)\b/i.test(qtyDisplay);
        ingredients.push({
          name,
          qty: qtyDisplay,
          qtyValue: !isVibe && parsedQty.scalable ? parsedQty.qtyValue : undefined,
          qtyUnit: !isVibe && parsedQty.scalable ? parsedQty.qtyUnit : undefined,
          scalable: !isVibe && parsedQty.scalable,
          group: phase,
          note,
        });
      }
    }
  } else if (Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0) {
    for (const i of parsed.ingredients) {
      const name = String(i.name || '').trim();
      if (!name) continue;
      ingredients.push({
        name,
        qty: String(i.qty || '').trim(),
        qtyValue: typeof i.qtyValue === 'number' && i.qtyValue > 0 ? i.qtyValue : undefined,
        qtyUnit: i.qtyUnit || undefined,
        scalable: i.scalable !== false,
        group: i.group ? String(i.group).trim() : undefined,
        note: i.note ? String(i.note).trim() : undefined,
      });
    }
  }

  const finalIngredients = ingredients.length > 0 ? ingredients : fallback.ingredients;

  let stepItems: RecipeStepItem[] = [];
  if (Array.isArray(parsed.steps) && parsed.steps.length > 0) {
    stepItems = parsed.steps
      .map((s) => {
        const text = String(s.instruction || '').trim();
        const title = String(s.title || '').trim() || undefined;
        return {
          title,
          text,
          timerMins:
            typeof s.timerMins === 'number' && s.timerMins > 0
              ? s.timerMins
              : extractTimerMins(text),
        };
      })
      .filter((s) => s.text.length > 0);
  } else if (Array.isArray(parsed.stepItems) && parsed.stepItems.length > 0) {
    stepItems = parsed.stepItems
      .map((s) => {
        const text = String(s.text || '').trim();
        return {
          title: s.title ? String(s.title).trim() : undefined,
          text,
          timerMins:
            typeof s.timerMins === 'number' && s.timerMins > 0
              ? s.timerMins
              : extractTimerMins(text),
        };
      })
      .filter((s) => s.text.length > 0);
  }
  const finalSteps = stepItems.length > 0 ? stepItems : fallback.stepItems;

  const combinedText = `${parsed.title || ''} ${parsed.summary || ''} ${finalSteps.map((s) => s.text).join(' ')}`;
  const detectedTotalCook = finalSteps.reduce((sum, s) => sum + (s.timerMins || 0), 0);

  return {
    name: String(parsed.title || parsed.name || fallback.name).trim(),
    summary: parsed.summary ? String(parsed.summary).trim() : undefined,
    servingNote: parsed.serving_note ? String(parsed.serving_note).trim() : undefined,
    mealType: parsed.mealType || detectMealType(combinedText) || fallback.mealType,
    diet: parsed.diet || detectDiet(combinedText) || fallback.diet,
    cuisine: String(parsed.cuisine || fallback.cuisine).trim(),
    prepMins: Number(parsed.prepMins) || fallback.prepMins,
    cookMins: Number(parsed.cookMins) || Math.max(fallback.cookMins, detectedTotalCook || 0),
    servings: Math.max(1, Number(parsed.servings) || fallback.servings),
    sourcePlatform: fallback.sourcePlatform,
    creatorHandle: String(parsed.creatorHandle || fallback.creatorHandle).trim(),
    link: fallback.link,
    ingredients: finalIngredients,
    stepItems: finalSteps,
    vibeQtyCount: finalIngredients.filter((i) => i.scalable === false && i.qty.trim()).length,
    hasPrepAhead: /\b(overnight|soak|marinat|ferment)\b/i.test(combinedText),
  };
}

export async function cleanRecipeWithGemini(
  rawText: string,
  sourceUrl = ''
): Promise<ParsedRecipeDraft> {
  const cleanUrl = sourceUrl.trim() || rawText.match(/https?:\/\/[^\s]+/i)?.[0] || '';
  const fallback = parseRecipeTextLocally(rawText, cleanUrl);
  const promptText = buildGeminiRecipePrompt(rawText, cleanUrl);

  // When a public YouTube URL is pasted, pass it natively to Gemini as fileData!
  if (isYouTubeUrl(cleanUrl)) {
    try {
      const parsed = await callGeminiJson([
        { fileData: { fileUri: cleanUrl, mimeType: 'video/mp4' } },
        { text: promptText },
      ]);
      return hydrateGeminiDraft(parsed, fallback);
    } catch (ytErr) {
      if (!rawText.trim()) {
        throw ytErr;
      }
      // Graceful fallback to pasted transcript/caption if YouTube URI is blocked/private
    }
  }

  if (!rawText.trim()) {
    throw new Error('Paste a caption/transcript or a public YouTube video URL.');
  }
  const parsed = await callGeminiJson([{ text: promptText }]);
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
    { text: buildGeminiRecipePrompt('', sourceUrl) },
    { inlineData: { mimeType: match[1], data: match[2] } },
  ]);
  return hydrateGeminiDraft(parsed, fallback);
}
