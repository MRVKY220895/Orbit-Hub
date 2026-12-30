import { fetchWithTimeout } from '../../../../core/http';
import { recordGeminiUsage } from '../../../../core/orbis/geminiUsage';
import { loadOrbisAiConfig } from '../../../../core/orbis/geminiEngine';
import type { GroceryCategory, GroceryPantryItem } from '../../types';
import { canonicalIngredientKey } from '../meals/ingredientAliases';

export interface DetectedPantryItem {
  id: string;
  name: string;
  qty: string;
  category: GroceryCategory;
  matchedExistingId?: string;
  matchedExistingName?: string;
}

const VALID_CATEGORIES: GroceryCategory[] = [
  'Food',
  'Non Food',
  'Produce',
  'Dairy & Eggs',
  'Grains & Staples',
  'Spices & Oils',
  'Snacks & Drinks',
  'Cleaning & Home',
  'Personal Care',
  'Other',
];

function sanitizeCategory(raw: unknown): GroceryCategory {
  if (typeof raw !== 'string') return 'Produce';
  const hit = VALID_CATEGORIES.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
  if (hit) return hit;
  const low = raw.toLowerCase();
  if (/veg|fruit|green|herb|produce/.test(low)) return 'Produce';
  if (/milk|dairy|cheese|curd|yogurt|egg|butter/.test(low)) return 'Dairy & Eggs';
  if (/grain|rice|dal|flour|pasta|bread|cereal|oats/.test(low)) return 'Grains & Staples';
  if (/spice|oil|masala|condiment|sauce/.test(low)) return 'Spices & Oils';
  if (/snack|drink|juice|beverage|tea|coffee/.test(low)) return 'Snacks & Drinks';
  if (/clean|soap|detergent|home/.test(low)) return 'Cleaning & Home';
  return 'Food';
}

export async function scanPantryPhotoWithGemini(
  imageDataUrl: string,
  existingItems: GroceryPantryItem[]
): Promise<{ items: DetectedPantryItem[]; error?: string }> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    return {
      items: [],
      error: 'Gemini API key not configured. Add your BYOK key in Settings → ORBIS AI to scan fridge or shelf photos.',
    };
  }
  if (!navigator.onLine) {
    return {
      items: [],
      error: 'You are offline. Reconnect to scan pantry photos.',
    };
  }

  const m = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) {
    return { items: [], error: 'Invalid image data. Try selecting a JPEG/PNG/WebP photo.' };
  }
  const mimeType = m[1];
  const base64Data = m[2];
  const model = cfg.geminiModel || 'gemini-2.5-flash';

  const prompt = [
    'List the visible grocery, vegetable, fruit, dairy, bottle, jar, grain, or pantry food items in this photo.',
    'Reply STRICTLY with a valid JSON object matching this schema:',
    '{"items":[{"name":"Tomatoes","qty":"500 g","category":"Produce"}]}',
    `Allowed categories: ${VALID_CATEGORIES.join(', ')}.`,
    'Do not hallucinate hidden items. Keep names concise and common in English.',
  ].join('\n');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetchWithTimeout(endpoint, {
      method: 'POST',
      timeoutMs: 30_000,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        return { items: [], error: 'Gemini quota exceeded right now. Please try again later or add items manually.' };
      }
      return { items: [], error: `Gemini vision returned status ${res.status}.` };
    }

    const data = await res.json();
    recordGeminiUsage({
      feature: 'other',
      model,
      usageMetadata: data?.usageMetadata,
    });

    const rawText: string =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || '')
        .join('') || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { items: [], error: 'Could not read structured items from the photo. Try a clearer shot.' };
    }
    const parsed = JSON.parse(jsonMatch[0]) as { items?: Array<{ name?: string; qty?: string; category?: string }> };
    const list = Array.isArray(parsed.items) ? parsed.items : [];

    const items: DetectedPantryItem[] = list
      .filter((x) => typeof x?.name === 'string' && x.name.trim().length > 1)
      .slice(0, 40)
      .map((x, idx) => {
        const name = x.name!.trim();
        const key = canonicalIngredientKey(name);
        const match = existingItems.find((g) => canonicalIngredientKey(g.name) === key);
        return {
          id: `scan_${Date.now().toString(36)}_${idx}`,
          name: match ? match.name : name,
          qty: typeof x.qty === 'string' ? x.qty.trim() : '',
          category: sanitizeCategory(x.category),
          matchedExistingId: match?.id,
          matchedExistingName: match?.name,
        };
      });

    if (items.length === 0) {
      return { items: [], error: 'No clear grocery items detected. Try brighter lighting or a closer shot.' };
    }
    return { items };
  } catch {
    return { items: [], error: 'Network or parsing error scanning photo. Please try again.' };
  }
}
