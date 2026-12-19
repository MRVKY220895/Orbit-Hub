import type {
  GroceryCategory,
  GroceryPantryItem,
  GroceryQtyUnit,
  PantryStockStatus,
} from '../../types';

export const GROCERY_CATS: GroceryCategory[] = [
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

export const GROCERY_QTY_UNITS: Array<{ value: GroceryQtyUnit; label: string }> = [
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

export const STOCK_ORDER: PantryStockStatus[] = [
  'need_to_check',
  'in_pantry',
  'out_of_stock',
  'running_low',
  'not_required',
];

export const STOCK_META: Record<PantryStockStatus, { label: string; cls: string }> = {
  need_to_check: {
    label: 'Need to check',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  in_pantry: {
    label: 'In stock',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  out_of_stock: {
    label: 'Need to Buy',
    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  running_low: {
    label: 'Running Low',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  not_required: {
    label: 'Not required',
    cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
};

export interface MasterSeedRow {
  name: string;
  qty: string;
  category: GroceryCategory;
  stockStatus: PantryStockStatus;
  lastCheckedOn?: string;
}

/**
 * Neutral, universal 6-row starter template for any new Orbit Hub user.
 * No personal household lists are hardcoded into the app bundle.
 */
export const GENERIC_MASTER_TEMPLATE_ROWS: MasterSeedRow[] = [
  { name: 'Rice', qty: '5 kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Lentils / Dal', qty: '1 kg', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Cooking Oil', qty: '2 L', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Sugar', qty: '1 kg', category: 'Food', stockStatus: 'running_low' },
  { name: 'Dish Soap', qty: '1 btl', category: 'Non Food', stockStatus: 'out_of_stock' },
  { name: 'Garbage Bags', qty: '', category: 'Non Food', stockStatus: 'not_required' },
];

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function normalizeGroceryKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function formatQuantifiedQty(qtyValue?: number, qtyUnit?: GroceryQtyUnit, fallbackQty = ''): string {
  if (qtyValue !== undefined && Number.isFinite(qtyValue) && qtyValue > 0) {
    const cleanNum = Number.isInteger(qtyValue) ? String(qtyValue) : String(Number(qtyValue.toFixed(3)));
    return qtyUnit ? `${cleanNum} ${qtyUnit}` : cleanNum;
  }
  return fallbackQty.trim();
}

function mapRawUnitToken(token: string): GroceryQtyUnit {
  const u = token.trim().toLowerCase().replace(/\.$/, '');
  if (u === 'kg' || u === 'kgs' || u === 'kilo' || u === 'kilos' || u === 'kilogram') return 'kg';
  if (u === 'g' || u === 'gm' || u === 'gms' || u === 'grm' || u === 'grms' || u === 'gram' || u === 'grams') return 'g';
  if (u === 'l' || u === 'lt' || u === 'ltr' || u === 'ltrs' || u === 'liter' || u === 'litre' || u === 'litres') return 'L';
  if (u === 'ml' || u === 'mls') return 'ml';
  if (u === 'nos' || u === 'no' || u === 'num' || u === 'number' || u === 'pc' || u === 'pcs' || u === 'piece' || u === 'pieces') return 'nos';
  if (u === 'pkt' || u === 'pck' || u === 'pack' || u === 'packet' || u === 'packets') return 'pkt';
  if (u === 'doz' || u === 'dozen' || u === 'dozens') return 'doz';
  if (u === 'btl' || u === 'bottle' || u === 'bottles') return 'btl';
  if (u === 'box' || u === 'boxes') return 'box';
  if (u === 'bag' || u === 'bags') return 'bag';
  return '';
}

/**
 * Parses messy real-world quantity strings ("5KG", "400 gm", "1/2 kg", "13LTR", "6 number", "3 dozen", "")
 * into unified `{ qtyValue, qtyUnit, qty }`. Preserves compound strings like "4 (100 grm)" verbatim.
 */
export function parseQuantifiedQty(raw: string): {
  qtyValue?: number;
  qtyUnit: GroceryQtyUnit;
  qty: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { qtyValue: undefined, qtyUnit: '', qty: '' };

  // Compound description like "4 (100 grm)" — keep original display string, extract leading count as nos
  const compoundMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*\(.+\)$/);
  if (compoundMatch) {
    return { qtyValue: Number(compoundMatch[1]), qtyUnit: 'nos', qty: trimmed };
  }

  // Fractions like "1/2 kg" or "1/4 kg"
  const fracMatch = trimmed.match(/^(\d+)\s*\/\s*(\d+)\s*([a-zA-Z.]+)?$/);
  if (fracMatch) {
    const den = Number(fracMatch[2]);
    if (den > 0) {
      const val = Number(fracMatch[1]) / den;
      const unit = fracMatch[3] ? mapRawUnitToken(fracMatch[3]) : '';
      return {
        qtyValue: Number(val.toFixed(3)),
        qtyUnit: unit,
        qty: unit ? formatQuantifiedQty(val, unit) : trimmed,
      };
    }
  }

  // Number + optional unit like "5KG", "0.5 kg", "13LTR", "6", "3 dozen"
  const numUnitMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z.]+)?$/);
  if (numUnitMatch) {
    const val = Number(numUnitMatch[1]);
    const unitRaw = numUnitMatch[2] || '';
    const unit: GroceryQtyUnit = unitRaw ? mapRawUnitToken(unitRaw) : 'nos';
    if (unitRaw && !unit) {
      return { qtyValue: val, qtyUnit: '', qty: trimmed };
    }
    return {
      qtyValue: val,
      qtyUnit: unit,
      qty: formatQuantifiedQty(val, unit),
    };
  }

  return { qtyValue: undefined, qtyUnit: '', qty: trimmed };
}

export function normalizePantryStatus(raw: string): PantryStockStatus {
  const s = (raw || '').trim().toLowerCase();
  if (!s || s.includes('check')) return 'need_to_check';
  if (s.includes('not required') || s.includes('not needed') || s === 'skip' || s === 'n/a' || s === 'na') {
    return 'not_required';
  }
  if (s.includes('in stock') || s.includes('in pantry') || s.includes('stocked') || s === 'stock') {
    return 'in_pantry';
  }
  if (s.includes('low')) return 'running_low';
  if (s.includes('buy') || s.includes('out')) return 'out_of_stock';
  return 'need_to_check';
}

export function normalizeGroceryCategory(raw: string): GroceryCategory {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'Food';
  if (s === 'non food' || s === 'non-food' || s === 'nonfood') return 'Non Food';
  if (s === 'food') return 'Food';
  return GROCERY_CATS.find((c) => c.toLowerCase() === s) || 'Other';
}

export function parseDelimitedLine(line: string, delimiter: ',' | '\t'): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && delimiter === ',' && line[i + 1] === '"') {
      cur += '"';
      i++;
    } else if (ch === '"' && delimiter === ',') {
      inQ = !inQ;
    } else if (ch === delimiter && !inQ) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseGroceryMasterSheetText(rawText: string): GroceryPantryItem[] {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const delimiter: ',' | '\t' = firstLine.includes('\t') ? '\t' : ',';
  const firstCols = parseDelimitedLine(firstLine, delimiter).map((h) => h.toLowerCase().trim());

  const looksLikeHeader = firstCols.some(
    (h) => h === 'item' || h === 'name' || h === 'quantity' || h === 'pantry status' || h === 'category'
  );

  const findIdx = (patterns: string[], fallback: number): number => {
    if (!looksLikeHeader) return fallback;
    return firstCols.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));
  };

  const hasDoneCol = looksLikeHeader && firstCols[0] === 'done';
  const baseOffset = hasDoneCol ? 1 : 0;

  const itemIdx = findIdx(['item', 'name', 'product'], baseOffset);
  const qtyIdx = findIdx(['quantity', 'qty'], baseOffset + 1);
  const unitIdx = findIdx(['unit'], -1);
  const catIdx = findIdx(['category', 'aisle'], baseOffset + 2);
  const statusIdx = findIdx(['pantry status', 'status'], baseOffset + 3);
  const checkedIdx = findIdx(['last checked', 'checked on', 'checked'], -1);
  const priceIdx = findIdx(['price', 'est.'], -1);
  const linkIdx = findIdx(['link', 'url'], -1);
  const notesIdx = findIdx(['notes', 'note'], -1);

  const startRow = looksLikeHeader ? 1 : 0;
  const nowIso = new Date().toISOString();
  const seen = new Set<string>();
  const items: GroceryPantryItem[] = [];

  for (let i = startRow; i < lines.length; i++) {
    const cols = parseDelimitedLine(lines[i], delimiter);
    const name = (itemIdx >= 0 ? cols[itemIdx] : cols[0]) || '';
    const key = normalizeGroceryKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const rawQty = qtyIdx >= 0 ? (cols[qtyIdx] ?? '').trim() : '';
    const rawUnit = unitIdx >= 0 ? (cols[unitIdx] ?? '').trim() : '';
    const combinedQty = rawUnit && rawQty && !rawQty.toLowerCase().includes(rawUnit.toLowerCase())
      ? `${rawQty} ${rawUnit}`
      : rawQty;
    const parsedQty = parseQuantifiedQty(combinedQty);

    const category = normalizeGroceryCategory(catIdx >= 0 ? cols[catIdx] || '' : 'Food');
    const stockStatus = normalizePantryStatus(statusIdx >= 0 ? cols[statusIdx] || '' : '');
    const lastCheckedOn = checkedIdx >= 0 ? (cols[checkedIdx] || '').trim() || undefined : undefined;
    const estPrice =
      priceIdx >= 0 ? Number(String(cols[priceIdx] || '').replace(/[^0-9.]/g, '')) || undefined : undefined;
    const link = linkIdx >= 0 ? (cols[linkIdx] || '').trim() || undefined : undefined;
    const notes = notesIdx >= 0 ? (cols[notesIdx] || '').trim() || undefined : undefined;

    items.push({
      id: `groc_${Date.now().toString(36)}_${i}`,
      name: name.trim(),
      qty: parsedQty.qty,
      qtyValue: parsedQty.qtyValue,
      qtyUnit: parsedQty.qtyUnit,
      category,
      stockStatus,
      lastCheckedOn,
      checked: hasDoneCol ? (cols[0] || '').includes('☑') : false,
      estPrice,
      link,
      notes,
      updatedAt: nowIso,
    });
  }

  return items;
}

