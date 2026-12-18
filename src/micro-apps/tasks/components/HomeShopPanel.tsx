import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingCart,
  Heart,
  ChefHat,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  ExternalLink,
  CheckSquare,
  Square,
  Package,
  Sparkles,
  ArrowUpRight,
  Search,
  RotateCcw,
  Pencil,
  X,
  List,
  LayoutGrid,
  Users,
  Link2,
  Flame,
  Timer,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Upload,
  ListChecks,
} from 'lucide-react';
import { fetchUrlPreview } from '../../../core/urlPreview';
import type {
  GroceryPantryItem,
  PantryStockStatus,
  RecipeItem,
  ReusableChecklist,
  WishlistItem,
} from '../types';

interface HomeShopPanelProps {
  groceryItems: GroceryPantryItem[];
  wishlistItems: WishlistItem[];
  wishlistMembers: string[];
  recipes: RecipeItem[];
  reusableChecklists: ReusableChecklist[];
  initialSubTab?: 'grocery' | 'wishlist' | 'recipes' | 'checklists';
  onSaveGrocery: (items: GroceryPantryItem[]) => void;
  onSaveWishlist: (items: WishlistItem[]) => void;
  onSaveWishlistMembers: (members: string[]) => void;
  onSaveRecipes: (items: RecipeItem[]) => void;
  onSaveChecklists: (items: ReusableChecklist[]) => void;
  onLogExpenseToFinance: (payload: {
    amount: number;
    category: string;
    subCategory?: string;
    notes: string;
  }) => Promise<void>;
  onCreateFinanceGoal: (payload: { name: string; targetAmount: number }) => Promise<void>;
  onNotify: (msg: string) => void;
}

const GROCERY_CATS: GroceryPantryItem['category'][] = [
  'Produce',
  'Dairy & Eggs',
  'Grains & Staples',
  'Spices & Oils',
  'Snacks & Drinks',
  'Cleaning & Home',
  'Personal Care',
  'Other',
];

