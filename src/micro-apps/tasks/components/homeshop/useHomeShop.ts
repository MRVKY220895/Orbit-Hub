import React, { useEffect, useMemo, useState } from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { orbitConfirm, orbitPrompt } from '../../../../shell/ConfirmDialog';
import { fetchUrlPreview } from '../../../../core/urlPreview';
import type { GroceryPantryItem, GroceryQtyUnit, PantryStockStatus, RecipeItem, ReusableChecklist, WishlistItem } from '../../types';
import { GROCERY_CATS, STOCK_META, formatINR, playCookChime } from './homeShopMeta';
import {
  buildChecklistCsv,
  buildMasterSheetCsv,
  buildShareableChecklistUrl,
  formatQuantifiedQty,
  normalizeGroceryKey,
  parseGroceryMasterSheetText,
  parseQuantifiedQty,
  resetItemsQuantities,
  seedToGroceryItems,
  todayIsoDate,
  upsertItemsByName,
} from './groceryMaster';
import type { GroceryImportMode } from './GroceryMasterImportModal';

export interface HomeShopPanelProps {
  groceryItems: GroceryPantryItem[];
  groceryMasterItems?: GroceryPantryItem[];
  wishlistItems: WishlistItem[];
  wishlistMembers: string[];
  recipes: RecipeItem[];
  reusableChecklists: ReusableChecklist[];
  initialSubTab?: 'grocery' | 'wishlist' | 'recipes' | 'checklists';
  onSaveGrocery: (items: GroceryPantryItem[]) => void;
  onSaveGroceryMaster?: (items: GroceryPantryItem[]) => void;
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

export function useHomeShop({ groceryItems, groceryMasterItems = [], wishlistItems, wishlistMembers, recipes, reusableChecklists, initialSubTab, onSaveGrocery, onSaveGroceryMaster, onSaveWishlist, onSaveWishlistMembers, onSaveRecipes, onSaveChecklists, onLogExpenseToFinance, onCreateFinanceGoal, onNotify }: HomeShopPanelProps) {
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
  const [gFilter, setGFilter] = useState<'to_buy' | 'need_to_check' | 'running_low' | 'in_pantry' | 'not_required' | 'checked' | 'all'>('all');
  const [gCatFilter, setGCatFilter] = useState<string>('ALL');
  const [gSearch, setGSearch] = useState('');
  const [gBulkMode, setGBulkMode] = useState(false);
  const [gImportModalOpen, setGImportModalOpen] = useState(false);
  const [editingGId, setEditingGId] = useState<string | null>(null);
  const [gName, setGName] = useState('');
  const [gQty, setGQty] = useState('');
  const [gQtyUnit, setGQtyUnit] = useState<GroceryQtyUnit>('');
  const [gCat, setGCat] = useState<GroceryPantryItem['category']>('Food');
  const [gStock, setGStock] = useState<PantryStockStatus>('need_to_check');
  const [gLastChecked, setGLastChecked] = useState('');
  const [gPrice, setGPrice] = useState('');
  const [gLink, setGLink] = useState('');
  const [gImageUrl, setGImageUrl] = useState('');
  const [gFetchingUrl, setGFetchingUrl] = useState(false);
  const [copiedList, setCopiedList] = useState(false);
  const [shareLinkUrl, setShareLinkUrl] = useState<string | null>(null);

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

  const masterKeySet = useMemo(
    () => new Set(groceryMasterItems.map((m) => normalizeGroceryKey(m.name))),
    [groceryMasterItems]
  );

  const filteredGrocery = useMemo(() => {
    const q = gSearch.trim().toLowerCase();
    return groceryItems.filter((item) => {
      if (gFilter === 'to_buy' && item.stockStatus !== 'out_of_stock' && item.stockStatus !== 'running_low') return false;
      if (gFilter === 'need_to_check' && item.stockStatus !== 'need_to_check') return false;
      if (gFilter === 'running_low' && item.stockStatus !== 'running_low') return false;
      if (gFilter === 'in_pantry' && item.stockStatus !== 'in_pantry') return false;
      if (gFilter === 'not_required' && item.stockStatus !== 'not_required') return false;
      if (gFilter === 'checked' && !item.checked) return false;
      if (gCatFilter !== 'ALL' && item.category !== gCatFilter) return false;
      if (q && !`${item.name} ${item.qty} ${item.category} ${item.notes || ''} ${item.lastCheckedOn || ''}`.toLowerCase().includes(q)) return false;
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
    setGQty('');
    setGQtyUnit('');
    setGCat('Food');
    setGStock('need_to_check');
    setGLastChecked('');
    setGPrice('');
    setGLink('');
    setGImageUrl('');
  };

  const handleSaveGroceryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    const rawNum = gQty.trim() !== '' && !Number.isNaN(Number(gQty.trim())) ? Number(gQty.trim()) : undefined;
    const parsedQty =
      rawNum !== undefined
        ? { qtyValue: rawNum, qtyUnit: gQtyUnit, qty: formatQuantifiedQty(rawNum, gQtyUnit) }
        : parseQuantifiedQty(gQtyUnit ? `${gQty} ${gQtyUnit}` : gQty);
    if (editingGId) {
      onSaveGrocery(
        groceryItems.map((g) =>
          g.id === editingGId
            ? {
                ...g,
                name: gName.trim(),
                qty: parsedQty.qty,
                qtyValue: parsedQty.qtyValue,
                qtyUnit: parsedQty.qtyUnit,
                category: gCat,
                stockStatus: gStock,
                lastCheckedOn: gLastChecked || (g.stockStatus !== gStock ? todayIsoDate() : g.lastCheckedOn),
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
        qty: parsedQty.qty,
        qtyValue: parsedQty.qtyValue,
        qtyUnit: parsedQty.qtyUnit,
        category: gCat,
        stockStatus: gStock,
        lastCheckedOn: gLastChecked || undefined,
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

  const handleInlinePatchGrocery = (id: string, patch: Partial<GroceryPantryItem>) => {
    onSaveGrocery(
      groceryItems.map((g) =>
        g.id === id ? { ...g, ...patch, updatedAt: new Date().toISOString() } : g
      )
    );
  };

  const startEditGrocery = (item: GroceryPantryItem) => {
    setEditingGId(item.id);
    setGName(item.name);
    const pq =
      item.qtyValue !== undefined || item.qtyUnit !== undefined
        ? { qtyValue: item.qtyValue, qtyUnit: item.qtyUnit || ('' as GroceryQtyUnit), qty: item.qty }
        : parseQuantifiedQty(item.qty);
    setGQty(pq.qtyValue !== undefined ? String(pq.qtyValue) : item.qty);
    setGQtyUnit(pq.qtyUnit);
    setGCat(item.category);
    setGStock(item.stockStatus);
    setGLastChecked(item.lastCheckedOn || '');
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
            i.estPrice ? ` — ${getCurrencySymbol()}${i.estPrice}` : ''
          }${i.link ? ` · ${i.link}` : ''}`
      ),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedList(true);
    setTimeout(() => setCopiedList(false), 2000);
    onNotify('Copied shopping checklist with checkboxes to clipboard!');
  };

  const downloadCsvFile = (csv: string, fileName: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareChecklistLink = async () => {
    const actionable =
      gFilter === 'all'
        ? groceryItems.filter((i) => i.stockStatus === 'out_of_stock' || i.stockStatus === 'running_low')
        : filteredGrocery;
    const list = actionable.length > 0 ? actionable : filteredGrocery.length > 0 ? filteredGrocery : groceryItems;
    if (list.length === 0) {
      onNotify('Add items before creating a shopping checklist link.');
      return;
    }
    const url = buildShareableChecklistUrl(list, `Shopping Checklist (${todayIsoDate()})`);
    setShareLinkUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      onNotify(`Created & copied checklist link for ${list.length} item(s)!`);
    } catch {
      onNotify(`Checklist link ready for ${list.length} item(s) — copy or open below.`);
    }
  };

  const handleExportShoppingExcelCsv = () => {
    const list = filteredGrocery.length > 0 ? filteredGrocery : groceryItems;
    if (list.length === 0) {
      onNotify('No checklist items to export yet.');
      return;
    }
    downloadCsvFile(buildChecklistCsv(list), `orbit-checklist-items-${todayIsoDate()}.csv`);
    onNotify(`Exported ${list.length} checklist item(s)!`);
  };

  const handleExportMasterCsv = () => {
    const source = groceryMasterItems.length > 0 ? groceryMasterItems : groceryItems;
    if (source.length === 0) {
      onNotify('No Master List saved yet — export the blank Template instead.');
      return;
    }
    downloadCsvFile(buildMasterSheetCsv(source), `orbit-master-list-${todayIsoDate()}.csv`);
    onNotify(`Exported current Master List (${source.length} items)!`);
  };

  const handleDownloadGroceryTemplate = () => {
    downloadCsvFile(buildMasterSheetCsv(seedToGroceryItems()), 'orbit-master-list-template.csv');
    onNotify('Downloaded blank 5-column Master List template!');
  };

  const handleImportGroceryCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseGroceryMasterSheetText(await file.text());
      if (parsed.length === 0) {
        onNotify('No data rows found in CSV.');
        return;
      }
      const next = upsertItemsByName(groceryItems, parsed, { overwriteFields: false });
      const addedCount = next.length - groceryItems.length;
      if (addedCount === 0) {
        onNotify('No new items found (all rows already exist).');
      } else {
        onSaveGrocery(next);
        onNotify(`Imported ${addedCount} Grocery & Pantry item(s)!`);
      }
    } catch {
      onNotify('Could not parse CSV file — please use the Orbit Master template.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmMasterImport = (
    items: GroceryPantryItem[],
    mode: GroceryImportMode,
    options: { replacePantryWithMaster: boolean; resetStatusesOnApply: boolean }
  ) => {
    const prepared = options.resetStatusesOnApply
      ? items.map((i) => ({ ...i, stockStatus: 'need_to_check' as PantryStockStatus, checked: false }))
      : items;
    if (mode === 'add_to_master_and_pantry') {
      const nextMaster = upsertItemsByName(groceryMasterItems, prepared, { overwriteFields: true });
      const nextPantry = upsertItemsByName(groceryItems, prepared, { overwriteFields: true });
      onSaveGroceryMaster?.(nextMaster);
      onSaveGrocery(nextPantry);
      onNotify(`Added/updated ${prepared.length} item(s) in Master List & Pantry!`);
    } else {
      onSaveGroceryMaster?.(prepared);
      if (options.replacePantryWithMaster) {
        onSaveGrocery(prepared);
      }
      setGFilter('all');
      onNotify(
        `Replaced Master Sheet with ${prepared.length} item(s)${
          options.replacePantryWithMaster ? ' and updated Pantry!' : '!'
        }`
      );
    }
  };

  const handleSaveCurrentAsMaster = async () => {
    if (groceryItems.length === 0) {
      onNotify('Add items first before saving as Master Sheet.');
      return;
    }
    const ok = await orbitConfirm({
      title: 'Set Current List as Master Sheet',
      message: `Save all ${groceryItems.length} current items (names, quantities, categories) as your reusable Master Sheet baseline?`,
      confirmLabel: 'Save as Master',
      tone: 'primary',
    });
    if (!ok) return;
    onSaveGroceryMaster?.(groceryItems.map((i) => ({ ...i, checked: false })));
    onNotify(`Saved ${groceryItems.length} items as Master Sheet!`);
  };

  const handleLoadMasterToPantry = async (resetStatuses: boolean) => {
    if (groceryMasterItems.length === 0) {
      onNotify('No Master Sheet saved yet — import a sheet or click Save as Master.');
      return;
    }
    const ok = await orbitConfirm({
      title: resetStatuses ? 'Start Fresh Monthly Check' : 'Restore Master Sheet',
      message: resetStatuses
        ? `Load ${groceryMasterItems.length} items from Master Sheet with default quantities and reset all statuses to "Need to check"?`
        : `Replace active Pantry list with your ${groceryMasterItems.length}-item Master Sheet?`,
      confirmLabel: resetStatuses ? 'Start Monthly Check' : 'Load Master',
      tone: 'primary',
    });
    if (!ok) return;
    const loaded = groceryMasterItems.map((i) => ({
      ...i,
      stockStatus: resetStatuses ? ('need_to_check' as PantryStockStatus) : i.stockStatus,
      checked: false,
      updatedAt: new Date().toISOString(),
    }));
    onSaveGrocery(loaded);
    setGFilter(resetStatuses ? 'need_to_check' : 'all');
    onNotify(
      resetStatuses
        ? `Loaded ${loaded.length} items as "Need to check" for your new monthly check!`
        : `Restored ${loaded.length} items from Master Sheet!`
    );
  };

  const handleResetAllQuantities = async (mode: 'blank' | 'master') => {
    if (groceryItems.length === 0) return;
    if (mode === 'master' && groceryMasterItems.length === 0) {
      onNotify('No Master Sheet saved yet — cannot restore default quantities.');
      return;
    }
    const ok = await orbitConfirm({
      title: mode === 'blank' ? 'Clear All Quantities' : 'Reset Quantities to Master',
      message:
        mode === 'blank'
          ? `Blank out the Quantity field on all ${groceryItems.length} Pantry items?`
          : `Reset quantities of matching Pantry items back to your saved Master Sheet defaults?`,
      confirmLabel: mode === 'blank' ? 'Clear Qty' : 'Restore Qty',
      tone: 'primary',
    });
    if (!ok) return;
    onSaveGrocery(resetItemsQuantities(groceryItems, mode, groceryMasterItems));
    onNotify(mode === 'blank' ? 'Cleared all quantities.' : 'Restored quantities from Master Sheet!');
  };

  const handleAddItemsToMaster = (selected: GroceryPantryItem[]) => {
    if (selected.length === 0) return;
    const nextMaster = upsertItemsByName(groceryMasterItems, selected, { overwriteFields: true });
    onSaveGroceryMaster?.(nextMaster);
    onNotify(`Updated Master Sheet with ${selected.length} item(s) (${nextMaster.length} total in Master)!`);
  };

  const handleSaveBulkEdit = (nextItems: GroceryPantryItem[]) => {
    onSaveGrocery(nextItems);
    setGBulkMode(false);
    onNotify(`Saved ${nextItems.length} Grocery & Pantry item(s)!`);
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
    let total = checkedTotal;
    if (total <= 0) {
      const entered = await orbitPrompt({
        title: 'Log Grocery Checkout',
        message: 'Enter total grocery bill amount to record in Finances (or leave blank to skip):',
        defaultValue: '500',
        placeholder: 'e.g. 500',
        confirmLabel: 'Continue',
        cancelLabel: 'Skip',
        inputType: 'number',
      });
      total = entered ? Number(entered) || 0 : 0;
    }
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
        i.checked
          ? {
              ...i,
              stockStatus: 'in_pantry',
              lastCheckedOn: todayIsoDate(),
              checked: false,
              updatedAt: new Date().toISOString(),
            }
          : i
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
  return {
    allMembers,
    checkedItems,
    clCat,
    clQuickAdd,
    clRows,
    clTitle,
    cookCheckedIngs,
    cookRecipe,
    cookStepIdx,
    cookStepsList,
    cookTimerRunning,
    cookTimerSec,
    copiedList,
    editingClId,
    editingGId,
    editingRId,
    editingWId,
    filteredGrocery,
    formatTimer,
    gBulkMode,
    gCat,
    gCatFilter,
    gFetchingUrl,
    gFilter,
    gImportModalOpen,
    gLastChecked,
    gLink,
    gName,
    gPrice,
    gQty,
    gQtyUnit,
    gSearch,
    gStock,
    gViewMode,
    groceryImportRef,
    groceryItems,
    groceryMasterItems,
    handleAddItemsToMaster,
    handleAddMember,
    handleCheckoutCheckedToFinance,
    handleConfirmMasterImport,
    handleCopyShoppingText,
    handleDownloadGroceryTemplate,
    handleExportMasterCsv,
    handleExportShoppingExcelCsv,
    handleFetchGroceryUrl,
    handleFetchRecipeUrl,
    handleFetchWishlistUrl,
    handleImportGroceryCsv,
    handleInlinePatchGrocery,
    handleLoadMasterToPantry,
    handleRemoveMember,
    handleResetAllQuantities,
    handleSaveBulkEdit,
    handleSaveChecklist,
    handleSaveCurrentAsMaster,
    handleSaveGroceryItem,
    handleSaveRecipe,
    handleSaveWishlistItem,
    handleSendMissingIngredientsToGrocery,
    handleShareChecklistLink,
    masterKeySet,
    newMemberName,
    onCreateFinanceGoal,
    onLogExpenseToFinance,
    onNotify,
    onSaveChecklists,
    onSaveGrocery,
    onSaveRecipes,
    onSaveWishlist,
    onSaveWishlistMembers,
    openCookMode,
    rDiet,
    rDietFilter,
    rFetchingUrl,
    rIngredientsRaw,
    rLink,
    rMeal,
    rName,
    rPrep,
    rServings,
    rSteps,
    recipes,
    resetGroceryForm,
    resetRecipeForm,
    resetWishlistForm,
    reusableChecklists,
    setClCat,
    setClQuickAdd,
    setClRows,
    setClTitle,
    setCookCheckedIngs,
    setCookRecipe,
    setCookStepIdx,
    setCookTimerRunning,
    setCookTimerSec,
    setEditingClId,
    setGBulkMode,
    setGCat,
    setGCatFilter,
    setGFilter,
    setGImportModalOpen,
    setGLastChecked,
    setGLink,
    setGName,
    setGPrice,
    setGQty,
    setGQtyUnit,
    setGSearch,
    setGStock,
    setGViewMode,
    setNewMemberName,
    setRDiet,
    setRDietFilter,
    setRIngredientsRaw,
    setRLink,
    setRMeal,
    setRName,
    setRPrep,
    setRServings,
    setRSteps,
    setShareLinkUrl,
    setShowMemberMgr,
    setSubTab,
    setWCat,
    setWForPerson,
    setWLink,
    setWMemberFilter,
    setWName,
    setWNotes,
    setWPrice,
    setWPriority,
    shareLinkUrl,
    showMemberMgr,
    startEditGrocery,
    startEditRecipe,
    startEditWishlist,
    subTab,
    wCat,
    wFetchingUrl,
    wForPerson,
    wLink,
    wMemberFilter,
    wName,
    wNotes,
    wPrice,
    wPriority,
    wishlistItems,
    wishlistMembers,
  };
}

export type HomeShopController = ReturnType<typeof useHomeShop>;
