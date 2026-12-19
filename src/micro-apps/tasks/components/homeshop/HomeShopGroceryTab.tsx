import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import {
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  ExternalLink,
  CheckSquare,
  Square,
  ArrowUpRight,
  Search,
  Pencil,
  X,
  List,
  LayoutGrid,
  Link2,
  Loader2,
  Upload,
  Star,
  RotateCcw,
  Eraser,
  Table2,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import type { GroceryPantryItem, PantryStockStatus } from '../../types';
import { GROCERY_CATS, STOCK_META, STOCK_ORDER, formatINR } from './homeShopMeta';
import { todayIsoDate } from './groceryMaster';
import { GroceryBulkEditTable } from './GroceryBulkEditTable';
import { GroceryMasterImportModal } from './GroceryMasterImportModal';
import type { HomeShopController } from './useHomeShop';

export const HomeShopGroceryTab: React.FC<{ ctx: HomeShopController }> = ({ ctx }) => {
  const {
    checkedItems,
    copiedList,
    editingGId,
    filteredGrocery,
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
    gSearch,
    gStock,
    gViewMode,
    groceryImportRef,
    groceryItems,
    groceryMasterItems,
    handleAddItemsToMaster,
    handleCheckoutCheckedToFinance,
    handleConfirmMasterImport,
    handleCopyShoppingText,
    handleDownloadGroceryTemplate,
    handleExportMasterCsv,
    handleExportShoppingExcelCsv,
    handleFetchGroceryUrl,
    handleImportGroceryCsv,
    handleLoadMasterToPantry,
    handleResetAllQuantities,
    handleSaveBulkEdit,
    handleSaveCurrentAsMaster,
    handleSaveGroceryItem,
    masterKeySet,
    onSaveGrocery,
    resetGroceryForm,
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
    setGSearch,
    setGStock,
    setGViewMode,
    startEditGrocery,
    subTab,
  } = ctx;

  const statusCounts = {
    to_buy: groceryItems.filter((i) => i.stockStatus === 'out_of_stock' || i.stockStatus === 'running_low').length,
    need_to_check: groceryItems.filter((i) => i.stockStatus === 'need_to_check').length,
    running_low: groceryItems.filter((i) => i.stockStatus === 'running_low').length,
    in_pantry: groceryItems.filter((i) => i.stockStatus === 'in_pantry').length,
    not_required: groceryItems.filter((i) => i.stockStatus === 'not_required').length,
    checked: checkedItems.length,
    all: groceryItems.length,
  };

  return (
    <>
      {subTab === 'grocery' && (
        <div className="space-y-4">
          {/* Master Sheet Control Strip */}
          <div className="p-3 rounded-2xl bg-orbit-card border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold text-[11px]">
                <Star className="w-3.5 h-3.5 fill-amber-400/35" />
                Master Sheet: {groceryMasterItems.length} items
              </span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                5-column format: Item · Quantity · Category · Pantry Status · Last checked on
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGImportModalOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-[11px] font-bold text-emerald-300 flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Import / Set Master
              </button>
              <button
                type="button"
                onClick={handleSaveCurrentAsMaster}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-semibold text-amber-300 flex items-center gap-1 cursor-pointer"
                title="Save current Pantry list as reusable Master Sheet"
              >
                <Star className="w-3 h-3" />
                Save as Master
              </button>
              {groceryMasterItems.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleLoadMasterToPantry(false)}
                    className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                    title="Load saved Master Sheet into Pantry"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Load Master
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadMasterToPantry(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[11px] font-semibold text-sky-300 flex items-center gap-1 cursor-pointer"
                    title="Start fresh monthly check: restore Master quantities & mark all Need to check"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Start Monthly Check
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => handleResetAllQuantities('blank')}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                title="Clear Quantity field across all items"
              >
                <Eraser className="w-3 h-3" />
                Reset Qty
              </button>
              {groceryMasterItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleResetAllQuantities('master')}
                  className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                  title="Restore default quantities from saved Master Sheet"
                >
                  <RotateCcw className="w-3 h-3" />
                  Master Qty
                </button>
              )}
              <button
                type="button"
                onClick={() => setGBulkMode((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  gBulkMode
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-500/35 text-indigo-300'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                {gBulkMode ? 'Exit Bulk Edit' : 'Bulk Edit'}
              </button>
            </div>
          </div>

          {/* Quick Add / Edit Bar */}
          {!gBulkMode && (
            <form
              onSubmit={handleSaveGroceryItem}
              className="p-4 rounded-2xl bg-orbit-card border border-white/8 grid grid-cols-1 sm:grid-cols-8 gap-2"
            >
              <input
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                placeholder="Item (e.g. Ulutham parupu, Pril)"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                required
              />
              <input
                value={gQty}
                onChange={(e) => setGQty(e.target.value)}
                placeholder="Qty (e.g. 5KG, blank OK)"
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
                {STOCK_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STOCK_META[st].label}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={gLastChecked}
                onChange={(e) => setGLastChecked(e.target.value)}
                title="Last checked on"
                className="px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-[11px] font-mono text-slate-200"
              />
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
              <div className="sm:col-span-8 flex flex-wrap items-center gap-2">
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
          )}

          {/* Filter, View Switcher (List Default!) & Export Bar */}
          {!gBulkMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-orbit-card border border-white/8">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `All (${statusCounts.all})`],
                    ['need_to_check', `Need to check (${statusCounts.need_to_check})`],
                    ['to_buy', `To Buy (${statusCounts.to_buy})`],
                    ['in_pantry', `In stock (${statusCounts.in_pantry})`],
                    ['not_required', `Not required (${statusCounts.not_required})`],
                    ['checked', `In Cart (${statusCounts.checked})`],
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
                  <option value="ALL">All Categories</option>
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
                <div className="flex items-center p-0.5 rounded-xl bg-orbit-bg border border-white/10">
                  <button
                    type="button"
                    onClick={() => setGViewMode('list')}
                    className={`p-1.5 rounded-lg cursor-pointer ${gViewMode === 'list' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'}`}
                    title="Master Table View (Default)"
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
                  Copy
                </button>
                <button
                  type="button"
                  onClick={handleExportMasterCsv}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-semibold text-amber-300 flex items-center gap-1 cursor-pointer"
                  title="Export 5-column Master Sheet CSV"
                >
                  <Download className="w-3 h-3" />
                  Export Master
                </button>
                <button
                  type="button"
                  onClick={handleExportShoppingExcelCsv}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-[11px] font-semibold text-indigo-300 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={handleDownloadGroceryTemplate}
                  className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                  title="Download 63-item 5-column Master Sheet CSV template"
                >
                  <Download className="w-3 h-3" />
                  Template
                </button>
                <button
                  type="button"
                  onClick={() => groceryImportRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                  title="Quick-merge a CSV file into Pantry"
                >
                  <Upload className="w-3 h-3" />
                  Quick CSV
                </button>
                <input
                  ref={groceryImportRef}
                  type="file"
                  accept=".csv,.tsv,text/csv"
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
                    Checkout ({checkedItems.length}) → Stock &amp; Finances
                  </button>
                )}
              </div>
            </div>
          )}

          {/* BULK EDIT SPREADSHEET MODE */}
          {gBulkMode ? (
            <GroceryBulkEditTable
              initialItems={groceryItems}
              masterItems={groceryMasterItems}
              onSaveAll={handleSaveBulkEdit}
              onAddSelectedToMaster={handleAddItemsToMaster}
              onCancel={() => setGBulkMode(false)}
            />
          ) : filteredGrocery.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-400 space-y-3">
              <p>No items in this view. Add groceries above, click <strong>Import / Set Master</strong> to upload/paste your sheet, or load the 63-item starter template.</p>
              <button
                type="button"
                onClick={() => setGImportModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-300 font-bold text-xs cursor-pointer"
              >
                Import / Load Master Sheet
              </button>
            </div>
          ) : gViewMode === 'list' ? (
            /* DEFAULT 5-COLUMN MASTER TABLE VIEW */
            <div className="rounded-2xl bg-orbit-card border border-white/10 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-orbit-sidebar border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-300">
                  <tr>
                    <th className="py-2.5 px-3 w-8" />
                    <th className="py-2.5 px-2 min-w-[180px]">Item</th>
                    <th className="py-2.5 px-2 w-32">Quantity</th>
                    <th className="py-2.5 px-2 w-28">Category</th>
                    <th className="py-2.5 px-2 w-36">Pantry Status</th>
                    <th className="py-2.5 px-2 w-28">Last checked on</th>
                    <th className="py-2.5 px-3 w-28 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {filteredGrocery.map((item) => {
                    const isMaster = masterKeySet.has(item.name.trim().toLowerCase().replace(/\s+/g, ' '));
                    return (
                      <tr
                        key={item.id}
                        className={`transition ${item.checked ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'}`}
                      >
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() =>
                              onSaveGrocery(
                                groceryItems.map((g) => (g.id === item.id ? { ...g, checked: !g.checked } : g))
                              )
                            }
                            className="text-emerald-400 cursor-pointer"
                            aria-label={`Toggle cart for ${item.name}`}
                          >
                            {item.checked ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500" />
                            )}
                          </button>
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {item.imageUrl && (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-7 h-7 rounded-lg object-cover border border-white/10 shrink-0"
                              />
                            )}
                            <span
                              className={`font-semibold truncate ${
                                item.checked ? 'line-through text-slate-400' : 'text-white'
                              }`}
                            >
                              {item.name}
                            </span>
                            {isMaster && (
                              <span title="In Master Sheet" className="text-amber-400 shrink-0">
                                <Star className="w-3 h-3 fill-amber-400/40" />
                              </span>
                            )}
                            {item.estPrice ? (
                              <span className="text-[10px] text-emerald-300 font-mono shrink-0">
                                {formatINR(item.estPrice)}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-200">{item.qty || '—'}</td>
                        <td className="py-2 px-2 text-slate-300">{item.category}</td>
                        <td className="py-2 px-2">
                          <select
                            value={item.stockStatus}
                            onChange={(e) =>
                              onSaveGrocery(
                                groceryItems.map((g) =>
                                  g.id === item.id
                                    ? {
                                        ...g,
                                        stockStatus: e.target.value as PantryStockStatus,
                                        lastCheckedOn: todayIsoDate(),
                                        updatedAt: new Date().toISOString(),
                                      }
                                    : g
                                )
                              )
                            }
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${STOCK_META[item.stockStatus].cls}`}
                          >
                            {STOCK_ORDER.map((st) => (
                              <option key={st} value={st} className="bg-orbit-bg text-slate-100">
                                {STOCK_META[st].label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2 font-mono text-[11px] text-slate-400">
                          {item.lastCheckedOn || '—'}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleAddItemsToMaster([item])}
                              className={`p-1 rounded-lg hover:bg-white/8 cursor-pointer ${
                                isMaster ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'
                              }`}
                              title={isMaster ? 'Update in Master Sheet' : 'Add to Master Sheet'}
                            >
                              <Star className={`w-3.5 h-3.5 ${isMaster ? 'fill-amber-400/35' : ''}`} />
                            </button>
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
                        {item.qty || 'No qty'} · {item.category}
                        {item.estPrice ? ` · ${formatINR(item.estPrice)}` : ''}
                      </div>
                      {item.lastCheckedOn && (
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                          Checked: {item.lastCheckedOn}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/6">
                    <select
                      value={item.stockStatus}
                      onChange={(e) =>
                        onSaveGrocery(
                          groceryItems.map((g) =>
                            g.id === item.id
                              ? {
                                  ...g,
                                  stockStatus: e.target.value as PantryStockStatus,
                                  lastCheckedOn: todayIsoDate(),
                                  updatedAt: new Date().toISOString(),
                                }
                              : g
                          )
                        )
                      }
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold ${STOCK_META[item.stockStatus].cls}`}
                    >
                      {STOCK_ORDER.map((st) => (
                        <option key={st} value={st} className="bg-orbit-bg text-slate-100">
                          {STOCK_META[st].label}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAddItemsToMaster([item])}
                        className="p-1 text-slate-400 hover:text-amber-300 cursor-pointer"
                        title="Add to Master Sheet"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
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

          <GroceryMasterImportModal
            isOpen={gImportModalOpen}
            onClose={() => setGImportModalOpen(false)}
            onConfirmImport={handleConfirmMasterImport}
          />
        </div>
      )}
    </>
  );
};