export function seedToGroceryItems(seed: MasterSeedRow[] = GENERIC_MASTER_TEMPLATE_ROWS): GroceryPantryItem[] {
  const nowIso = new Date().toISOString();
  return seed.map((row, idx) => {
    const pq = parseQuantifiedQty(row.qty);
    return {
      id: `groc_t_${Date.now().toString(36)}_${idx}`,
      name: row.name,
      qty: pq.qty,
      qtyValue: pq.qtyValue,
      qtyUnit: pq.qtyUnit,
      category: row.category,
      stockStatus: row.stockStatus,
      lastCheckedOn: row.lastCheckedOn,
      checked: false,
      updatedAt: nowIso,
    };
  });
}

export function buildMasterSheetCsv(items: GroceryPantryItem[]): string {
  const esc = (v: string | undefined | null) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Item', 'Quantity', 'Category', 'Pantry Status', 'Last checked on'];
  const rows = items.map((i) => [
    i.name,
    i.qty,
    i.category,
    STOCK_META[i.stockStatus].label,
    i.lastCheckedOn || '',
  ]);
  return '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
}

export function buildChecklistCsv(items: GroceryPantryItem[]): string {
  const esc = (v: string | number | undefined | null) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Done', 'Item', 'Quantity', 'Category', 'Pantry Status', 'Last checked on'];
  const rows = items.map((i) => [
    i.checked ? '☑' : '☐',
    i.name,
    i.qty,
    i.category,
    STOCK_META[i.stockStatus].label,
    i.lastCheckedOn || '',
  ]);
  return '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
}

