import { fetchWithTimeout } from '../../core/http';
import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import { getCurrencySymbol } from '../../core/currency';
import { loadOrbisAiConfig } from '../../core/orbis/geminiEngine';
import { recordGeminiUsage } from '../../core/orbis/geminiUsage';
import {
  formatQuantifiedQty,
  normalizeGroceryKey,
  parseQuantifiedQty,
} from '../tasks/components/homeshop/groceryMaster';
import type { GroceryCategory, GroceryPantryItem, TasksDatabase } from '../tasks/types';
import type { LineItemQtyUnit, TransactionLineItem } from './types';

export const BILL_QTY_UNITS: Array<{ value: LineItemQtyUnit; label: string }> = [
  { value: '', label: 'Unit' },
  { value: 'kg', label: 'kg' },
  { value: 'g', label: 'g' },
  { value: 'L', label: 'L' },
  { value: 'ml', label: 'ml' },
  { value: 'nos', label: 'nos' },
  { value: 'pkt', label: 'pkt' },
  { value: 'doz', label: 'doz' },
  { value: 'btl', label: 'btl' },
  { value: 'box', label: 'box' },
  { value: 'bag', label: 'bag' },
];

const GROCERY_CATEGORY_SET = new Set<string>([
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
]);

export function makeLineItemId(): string {
  return `li_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function computeItemsTotal(items: TransactionLineItem[]): number {
  const sum = items.reduce((acc, it) => acc + (Number.isFinite(it.price) && it.price > 0 ? it.price : 0), 0);
  return Math.round(sum * 100) / 100;
}

export function isGroceryLikeCategory(category = '', subCategory = ''): boolean {
  const hay = `${category} ${subCategory}`.toLowerCase();
  return /grocer|veg|vegetable|fruit|food|milk|dairy|meat|chicken|fish|non[\s-]?veg|pantry|provision|supermarket|rice|kirana|ration|home|clean|snack|drink|medicine|pharmacy/.test(
    hay
  );
}

export function guessGroceryCategoryFromName(name: string, fallback: GroceryCategory = 'Food'): GroceryCategory {
  const n = name.toLowerCase();
  if (/tomato|onion|potato|carrot|beans|chilli|coriander|mint|spinach|palak|drumstick|brinjal|okra|bhindi|lady.?finger|cabbage|cauliflower|garlic|ginger|lemon|banana|apple|orange|mango|grape|veg|fruit|greens|keerai|coconut|mushroom|beetroot|radish|cucumber|capsicum/.test(n)) {
    return 'Produce';
  }
  if (/milk|curd|yogurt|paneer|cheese|butter|ghee|egg|cream/.test(n)) {
    return 'Dairy & Eggs';
  }
  if (/rice|wheat|atta|maida|rava|sooji|dal|lentil|poha|oats|idli|dosa|millet|ragi|sugar|salt|flour|channa|rajma/.test(n)) {
    return 'Grains & Staples';
  }
  if (/oil|pepper|cumin|jeera|turmeric|mustard|masala|spice|cardamom|cinnamon|clove|fennel|hing|tamarind/.test(n)) {
    return 'Spices & Oils';
  }
  if (/biscuit|chips|snack|tea|coffee|juice|soda|drink|chocolate|cookie|noodle|maggi|bread|cake|bun/.test(n)) {
    return 'Snacks & Drinks';
  }
  if (/soap|detergent|shampoo|brush|paste|toothpaste|tissue|napkin|sanitizer|lotion|cream|perfume|razor/.test(n)) {
    return 'Personal Care';
  }
  if (/dish|wash|clean|harpic|lizol|phenyl|broom|mop|bag|garbage|foil|sponge|scrubber|liquid|bleach/.test(n)) {
    return 'Cleaning & Home';
  }
  return fallback;
}

export function formatBillItemQty(item: Pick<TransactionLineItem, 'qty' | 'qtyValue' | 'qtyUnit'>): string {
  return formatQuantifiedQty(item.qtyValue, item.qtyUnit, item.qty || '');
}

/** Crisp human-readable breakdown line stored in Transaction notes / ledger search / CSV export */
export function formatItemsSummaryLine(items: TransactionLineItem[], maxPreview = 4): string {
  const valid = items.filter((it) => it.name.trim() && it.price >= 0);
  if (valid.length === 0) return '';
  const sym = getCurrencySymbol();
  const parts = valid.slice(0, maxPreview).map((it) => {
    const q = formatBillItemQty(it);
    const priceStr = `${sym}${Number.isInteger(it.price) ? it.price : it.price.toFixed(2)}`;
    return q ? `${it.name.trim()} ${q} ${priceStr}` : `${it.name.trim()} ${priceStr}`;
  });
  const extra = valid.length - parts.length;
  return extra > 0 ? `${parts.join(', ')} (+${extra} more)` : parts.join(', ');
}

/** Full searchable text across all itemized rows (used by Ledger search) */
export function buildItemsSearchBlob(items?: TransactionLineItem[]): string {
  if (!items?.length) return '';
  return items
    .map((it) => `${it.name} ${formatBillItemQty(it)} ${it.price} ${it.groceryCategory || ''}`)
    .join(' ')
    .toLowerCase();
}

/**
 * Offline smart text parser for pasted WhatsApp/SMS/typed bills.
 * Supports lines like:
 *   "Tomato 1kg 60"
 *   "Onion - 2 kg - ₹90"
 *   "Carrot 500g = Rs. 45"
 *   "Coriander ₹20"
 */
export function parsePlainTextBillRows(rawText: string): TransactionLineItem[] {
  const lines = rawText
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2 && !/^(total|sub\s*total|grand\s*total|gst|tax|round\s*off|thank)/i.test(l));

  const out: TransactionLineItem[] = [];
  for (const raw of lines) {
    // Strip leading bullets or row numbers ("1. ", "• ", "- ")
    const line = raw.replace(/^(?:\d+[.)]\s*|[-•*]\s*)/, '').trim();
    if (!line) continue;

    // Extract trailing price ("₹90", "Rs. 45.50", "= 120", "- 60", or trailing number)
    const priceMatch = line.match(
      /(?:[-–—:=]\s*|(?:₹|rs\.?|inr)\s*|\s+)([0-9]+(?:\.[0-9]{1,2})?)\s*$/i
    );
    const price = priceMatch ? Math.round(parseFloat(priceMatch[1]) * 100) / 100 : 0;
    const beforePrice = priceMatch
      ? line.slice(0, priceMatch.index).replace(/[-–—:=,\s]+$/, '').trim()
      : line;
    const cleanBefore = beforePrice.replace(/(?:₹|rs\.?|inr)\s*$/i, '').trim();

    // Extract optional trailing quantity token ("1kg", "500 g", "2 pkt", "1/2 kg", "3 nos")
    let qtyRaw = '';
    let name = cleanBefore;
    const qtyMatch = cleanBefore.match(
      /(?:[-–—,(]\s*|\s+)(\d+(?:\.\d+|\/\d+)?\s*(?:kgs?|kilos?|gms?|grms?|grams?|g|ltrs?|litres?|liters?|lt|l|mls?|ml|nos?|pcs?|pieces?|pkts?|packs?|packets?|doz(?:en)?s?|btls?|bottles?|boxes?|box|bags?))\)?\s*$/i
    );
    if (qtyMatch) {
      qtyRaw = qtyMatch[1].trim();
      name = cleanBefore.slice(0, qtyMatch.index).replace(/[-–—,(:\s]+$/, '').trim();
    }

    if (!name) continue;
    const parsedQty = parseQuantifiedQty(qtyRaw);
    out.push({
      id: makeLineItemId(),
      name,
      qty: parsedQty.qty || undefined,
      qtyValue: parsedQty.qtyValue,
      qtyUnit: parsedQty.qtyUnit,
      price: Number.isFinite(price) && price >= 0 ? price : 0,
      groceryCategory: guessGroceryCategoryFromName(name),
    });
  }
  return out;
}

export interface ScannedBillResult {
  merchant?: string;
  date?: string; // YYYY-MM-DD
  total?: number;
  suggestedCategory?: string;
  suggestedSubCategory?: string;
  items: TransactionLineItem[];
}

interface GeminiJsonResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: { message?: string };
}

const BILL_SCAN_SYSTEM = [
  'You are a precise receipt and grocery bill extractor.',
  'Extract EVERY purchased line item from the image into valid JSON with exact keys:',
  '{"merchant":"Store or vendor name","date":"YYYY-MM-DD or empty","total":0,"suggestedCategory":"Food or Grocery or Bills or Shopping","suggestedSubCategory":"Vegetables or Groceries or empty","items":[{"name":"Item name","qtyValue":1,"qtyUnit":"kg|g|L|ml|nos|pkt|doz|btl|box|bag|","price":60,"groceryCategory":"Produce|Dairy & Eggs|Grains & Staples|Spices & Oils|Snacks & Drinks|Cleaning & Home|Personal Care|Food|Non Food|Other"}]}',
  'Rules:',
  '1. Never invent items or prices not visible on the bill.',
  '2. Keep English names first with regional names in parentheses if printed (e.g., "Tomato (Thakkali)").',
  '3. "price" is the LINE TOTAL for that row (not unit rate if qty > 1).',
  '4. Exclude subtotal/total/GST summary rows from "items", but put grand total in "total".',
  '5. Return empty string "" for qtyUnit if no standard unit applies.',
].join('\n');

function dataUrlToInlinePart(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function parseScannedBillJson(raw: string): ScannedBillResult | null {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as {
      merchant?: unknown;
      date?: unknown;
      total?: unknown;
      suggestedCategory?: unknown;
      suggestedSubCategory?: unknown;
      items?: Array<{
        name?: unknown;
        qtyValue?: unknown;
        qtyUnit?: unknown;
        qty?: unknown;
        price?: unknown;
        groceryCategory?: unknown;
      }>;
    };
    const items: TransactionLineItem[] = (Array.isArray(obj.items) ? obj.items : [])
      .filter((r) => typeof r?.name === 'string' && r.name.trim())
      .map((r) => {
        const name = String(r.name).trim();
        const rawUnit = typeof r.qtyUnit === 'string' ? r.qtyUnit.trim() : '';
        const allowedUnit = BILL_QTY_UNITS.some((u) => u.value === rawUnit)
          ? (rawUnit as LineItemQtyUnit)
          : '';
        const numQty = Number(r.qtyValue);
        const qtyValue = Number.isFinite(numQty) && numQty > 0 ? numQty : undefined;
        const parsedFallback =
          !qtyValue && typeof r.qty === 'string' && r.qty.trim() ? parseQuantifiedQty(r.qty) : null;
        const finalVal = qtyValue ?? parsedFallback?.qtyValue;
        const finalUnit = allowedUnit || parsedFallback?.qtyUnit || '';
        const finalQty = formatQuantifiedQty(finalVal, finalUnit, typeof r.qty === 'string' ? r.qty : '');
        const rawPrice = Number(r.price);
        const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? Math.round(rawPrice * 100) / 100 : 0;
        const gCat =
          typeof r.groceryCategory === 'string' && GROCERY_CATEGORY_SET.has(r.groceryCategory)
            ? r.groceryCategory
            : guessGroceryCategoryFromName(name);
        return {
          id: makeLineItemId(),
          name,
          qtyValue: finalVal,
          qtyUnit: finalUnit,
          qty: finalQty || undefined,
          price,
          groceryCategory: gCat,
        };
      });

    const dateStr =
      typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())
        ? obj.date.trim()
        : undefined;
    const totalNum = Number(obj.total);
    return {
      merchant: typeof obj.merchant === 'string' && obj.merchant.trim() ? obj.merchant.trim() : undefined,
      date: dateStr,
      total: Number.isFinite(totalNum) && totalNum > 0 ? Math.round(totalNum * 100) / 100 : undefined,
      suggestedCategory:
        typeof obj.suggestedCategory === 'string' && obj.suggestedCategory.trim()
          ? obj.suggestedCategory.trim()
          : undefined,
      suggestedSubCategory:
        typeof obj.suggestedSubCategory === 'string' && obj.suggestedSubCategory.trim()
          ? obj.suggestedSubCategory.trim()
          : undefined,
      items,
    };
  } catch {
    return null;
  }
}

export async function scanBillImageWithGemini(
  dataUrl: string,
  hint = ''
): Promise<ScannedBillResult> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('Add your Gemini API key in App Settings → ORBIS AI to scan bill photos (or use Paste Text offline).');
  }
  const inline = dataUrlToInlinePart(dataUrl);
  if (!inline) {
    throw new Error('Invalid image format — try a clear JPEG, PNG, or WebP bill photo.');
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
        systemInstruction: { parts: [{ text: BILL_SCAN_SYSTEM }] },
        contents: [
          {
            role: 'user',
            parts: [
              { inline_data: { mime_type: inline.mimeType, data: inline.data } },
              {
                text: hint.trim()
                  ? `Extract every item, quantity, and line price from this bill. Context: ${hint.trim()}`
                  : 'Extract every item, quantity, and line total price from this receipt/bill.',
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 1200,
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
    feature: 'bill_scan',
    model,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: BILL_SCAN_SYSTEM.length + 1280,
    fallbackOutputChars: text.length,
  });

  const parsed = parseScannedBillJson(text);
  if (!parsed || parsed.items.length === 0) {
    throw new Error('Could not extract itemized rows from this photo. Try cropping closer or use Paste Text.');
  }
  return parsed;
}

/** Loads autocomplete suggestions (name, last qty, last price, category) from Life Desk Grocery Pantry */
export async function loadGroceryPantryList(profileId: string): Promise<GroceryPantryItem[]> {
  if (!profileId) return [];
  const tdb = await loadMicroAppData<TasksDatabase>(profileId, 'tasks');
  return tdb?.groceryItems || [];
}

/** Pulls ALL Grocery Pantry items for user opt-in selection (NEVER auto-inserts, NEVER pre-fills old qty/price!) */
export async function loadGroceryPickerItems(profileId: string): Promise<GroceryPantryItem[]> {
  const pantry = await loadGroceryPantryList(profileId);
  // Show cart-checked & out-of-stock/running-low items first for convenience, user selects manually
  return [...pantry].sort((a, b) => {
    const score = (g: GroceryPantryItem) =>
      g.checked ? 0 : g.stockStatus === 'out_of_stock' ? 1 : g.stockStatus === 'running_low' ? 2 : 3;
    const d = score(a) - score(b);
    return d !== 0 ? d : a.name.localeCompare(b.name);
  });
}

/** Converts explicitly selected grocery items into EMPTY rows (name only — user enters actual qty & paid price) */
export function buildEmptyRowsFromGrocerySelection(selected: GroceryPantryItem[]): TransactionLineItem[] {
  return selected.map((g) => ({
    id: makeLineItemId(),
    name: g.name,
    qtyValue: undefined,
    qtyUnit: g.qtyUnit || 'kg',
    qty: undefined,
    price: 0,
    groceryItemId: g.id,
    groceryCategory: g.category,
  }));
}

export interface GrocerySyncSummary {
  updatedCount: number;
  addedCount: number;
  linkedItems: TransactionLineItem[];
}

/**
 * Syncs purchased transaction receipt rows back into Life Desk -> Home & Shop (Grocery Pantry).
 * - Existing matching item: marks 'in_pantry', clears shopping-cart 'checked', updates lastCheckedOn,
 *   updates estPrice to latest real paid price, and updates qty if provided.
 * - New item: inserts into groceryItems as 'in_pantry' with latest paid price & auto-guessed category.
 */
export async function syncReceiptItemsToGrocery(
  profileId: string,
  items: TransactionLineItem[],
  txnDateKey: string
): Promise<GrocerySyncSummary> {
  const valid = items.filter((it) => it.name.trim().length > 0);
  if (!profileId || valid.length === 0) {
    return { updatedCount: 0, addedCount: 0, linkedItems: items };
  }

  const nowIso = new Date().toISOString();
  const existingDb = (await loadMicroAppData<TasksDatabase>(profileId, 'tasks')) || {
    version: 1,
    tasks: [],
    reminders: [],
    groceryItems: [],
    updatedAt: nowIso,
  };

  const nextGrocery: GroceryPantryItem[] = [...(existingDb.groceryItems || [])];
  const byId = new Map<string, number>();
  const byKey = new Map<string, number>();
  nextGrocery.forEach((g, idx) => {
    byId.set(g.id, idx);
    byKey.set(normalizeGroceryKey(g.name), idx);
  });

  let updatedCount = 0;
  let addedCount = 0;
  const linkedItems: TransactionLineItem[] = [];

  for (const item of items) {
    const trimmed = item.name.trim();
    if (!trimmed) continue;

    const norm = normalizeGroceryKey(trimmed);
    const hitIdx =
      (item.groceryItemId !== undefined && byId.has(item.groceryItemId)
        ? byId.get(item.groceryItemId)
        : undefined) ?? byKey.get(norm);

    const formattedQty = formatBillItemQty(item);
    const safePrice = Number.isFinite(item.price) && item.price > 0 ? Math.round(item.price * 100) / 100 : undefined;

    if (hitIdx !== undefined) {
      const prev = nextGrocery[hitIdx];
      nextGrocery[hitIdx] = {
        ...prev,
        stockStatus: 'in_pantry',
        checked: false,
        lastCheckedOn: txnDateKey,
        ...(safePrice !== undefined ? { estPrice: safePrice } : {}),
        ...(formattedQty ? { qty: formattedQty, qtyValue: item.qtyValue, qtyUnit: item.qtyUnit } : {}),
        updatedAt: nowIso,
      };
      updatedCount += 1;
      linkedItems.push({ ...item, name: trimmed, groceryItemId: prev.id, groceryCategory: prev.category });
    } else {
      const cat: GroceryCategory =
        item.groceryCategory && GROCERY_CATEGORY_SET.has(item.groceryCategory)
          ? (item.groceryCategory as GroceryCategory)
          : guessGroceryCategoryFromName(trimmed);
      const createdId = `groc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const created: GroceryPantryItem = {
        id: createdId,
        name: trimmed,
        qty: formattedQty,
        qtyValue: item.qtyValue,
        qtyUnit: item.qtyUnit,
        category: cat,
        stockStatus: 'in_pantry',
        lastCheckedOn: txnDateKey,
        checked: false,
        estPrice: safePrice,
        updatedAt: nowIso,
      };
      nextGrocery.push(created);
      const newIdx = nextGrocery.length - 1;
      byId.set(createdId, newIdx);
      byKey.set(norm, newIdx);
      addedCount += 1;
      linkedItems.push({ ...item, name: trimmed, groceryItemId: createdId, groceryCategory: cat });
    }
  }

  await saveMicroAppData<TasksDatabase>(profileId, 'tasks', {
    ...existingDb,
    groceryItems: nextGrocery,
    updatedAt: nowIso,
  });

  return { updatedCount, addedCount, linkedItems };
}
