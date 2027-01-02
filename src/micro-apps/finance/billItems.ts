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
  const sum = items.reduce((acc, it) => acc + (Number.isFinite(it.price) ? it.price : 0), 0);
  return Math.max(0, Math.round(sum * 100) / 100);
}

/** Detects bill fee / charge / tax / tip / round-off rows that belong in total math but NOT in Grocery pantry stock. */
export function isBillChargeOrFeeName(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (!n) return false;
  return /^(?:handling|delivery|platform|pack(?:ag)?ing|small[\s-]?cart|surge|rain|late[\s-]?night|convenience|service|processing|carry[\s-]?bag|bag|tip|driver[\s-]?tip|delivery[\s-]?tip|gst|cgst|sgst|igst|tax(?:es)?|vat|cess|surcharge|other[\s-]?charges?|additional[\s-]?charges?|round(?:ing)?[\s-]?off|discount|coupon|promo|voucher|cashback|instant[\s-]?discount|membership[\s-]?fee|free[\s-]?cash)\b/.test(
    n
  ) || /\b(?:handling|delivery|platform|pack(?:ag)?ing|small[\s-]?cart|surge|rain|late[\s-]?night|convenience|service|carry[\s-]?bag)\s*(?:fee|charge|charges|tax)\b/.test(n);
}

export function isBillDiscountName(name: string): boolean {
  const n = name.trim().toLowerCase();
  return /^(?:discount|coupon|promo|voucher|cashback|instant[\s-]?discount|offer[\s-]?discount|free[\s-]?cash)\b/.test(n);
}

export function isGroceryLikeCategory(category = '', subCategory = ''): boolean {
  const hay = `${category} ${subCategory}`.toLowerCase();
  return /grocer|veg|vegetable|fruit|food|milk|dairy|meat|chicken|fish|non[\s-]?veg|pantry|provision|supermarket|rice|kirana|ration|home|clean|snack|drink|medicine|pharmacy/.test(
    hay
  );
}

