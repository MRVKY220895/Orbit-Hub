import React, { useMemo, useState } from 'react';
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
  AlertTriangle,
  Sparkles,
  ArrowUpRight,
  Search,
  RotateCcw,
} from 'lucide-react';
import type {
  GroceryPantryItem,
  PantryStockStatus,
  RecipeItem,
  WishlistItem,
} from '../types';

interface HomeShopPanelProps {
  groceryItems: GroceryPantryItem[];
  wishlistItems: WishlistItem[];
  recipes: RecipeItem[];
  onSaveGrocery: (items: GroceryPantryItem[]) => void;
  onSaveWishlist: (items: WishlistItem[]) => void;
  onSaveRecipes: (items: RecipeItem[]) => void;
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

export const HomeShopPanel: React.FC<HomeShopPanelProps> = ({
  groceryItems,
  wishlistItems,
  recipes,
  onSaveGrocery,
  onSaveWishlist,
  onSaveRecipes,
  onLogExpenseToFinance,
  onCreateFinanceGoal,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'grocery' | 'wishlist' | 'recipes'>('grocery');

  // ---- Grocery Sticker-List state ----
  const [gFilter, setGFilter] = useState<'to_buy' | 'all' | 'running_low' | 'in_pantry' | 'checked'>('to_buy');
  const [gCatFilter, setGCatFilter] = useState<string>('ALL');
  const [gSearch, setGSearch] = useState('');
  const [gName, setGName] = useState('');
  const [gQty, setGQty] = useState('1');
  const [gCat, setGCat] = useState<GroceryPantryItem['category']>('Produce');
  const [gStock, setGStock] = useState<PantryStockStatus>('out_of_stock');
  const [gPrice, setGPrice] = useState('');
  const [gLink, setGLink] = useState('');
  const [copiedList, setCopiedList] = useState(false);

  // ---- Wishlist state ----
  const [wName, setWName] = useState('');
  const [wCat, setWCat] = useState<WishlistItem['category']>('Tech & Gadgets');
  const [wPrice, setWPrice] = useState('');
  const [wPriority, setWPriority] = useState<WishlistItem['priority']>('nice');
  const [wLink, setWLink] = useState('');
  const [wNotes, setWNotes] = useState('');

  // ---- Recipes state ----
  const [rName, setRName] = useState('');
  const [rMeal, setRMeal] = useState<RecipeItem['mealType']>('Dinner');
  const [rDiet, setRDiet] = useState<RecipeItem['diet']>('veg');
  const [rPrep, setRPrep] = useState('30');
  const [rServings, setRServings] = useState('2');
  const [rIngredientsRaw, setRIngredientsRaw] = useState('');
  const [rSteps, setRSteps] = useState('');
  const [rLink, setRLink] = useState('');
  const [rDietFilter, setRDietFilter] = useState<'all' | RecipeItem['diet']>('all');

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

  const handleAddGrocery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    const item: GroceryPantryItem = {
      id: `groc_${Date.now().toString(36)}`,
      name: gName.trim(),
      qty: gQty.trim() || '1',
      category: gCat,
      stockStatus: gStock,
      checked: false,
      estPrice: Number(gPrice) || undefined,
      link: gLink.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    onSaveGrocery([item, ...groceryItems]);
    setGName('');
    setGQty('1');
    setGPrice('');
    setGLink('');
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
    // UTF-8 BOM so Excel renders checkboxes (☐/☑) and ₹ cleanly!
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
    // Move checked items to "In Pantry" & uncheck for next trip!
    onSaveGrocery(
      groceryItems.map((i) =>
        i.checked ? { ...i, stockStatus: 'in_pantry', checked: false, updatedAt: new Date().toISOString() } : i
      )
    );
    onNotify(`Moved ${checkedItems.length} bought item(s) to In Pantry${total > 0 ? ` & logged ${formatINR(total)} to Finances!` : '!'}`);
  };

  const handleAddWishlist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    const item: WishlistItem = {
      id: `wish_${Date.now().toString(36)}`,
      name: wName.trim(),
      category: wCat,
      targetPrice: Number(wPrice) || 0,
      savedAmount: 0,
      priority: wPriority,
      status: 'saving',
      link: wLink.trim() || undefined,
      notes: wNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    onSaveWishlist([item, ...wishlistItems]);
    setWName('');
    setWPrice('');
    setWLink('');
    setWNotes('');
  };

  const handleAddRecipe = (e: React.FormEvent) => {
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
      rating: 5,
      updatedAt: new Date().toISOString(),
    };
    onSaveRecipes([rec, ...recipes]);
    setRName('');
    setRIngredientsRaw('');
    setRSteps('');
    setRLink('');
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
            Recipes &amp; Cooking ({recipes.length})
          </button>
        </div>
      </div>

      {/* ================= GROCERY & PANTRY STICKER-LIST ================= */}
      {subTab === 'grocery' && (
        <div className="space-y-4">
          {/* Quick Add Bar */}
          <form
            onSubmit={handleAddGrocery}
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
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
            <input
              value={gLink}
              onChange={(e) => setGLink(e.target.value)}
              placeholder="Optional Store / Blinkit / Amazon Link (https://...)"
              className="sm:col-span-7 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
            />
          </form>

          {/* Sticker-List Filter & Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#12151E] border border-white/8">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['to_buy', '🛒 To Buy'],
                  ['running_low', '⚠️ Running Low'],
                  ['in_pantry', '📦 In Pantry'],
                  ['checked', `☑ In Cart (${checkedItems.length})`],
                  ['all', 'All Items'],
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
                  className="pl-7 pr-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-[11px] text-white w-32"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyShoppingText}
                className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                {copiedList ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Text List
              </button>
              <button
                type="button"
                onClick={handleExportShoppingExcelCsv}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-[11px] font-semibold text-indigo-300 flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Excel (.csv)
              </button>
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

          {/* Sticker Cards Grid (Shopping Mode) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredGrocery.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-3 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No items in this view. Add groceries above or send missing ingredients from Recipes!
              </div>
            ) : (
              filteredGrocery.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border transition flex flex-col justify-between gap-2.5 ${
                    item.checked
                      ? 'bg-emerald-500/10 border-emerald-500/35'
                      : 'bg-[#12151E] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveGrocery(
                          groceryItems.map((g) =>
                            g.id === item.id ? { ...g, checked: !g.checked } : g
                          )
                        )
                      }
                      className="mt-0.5 text-emerald-400 cursor-pointer shrink-0"
                    >
                      {item.checked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-500" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-bold ${item.checked ? 'line-through text-slate-400' : 'text-white'}`}>
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-slate-200">{item.qty}</span>
                        <span>· {item.category}</span>
                        {item.estPrice ? <span className="text-emerald-300">· {formatINR(item.estPrice)}</span> : null}
                      </div>
                      {item.notes && <div className="text-[10px] text-slate-500 mt-1">{item.notes}</div>}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/6">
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
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300"
                          title="Open purchase link"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onSaveGrocery(groceryItems.filter((g) => g.id !== item.id))}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= LONG-TERM WISHLIST ================= */}
      {subTab === 'wishlist' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddWishlist}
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
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Wish
            </button>
            <input
              value={wLink}
              onChange={(e) => setWLink(e.target.value)}
              placeholder="Product Link (https://...)"
              className="sm:col-span-3 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
            />
            <input
              value={wNotes}
              onChange={(e) => setWNotes(e.target.value)}
              placeholder="Notes (e.g. Wait for Diwali sale)"
              className="sm:col-span-3 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
            />
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {wishlistItems.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                Your long-term wishlist is empty. Add big-ticket purchases and link them directly to Orbit Finance Savings Goals!
              </div>
            ) : (
              wishlistItems.map((w) => (
                <div
                  key={w.id}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    w.status === 'purchased'
                      ? 'bg-emerald-500/8 border-emerald-500/25 opacity-75'
                      : 'bg-[#12151E] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${w.status === 'purchased' ? 'line-through text-slate-400' : 'text-white'}`}>
                          {w.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                          {w.category}
                        </span>
                      </div>
                      {w.notes && <p className="text-[11px] text-slate-400 mt-1">{w.notes}</p>}
                    </div>
                    <div className="text-right">
                      <div className="text-base font-extrabold text-pink-300">
                        {formatINR(w.targetPrice)}
                      </div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">{w.priority}</span>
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
                              notes: `Wishlist Purchased: ${w.name}`,
                            });
                          }
                          onSaveWishlist(
                            wishlistItems.map((x) => (x.id === w.id ? { ...x, status: 'purchased' } : x))
                          );
                          onNotify(`Marked "${w.name}" purchased & logged to Finances!`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUpRight className="w-3 h-3" /> Bought → Log Expense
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
                    <button
                      type="button"
                      onClick={() => onSaveWishlist(wishlistItems.filter((x) => x.id !== w.id))}
                      className="ml-auto p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= RECIPES & COOKING ================= */}
      {subTab === 'recipes' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddRecipe}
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
                placeholder="Cooking steps / tips..."
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                value={rLink}
                onChange={(e) => setRLink(e.target.value)}
                placeholder="YouTube / Blog Recipe Link (optional)"
                className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Save Recipe
              </button>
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
                  <div className="flex items-start justify-between">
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
                    <button
                      type="button"
                      onClick={() => onSaveRecipes(recipes.filter((x) => x.id !== r.id))}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {r.ingredients.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {r.ingredients.map((ing, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-lg bg-[#0B0D12] border border-white/8 text-[11px] text-slate-300"
                        >
                          {ing.name} <span className="text-slate-500">({ing.qty})</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {r.steps && (
                    <p className="text-xs text-slate-300 whitespace-pre-line bg-[#0B0D12]/70 p-2.5 rounded-xl border border-white/5">
                      {r.steps}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                    <button
                      type="button"
                      onClick={() => handleSendMissingIngredientsToGrocery(r)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5" />
                      Check Pantry &amp; Add Missing to Grocery List
                    </button>
                    {r.link && (
                      <a
                        href={r.link}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300 text-[11px] flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Recipe Link
                      </a>
                    )}
                  </div>
                </div>
              ))}
            {recipes.length === 0 && (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No recipes saved yet. Add your favorite dishes — Orbit automatically checks your Pantry and adds missing ingredients to your Grocery List!
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
