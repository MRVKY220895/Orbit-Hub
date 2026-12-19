import type { GroceryCategory, GroceryPantryItem, PantryStockStatus } from '../../types';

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

export const STOCK_ORDER: PantryStockStatus[] = [
  'need_to_check',
  'out_of_stock',
  'running_low',
  'in_pantry',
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

/** Exact 63-item household Master Sheet template (Food + Non Food). */
export const DEFAULT_MASTER_GROCERY_SEED: MasterSeedRow[] = [
  { name: 'Ulutham parupu', qty: '5KG', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Kadala parupu', qty: '2Kg', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Thoram parupu', qty: '2Kg', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Siru parupu', qty: '2Kg', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Oil', qty: '13LTR', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Uppu', qty: '3 Packet', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Manjal tool', qty: '400 gm', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Thani milagai thool', qty: '1/2 kg', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Chiken masala', qty: '100 grm', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Mutton masala', qty: '100 gm', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Kari masal', qty: '100 grm', category: 'Food', stockStatus: 'in_pantry' },
  { name: 'Briyani masala', qty: '100 grm', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'kadugu', qty: '1/4 kg', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'Seeragam', qty: '1/2 kg', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'Soombu', qty: '100 gm', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'venthayam', qty: '100 gm', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'kasakasaka', qty: '100 gm', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'Elakai', qty: '100 gm', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'milagu', qty: '1/2 kg', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'Puli', qty: '2KG', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'Perungayam', qty: '1/4 kg', category: 'Food', stockStatus: 'out_of_stock' },
  { name: 'Kondakadalai', qty: '2Kg', category: 'Food', stockStatus: 'not_required' },
  { name: 'Mocha kottai', qty: '1KG', category: 'Food', stockStatus: 'not_required' },
  { name: 'Pattani', qty: '1kg', category: 'Food', stockStatus: 'not_required' },
  { name: 'Kaaramani', qty: '1KG', category: 'Food', stockStatus: 'not_required' },
  { name: 'Udachakadalai', qty: '1 Kg', category: 'Food', stockStatus: 'not_required' },
  { name: 'Verkadalai', qty: '1 kg', category: 'Food', stockStatus: 'not_required' },
  { name: 'Kaanja milagai', qty: '1Kg', category: 'Food', stockStatus: 'not_required' },
  { name: 'Poondu', qty: '2Kg', category: 'Food', stockStatus: 'not_required' },
  { name: 'Tea thool', qty: '1 Kg', category: 'Food', stockStatus: 'not_required' },
  { name: 'Sugar', qty: '3Kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Idili milaga podi', qty: '400 gm', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Saambar podi', qty: '200 gm', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'idili arisi', qty: '5Kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Biriyani arisi', qty: '10 KG', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'saapadu arisi', qty: '25 Kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'pachcha arisi', qty: '2Kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Rava', qty: '2Kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Kothuma ,maavu', qty: '2Kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Magi', qty: '1 packet', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'semiya', qty: '2 pck', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'arisi maavu', qty: '1kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Nala Ennai (Mantra)', qty: '0.5 kg', category: 'Food', stockStatus: 'need_to_check' },
  { name: 'Pril', qty: '3Ltr', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'Sabeena', qty: '1 KG', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'Stainless scrub', qty: '6 number', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'plastic scrub', qty: '6 number', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'Lizol', qty: '2Ltr', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'Ariel', qty: '6Ltr', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'paste', qty: '4 (100 grm)', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'medimix', qty: '6', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'liril', qty: '3', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'brush', qty: '6', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'handwash', qty: '4', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'detol', qty: '2', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'harpic', qty: '1', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'shampooi', qty: '3 dozen', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'thuni soap', qty: '3', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'Garbage bag', qty: '', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'Othubatththi', qty: '', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'Tissue', qty: '', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'karpuram', qty: '', category: 'Non Food', stockStatus: 'need_to_check' },
  { name: 'thiri', qty: '', category: 'Non Food', stockStatus: 'need_to_check' },
];

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function normalizeGroceryKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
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

  // Detect tab-separated (Excel/Sheets copy-paste) vs CSV
  const firstLine = lines[0];
  const delimiter: ',' | '\t' = firstLine.includes('\t') ? '\t' : ',';
  const firstCols = parseDelimitedLine(firstLine, delimiter).map((h) => h.toLowerCase().trim());

  const looksLikeHeader = firstCols.some(
    (h) => h === 'item' || h === 'name' || h === 'quantity' || h === 'pantry status' || h === 'category'
  );

  const findIdx = (patterns: string[], fallback: number): number => {
    if (!looksLikeHeader) return fallback;
    const hit = firstCols.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));
    return hit;
  };

  const hasDoneCol = looksLikeHeader && firstCols[0] === 'done';
  const baseOffset = hasDoneCol ? 1 : 0;

  const itemIdx = findIdx(['item', 'name', 'product'], baseOffset);
  const qtyIdx = findIdx(['quantity', 'qty'], baseOffset + 1);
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

    const qty = qtyIdx >= 0 ? (cols[qtyIdx] ?? '').trim() : '';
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
      qty,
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

export function seedToGroceryItems(seed: MasterSeedRow[] = DEFAULT_MASTER_GROCERY_SEED): GroceryPantryItem[] {
  const nowIso = new Date().toISOString();
  return seed.map((row, idx) => ({
    id: `groc_m_${Date.now().toString(36)}_${idx}`,
    name: row.name,
    qty: row.qty,
    category: row.category,
    stockStatus: row.stockStatus,
    lastCheckedOn: row.lastCheckedOn,
    checked: false,
    updatedAt: nowIso,
  }));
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
  const masterQtyMap = new Map(masterItems.map((m) => [normalizeGroceryKey(m.name), m.qty]));
  const nowIso = new Date().toISOString();
  return items.map((item) => {
    if (targetIds && !targetIds.has(item.id)) return item;
    const nextQty = mode === 'blank' ? '' : masterQtyMap.get(normalizeGroceryKey(item.name)) ?? item.qty;
    return nextQty === item.qty ? item : { ...item, qty: nextQty, updatedAt: nowIso };
  });
}
