import React, { useEffect, useRef, useState } from 'react';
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
  Star,
  RotateCcw,
  Eraser,
  Table2,
  FileSpreadsheet,
  RefreshCw,
  ChevronDown,
  MoreHorizontal,
  Share2,
} from 'lucide-react';
import type { GroceryCategory, GroceryPantryItem, GroceryQtyUnit, PantryStockStatus } from '../../types';
import { GROCERY_CATS, STOCK_META, STOCK_ORDER, formatINR } from './homeShopMeta';
import { GROCERY_QTY_UNITS, formatQuantifiedQty, parseQuantifiedQty, todayIsoDate } from './groceryMaster';
import { GroceryBulkEditTable } from './GroceryBulkEditTable';
import { GroceryMasterImportModal } from './GroceryMasterImportModal';
import { GroceryShareBanner } from './GroceryShareBanner';
import type { HomeShopController } from './useHomeShop';

export const HomeShopGroceryTab: React.FC<{ ctx: HomeShopController }> = ({ ctx }) => {
  const {
    activeShareShopId,
    checkedItems,
    checkedTotal,
    copiedList,
    dismissShareBanner,
    editingGId,
    effectiveShareMode,
    effectiveShareUrl,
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
    gQtyUnit,
    gSearch,
    gStock,
    gViewMode,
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
    handleInlinePatchGrocery,
    handleLoadMasterToPantry,
    handleResetAllQuantities,
    handleSaveBulkEdit,
    handleSaveGroceryItem,
    handleShareChecklistLink,
    handleStopSharingShopLink,
    masterKeySet,
    onNotify,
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
    setGQtyUnit,
    setGSearch,
    setGStock,
    setGViewMode,
    shareBusy,
    startEditGrocery,
    subTab,
  } = ctx;

  const [showAddForm, setShowAddForm] = useState(false);
  const [sheetMenuOpen, setSheetMenuOpen] = useState(false);
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [editingNameDraft, setEditingNameDraft] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editingGId) setShowAddForm(true);
  }, [editingGId]);

  useEffect(() => {
    if (!sheetMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSheetMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [sheetMenuOpen]);

  const statusCounts = {
    all: groceryItems.length,
    need_to_check: groceryItems.filter((i) => i.stockStatus === 'need_to_check').length,
    to_buy: groceryItems.filter((i) => i.stockStatus === 'out_of_stock' || i.stockStatus === 'running_low').length,
    in_pantry: groceryItems.filter((i) => i.stockStatus === 'in_pantry').length,
    not_required: groceryItems.filter((i) => i.stockStatus === 'not_required').length,
    checked: checkedItems.length,
  };

  const runMenuAction = (fn: () => void) => {
    setSheetMenuOpen(false);
    fn();
  };

  const commitInlineName = (item: GroceryPantryItem) => {
    const trimmed = editingNameDraft.trim();
    if (trimmed && trimmed !== item.name) {
      handleInlinePatchGrocery(item.id, { name: trimmed });
    }
    setEditingNameId(null);
  };

  const getItemQtyParts = (item: GroceryPantryItem) =>
    item.qtyValue !== undefined || item.qtyUnit !== undefined
      ? { qtyValue: item.qtyValue, qtyUnit: item.qtyUnit || ('' as GroceryQtyUnit) }
      : parseQuantifiedQty(item.qty);

  return (
    <>
      {subTab === 'grocery' && (
        <div className="space-y-3">
          {/* SINGLE CONSOLIDATED TOOLBAR */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-orbit-card border border-white/8">
            <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[240px]">
              {!gBulkMode && (
                <>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={gSearch}
                      onChange={(e) => setGSearch(e.target.value)}
                      placeholder="Search items..."
                      className="pl-8 pr-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white w-36 sm:w-44 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                  <select
                    value={gFilter}
                    onChange={(e) => setGFilter(e.target.value as typeof gFilter)}
                    aria-label="Filter by pantry status"
                    className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
                  >
                    <option value="all">All Status ({statusCounts.all})</option>
                    <option value="need_to_check">Need to check ({statusCounts.need_to_check})</option>
                    <option value="to_buy">To Buy ({statusCounts.to_buy})</option>
                    <option value="running_low">Running Low</option>
                    <option value="in_pantry">In stock ({statusCounts.in_pantry})</option>
                    <option value="not_required">Not required ({statusCounts.not_required})</option>
                    <option value="checked">In Cart ({statusCounts.checked})</option>
                  </select>
                  <select
                    value={gCatFilter}
                    onChange={(e) => setGCatFilter(e.target.value)}
                    aria-label="Filter by category"
                    className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
                  >
                    <option value="ALL">All Categories</option>
                    {GROCERY_CATS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {groceryMasterItems.length > 0 && (
                    <span
                      title="Items saved in your reusable Master List"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/12 border border-amber-500/25 text-amber-300 text-[11px] font-semibold"
                    >
                      <Star className="w-3 h-3 fill-amber-400/35" />
                      {groceryMasterItems.length} Master
                    </span>
                  )}
                </>
              )}
              {gBulkMode && (
                <span className="text-xs font-bold text-emerald-300 px-1">
                  Bulk spreadsheet mode — select rows for batch actions
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {checkedItems.length > 0 && !gBulkMode && (
                <button
                  type="button"
                  onClick={handleCheckoutCheckedToFinance}
                  title="Optionally record total spent in Finances and move purchased items to In stock"
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  {checkedTotal > 0 ? `Record Spend (${formatINR(checkedTotal)})` : `Record Spend (${checkedItems.length})`}
                </button>
              )}

              {!gBulkMode && (
                <button
                  type="button"
                  onClick={() => {
                    if (showAddForm && !editingGId) {
                      setShowAddForm(false);
                    } else {
                      resetGroceryForm();
                      setShowAddForm(true);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
                    showAddForm && !editingGId
                      ? 'bg-white/10 text-white border border-white/15'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
                >
                  {showAddForm && !editingGId ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {showAddForm && !editingGId ? 'Close' : 'Add'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setGBulkMode((v) => !v);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer transition ${
                  gBulkMode
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-white/6 hover:bg-white/12 border-white/10 text-slate-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                {gBulkMode ? 'Done' : 'Bulk Edit'}
              </button>

              {/* CLEAN CONSOLIDATED SHEET MENU (1 Import · 3 Exports · Copy & Checklist Link · Reset) */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setSheetMenuOpen((v) => !v)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                  aria-haspopup="menu"
                  aria-expanded={sheetMenuOpen}
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                  <span>Sheet</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {sheetMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-64 rounded-2xl bg-orbit-card border border-white/12 shadow-2xl p-1.5 z-30 text-xs space-y-0.5"
                  >
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Import
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMenuAction(() => setGImportModalOpen(true))}
                      className="w-full px-2.5 py-2 rounded-xl hover:bg-emerald-500/15 text-emerald-300 font-semibold flex items-center gap-2 text-left cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                      Import Master / New Items…
                    </button>

                    <div className="my-1 border-t border-white/8" />
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Export (3)
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMenuAction(handleDownloadGroceryTemplate)}
                      className="w-full px-2.5 py-1.5 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      Master List Template (CSV)
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMenuAction(handleExportMasterCsv)}
                      className="w-full px-2.5 py-1.5 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      Current Master List (CSV)
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMenuAction(handleExportShoppingExcelCsv)}
                      className="w-full px-2.5 py-1.5 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                      Current Checklist Items (CSV)
                    </button>

                    <div className="my-1 border-t border-white/8" />
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Shop &amp; Share
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={shareBusy}
                      onClick={() => runMenuAction(() => { void handleShareChecklistLink(); })}
                      className="w-full px-2.5 py-1.5 rounded-xl hover:bg-cyan-500/15 text-cyan-300 font-semibold flex items-center gap-2 text-left cursor-pointer disabled:opacity-50"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      {activeShareShopId ? 'Update Live Link (Need to Buy)' : 'Create Live Link (Need to Buy)'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMenuAction(handleCopyShoppingText)}
                      className="w-full px-2.5 py-1.5 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      {copiedList ? <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                      Copy List as Text
                    </button>

                    <div className="my-1 border-t border-white/8" />
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Monthly Reset
                    </div>
                    {groceryMasterItems.length > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => runMenuAction(() => handleLoadMasterToPantry(true))}
                        className="w-full px-2.5 py-1.5 rounded-xl hover:bg-sky-500/15 text-sky-300 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                        Start Fresh Monthly Check
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMenuAction(() => handleResetAllQuantities('blank'))}
                      className="w-full px-2.5 py-1.5 rounded-xl hover:bg-amber-500/15 text-amber-300 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5 shrink-0" />
                      Reset All Qty to Blank
                    </button>
                    {groceryMasterItems.length > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => runMenuAction(() => handleResetAllQuantities('master'))}
                        className="w-full px-2.5 py-1.5 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        Restore Master Quantities
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!gBulkMode && (
                <div className="flex items-center p-0.5 rounded-xl bg-orbit-bg border border-white/10">
                  <button
                    type="button"
                    onClick={() => setGViewMode('list')}
                    className={`p-1.5 rounded-lg cursor-pointer ${gViewMode === 'list' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'}`}
                    title="Inline Table View"
                    aria-label="Inline Table View"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setGViewMode('cards')}
                    className={`p-1.5 rounded-lg cursor-pointer ${gViewMode === 'cards' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'}`}
                    title="Card View"
                    aria-label="Card View"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Shareable Live Checklist Link Banner */}
          {effectiveShareUrl && (
            <GroceryShareBanner
              url={effectiveShareUrl}
              mode={effectiveShareMode}
              isLiveActive={Boolean(activeShareShopId)}
              onCopy={() => {
                navigator.clipboard?.writeText(effectiveShareUrl).then(() => onNotify('Copied link!')).catch(() => {});
              }}
              onStop={() => { void handleStopSharingShopLink(); }}
              onDismiss={dismissShareBanner}
            />
          )}

          {/* COLLAPSIBLE ADD / EDIT ITEM PANEL */}
          {showAddForm && !gBulkMode && (
            <form
              onSubmit={(e) => {
                handleSaveGroceryItem(e);
                setShowAddForm(false);
              }}
              className="p-3.5 rounded-2xl bg-orbit-card border border-emerald-500/30 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  placeholder="Item name (e.g. Rice, Dish Soap)"
                  className="sm:col-span-3 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  autoFocus
                  required
                />
                <div className="sm:col-span-3 flex items-center gap-1">
                  <input
                    value={gQty}
                    onChange={(e) => setGQty(e.target.value)}
                    placeholder="Qty (e.g. 5)"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-emerald-500/50"
                  />
                  <select
                    value={gQtyUnit}
                    onChange={(e) => setGQtyUnit(e.target.value as GroceryQtyUnit)}
                    aria-label="Quantity unit"
                    className="w-20 px-2 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
                  >
                    {GROCERY_QTY_UNITS.map((u) => (
                      <option key={u.value || 'none'} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                <select
                  value={gCat}
                  onChange={(e) => setGCat(e.target.value as GroceryCategory)}
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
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
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
                >
                  {STOCK_ORDER.map((st) => (
                    <option key={st} value={st}>
                      {STOCK_META[st].label}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-2 flex items-center gap-1.5">
                  <button
                    type="submit"
                    className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {editingGId ? 'Save' : 'Add'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetGroceryForm();
                      setShowAddForm(false);
                    }}
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/12 text-slate-300 cursor-pointer"
                    aria-label="Cancel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="date"
                  value={gLastChecked}
                  onChange={(e) => setGLastChecked(e.target.value)}
                  title="Last checked on"
                  className="sm:col-span-3 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-[11px] font-mono text-slate-200"
                />
                <input
                  type="number"
                  min="0"
                  value={gPrice}
                  onChange={(e) => setGPrice(e.target.value)}
                  placeholder={`Est. price (${getCurrencySymbol()})`}
                  className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-[11px] text-white"
                />
                <div className="sm:col-span-7 flex items-center gap-2">
                  <input
                    value={gLink}
                    onChange={(e) => setGLink(e.target.value)}
                    placeholder="Optional store link (https://...)"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-[11px] text-slate-200"
                  />
                  {gLink.trim().startsWith('http') && (
                    <button
                      type="button"
                      disabled={gFetchingUrl}
                      onClick={handleFetchGroceryUrl}
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {gFetchingUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2 className="w-3 h-3" />}
                      Fetch
                    </button>
                  )}
                </div>
              </div>
            </form>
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
            <div className="p-10 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-400 space-y-3">
              <p>
                {groceryItems.length === 0
                  ? 'Your pantry list is empty. Import your own Master List CSV/Excel sheet, download the blank template, or add items one by one.'
                  : 'No items match the current filter.'}
              </p>
              {groceryItems.length === 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setGImportModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Import Master List
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadGroceryTemplate}
                    className="px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 text-slate-200 font-semibold text-xs cursor-pointer"
                  >
                    Download Template
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetGroceryForm();
                      setShowAddForm(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 text-slate-200 font-semibold text-xs cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
              )}
            </div>
          ) : gViewMode === 'list' ? (
            /* DEFAULT INLINE-EDITABLE 5-COLUMN MASTER TABLE */
            <div className="rounded-2xl bg-orbit-card border border-white/10 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-orbit-sidebar border-b border-white/10 text-[10px] uppercase tracking-wide text-slate-300">
                  <tr>
                    <th className="py-2.5 px-3 w-8" />
                    <th className="py-2.5 px-2 min-w-[160px]">Item</th>
                    <th className="py-2.5 px-2 w-40">Quantity</th>
                    <th className="py-2.5 px-2 w-24">Price</th>
                    <th className="py-2.5 px-2 w-32">Category</th>
                    <th className="py-2.5 px-2 w-36">Pantry Status</th>
                    <th className="py-2.5 px-2 w-36">Last checked on</th>
                    <th className="py-2.5 px-3 w-24 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {filteredGrocery.map((item) => {
                    const isMaster = masterKeySet.has(item.name.trim().toLowerCase().replace(/\s+/g, ' '));
                    const pq = getItemQtyParts(item);
                    const isEditingName = editingNameId === item.id;

                    return (
                      <tr
                        key={item.id}
                        className={`transition ${item.checked ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'}`}
                      >
                        <td className="py-1.5 px-3">
                          <button
                            type="button"
                            onClick={() => handleInlinePatchGrocery(item.id, { checked: !item.checked })}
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

                        {/* Inline Editable Item Name */}
                        <td className="py-1.5 px-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {item.imageUrl && (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-6 h-6 rounded-md object-cover border border-white/10 shrink-0"
                              />
                            )}
                            {isEditingName ? (
                              <input
                                autoFocus
                                value={editingNameDraft}
                                onChange={(e) => setEditingNameDraft(e.target.value)}
                                onBlur={() => commitInlineName(item)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitInlineName(item);
                                  if (e.key === 'Escape') setEditingNameId(null);
                                }}
                                className="flex-1 min-w-0 px-2 py-0.5 rounded-lg bg-orbit-bg border border-emerald-500/50 text-xs text-white focus:outline-none"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNameId(item.id);
                                  setEditingNameDraft(item.name);
                                }}
                                title="Click to rename inline"
                                className={`text-left font-semibold truncate cursor-text hover:underline decoration-white/25 ${
                                  item.checked ? 'line-through text-slate-400' : 'text-white'
                                }`}
                              >
                                {item.name}
                              </button>
                            )}
                            {isMaster && (
                              <span title="Saved in Master List" className="text-amber-400 shrink-0">
                                <Star className="w-3 h-3 fill-amber-400/40" />
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Inline Quantified Quantity (Number + Unit Dropdown) */}
                        <td className="py-1.5 px-2">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={pq.qtyValue ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const nextVal = raw === '' ? undefined : Number(raw);
                                handleInlinePatchGrocery(item.id, {
                                  qtyValue: nextVal,
                                  qtyUnit: pq.qtyUnit,
                                  qty: formatQuantifiedQty(nextVal, pq.qtyUnit),
                                });
                              }}
                              placeholder="—"
                              aria-label={`Quantity for ${item.name}`}
                              className="w-16 px-2 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 focus:border-emerald-500/50 text-xs font-mono text-slate-200 focus:outline-none"
                            />
                            <select
                              value={pq.qtyUnit}
                              onChange={(e) => {
                                const nextUnit = e.target.value as GroceryQtyUnit;
                                handleInlinePatchGrocery(item.id, {
                                  qtyValue: pq.qtyValue,
                                  qtyUnit: nextUnit,
                                  qty: formatQuantifiedQty(pq.qtyValue, nextUnit),
                                });
                              }}
                              aria-label={`Unit for ${item.name}`}
                              className="w-16 px-1 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 focus:border-emerald-500/50 text-[11px] text-slate-300 cursor-pointer focus:outline-none"
                            >
                              {GROCERY_QTY_UNITS.map((u) => (
                                <option key={u.value || 'none'} value={u.value} className="bg-orbit-bg text-slate-100">
                                  {u.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>

                        {/* Inline Price (synced live with /shop.html) */}
                        <td className="py-1.5 px-2">
                          <div className="flex items-center gap-0.5">
                            <span className="text-[10px] text-slate-500">{getCurrencySymbol()}</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.estPrice ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const nextPrice = raw === '' ? undefined : Number(raw);
                                handleInlinePatchGrocery(item.id, {
                                  estPrice: nextPrice && nextPrice > 0 ? nextPrice : undefined,
                                });
                              }}
                              placeholder="—"
                              aria-label={`Price for ${item.name}`}
                              className="w-16 px-1.5 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 focus:border-emerald-500/50 text-xs font-mono text-emerald-300 focus:outline-none"
                            />
                          </div>
                        </td>

                        {/* Inline Category */}
                        <td className="py-1.5 px-2">
                          <select
                            value={item.category}
                            onChange={(e) =>
                              handleInlinePatchGrocery(item.id, { category: e.target.value as GroceryCategory })
                            }
                            aria-label={`Category for ${item.name}`}
                            className="w-full px-1.5 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 text-xs text-slate-300 cursor-pointer focus:outline-none"
                          >
                            {GROCERY_CATS.map((c) => (
                              <option key={c} value={c} className="bg-orbit-bg text-slate-100">
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Inline Status (auto-stamps Last checked on) */}
                        <td className="py-1.5 px-2">
                          <select
                            value={item.stockStatus}
                            onChange={(e) =>
                              handleInlinePatchGrocery(item.id, {
                                stockStatus: e.target.value as PantryStockStatus,
                                lastCheckedOn: todayIsoDate(),
                              })
                            }
                            aria-label={`Status for ${item.name}`}
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${STOCK_META[item.stockStatus].cls}`}
                          >
                            {STOCK_ORDER.map((st) => (
                              <option key={st} value={st} className="bg-orbit-bg text-slate-100">
                                {STOCK_META[st].label}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Inline Last Checked Date */}
                        <td className="py-1.5 px-2">
                          <input
                            type="date"
                            value={item.lastCheckedOn || ''}
                            onChange={(e) =>
                              handleInlinePatchGrocery(item.id, {
                                lastCheckedOn: e.target.value || undefined,
                              })
                            }
                            aria-label={`Last checked date for ${item.name}`}
                            className="w-full px-1.5 py-1 rounded-lg bg-transparent hover:bg-orbit-bg focus:bg-orbit-bg border border-transparent hover:border-white/10 text-[11px] font-mono text-slate-400 cursor-pointer focus:outline-none"
                          />
                        </td>

                        <td className="py-1.5 px-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleAddItemsToMaster([item])}
                              className={`p-1 rounded-lg hover:bg-white/8 cursor-pointer ${
                                isMaster ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'
                              }`}
                              title={isMaster ? 'Update in Master List' : 'Add to Master List'}
                            >
                              <Star className={`w-3.5 h-3.5 ${isMaster ? 'fill-amber-400/35' : ''}`} />
                            </button>
                            {item.link && (
                              <a
                                href={item.link}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300"
                                title="Open store link"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditGrocery(item)}
                              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                              title="Edit price / store link"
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
                      onClick={() => handleInlinePatchGrocery(item.id, { checked: !item.checked })}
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
                        handleInlinePatchGrocery(item.id, {
                          stockStatus: e.target.value as PantryStockStatus,
                          lastCheckedOn: todayIsoDate(),
                        })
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
                        title="Add to Master List"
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