export function guessGroceryCategoryFromName(name: string, fallback: GroceryCategory = 'Food'): GroceryCategory {
  const n = name.toLowerCase();
  if (isBillChargeOrFeeName(n)) return 'Other';
  if (/oil|pepper|cumin|jeera|turmeric|mustard|masala|spice|cardamom|cinnamon|clove|fennel|hing|tamarind|flakes|seasoning|oregano|chilli\s*(?:flakes|powder)|paprika|herbs?/.test(n)) {
    return 'Spices & Oils';
  }
  if (/tomato|onion|potato|carrot|beans|chilli|coriander|mint|spinach|palak|drumstick|brinjal|okra|bhindi|lady.?finger|cabbage|cauliflower|garlic|ginger|lemon|banana|apple|orange|mango|grape|veg|fruit|greens|keerai|coconut|mushroom|beetroot|radish|cucumber|capsicum/.test(n)) {
    return 'Produce';
  }
  if (/milk|curd|yogurt|paneer|cheese|butter|ghee|egg|cream/.test(n)) {
    return 'Dairy & Eggs';
  }
  if (/biscuit|chips|snack|tea|coffee|juice|soda|drink|chocolate|cookie|noodle|maggi|\bbread\b|cake|bun/.test(n)) {
    return 'Snacks & Drinks';
  }
  if (/rice|wheat|atta|maida|rava|sooji|dal|lentil|poha|oats|idli|dosa|millet|ragi|sugar|salt|flour|channa|rajma/.test(n)) {
    return 'Grains & Staples';
  }
  if (/soap|detergent|shampoo|brush|paste|toothpaste|tissue|napkin|sanitizer|lotion|cream|perfume|razor|wipe|diaper|baby/.test(n)) {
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

export interface ParsedBillTextResult {
  items: TransactionLineItem[];
  orderId?: string;
  itemTotal?: number;
  billTotal?: number;
  skippedFreeCharges: string[];
  chargeCount: number;
}

const IMAGE_FILE_RE = /^[\w.+-]+\.(?:png|jpe?g|webp|gif|svg|avif|bmp)$/i;
const ORDER_ID_RE = /^order\s*(?:id|no\.?|number)?\s*[:#-]?\s*([a-z0-9-]{4,})$/i;
const SUMMARY_HEADER_RE = /^(?:bill|payment|order|price)\s*(?:summary|details|breakdown)$/i;
const SUMMARY_SKIP_TOTAL_RE = /^(?:item\s*total|sub\s*total|subtotal|total\s*bill|grand\s*total|bill\s*total|total\s*amount|total\s*payable|amount\s*paid|to\s*pay|net\s*total|total|you\s*saved|total\s*savings|savings|mrp\s*total)$/i;
const UI_NOISE_RE = /^(?:back|get\s*help|help|delivered|arrived(?:\s+in)?|order\s*(?:delivered|placed|confirmed|cancelled)|on\s*the\s*way|\d+\s*mins?(?:\s+away)?|\d+\s*hours?|\d+\s*items?(?:\s+in\s+(?:order|cart|bag))?|download\s*invoice(?:\s*\/\s*credit\s*note)?|credit\s*note|invoice|rate\s*(?:order|delivery)|reorder|view\s*(?:bill|details|invoice)|need\s*help\??|track\s*order|paid\s*(?:via|using|online).*|thank(?:s|\s+you).*|bill\s*summary|order\s*summary|payment\s*details)$/i;
const STANDALONE_PRICE_RE = /^([+−-]?)\s*(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)$/i;
const UNIT_COUNT_RE = /^(\d+)\s*(?:units?|x|qty)$/i;
const PACK_SIZE_RE = /^(?:(\d+(?:\.\d+)?)\s*(?:kgs?|kilos?|gms?|grms?|grams?|g|ltrs?|litres?|liters?|lt|l|mls?|ml|nos?|pcs?|pieces?|pkts?|packs?|packets?|doz(?:en)?s?|btls?|bottles?|boxes?|box|bags?)(?:\s*[-–—to]+\s*(\d+(?:\.\d+)?)\s*(kgs?|kilos?|gms?|grms?|grams?|g|ltrs?|litres?|liters?|lt|l|mls?|ml|nos?|pcs?|pieces?|pkts?|packs?|packets?|doz(?:en)?s?|btls?|bottles?|boxes?|box|bags?))?)$/i;

function parseMoneyToken(line: string): { isFree: boolean; value?: number; negative?: boolean } {
  const t = line.trim();
  if (/^(?:free|₹\s*0(?:\.00)?|rs\.?\s*0(?:\.00)?|inr\s*0(?:\.00)?)$/i.test(t)) {
    return { isFree: true, value: 0 };
  }
  const m = t.match(STANDALONE_PRICE_RE);
  if (!m) return { isFree: false };
  const val = parseFloat(m[2].replace(/,/g, ''));
  if (!Number.isFinite(val)) return { isFree: false };
  return { isFree: val === 0, value: Math.round(val * 100) / 100, negative: m[1] === '-' || m[1] === '−' };
}

function resolvePackQty(packLine: string, unitCount?: number): { qty?: string; qtyValue?: number; qtyUnit?: LineItemQtyUnit } {
  if (!packLine && (!unitCount || unitCount <= 1)) return {};
  if (unitCount && unitCount > 1) {
    // Multi-unit pack (e.g. "72 pcs" × "2 units") -> qtyValue=2 nos, preserve readable pack note
    const qtyText = packLine ? `${packLine} × ${unitCount}` : `${unitCount} units`;
    return { qty: qtyText, qtyValue: unitCount, qtyUnit: 'nos' };
  }
  // Single range like "900 g - 1 kg" or "80 g - 100 g": parse the upper bound for structured math
  const rangeMatch = packLine.match(PACK_SIZE_RE);
  if (rangeMatch && rangeMatch[2] && rangeMatch[3]) {
    const upper = parseQuantifiedQty(`${rangeMatch[2]} ${rangeMatch[3]}`);
    return {
      qty: packLine.replace(/\s+/g, ' ').trim(),
      qtyValue: upper.qtyValue,
      qtyUnit: upper.qtyUnit,
    };
  }
  const parsed = parseQuantifiedQty(packLine);
  return { qty: parsed.qty || packLine || undefined, qtyValue: parsed.qtyValue, qtyUnit: parsed.qtyUnit };
}

/**
 * Rich parser supporting BOTH:
 *  1) Quick-commerce pasted multi-line orders (Zepto, Blinkit, Swiggy Instamart, BigBasket)
 *     with image filenames, UI noise, dual struck-through MRP vs paid prices, `FREE` delivery,
 *     Handling/Platform/Packing fees, and `Bill Summary` totals.
 *  2) Classic single-line WhatsApp/SMS bills ("Tomato 1kg 60", "Handling Fee ₹13", etc.).
 */
export function parseBillTextDetailed(rawText: string): ParsedBillTextResult {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let orderId: string | undefined;
  for (const l of rawLines) {
    const om = l.match(ORDER_ID_RE);
    if (om) {
      orderId = `#${om[1].replace(/^#/, '')}`;
      break;
    }
  }

  // Detect quick-commerce multi-line format (standalone currency lines, Bill Summary, *.png, or FREE)
  const hasSummarySection = rawLines.some((l) => SUMMARY_HEADER_RE.test(l));
  const standalonePriceCount = rawLines.filter((l) => parseMoneyToken(l).value !== undefined || /^free$/i.test(l)).length;
  const hasImageFileLines = rawLines.some((l) => IMAGE_FILE_RE.test(l));
  const isMultiLineOrder = hasSummarySection || hasImageFileLines || standalonePriceCount >= 3;

  if (isMultiLineOrder) {
    const cleanLines = rawLines.filter((l) => {
      if (IMAGE_FILE_RE.test(l)) return false;
      if (ORDER_ID_RE.test(l)) return false;
      if (UI_NOISE_RE.test(l) && !SUMMARY_HEADER_RE.test(l)) return false;
      return true;
    });

    const summaryIdx = cleanLines.findIndex((l) => SUMMARY_HEADER_RE.test(l));
    const itemLines = summaryIdx >= 0 ? cleanLines.slice(0, summaryIdx) : cleanLines;
    const summaryLines = summaryIdx >= 0 ? cleanLines.slice(summaryIdx + 1) : [];

    const items: TransactionLineItem[] = [];
    const skippedFreeCharges: string[] = [];
    let itemTotal: number | undefined;
    let billTotal: number | undefined;
    let chargeCount = 0;

    // 1. Parse item blocks (name -> optional pack/size -> optional unit count -> 1+ price tokens)
    let curName = '';
    let curPack = '';
    let curUnits: number | undefined;
    let curPrices: number[] = [];

    const flushItem = () => {
      if (!curName) {
        curPack = '';
        curUnits = undefined;
        curPrices = [];
        return;
      }
      // If a fee label landed before Summary (rare), route through fee rules
      if (SUMMARY_SKIP_TOTAL_RE.test(curName)) {
        curName = '';
        curPack = '';
        curUnits = undefined;
        curPrices = [];
        return;
      }
      const price = curPrices.length > 0 ? Math.min(...curPrices) : 0;
      const qtyInfo = resolvePackQty(curPack, curUnits);
      items.push({
        id: makeLineItemId(),
        name: curName,
        qty: qtyInfo.qty,
        qtyValue: qtyInfo.qtyValue,
        qtyUnit: qtyInfo.qtyUnit,
        price,
        groceryCategory: guessGroceryCategoryFromName(curName),
      });
      if (isBillChargeOrFeeName(curName) && price !== 0) chargeCount += 1;
      curName = '';
      curPack = '';
      curUnits = undefined;
      curPrices = [];
    };

    for (const l of itemLines) {
      const money = parseMoneyToken(l);
      if (money.value !== undefined) {
        if (curName) curPrices.push(money.value);
        continue;
      }
      if (/^free$/i.test(l)) {
        if (curName) curPrices.push(0);
        continue;
      }
      if (curName && !curPack && curPrices.length === 0 && PACK_SIZE_RE.test(l)) {
        curPack = l;
        continue;
      }
      const unitM = l.match(UNIT_COUNT_RE);
      if (curName && curPrices.length === 0 && unitM) {
        curUnits = parseInt(unitM[1], 10);
        continue;
      }
      // Starting a new item line flushes the previous completed item
      if (curName && (curPrices.length > 0 || !PACKET_SKIP_CHECK(l))) {
        flushItem();
      }
      // Strip bullet prefixes
      const cleaned = l.replace(/^(?:\d+[.)]\s*|[-•*]\s*)/, '').trim();
      if (!cleaned) continue;
      // Ignore stray pure numeric lines
      if (/^\d+(?:\.\d+)?$/.test(cleaned)) continue;
      curName = cleaned;
    }
    flushItem();

    // 2. Parse Bill Summary (label -> FREE or 1+ prices; take min price for struck MRP vs paid!)
    let sLabel = '';
    let sPrices: number[] = [];
    let sHasFree = false;
    let sNegative = false;

    const flushSummary = () => {
      if (!sLabel) return;
      const lower = sLabel.trim().toLowerCase();
      const effectiveVal = sHasFree ? 0 : sPrices.length > 0 ? Math.min(...sPrices) : undefined;
      if (SUMMARY_SKIP_TOTAL_RE.test(sLabel)) {
        if (effectiveVal !== undefined) {
          if (/^item\s*total$|^sub\s*total$|^subtotal$/i.test(lower)) itemTotal = effectiveVal;
          else if (/total\s*bill|grand\s*total|bill\s*total|total\s*amount|total\s*payable|amount\s*paid|to\s*pay|net\s*total|^total$/i.test(lower)) {
            billTotal = effectiveVal;
          }
        }
      } else if (effectiveVal !== undefined) {
        if (effectiveVal === 0 || sHasFree) {
          skippedFreeCharges.push(sLabel);
        } else {
          const isDisc = sNegative || isBillDiscountName(sLabel);
          const signedPrice = isDisc ? -Math.abs(effectiveVal) : effectiveVal;
          items.push({
            id: makeLineItemId(),
            name: sLabel,
            price: signedPrice,
            groceryCategory: 'Other',
          });
          chargeCount += 1;
        }
      }
      sLabel = '';
      sPrices = [];
      sHasFree = false;
      sNegative = false;
    };

    for (const l of summaryLines) {
      // Handle single-line summary entries too (e.g. "Handling Fee ₹13", "Delivery Fee FREE")
      const inlineFree = l.match(/^([A-Za-z][A-Za-z0-9 /&()-]+?)\s+(?:[-–—:=]\s*)?(?:(?:₹|rs\.?|inr)\s*[0-9,]+(?:\.[0-9]{1,2})?\s+)?free$/i);
      if (inlineFree) {
        flushSummary();
        skippedFreeCharges.push(inlineFree[1].trim());
        continue;
      }
      const inlineAmt = l.match(/^([A-Za-z][A-Za-z0-9 /&()-]+?)\s+(?:[-–—:=]\s*)?([+−-]?)\s*(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)$/i);
      if (inlineAmt) {
        flushSummary();
        sLabel = inlineAmt[1].trim();
        sNegative = inlineAmt[2] === '-' || inlineAmt[2] === '−';
        sPrices = [Math.round(parseFloat(inlineAmt[3].replace(/,/g, '')) * 100) / 100];
        flushSummary();
        continue;
      }

      const money = parseMoneyToken(l);
      if (money.isFree) {
        sHasFree = true;
        sPrices.push(0);
        continue;
      }
      if (money.value !== undefined) {
        if (money.negative) sNegative = true;
        sPrices.push(money.value);
        continue;
      }
      flushSummary();
      if (!UI_NOISE_RE.test(l) && !SUMMARY_HEADER_RE.test(l)) {
        sLabel = l.replace(/[:\-–—]+$/, '').trim();
      }
    }
    flushSummary();

    return { items, orderId, itemTotal, billTotal, skippedFreeCharges, chargeCount };
  }

  // Classic single-line WhatsApp / SMS parser
  const lines = rawText
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  const out: TransactionLineItem[] = [];
  const skippedFreeCharges: string[] = [];
  let billTotal: number | undefined;
  let chargeCount = 0;

  for (const raw of lines) {
    const line = raw.replace(/^(?:\d+[.)]\s*|[-•*]\s*)/, '').trim();
    if (!line || UI_NOISE_RE.test(line) || IMAGE_FILE_RE.test(line) || ORDER_ID_RE.test(line)) continue;

    // Handle "Delivery Fee FREE"
    const freeMatch = line.match(/^([A-Za-z][A-Za-z0-9 /&()-]+?)\s+(?:[-–—:=]\s*)?free$/i);
    if (freeMatch) {
      skippedFreeCharges.push(freeMatch[1].trim());
      continue;
    }

    // Extract trailing price (including optional negative sign for discounts)
    const priceMatch = line.match(
      /(?:[-–—:=]\s*|(?:₹|rs\.?|inr)\s*|\s+)([+−-]?)\s*([0-9]+(?:\.[0-9]{1,2})?)\s*$/i
    );
    const rawPrice = priceMatch ? Math.round(parseFloat(priceMatch[2]) * 100) / 100 : 0;
    const isNeg = Boolean(priceMatch && (priceMatch[1] === '-' || priceMatch[1] === '−'));
    const beforePrice = priceMatch
      ? line.slice(0, priceMatch.index).replace(/[-–—:=,\s]+$/, '').trim()
      : line;
    const cleanBefore = beforePrice.replace(/(?:₹|rs\.?|inr)\s*$/i, '').trim();

    if (/^(?:total|sub\s*total|subtotal|grand\s*total|total\s*bill|to\s*pay|round\s*off|thank)/i.test(cleanBefore)) {
      if (/total/i.test(cleanBefore) && rawPrice > 0) billTotal = rawPrice;
      continue;
    }

    // Skip ₹0 tax/GST summary lines (e.g., "GST 0")
    if (isBillChargeOrFeeName(cleanBefore) && rawPrice === 0) {
      skippedFreeCharges.push(cleanBefore);
      continue;
    }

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
    const isFee = isBillChargeOrFeeName(name);
    const signedPrice = isFee && (isNeg || isBillDiscountName(name)) ? -Math.abs(rawPrice) : rawPrice;
    if (isFee && signedPrice !== 0) chargeCount += 1;

    out.push({
      id: makeLineItemId(),
      name,
      qty: parsedQty.qty || undefined,
      qtyValue: parsedQty.qtyValue,
      qtyUnit: parsedQty.qtyUnit,
      price: Number.isFinite(signedPrice) ? signedPrice : 0,
      groceryCategory: isFee ? 'Other' : guessGroceryCategoryFromName(name),
    });
  }

  return { items: out, orderId, billTotal, skippedFreeCharges, chargeCount };
}

function PACKET_SKIP_CHECK(line: string): boolean {
  return PACK_SIZE_RE.test(line) || UNIT_COUNT_RE.test(line);
}

/**
 * Offline smart text parser for pasted WhatsApp/SMS/quick-commerce bills.
 * Backward-compatible wrapper around `parseBillTextDetailed`.
 */
export function parsePlainTextBillRows(rawText: string): TransactionLineItem[] {
  return parseBillTextDetailed(rawText).items;
}

export interface ScannedBillResult {
  merchant?: string;
  orderId?: string;
  date?: string; // YYYY-MM-DD
  total?: number;
  chargeCount?: number;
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
  'You are a precise receipt, invoice, and quick-commerce order extractor (Zepto, Blinkit, Swiggy Instamart, BigBasket, Amazon, supermarkets).',
  'Extract EVERY purchased item AND EVERY non-zero extra charge/fee/tax into valid JSON with exact keys:',
  '{"merchant":"Store/app name or empty","orderId":"#TTJ... or empty","date":"YYYY-MM-DD or empty","total":0,"suggestedCategory":"Food or Grocery or Bills or Shopping","suggestedSubCategory":"Vegetables or Groceries or empty","items":[{"name":"Item or charge name","qtyValue":1,"qtyUnit":"kg|g|L|ml|nos|pkt|doz|btl|box|bag|","qty":"optional raw pack label e.g. 72 pcs x 2","price":60,"isCharge":false,"groceryCategory":"Produce|Dairy & Eggs|Grains & Staples|Spices & Oils|Snacks & Drinks|Cleaning & Home|Personal Care|Food|Non Food|Other"}],"charges":[{"name":"Handling Fee","amount":13}]}',
  'Strict Rules:',
  '1. Never invent items or prices not visible on the bill.',
  '2. Always extract the FINAL PAID / discounted price, NEVER a struck-through / crossed-out MRP (e.g., if ₹218 is struck out and ₹128 is bold, price MUST be 128).',
  '3. "price" is the LINE TOTAL for that row (not unit rate if qty > 1). Keep English names first with regional names in parentheses if printed (e.g., "Onion (Vengayam)").',
  '4. For quick-commerce items with pack size AND unit count (e.g., "72 pcs · 2 units"), set qtyValue=2, qtyUnit="nos", and qty="72 pcs × 2".',
  '5. CRITICAL — INCLUDE ALL OTHER NON-ZERO CHARGES: Extract every Handling Fee, Delivery Fee (ONLY if NOT FREE/0), Platform Fee, Packaging/Packing Charge, Small Cart Fee, Surge/Rain/Late-Night Fee, Convenience Fee, Carry Bag, Tip, GST/CGST/SGST/Taxes, and Round Off from Bill Summary into "charges" (with positive amount) AND/OR "items" (with isCharge=true, groceryCategory="Other"). SKIP any fee marked FREE, ₹0, or crossed out (e.g. "₹35 FREE").',
  '6. If a coupon / promo / instant discount lowers the final payable bill below items+charges, include it with a NEGATIVE amount (e.g. {"name":"Coupon Discount","amount":-50}) so items + charges sums to "total".',
  '7. EXCLUDE summary total rows ("Item Total", "Sub Total", "Total Bill", "Grand Total", "To Pay", "You Saved") from "items" — put the final payable Total Bill in "total".',
  '8. Return empty string "" for qtyUnit if no standard unit applies.',
].join('\n');

function dataUrlToInlinePart(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export function parseScannedBillJson(raw: string): ScannedBillResult | null {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as {
      merchant?: unknown;
      orderId?: unknown;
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
        isCharge?: unknown;
        groceryCategory?: unknown;
      }>;
      charges?: Array<{
        name?: unknown;
        amount?: unknown;
        price?: unknown;
      }>;
    };
    const items: TransactionLineItem[] = (Array.isArray(obj.items) ? obj.items : [])
      .filter((r) => typeof r?.name === 'string' && r.name.trim())
      .map((r) => {
        const name = String(r.name).trim();
        const isCharge = Boolean(r.isCharge) || isBillChargeOrFeeName(name);
        const rawUnit = typeof r.qtyUnit === 'string' ? r.qtyUnit.trim() : '';
        const allowedUnit = BILL_QTY_UNITS.some((u) => u.value === rawUnit)
          ? (rawUnit as LineItemQtyUnit)
          : '';
        const numQty = Number(r.qtyValue);
        const qtyValue = !isCharge && Number.isFinite(numQty) && numQty > 0 ? numQty : undefined;
        const parsedFallback =
          !isCharge && !qtyValue && typeof r.qty === 'string' && r.qty.trim() ? parseQuantifiedQty(r.qty) : null;
        const finalVal = qtyValue ?? parsedFallback?.qtyValue;
        const finalUnit = isCharge ? '' : (allowedUnit || parsedFallback?.qtyUnit || '');
        const finalQty = isCharge ? '' : formatQuantifiedQty(finalVal, finalUnit, typeof r.qty === 'string' ? r.qty : '');
        const rawPrice = Number(r.price);
        const rounded = Number.isFinite(rawPrice) ? Math.round(rawPrice * 100) / 100 : 0;
        const price = isCharge ? (isBillDiscountName(name) ? -Math.abs(rounded) : rounded) : Math.max(0, rounded);
        const gCat = isCharge
          ? 'Other'
          : typeof r.groceryCategory === 'string' && GROCERY_CATEGORY_SET.has(r.groceryCategory)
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

    // Merge separate `charges` array (deduplicated against items already emitted by model)
    const seenNames = new Set(items.map((it) => it.name.toLowerCase().replace(/\s+/g, ' ')));
    const extraCharges = Array.isArray(obj.charges) ? obj.charges : [];
    for (const c of extraCharges) {
      const cName = typeof c?.name === 'string' ? c.name.trim() : '';
      if (!cName) continue;
      const norm = cName.toLowerCase().replace(/\s+/g, ' ');
      if (seenNames.has(norm)) continue;
      const rawAmt = Number(c.amount ?? c.price);
      if (!Number.isFinite(rawAmt) || rawAmt === 0) continue;
      const rounded = Math.round(rawAmt * 100) / 100;
      const signed = isBillDiscountName(cName) ? -Math.abs(rounded) : rounded;
      seenNames.add(norm);
      items.push({
        id: makeLineItemId(),
        name: cName,
        price: signed,
        groceryCategory: 'Other',
      });
    }

    const chargeCount = items.filter((it) => isBillChargeOrFeeName(it.name) && it.price !== 0).length;
    const dateStr =
      typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())
        ? obj.date.trim()
        : undefined;
    const totalNum = Number(obj.total);
    return {
      merchant: typeof obj.merchant === 'string' && obj.merchant.trim() ? obj.merchant.trim() : undefined,
      orderId: typeof obj.orderId === 'string' && obj.orderId.trim() ? obj.orderId.trim() : undefined,
      date: dateStr,
      total: Number.isFinite(totalNum) && totalNum > 0 ? Math.round(totalNum * 100) / 100 : undefined,
      chargeCount,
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
                  ? `Extract every item, quantity, final paid price (ignore struck-through MRP), and ALL non-zero extra charges/fees/taxes/discounts from this bill. Context: ${hint.trim()}`
                  : 'Extract every item, quantity, final paid price (ignore struck-through MRP), and ALL non-zero extra charges (handling/delivery/platform/packing/GST/tip/discount; skip FREE/0) from this receipt/order.',
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 2400,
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