export function upsertItemsByName(
  existing: GroceryPantryItem[],
  incoming: GroceryPantryItem[],
  options?: { overwriteFields?: boolean }
): GroceryPantryItem[] {
  const byKey = new Map<string, GroceryPantryItem>();
  for (const item of existing) {
    byKey.set(normalizeGroceryKey(item.name), item);
  }
  const next = existing.slice();
  for (const inc of incoming) {
    const key = normalizeGroceryKey(inc.name);
    if (!key) continue;
    const prev = byKey.get(key);
    if (prev) {
      if (options?.overwriteFields) {
        const idx = next.findIndex((x) => x.id === prev.id);
        if (idx >= 0) {
          next[idx] = {
            ...prev,
            qty: inc.qty,
            qtyValue: inc.qtyValue,
            qtyUnit: inc.qtyUnit,
            category: inc.category,
            stockStatus: inc.stockStatus,
            lastCheckedOn: inc.lastCheckedOn ?? prev.lastCheckedOn,
            estPrice: inc.estPrice ?? prev.estPrice,
            link: inc.link ?? prev.link,
            notes: inc.notes ?? prev.notes,
            updatedAt: new Date().toISOString(),
          };
        }
      }
    } else {
      next.push(inc);
      byKey.set(key, inc);
    }
  }
  return next;
}

export function resetItemsQuantities(
  items: GroceryPantryItem[],
  mode: 'blank' | 'master',
  masterItems: GroceryPantryItem[],
  targetIds?: Set<string>
): GroceryPantryItem[] {
  const masterMap = new Map(masterItems.map((m) => [normalizeGroceryKey(m.name), m]));
  const nowIso = new Date().toISOString();
  return items.map((item) => {
    if (targetIds && !targetIds.has(item.id)) return item;
    if (mode === 'blank') {
      return item.qty === '' && item.qtyValue === undefined
        ? item
        : { ...item, qty: '', qtyValue: undefined, qtyUnit: '', updatedAt: nowIso };
    }
    const m = masterMap.get(normalizeGroceryKey(item.name));
    if (!m) return item;
    return {
      ...item,
      qty: m.qty,
      qtyValue: m.qtyValue,
      qtyUnit: m.qtyUnit,
      updatedAt: nowIso,
    };
  });
}

export interface ShareableShopPayload {
  title: string;
  createdAt: string;
  items: Array<{ n: string; q: string; c: string; d?: 1 }>;
}

/**
 * Encodes a shopping checklist into a zero-server, privacy-preserving URL hash fragment
 * (`#list=...` never leaves the browser to the server). Opens cleanly in `/shop.html`.
 */
export function buildShareableChecklistUrl(items: GroceryPantryItem[], title = 'Shopping Checklist'): string {
  const payload: ShareableShopPayload = {
    title,
    createdAt: todayIsoDate(),
    items: items.map((i) => ({
      n: i.name,
      q: i.qty,
      c: i.category,
      ...(i.checked ? { d: 1 as const } : {}),
    })),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const origin =
    typeof window !== 'undefined' && window.location.protocol.startsWith('http')
      ? window.location.origin
      : 'https://orbit-hub-66a1c.web.app';
  return `${origin}/shop.html?v=2#list=${b64url}`;
}
