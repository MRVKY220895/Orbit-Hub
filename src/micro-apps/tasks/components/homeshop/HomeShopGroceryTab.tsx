import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, Trash2, Copy, Check, Download, ExternalLink, CheckSquare, Square, ArrowUpRight, Search, Pencil, X, List, LayoutGrid, Link2, Loader2, Upload } from 'lucide-react';
import type { GroceryPantryItem, PantryStockStatus } from '../../types';
import { GROCERY_CATS, STOCK_META, formatINR } from './homeShopMeta';
import type { HomeShopController } from './useHomeShop';

export const HomeShopGroceryTab: React.FC<{ ctx: HomeShopController }> = ({ ctx }) => {
  const { checkedItems, copiedList, editingGId, filteredGrocery, gCat, gCatFilter, gFetchingUrl, gFilter, gLink, gName, gPrice, gQty, gSearch, gStock, gViewMode, groceryImportRef, groceryItems, handleCheckoutCheckedToFinance, handleCopyShoppingText, handleDownloadGroceryTemplate, handleExportShoppingExcelCsv, handleFetchGroceryUrl, handleImportGroceryCsv, handleSaveGroceryItem, onSaveGrocery, resetGroceryForm, setGCat, setGCatFilter, setGFilter, setGLink, setGName, setGPrice, setGQty, setGSearch, setGStock, setGViewMode, startEditGrocery, subTab } = ctx;
  return (
    <>
      {subTab === 'grocery' && (
        <div className="space-y-4">
          {/* Quick Add / Edit Bar */}
          <form
            onSubmit={handleSaveGroceryItem}
            className="p-4 rounded-2xl bg-orbit-card border border-white/8 grid grid-cols-1 sm:grid-cols-7 gap-2"
          >
            <input
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="Item (e.g. Organic Milk, Basmati Rice)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              required
            />
            <input
              value={gQty}
              onChange={(e) => setGQty(e.target.value)}
              placeholder="Qty (e.g. 2L, 5kg)"
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <select
              value={gCat}
              onChange={(e) => setGCat(e.target.value as GroceryPantryItem['category'])}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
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
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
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
              placeholder={`Est ${getCurrencySymbol()}`}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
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
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-[11px] text-slate-200"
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
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-orbit-card border border-white/8">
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
                className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-[11px] text-slate-300"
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
                  className="pl-7 pr-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-[11px] text-white w-28"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* List (Default) | Cards Switcher */}
              <div className="flex items-center p-0.5 rounded-xl bg-orbit-bg border border-white/10">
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
            <div className="rounded-2xl bg-orbit-card border border-white/10 divide-y divide-white/6 overflow-hidden">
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
                    <option value="out_of_stock" className="bg-orbit-bg text-rose-300">Need to Buy</option>
                    <option value="running_low" className="bg-orbit-bg text-amber-300">Running Low</option>
                    <option value="in_pantry" className="bg-orbit-bg text-emerald-300">In Pantry</option>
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
                    item.checked ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-orbit-card border-white/10'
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
                      <option value="out_of_stock" className="bg-orbit-bg text-rose-300">Need to Buy</option>
                      <option value="running_low" className="bg-orbit-bg text-amber-300">Running Low</option>
                      <option value="in_pantry" className="bg-orbit-bg text-emerald-300">In Pantry</option>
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
    </>
  );
};