const STOCK_META: Record<PantryStockStatus, { label: string; cls: string }> = {
  out_of_stock: { label: 'Need to Buy', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  running_low: { label: 'Running Low', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  in_pantry: { label: 'In Pantry', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

const formatINR = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

function playCookChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.82);
  } catch {}
}

export const HomeShopPanel: React.FC<HomeShopPanelProps> = ({
  groceryItems,
  wishlistItems,
  wishlistMembers,
  recipes,
  reusableChecklists,
  initialSubTab,
  onSaveGrocery,
  onSaveWishlist,
  onSaveWishlistMembers,
  onSaveRecipes,
  onSaveChecklists,
  onLogExpenseToFinance,
  onCreateFinanceGoal,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'grocery' | 'wishlist' | 'recipes' | 'checklists'>(
    initialSubTab || 'grocery'
  );
  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);
  const groceryImportRef = React.useRef<HTMLInputElement>(null);

  // Reusable Checklists state (Row-by-Row Builder — no plain textarea!)
  const [clTitle, setClTitle] = useState('');
  const [clCat, setClCat] = useState<ReusableChecklist['category']>('Home');
  const [clRows, setClRows] = useState<string[]>(['', '', '']);
  const [editingClId, setEditingClId] = useState<string | null>(null);
  const [clQuickAdd, setClQuickAdd] = useState<Record<string, string>>({});

  // ---- Grocery Sticker-List state (DEFAULT: LIST VIEW!) ----
  const [gViewMode, setGViewMode] = useState<'list' | 'cards'>('list');
  const [gFilter, setGFilter] = useState<'to_buy' | 'all' | 'running_low' | 'in_pantry' | 'checked'>('to_buy');
  const [gCatFilter, setGCatFilter] = useState<string>('ALL');
  const [gSearch, setGSearch] = useState('');
  const [editingGId, setEditingGId] = useState<string | null>(null);
  const [gName, setGName] = useState('');
  const [gQty, setGQty] = useState('1');
  const [gCat, setGCat] = useState<GroceryPantryItem['category']>('Produce');
  const [gStock, setGStock] = useState<PantryStockStatus>('out_of_stock');
  const [gPrice, setGPrice] = useState('');
  const [gLink, setGLink] = useState('');
  const [gImageUrl, setGImageUrl] = useState('');
  const [gFetchingUrl, setGFetchingUrl] = useState(false);
  const [copiedList, setCopiedList] = useState(false);

  // ---- Wishlist state (Personal or Someone + Member Manager) ----
  const allMembers = useMemo(
    () => ['Personal', ...wishlistMembers.filter((m) => m && m !== 'Personal')],
    [wishlistMembers]
  );
  const [wMemberFilter, setWMemberFilter] = useState<string>('ALL');
  const [newMemberName, setNewMemberName] = useState('');
  const [showMemberMgr, setShowMemberMgr] = useState(false);
  const [editingWId, setEditingWId] = useState<string | null>(null);
  const [wName, setWName] = useState('');
  const [wCat, setWCat] = useState<WishlistItem['category']>('Tech & Gadgets');
  const [wPrice, setWPrice] = useState('');
  const [wPriority, setWPriority] = useState<WishlistItem['priority']>('nice');
  const [wForPerson, setWForPerson] = useState<string>('Personal');
  const [wLink, setWLink] = useState('');
  const [wImageUrl, setWImageUrl] = useState('');
  const [wNotes, setWNotes] = useState('');
  const [wFetchingUrl, setWFetchingUrl] = useState(false);

  // ---- Recipes & Cook Mode state ----
  const [editingRId, setEditingRId] = useState<string | null>(null);
  const [rName, setRName] = useState('');
  const [rMeal, setRMeal] = useState<RecipeItem['mealType']>('Dinner');
  const [rDiet, setRDiet] = useState<RecipeItem['diet']>('veg');
  const [rPrep, setRPrep] = useState('30');
  const [rServings, setRServings] = useState('2');
  const [rIngredientsRaw, setRIngredientsRaw] = useState('');
  const [rSteps, setRSteps] = useState('');
  const [rLink, setRLink] = useState('');
  const [rImageUrl, setRImageUrl] = useState('');
  const [rFetchingUrl, setRFetchingUrl] = useState(false);
  const [rDietFilter, setRDietFilter] = useState<'all' | RecipeItem['diet']>('all');

  // Cook Mode Modal state
  const [cookRecipe, setCookRecipe] = useState<RecipeItem | null>(null);
  const [cookStepIdx, setCookStepIdx] = useState(0);
  const [cookCheckedIngs, setCookCheckedIngs] = useState<Record<number, boolean>>({});
  const [cookTimerSec, setCookTimerSec] = useState(0);
  const [cookTimerRunning, setCookTimerRunning] = useState(false);

  // Cook Mode timer + Screen Wake Lock
  useEffect(() => {
    if (!cookTimerRunning) return;
    const id = window.setInterval(() => {
      setCookTimerSec((prev) => {
        if (prev <= 1) {
          setCookTimerRunning(false);
          playCookChime();
          onNotify('🍳 Cooking Timer Complete!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [cookTimerRunning, onNotify]);

  useEffect(() => {
    if (!cookRecipe) return;
    let sentinel: { release?: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((s) => (sentinel = s)).catch(() => {});
    return () => {
      sentinel?.release?.().catch(() => {});
    };
  }, [cookRecipe]);

  const filteredGrocery = useMemo(() => {
    const q = gSearch.trim().toLowerCase();
    return groceryItems.filter((item) => {
      if (gFilter === 'to_buy' && item.stockStatus === 'in_pantry') return false;
      if (gFilter === 'running_low' && item.stockStatus !== 'running_low') return false;
      if (gFilter === 'in_pantry' && item.stockStatus !== 'in_pantry') return false;
      if (gFilter === 'checked' && !item.checked) return false;
      if (gCatFilter !== 'ALL' && item.category !== gCatFilter) return false;
      if (q && !`${item.name} ${item.category} ${item.notes || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [groceryItems, gFilter, gCatFilter, gSearch]);

  const checkedItems = useMemo(() => groceryItems.filter((i) => i.checked), [groceryItems]);
  const checkedTotal = useMemo(
    () => checkedItems.reduce((s, i) => s + (i.estPrice || 0), 0),
    [checkedItems]
  );

  // ---- Grocery Handlers ----
  const resetGroceryForm = () => {
    setEditingGId(null);
    setGName('');
    setGQty('1');
    setGCat('Produce');
    setGStock('out_of_stock');
    setGPrice('');
    setGLink('');
    setGImageUrl('');
  };

  const handleSaveGroceryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    if (editingGId) {
      onSaveGrocery(
        groceryItems.map((g) =>
          g.id === editingGId
            ? {
                ...g,
                name: gName.trim(),
                qty: gQty.trim() || '1',
                category: gCat,
                stockStatus: gStock,
                estPrice: Number(gPrice) || undefined,
                link: gLink.trim() || undefined,
                imageUrl: gImageUrl.trim() || undefined,
                updatedAt: new Date().toISOString(),
              }
            : g
        )
      );
      onNotify('Updated item');
    } else {
      const item: GroceryPantryItem = {
        id: `groc_${Date.now().toString(36)}`,
        name: gName.trim(),
        qty: gQty.trim() || '1',
        category: gCat,
        stockStatus: gStock,
        checked: false,
        estPrice: Number(gPrice) || undefined,
        link: gLink.trim() || undefined,
        imageUrl: gImageUrl.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };
      onSaveGrocery([item, ...groceryItems]);
    }
    resetGroceryForm();
  };

  const startEditGrocery = (item: GroceryPantryItem) => {
    setEditingGId(item.id);
    setGName(item.name);
    setGQty(item.qty);
    setGCat(item.category);
    setGStock(item.stockStatus);
    setGPrice(item.estPrice ? String(item.estPrice) : '');
    setGLink(item.link || '');
    setGImageUrl(item.imageUrl || '');
  };

  const handleFetchGroceryUrl = async () => {
    if (!gLink.trim()) return;
    setGFetchingUrl(true);
    const meta = await fetchUrlPreview(gLink);
    setGFetchingUrl(false);
    if (!meta) {
      onNotify('Could not fetch preview for that URL — you can enter details manually.');
      return;
    }
    if (!gName.trim() && meta.title) setGName(meta.title.slice(0, 70));
    if (meta.image) setGImageUrl(meta.image);
    onNotify('Fetched title & image from link!');
  };

  const handleCopyShoppingText = async () => {
    const list = filteredGrocery.length > 0 ? filteredGrocery : groceryItems;
    const lines = [
      `🛒 Orbit Shopping List (${new Date().toLocaleDateString()})`,
      ...list.map(
        (i) =>
          `${i.checked ? '☑' : '☐'} ${i.name} (${i.qty}) [${STOCK_META[i.stockStatus].label}]${
            i.estPrice ? ` — ₹${i.estPrice}` : ''
          }${i.link ? ` · ${i.link}` : ''}`
      ),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedList(true);
    setTimeout(() => setCopiedList(false), 2000);
    onNotify('Copied shopping checklist with checkboxes to clipboard!');
  };

  const handleExportShoppingExcelCsv = () => {
    const list = filteredGrocery.length > 0 ? filteredGrocery : groceryItems;
    const esc = (v: string | number | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Done', 'Item', 'Quantity', 'Category', 'Pantry Status', 'Est. Price (INR)', 'Purchase Link'];
    const rows = list.map((i) => [
      i.checked ? '☑' : '☐',
      i.name,
      i.qty,
      i.category,
      STOCK_META[i.stockStatus].label,
      i.estPrice || '',
      i.link || '',
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbit-shopping-list-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported Excel-ready shopping checklist (.csv) with checkboxes!');
  };

  const handleDownloadGroceryTemplate = () => {
    const header = ['Item', 'Quantity', 'Category', 'Pantry Status', 'Est. Price (INR)', 'Purchase Link', 'Notes'];
    const samples = [
      ['Organic Milk', '2L', 'Dairy & Eggs', 'Need to Buy', '140', '', 'A2 cow milk'],
      ['Basmati Rice', '5kg', 'Grains & Staples', 'In Pantry', '650', '', 'Half bag remaining'],
      ['Dishwash Liquid', '1L', 'Cleaning & Home', 'Running Low', '220', 'https://www.amazon.in', ''],
    ];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [header, ...samples].map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orbit-grocery-pantry-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded Grocery & Pantry CSV template!');
  };

  const handleImportGroceryCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = (await file.text()).replace(/^\uFEFF/, '');
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        onNotify('CSV file has no data rows.');
        return;
      }
      const parseRow = (line: string) => {
        const out: string[] = [];
        let cur = '';
        let inQ = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"' && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else if (ch === '"') {
            inQ = !inQ;
          } else if (ch === ',' && !inQ) {
            out.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        out.push(cur.trim());
        return out;
      };
      const hdr = parseRow(lines[0]).map((h) => h.toLowerCase());
      const hasDoneCol = hdr[0] === 'done';
      const offset = hasDoneCol ? 1 : 0;
      const existingNames = new Set(groceryItems.map((g) => g.name.toLowerCase()));
      const imported: GroceryPantryItem[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = parseRow(lines[i]);
        const name = cols[offset] || '';
        if (!name || existingNames.has(name.toLowerCase())) continue;
        const qty = cols[offset + 1] || '1';
        const rawCat = cols[offset + 2] || 'Other';
        const cat = (GROCERY_CATS.find((c) => c.toLowerCase() === rawCat.toLowerCase()) || 'Other') as GroceryPantryItem['category'];
        const rawStatus = (cols[offset + 3] || '').toLowerCase();
        const stockStatus: PantryStockStatus = rawStatus.includes('pantry') || rawStatus.includes('in stock')
          ? 'in_pantry'
          : rawStatus.includes('low')
          ? 'running_low'
          : 'out_of_stock';
        const estPrice = Number(String(cols[offset + 4] || '').replace(/[^0-9.]/g, '')) || undefined;
        const link = cols[offset + 5] || undefined;
        const notes = cols[offset + 6] || undefined;
        imported.push({
          id: `groc_${Date.now().toString(36)}_${i}`,
          name,
          qty,
          category: cat,
          stockStatus,
          checked: hasDoneCol ? cols[0].includes('☑') : false,
          estPrice,
          link,
          notes,
          updatedAt: new Date().toISOString(),
        });
        existingNames.add(name.toLowerCase());
      }
      if (imported.length === 0) {
        onNotify('No new items found to import (all rows already exist or empty).');
      } else {
        onSaveGrocery([...imported, ...groceryItems]);
        onNotify(`Imported ${imported.length} Grocery & Pantry item(s)!`);
      }
    } catch {
      onNotify('Could not parse CSV file — please use the Orbit template.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clTitle.trim()) return;
    const parsedItems = clRows
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text, idx) => ({ id: `ci_${Date.now().toString(36)}_${idx}`, text, done: false }));
    if (editingClId) {
      onSaveChecklists(
        reusableChecklists.map((c) =>
          c.id === editingClId
            ? {
                ...c,
                title: clTitle.trim(),
                category: clCat,
                items: parsedItems.length > 0 ? parsedItems : c.items,
                updatedAt: new Date().toISOString(),
              }
            : c
        )
      );
      onNotify('Checklist updated');
    } else {
      const cl: ReusableChecklist = {
        id: `cl_${Date.now().toString(36)}`,
        title: clTitle.trim(),
        category: clCat,
        items: parsedItems,
        updatedAt: new Date().toISOString(),
      };
      onSaveChecklists([cl, ...reusableChecklists]);
      onNotify(`Created reusable checklist "${cl.title}"!`);
    }
    setEditingClId(null);
    setClTitle('');
    setClRows(['', '', '']);
  };

  const handleCheckoutCheckedToFinance = async () => {
    if (checkedItems.length === 0) return;
    const total = checkedTotal > 0 ? checkedTotal : Number(window.prompt('Enter total grocery bill amount (₹):', '500') || 0);
    if (total > 0) {
      await onLogExpenseToFinance({
        amount: total,
        category: 'Food',
        subCategory: 'Grocery',
        notes: `Shopping Checkout (${checkedItems.map((i) => i.name).slice(0, 5).join(', ')}${checkedItems.length > 5 ? '...' : ''})`,
      });
    }
    onSaveGrocery(
      groceryItems.map((i) =>
        i.checked ? { ...i, stockStatus: 'in_pantry', checked: false, updatedAt: new Date().toISOString() } : i
      )
    );
    onNotify(`Moved ${checkedItems.length} bought item(s) to In Pantry${total > 0 ? ` & logged ${formatINR(total)} to Finances!` : '!'}`);
  };

  // ---- Wishlist Handlers ----
  const resetWishlistForm = () => {
    setEditingWId(null);
    setWName('');
    setWCat('Tech & Gadgets');
    setWPrice('');
    setWPriority('nice');
    setWForPerson('Personal');
    setWLink('');
    setWImageUrl('');
    setWNotes('');
  };

  const handleSaveWishlistItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    if (editingWId) {
      onSaveWishlist(
        wishlistItems.map((w) =>
          w.id === editingWId
            ? {
                ...w,
                name: wName.trim(),
                category: wCat,
                targetPrice: Number(wPrice) || 0,
                priority: wPriority,
                forPerson: wForPerson || 'Personal',
                link: wLink.trim() || undefined,
                imageUrl: wImageUrl.trim() || undefined,
                notes: wNotes.trim() || undefined,
                updatedAt: new Date().toISOString(),
              }
            : w
        )
      );
      onNotify('Wishlist item updated');
    } else {
      const item: WishlistItem = {
        id: `wish_${Date.now().toString(36)}`,
        name: wName.trim(),
        category: wCat,
        targetPrice: Number(wPrice) || 0,
        savedAmount: 0,
        priority: wPriority,
        status: 'saving',
        forPerson: wForPerson || 'Personal',
        link: wLink.trim() || undefined,
        imageUrl: wImageUrl.trim() || undefined,
        notes: wNotes.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };
      onSaveWishlist([item, ...wishlistItems]);
    }
    resetWishlistForm();
  };

  const startEditWishlist = (w: WishlistItem) => {
    setEditingWId(w.id);
    setWName(w.name);
    setWCat(w.category);
    setWPrice(w.targetPrice ? String(w.targetPrice) : '');
    setWPriority(w.priority);
    setWForPerson(w.forPerson || 'Personal');
    setWLink(w.link || '');
    setWImageUrl(w.imageUrl || '');
    setWNotes(w.notes || '');
  };

  const handleFetchWishlistUrl = async () => {
    if (!wLink.trim()) return;
    setWFetchingUrl(true);
    const meta = await fetchUrlPreview(wLink);
    setWFetchingUrl(false);
    if (!meta) {
      onNotify('Could not auto-fetch link preview — paste an image URL or fill manually.');
      return;
    }
    if (!wName.trim() && meta.title) setWName(meta.title.slice(0, 80));
    if (meta.image) setWImageUrl(meta.image);
    if (!wNotes.trim() && meta.publisher) setWNotes(`From ${meta.publisher}`);
    onNotify('Fetched product image & title from link!');
  };

  const handleAddMember = () => {
    const clean = newMemberName.trim();
    if (!clean || allMembers.includes(clean)) return;
    onSaveWishlistMembers([...wishlistMembers, clean]);
    setWForPerson(clean);
    setNewMemberName('');
    onNotify(`Added member "${clean}"`);
  };

  const handleRemoveMember = (member: string) => {
    if (member === 'Personal') return;
    onSaveWishlistMembers(wishlistMembers.filter((m) => m !== member));
    if (wMemberFilter === member) setWMemberFilter('ALL');
    if (wForPerson === member) setWForPerson('Personal');
  };

  // ---- Recipe Handlers ----
  const resetRecipeForm = () => {
    setEditingRId(null);
    setRName('');
    setRMeal('Dinner');
    setRDiet('veg');
    setRPrep('30');
    setRServings('2');
    setRIngredientsRaw('');
    setRSteps('');
    setRLink('');
    setRImageUrl('');
  };

  const handleSaveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rName.trim()) return;
    const ingredients = rIngredientsRaw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, qty] = line.split('-').map((s) => s.trim());
        return { name: name || line, qty: qty || '1' };
      });
    if (editingRId) {
      onSaveRecipes(
        recipes.map((r) =>
          r.id === editingRId
            ? {
                ...r,
                name: rName.trim(),
                mealType: rMeal,
                diet: rDiet,
                prepMins: Number(rPrep) || 20,
                servings: Number(rServings) || 2,
                ingredients,
                steps: rSteps.trim(),
                link: rLink.trim() || undefined,
                imageUrl: rImageUrl.trim() || undefined,
                updatedAt: new Date().toISOString(),
              }
            : r
        )
      );
      onNotify('Recipe updated');
    } else {
      const rec: RecipeItem = {
        id: `rec_${Date.now().toString(36)}`,
        name: rName.trim(),
        mealType: rMeal,
        diet: rDiet,
        prepMins: Number(rPrep) || 20,
        servings: Number(rServings) || 2,
        ingredients,
        steps: rSteps.trim(),
        link: rLink.trim() || undefined,
        imageUrl: rImageUrl.trim() || undefined,
        rating: 5,
        updatedAt: new Date().toISOString(),
      };
      onSaveRecipes([rec, ...recipes]);
    }
    resetRecipeForm();
  };

  const startEditRecipe = (r: RecipeItem) => {
    setEditingRId(r.id);
    setRName(r.name);
    setRMeal(r.mealType);
    setRDiet(r.diet);
    setRPrep(String(r.prepMins));
    setRServings(String(r.servings));
    setRIngredientsRaw(r.ingredients.map((i) => `${i.name} - ${i.qty}`).join('\n'));
    setRSteps(r.steps);
    setRLink(r.link || '');
    setRImageUrl(r.imageUrl || '');
  };

  const handleFetchRecipeUrl = async () => {
    if (!rLink.trim()) return;
    setRFetchingUrl(true);
    const meta = await fetchUrlPreview(rLink);
    setRFetchingUrl(false);
    if (!meta) return;
    if (!rName.trim() && meta.title) setRName(meta.title.slice(0, 80));
    if (meta.image) setRImageUrl(meta.image);
    onNotify('Fetched recipe photo & title from link!');
  };

  const openCookMode = (recipe: RecipeItem) => {
    setCookRecipe(recipe);
    setCookStepIdx(0);
    setCookCheckedIngs({});
    setCookTimerSec(0);
    setCookTimerRunning(false);
  };

  const handleSendMissingIngredientsToGrocery = (recipe: RecipeItem) => {
    const inPantryNames = new Set(
      groceryItems.filter((g) => g.stockStatus === 'in_pantry').map((g) => g.name.toLowerCase())
    );
    const existingBuyNames = new Set(
      groceryItems.filter((g) => g.stockStatus !== 'in_pantry').map((g) => g.name.toLowerCase())
    );
    const toAdd: GroceryPantryItem[] = [];
    for (const ing of recipe.ingredients) {
      const key = ing.name.toLowerCase();
      if (!inPantryNames.has(key) && !existingBuyNames.has(key)) {
        toAdd.push({
          id: `groc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: ing.name,
          qty: ing.qty || '1',
          category: 'Produce',
          stockStatus: 'out_of_stock',
          checked: false,
          notes: `For recipe: ${recipe.name}`,
          updatedAt: new Date().toISOString(),
        });
      }
    }
    if (toAdd.length === 0) {
      onNotify(`All ingredients for "${recipe.name}" are already in your Pantry or Shopping List!`);
      return;
    }
    onSaveGrocery([...toAdd, ...groceryItems]);
    onNotify(`Added ${toAdd.length} missing ingredient(s) from "${recipe.name}" to Grocery List!`);
    setSubTab('grocery');
    setGFilter('to_buy');
  };

  const cookStepsList = useMemo(() => {
    if (!cookRecipe?.steps) return ['No step-by-step instructions added yet.'];
    const lines = cookRecipe.steps
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return lines.length > 0 ? lines : [cookRecipe.steps];
  }, [cookRecipe]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#12151E] border border-white/8">
          <button
            type="button"
            onClick={() => setSubTab('grocery')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'grocery'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Grocery &amp; Pantry ({groceryItems.filter((i) => i.stockStatus !== 'in_pantry').length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('wishlist')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'wishlist'
                ? 'bg-pink-500/20 text-pink-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            Long-Term Wishlist ({wishlistItems.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('recipes')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'recipes'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            Recipes &amp; Cook Mode ({recipes.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('checklists')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'checklists'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Reusable Checklists ({reusableChecklists.length})
          </button>
        </div>
      </div>

      {/* ================= GROCERY & PANTRY STICKER-LIST ================= */}
      {subTab === 'grocery' && (
        <div className="space-y-4">
          {/* Quick Add / Edit Bar */}
          <form
            onSubmit={handleSaveGroceryItem}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-7 gap-2"
          >
            <input
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="Item (e.g. Organic Milk, Basmati Rice)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <input
              value={gQty}
              onChange={(e) => setGQty(e.target.value)}
              placeholder="Qty (e.g. 2L, 5kg)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <select
              value={gCat}
              onChange={(e) => setGCat(e.target.value as GroceryPantryItem['category'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              {GROCERY_CATS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={gStock}
              onChange={(e) => setGStock(e.target.value as PantryStockStatus)}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="out_of_stock">Out of Stock (Buy)</option>
              <option value="running_low">Running Low</option>
              <option value="in_pantry">In Pantry</option>
            </select>
            <input
              type="number"
              min="0"
              value={gPrice}
              onChange={(e) => setGPrice(e.target.value)}
              placeholder="Est ₹"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingGId ? 'Save' : 'Add'}
              </button>
              {editingGId && (
                <button
                  type="button"
                  onClick={resetGroceryForm}
                  className="p-2 rounded-xl bg-white/8 text-slate-300 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="sm:col-span-7 flex flex-wrap items-center gap-2">
              <input
                value={gLink}
                onChange={(e) => setGLink(e.target.value)}
                placeholder="Optional Store / Blinkit / Amazon Link (https://...)"
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
              />
              {gLink.trim().startsWith('http') && (
                <button
                  type="button"
                  disabled={gFetchingUrl}
                  onClick={handleFetchGroceryUrl}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {gFetchingUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2 className="w-3 h-3" />}
                  Fetch Link Info
                </button>
              )}
            </div>
          </form>

          {/* Filter, View Switcher (List Default!) & Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#12151E] border border-white/8">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['to_buy', '🛒 To Buy'],
                  ['running_low', '⚠️ Running Low'],
                  ['in_pantry', '📦 In Pantry'],
                  ['checked', `☑ In Cart (${checkedItems.length})`],
                  ['all', 'All'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGFilter(id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                    gFilter === id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
              <select
                value={gCatFilter}
                onChange={(e) => setGCatFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-[11px] text-slate-300"
              >
                <option value="ALL">All Aisles</option>
                {GROCERY_CATS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <div className="relative">
                <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={gSearch}
                  onChange={(e) => setGSearch(e.target.value)}
                  placeholder="Search..."
                  className="pl-7 pr-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-[11px] text-white w-28"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* List (Default) | Cards Switcher */}
              <div className="flex items-center p-0.5 rounded-xl bg-[#0B0D12] border border-white/10">
                <button
                  type="button"
                  onClick={() => setGViewMode('list')}
                  className={`p-1.5 rounded-lg cursor-pointer ${gViewMode === 'list' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'}`}
                  title="List View (Default)"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setGViewMode('cards')}
                  className={`p-1.5 rounded-lg cursor-pointer ${gViewMode === 'cards' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'}`}
                  title="Card View"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopyShoppingText}
                className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                {copiedList ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Text
              </button>
              <button
                type="button"
                onClick={handleExportShoppingExcelCsv}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-[11px] font-semibold text-indigo-300 flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={handleDownloadGroceryTemplate}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                title="Download blank CSV template for bulk upload"
              >
                <Download className="w-3 h-3" />
                Template
              </button>
              <button
                type="button"
                onClick={() => groceryImportRef.current?.click()}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Import CSV
              </button>
              <input
                ref={groceryImportRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportGroceryCsv}
                className="hidden"
              />
              {checkedItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleCheckoutCheckedToFinance}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  Checkout ({checkedItems.length}) → Pantry &amp; Finances
                </button>
              )}
            </div>
          </div>

          {/* DEFAULT LIST VIEW */}
          {filteredGrocery.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
              No items in this view. Add groceries above or send missing ingredients from Recipes!
            </div>
          ) : gViewMode === 'list' ? (
            <div className="rounded-2xl bg-[#12151E] border border-white/10 divide-y divide-white/6 overflow-hidden">
              {filteredGrocery.map((item) => (
                <div
                  key={item.id}
                  className={`px-3.5 py-2.5 flex flex-wrap items-center gap-3 transition ${
                    item.checked ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onSaveGrocery(
                        groceryItems.map((g) => (g.id === item.id ? { ...g, checked: !g.checked } : g))
                      )
                    }
                    className="text-emerald-400 cursor-pointer shrink-0"
                  >
                    {item.checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-500" />}
                  </button>
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className={`text-xs font-bold ${item.checked ? 'line-through text-slate-400' : 'text-white'}`}>
                      {item.name}
                    </span>
                    <span className="ml-2 text-[11px] font-mono text-slate-300">{item.qty}</span>
                    <span className="ml-2 text-[10px] text-slate-500">· {item.category}</span>
                    {item.estPrice ? (
                      <span className="ml-2 text-[11px] text-emerald-300 font-semibold">
                        {formatINR(item.estPrice)}
                      </span>
                    ) : null}
                  </div>
                  <select
                    value={item.stockStatus}
                    onChange={(e) =>
                      onSaveGrocery(
                        groceryItems.map((g) =>
                          g.id === item.id
                            ? { ...g, stockStatus: e.target.value as PantryStockStatus, updatedAt: new Date().toISOString() }
                            : g
                        )
                      )
                    }
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${STOCK_META[item.stockStatus].cls}`}
                  >
                    <option value="out_of_stock" className="bg-[#0B0D12] text-rose-300">Need to Buy</option>
                    <option value="running_low" className="bg-[#0B0D12] text-amber-300">Running Low</option>
                    <option value="in_pantry" className="bg-[#0B0D12] text-emerald-300">In Pantry</option>
                  </select>
                  <div className="flex items-center gap-1">
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300"
                        title="Open link"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditGrocery(item)}
                      className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveGrocery(groceryItems.filter((g) => g.id !== item.id))}
                      className="p-1 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredGrocery.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border transition flex flex-col justify-between gap-2.5 ${
                    item.checked ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-[#12151E] border-white/10'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveGrocery(
                          groceryItems.map((g) => (g.id === item.id ? { ...g, checked: !g.checked } : g))
                        )
                      }
                      className="mt-0.5 text-emerald-400 cursor-pointer shrink-0"
                    >
                      {item.checked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-500" />}
                    </button>
                    {item.imageUrl && (
                      <img src={item.imageUrl} alt={item.name} className="w-10 h-10 rounded-xl object-cover border border-white/10 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-bold ${item.checked ? 'line-through text-slate-400' : 'text-white'}`}>
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {item.qty} · {item.category}
                        {item.estPrice ? ` · ${formatINR(item.estPrice)}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/6">
                    <select
                      value={item.stockStatus}
                      onChange={(e) =>
                        onSaveGrocery(
                          groceryItems.map((g) =>
                            g.id === item.id ? { ...g, stockStatus: e.target.value as PantryStockStatus } : g
                          )
                        )
                      }
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold ${STOCK_META[item.stockStatus].cls}`}
                    >
                      <option value="out_of_stock" className="bg-[#0B0D12] text-rose-300">Need to Buy</option>
                      <option value="running_low" className="bg-[#0B0D12] text-amber-300">Running Low</option>
                      <option value="in_pantry" className="bg-[#0B0D12] text-emerald-300">In Pantry</option>
                    </select>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => startEditGrocery(item)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onSaveGrocery(groceryItems.filter((g) => g.id !== item.id))} className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= LONG-TERM WISHLIST (PERSONAL OR FOR SOMEONE + URL PREVIEW) ================= */}
      {subTab === 'wishlist' && (
        <div className="space-y-4">
          {/* Member Filter & Add/Remove Member Bar */}
          <div className="p-3 rounded-2xl bg-[#12151E] border border-white/8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 mr-1">
                <Users className="w-3.5 h-3.5 text-pink-400" /> For:
              </span>
              <button
                type="button"
                onClick={() => setWMemberFilter('ALL')}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                  wMemberFilter === 'ALL' ? 'bg-pink-500/20 text-pink-300' : 'bg-white/5 text-slate-400'
                }`}
              >
                All ({wishlistItems.length})
              </button>
              {allMembers.map((mem) => (
                <span
                  key={mem}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold ${
                    wMemberFilter === mem ? 'bg-pink-500/20 text-pink-300' : 'bg-white/5 text-slate-300'
                  }`}
                >
                  <button type="button" onClick={() => setWMemberFilter(mem)} className="cursor-pointer">
                    {mem}
                  </button>
                  {mem !== 'Personal' && showMemberMgr && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(mem)}
                      className="text-rose-400 hover:text-rose-300 ml-0.5 cursor-pointer"
                      title={`Remove ${mem}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowMemberMgr((s) => !s)}
              className="px-2.5 py-1 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
            >
              {showMemberMgr ? 'Done' : '+ Add / Remove Member'}
            </button>
          </div>

          {showMemberMgr && (
            <div className="p-3 rounded-2xl bg-[#12151E] border border-pink-500/30 flex items-center gap-2">
              <input
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Add member (e.g. Partner, Amma, Appa, Friend)"
                className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAddMember}
                className="px-3.5 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs cursor-pointer"
              >
                Add Member
              </button>
            </div>
          )}

          {/* Add / Edit Wishlist Form */}
          <form
            onSubmit={handleSaveWishlistItem}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <input
              value={wName}
              onChange={(e) => setWName(e.target.value)}
              placeholder="Long-term item (e.g. Dyson Vacuum, MacBook Air)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={wForPerson}
              onChange={(e) => setWForPerson(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-pink-200"
            >
              {allMembers.map((m) => (
                <option key={m} value={m}>
                  For: {m}
                </option>
              ))}
            </select>
            <select
              value={wCat}
              onChange={(e) => setWCat(e.target.value as WishlistItem['category'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option>Tech &amp; Gadgets</option>
              <option>Home &amp; Appliance</option>
              <option>Fashion</option>
              <option>Travel &amp; Gear</option>
              <option>Health &amp; Fitness</option>
              <option>Gift</option>
              <option>Other</option>
            </select>
            <input
              type="number"
              min="0"
              value={wPrice}
              onChange={(e) => setWPrice(e.target.value)}
              placeholder="Target Price ₹"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <select
              value={wPriority}
              onChange={(e) => setWPriority(e.target.value as WishlistItem['priority'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="must">Must Have</option>
              <option value="nice">Nice to Have</option>
              <option value="dream">Dream</option>
            </select>

            <div className="sm:col-span-3 flex items-center gap-1.5">
              <input
                value={wLink}
                onChange={(e) => setWLink(e.target.value)}
                placeholder="Product Link (https://amazon.in/...)"
                className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
              />
              {wLink.trim().startsWith('http') && (
                <button
                  type="button"
                  disabled={wFetchingUrl}
                  onClick={handleFetchWishlistUrl}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {wFetchingUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2 className="w-3 h-3" />}
                  Fetch Image
                </button>
              )}
            </div>
            <input
              value={wNotes}
              onChange={(e) => setWNotes(e.target.value)}
              placeholder="Notes (e.g. Wait for Diwali sale)"
              className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 px-3 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingWId ? 'Update' : 'Add Wish'}
              </button>
              {editingWId && (
                <button type="button" onClick={resetWishlistForm} className="p-1.5 rounded-xl bg-white/8 text-slate-300 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {wishlistItems
              .filter((w) => wMemberFilter === 'ALL' || (w.forPerson || 'Personal') === wMemberFilter)
              .map((w) => (
                <div
                  key={w.id}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    w.status === 'purchased'
                      ? 'bg-emerald-500/8 border-emerald-500/25 opacity-75'
                      : 'bg-[#12151E] border-white/10'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {w.imageUrl && (
                      <img
                        src={w.imageUrl}
                        alt={w.name}
                        className="w-16 h-16 rounded-xl object-cover border border-white/10 shrink-0 bg-[#0B0D12]"
                      />
                    )}
                    <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-sm font-bold ${w.status === 'purchased' ? 'line-through text-slate-400' : 'text-white'}`}>
                            {w.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-500/15 text-pink-300">
                            {w.forPerson || 'Personal'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                            {w.category}
                          </span>
                        </div>
                        {w.notes && <p className="text-[11px] text-slate-400 mt-1">{w.notes}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-pink-300">{formatINR(w.targetPrice)}</div>
                        <span className="text-[10px] uppercase font-bold text-slate-400">{w.priority}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                    {!w.syncedToFinanceGoal && w.status !== 'purchased' && w.targetPrice > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onCreateFinanceGoal({ name: w.name, targetAmount: w.targetPrice });
                          onSaveWishlist(
                            wishlistItems.map((x) => (x.id === w.id ? { ...x, syncedToFinanceGoal: true } : x))
                          );
                          onNotify(`Created Savings Goal "${w.name}" in Orbit Finances!`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> Add to Finance Goals
                      </button>
                    )}
                    {w.status !== 'purchased' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          if (w.targetPrice > 0) {
                            await onLogExpenseToFinance({
                              amount: w.targetPrice,
                              category: 'Shopping',
                              subCategory: w.category,
                              notes: `Wishlist Purchased (${w.forPerson || 'Personal'}): ${w.name}`,
                            });
                          }
                          onSaveWishlist(
                            wishlistItems.map((x) => (x.id === w.id ? { ...x, status: 'purchased' } : x))
                          );
                          onNotify(`Marked "${w.name}" purchased & logged to Finances!`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUpRight className="w-3 h-3" /> Bought → Log
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onSaveWishlist(
                            wishlistItems.map((x) => (x.id === w.id ? { ...x, status: 'saving' } : x))
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-white/5 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reopen
                      </button>
                    )}
                    {w.link && (
                      <a
                        href={w.link}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300 text-[11px] flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Link
                      </a>
                    )}
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditWishlist(w)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveWishlist(wishlistItems.filter((x) => x.id !== w.id))}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ================= RECIPES & INTERACTIVE COOK MODE ================= */}
      {subTab === 'recipes' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveRecipe}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
              <input
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                placeholder="Recipe Name (e.g. Paneer Butter Masala)"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                required
              />
              <select
                value={rMeal}
                onChange={(e) => setRMeal(e.target.value as RecipeItem['mealType'])}
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
              >
                <option>Breakfast</option>
                <option>Lunch</option>
                <option>Dinner</option>
                <option>Snack</option>
                <option>Festive</option>
                <option>Drink / Dessert</option>
              </select>
              <select
                value={rDiet}
                onChange={(e) => setRDiet(e.target.value as RecipeItem['diet'])}
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
              >
                <option value="veg">Veg</option>
                <option value="non-veg">Non-Veg</option>
                <option value="egg">Egg</option>
                <option value="vegan">Vegan</option>
              </select>
              <input
                type="number"
                value={rPrep}
                onChange={(e) => setRPrep(e.target.value)}
                placeholder="Mins"
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
              <input
                type="number"
                value={rServings}
                onChange={(e) => setRServings(e.target.value)}
                placeholder="Servings"
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <textarea
                rows={3}
                value={rIngredientsRaw}
                onChange={(e) => setRIngredientsRaw(e.target.value)}
                placeholder={'Ingredients (one per line: Name - Qty)\nPaneer - 250g\nTomatoes - 3\nButter - 2 tbsp'}
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white font-mono"
              />
              <textarea
                rows={3}
                value={rSteps}
                onChange={(e) => setRSteps(e.target.value)}
                placeholder={'Steps (one step per line for Cook Mode!)\n1. Sauté onions & tomatoes\n2. Blend into smooth gravy\n3. Simmer with paneer for 8 mins'}
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={rLink}
                onChange={(e) => setRLink(e.target.value)}
                placeholder="YouTube / Blog Recipe Link (optional)"
                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
              />
              {rLink.trim().startsWith('http') && (
                <button
                  type="button"
                  disabled={rFetchingUrl}
                  onClick={handleFetchRecipeUrl}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {rFetchingUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2 className="w-3 h-3" />}
                  Fetch Photo
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingRId ? 'Update Recipe' : 'Save Recipe'}
              </button>
              {editingRId && (
                <button type="button" onClick={resetRecipeForm} className="p-1.5 rounded-xl bg-white/8 text-slate-300 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="flex items-center gap-1.5">
            {(['all', 'veg', 'non-veg', 'egg', 'vegan'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRDietFilter(d)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold uppercase cursor-pointer ${
                  rDietFilter === d ? 'bg-amber-500/20 text-amber-300' : 'bg-white/5 text-slate-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recipes
              .filter((r) => rDietFilter === 'all' || r.diet === rDietFilter)
              .map((r) => (
                <div key={r.id} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-2.5">
                  <div className="flex items-start gap-3">
                    {r.imageUrl && (
                      <img src={r.imageUrl} alt={r.name} className="w-16 h-16 rounded-xl object-cover border border-white/10 shrink-0" />
                    )}
                    <div className="flex-1 flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{r.name}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300">
                            {r.diet}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {r.mealType} · ⏱ {r.prepMins} min · 🍽 {r.servings} servings
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => startEditRecipe(r)} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer" title="Edit Recipe">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => onSaveRecipes(recipes.filter((x) => x.id !== r.id))} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {r.ingredients.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {r.ingredients.map((ing, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-lg bg-[#0B0D12] border border-white/8 text-[11px] text-slate-300">
                          {ing.name} <span className="text-slate-500">({ing.qty})</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                    <button
                      type="button"
                      onClick={() => openCookMode(r)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5" /> Start Cook Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendMissingIngredientsToGrocery(r)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5" /> Missing → Grocery
                    </button>
                    {r.link && (
                      <a href={r.link} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-white/5 text-indigo-300 text-[11px] flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" /> Link
                      </a>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ================= REUSABLE CHECKLISTS (ROW-BY-ROW STICKER BUILDER) ================= */}
      {subTab === 'checklists' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveChecklist}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                <ListChecks className="w-4 h-4" />
                {editingClId ? 'Edit Reusable Checklist' : 'Create Reusable Sticker Checklist'}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-slate-500">Quick Starter:</span>
                {(
                  [
                    ['Exam Day Kit', 'Routine', ['Hall Ticket / Admit Card', 'Photo ID Card', '2 Blue/Black Pens', 'Pencil, Eraser & Scale', 'Transparent Water Bottle', 'Analog Watch']],
                    ['Leaving Home', 'Home', ['Turn off gas regulator', 'Switch off geyser & AC', 'Lock balcony & back door', 'Keys + Wallet + Phone']],
                    ['Weekend Trip', 'Travel', ['Phone Charger & Powerbank', 'Clothes & Innerwear', 'Toiletries & Medicines', 'ID Proof & Cash']],
                  ] as const
                ).map(([presetTitle, presetCat, presetItems]) => (
                  <button
                    key={presetTitle}
                    type="button"
                    onClick={() => {
                      setClTitle(presetTitle);
                      setClCat(presetCat);
                      setClRows([...presetItems]);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white/6 hover:bg-white/12 text-[10px] text-slate-300 cursor-pointer"
                  >
                    + {presetTitle}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                value={clTitle}
                onChange={(e) => setClTitle(e.target.value)}
                placeholder="Checklist Name (e.g. Exam Day Kit, Leaving Home)"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                required
              />
              <select
                value={clCat}
                onChange={(e) => setClCat(e.target.value as ReusableChecklist['category'])}
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
              >
                <option>Home</option>
                <option>Travel</option>
                <option>Work</option>
                <option>Vehicle</option>
                <option>Routine</option>
                <option>Other</option>
              </select>
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {editingClId ? 'Save' : 'Create'}
                </button>
                {editingClId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClId(null);
                      setClTitle('');
                      setClRows(['', '', '']);
                    }}
                    className="p-2 rounded-xl bg-white/8 text-slate-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Row-by-Row Checklist Builder */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Checklist Items (each item is its own row — press Enter to add next row)</span>
                <button
                  type="button"
                  onClick={() => setClRows((prev) => [...prev, ''])}
                  className="text-cyan-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Row
                </button>
              </div>
              {clRows.map((rowVal, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-5 text-[10px] font-mono text-slate-500 text-right">{idx + 1}.</span>
                  <Square className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <input
                    value={rowVal}
                    onChange={(e) =>
                      setClRows((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setClRows((prev) => [...prev.slice(0, idx + 1), '', ...prev.slice(idx + 1)]);
                      }
                    }}
                    placeholder={`Item ${idx + 1} (e.g. Hall Ticket, Pens, Charger)`}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={clRows.length <= 1}
                    onClick={() => setClRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                    title="Remove row"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reusableChecklists.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No reusable checklists yet. Create templates like Leaving Home, Packing, Car Service, or Weekly Cleaning — reset checks in 1 click anytime!
              </div>
            ) : (
              reusableChecklists.map((cl) => {
                const doneCount = cl.items.filter((i) => i.done).length;
                const pct = cl.items.length > 0 ? Math.round((doneCount / cl.items.length) * 100) : 0;
                return (
                  <div key={cl.id} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{cl.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/15 text-cyan-300">
                            {cl.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {doneCount}/{cl.items.length} completed ({pct}%)
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onSaveChecklists(
                              reusableChecklists.map((x) =>
                                x.id === cl.id
                                  ? { ...x, items: x.items.map((it) => ({ ...it, done: false })) }
                                  : x
                              )
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[10px] font-semibold text-cyan-300 flex items-center gap-1 cursor-pointer"
                          title="Reset all checks to reuse"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClId(cl.id);
                            setClTitle(cl.title);
                            setClCat(cl.category);
                            setClRows(cl.items.length > 0 ? cl.items.map((i) => i.text) : ['']);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveChecklists(reusableChecklists.filter((x) => x.id !== cl.id))}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-white/8 overflow-hidden">
                      <div className="h-full bg-cyan-400 transition-all" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="space-y-1.5">
                      {cl.items.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() =>
                            onSaveChecklists(
                              reusableChecklists.map((x) =>
                                x.id === cl.id
                                  ? {
                                      ...x,
                                      items: x.items.map((y) =>
                                        y.id === it.id ? { ...y, done: !y.done } : y
                                      ),
                                    }
                                  : x
                              )
                            )
                          }
                          className={`w-full text-left px-2.5 py-1.5 rounded-xl border flex items-center gap-2 text-xs transition cursor-pointer ${
                            it.done
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-slate-400 line-through'
                              : 'bg-[#0B0D12] border-white/6 text-slate-200 hover:border-white/15'
                          }`}
                        >
                          {it.done ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className="flex-1">{it.text}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        value={clQuickAdd[cl.id] || ''}
                        onChange={(e) => setClQuickAdd((p) => ({ ...p, [cl.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (clQuickAdd[cl.id] || '').trim()) {
                            e.preventDefault();
                            const text = clQuickAdd[cl.id].trim();
                            onSaveChecklists(
                              reusableChecklists.map((x) =>
                                x.id === cl.id
                                  ? {
                                      ...x,
                                      items: [...x.items, { id: `ci_${Date.now().toString(36)}`, text, done: false }],
                                    }
                                  : x
                              )
                            );
                            setClQuickAdd((p) => ({ ...p, [cl.id]: '' }));
                          }
                        }}
                        placeholder="+ Add step & press Enter..."
                        className="flex-1 px-2.5 py-1 rounded-lg bg-[#0B0D12] border border-white/8 text-[11px] text-white"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= FULL-SCREEN KITCHEN COOK MODE MODAL ================= */}
      {cookRecipe && (
        <div className="fixed inset-0 z-50 bg-[#0B0D12]/96 backdrop-blur-xl flex flex-col p-4 sm:p-8 overflow-y-auto">
          <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                  <Flame className="w-4 h-4" /> Kitchen Cook Mode · Screen Kept Awake
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">{cookRecipe.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCookRecipe(null);
                  setCookTimerRunning(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" /> Exit Cook Mode
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1">
              {/* Left: Tap-to-check Ingredients + Kitchen Timer */}
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Ingredients Checklist ({Object.values(cookCheckedIngs).filter(Boolean).length}/{cookRecipe.ingredients.length})
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {cookRecipe.ingredients.map((ing, idx) => {
                      const done = Boolean(cookCheckedIngs[idx]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCookCheckedIngs((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className={`w-full text-left px-3 py-2 rounded-xl border flex items-center gap-2 text-xs transition cursor-pointer ${
                            done
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-slate-400 line-through'
                              : 'bg-[#0B0D12] border-white/8 text-white'
                          }`}
                        >
                          {done ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 text-slate-500 shrink-0" />}
                          <span className="font-semibold">{ing.name}</span>
                          <span className="ml-auto text-slate-400 font-mono">{ing.qty}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Kitchen Timer */}
                <div className="p-4 rounded-2xl bg-[#12151E] border border-amber-500/25 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Timer className="w-4 h-4" /> Kitchen Timer
                  </div>
                  <div className="text-3xl font-mono font-extrabold text-white text-center py-2">
                    {formatTimer(cookTimerSec)}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 5, 10, 15].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setCookTimerSec(m * 60);
                          setCookTimerRunning(true);
                        }}
                        className="py-1.5 rounded-lg bg-[#0B0D12] hover:bg-amber-500/20 border border-white/10 text-xs font-bold text-amber-300 cursor-pointer"
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCookTimerRunning((r) => !r)}
                      disabled={cookTimerSec === 0}
                      className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {cookTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {cookTimerRunning ? 'Pause' : 'Start'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCookTimerRunning(false);
                        setCookTimerSec(0);
                      }}
                      className="px-3 py-2 rounded-xl bg-white/8 text-xs text-slate-300 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Giant Focused Step-by-Step Card */}
              <div className="lg:col-span-2 p-6 rounded-3xl bg-[#12151E] border border-white/10 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                    <span className="font-bold uppercase tracking-wider text-amber-400">
                      Step {cookStepIdx + 1} of {cookStepsList.length}
                    </span>
                    <span>⏱ {cookRecipe.prepMins} mins · 🍽 {cookRecipe.servings} servings</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-6">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${((cookStepIdx + 1) / cookStepsList.length) * 100}%` }}
                    />
                  </div>
                  <p className="text-xl sm:text-2xl font-semibold text-white leading-relaxed">
                    {cookStepsList[cookStepIdx]}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    disabled={cookStepIdx === 0}
                    onClick={() => setCookStepIdx((i) => Math.max(0, i - 1))}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white text-sm font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous Step
                  </button>
                  {cookStepIdx < cookStepsList.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCookStepIdx((i) => Math.min(cookStepsList.length - 1, i + 1))}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold flex items-center gap-1 cursor-pointer"
                    >
                      Next Step <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCookRecipe(null);
                        onNotify(`🍽 Finished cooking "${cookRecipe.name}"!`);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold cursor-pointer"
                    >
                      ✓ Dish Ready! Finish
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
