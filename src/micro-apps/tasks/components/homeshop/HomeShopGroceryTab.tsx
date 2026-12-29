import React, { useEffect, useRef, useState } from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import {
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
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
  SlidersHorizontal,
  Camera,
} from 'lucide-react';
import { PhotoToPantryModal } from './PhotoToPantryModal';
import type { DetectedPantryItem } from './photoToPantry';
import type { GroceryCategory, GroceryQtyUnit, PantryStockStatus } from '../../types';
import { GROCERY_CATS, STOCK_META, STOCK_ORDER, formatINR } from './homeShopMeta';
import { GROCERY_QTY_UNITS, todayIsoDate } from './groceryMaster';
import { GroceryBulkEditTable } from './GroceryBulkEditTable';
import { GroceryInlineTable } from './GroceryInlineTable';
import { GroceryMobileCards } from './GroceryMobileCards';
import { GroceryFilterSheet } from './GroceryFilterSheet';
import { GroceryMasterImportModal } from './GroceryMasterImportModal';
import { GroceryShareBanner } from './GroceryShareBanner';
import { MasterListModal } from './MasterListModal';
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
    handleAddMissingFromMaster,
    handleAddOneFromMaster,
    handleCheckoutCheckedToFinance,
    handleClearActiveList,
    handleConfirmMasterImport,
    handleCopyShoppingText,
    handleDeleteMasterList,
    handleDownloadGroceryTemplate,
    handleExportMasterCsv,
    handleExportShoppingExcelCsv,
    handleFetchGroceryUrl,
    handleInlinePatchGrocery,
    handleLoadMasterToPantry,
    handleResetAllQuantities,
    handleSaveBulkEdit,
    handleSaveCurrentAsMaster,
    handleSaveGroceryItem,
    handleSaveMasterList,
    handleShareChecklistLink,
    handleStopSharingShopLink,
    masterKeySet,
    masterModalOpen,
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
    setMasterModalOpen,
    shareBusy,
    startEditGrocery,
    subTab,
  } = ctx;

  const [showAddForm, setShowAddForm] = useState(false);
  const [sheetMenuOpen, setSheetMenuOpen] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [photoScanOpen, setPhotoScanOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleApplyPhotoPantry = (detected: DetectedPantryItem[]) => {
    const nowIso = new Date().toISOString();
    const today = todayIsoDate();
    const next = [...groceryItems];
    let updatedCount = 0;
    let addedCount = 0;

    for (const d of detected) {
      const idx = d.matchedExistingId
        ? next.findIndex((i) => i.id === d.matchedExistingId)
        : next.findIndex((i) => i.name.toLowerCase() === d.name.toLowerCase());
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          stockStatus: 'in_pantry',
          qty: d.qty || next[idx].qty,
          lastCheckedOn: today,
          checked: false,
          updatedAt: nowIso,
        };
        updatedCount++;
      } else {
        next.unshift({
          id: `grc_scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name: d.name.trim(),
          qty: d.qty || '',
          category: d.category,
          stockStatus: 'in_pantry',
          lastCheckedOn: today,
          checked: false,
          updatedAt: nowIso,
        });
        addedCount++;
      }
    }

    onSaveGrocery(next);
    setPhotoScanOpen(false);
    onNotify?.(`Pantry updated: ${updatedCount} restocked, ${addedCount} added.`);
  };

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
    setFilterSheetOpen(false);
    fn();
  };

  const activeFilterCount = (gFilter !== 'all' ? 1 : 0) + (gCatFilter !== 'ALL' ? 1 : 0);

  return (
    <>
      {subTab === 'grocery' && (
        <div className="space-y-3">
          {/* MOBILE COMPACT 1-ROW TOOLBAR (Search · Filter Sheet · + Add) */}
          <div className="sm:hidden space-y-2">
            <div className="flex items-center gap-2">
              {!gBulkMode ? (
                <>
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      value={gSearch}
                      onChange={(e) => setGSearch(e.target.value)}
                      placeholder="Search pantry..."
                      aria-label="Search grocery items"
                      className="w-full h-11 pl-9 pr-3 rounded-xl bg-orbit-card border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoScanOpen(true)}
                    aria-label="Scan fridge or shelf photo"
                    title="Photo to Pantry (scan fridge or shelf)"
                    className="orbit-tap h-11 w-11 rounded-xl bg-orbit-card border border-white/10 text-emerald-400 hover:border-emerald-500/40 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterSheetOpen(true)}
                    aria-label="Filter and sheet tools"
                    className={`orbit-tap relative h-11 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      activeFilterCount > 0
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-orbit-card border-white/10 text-slate-200'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>Filter</span>
                    {activeFilterCount > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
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
                    className={`orbit-tap h-11 px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer ${
                      showAddForm && !editingGId
                        ? 'bg-white/10 text-white border border-white/15'
                        : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {showAddForm && !editingGId ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    <span>{showAddForm && !editingGId ? 'Close' : 'Add'}</span>
                  </button>
                </>
              ) : (
                <div className="flex items-center justify-between gap-2 w-full px-3 py-2 rounded-xl bg-orbit-card border border-emerald-500/30">
                  <span className="text-xs font-bold text-emerald-300">Bulk spreadsheet mode</span>
                  <button
                    type="button"
                    onClick={() => setGBulkMode(false)}
                    className="orbit-tap px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>

            {checkedItems.length > 0 && !gBulkMode && (
              <button
                type="button"
                onClick={handleCheckoutCheckedToFinance}
                className="orbit-tap w-full h-11 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                <ArrowUpRight className="w-4 h-4" />
                {checkedTotal > 0 ? `Record Spend (${formatINR(checkedTotal)})` : `Record Spend (${checkedItems.length})`}
              </button>
            )}
          </div>

          {/* DESKTOP CONSOLIDATED TOOLBAR */}
          <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-orbit-card border border-white/8">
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
                    <option value="out_of_stock">Need to Buy ({groceryItems.filter((i) => i.stockStatus === 'out_of_stock').length})</option>
                    <option value="need_to_check">Need to check ({statusCounts.need_to_check})</option>
                    <option value="to_buy">To Buy + Low ({statusCounts.to_buy})</option>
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
                  <button
                    type="button"
                    onClick={() => setPhotoScanOpen(true)}
                    title="Scan fridge or shelf photo to update pantry stock"
                    aria-label="Scan pantry photo"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-emerald-400 cursor-pointer transition"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">Scan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMasterModalOpen(true)}
                    title="Manage saved Master List (add back, edit, import, or delete Master List independently)"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                      groceryMasterItems.length > 0
                        ? 'bg-amber-500/12 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                    }`}
                  >
                    <Star className={`w-3 h-3 ${groceryMasterItems.length > 0 ? 'fill-amber-400/35' : ''}`} />
                    {groceryMasterItems.length > 0 ? `Master (${groceryMasterItems.length})` : 'Master'}
                  </button>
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
                      Master List ({groceryMasterItems.length})
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runMenuAction(() => setMasterModalOpen(true))}
                      className="w-full px-2.5 py-1.5 rounded-xl hover:bg-amber-500/15 text-amber-300 font-semibold flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 shrink-0" />
                      Manage / Edit Master List…
                    </button>
                    {groceryMasterItems.length > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => runMenuAction(handleAddMissingFromMaster)}
                        className="w-full px-2.5 py-1.5 rounded-xl hover:bg-emerald-500/15 text-emerald-300 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        Add Missing from Master
                      </button>
                    )}
                    {groceryItems.length > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => runMenuAction(handleSaveCurrentAsMaster)}
                        className="w-full px-2.5 py-1.5 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        Save Current List as Master
                      </button>
                    )}

                    <div className="my-1 border-t border-white/8" />
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Active List Reset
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
                    {groceryItems.length > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => runMenuAction(() => { void handleClearActiveList(); })}
                        className="w-full px-2.5 py-1.5 rounded-xl hover:bg-rose-500/15 text-rose-300 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        Clear Active List…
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
              busy={shareBusy}
              onRefresh={() => { void handleShareChecklistLink(); }}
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
          ) : groceryItems.length === 0 ? (
            <div className="p-10 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-400 space-y-3">
              <p>
                {groceryMasterItems.length > 0
                  ? `Your Active list is empty. Your saved Master List (${groceryMasterItems.length} items) is safe — load it back in 1 click!`
                  : 'Your pantry list is empty. Import your own Master List CSV/Excel sheet, download the blank template, or add items one by one.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {groceryMasterItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAddMissingFromMaster}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 fill-slate-950/30" />
                    Add from Master List ({groceryMasterItems.length})
                  </button>
                )}
                {groceryMasterItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMasterModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold text-xs cursor-pointer"
                  >
                    Edit / Delete Master
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setGImportModalOpen(true)}
                  className={`px-4 py-2 rounded-xl font-bold text-xs cursor-pointer ${
                    groceryMasterItems.length > 0
                      ? 'bg-white/8 hover:bg-white/12 text-slate-200'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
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
            </div>
          ) : gViewMode === 'list' ? (
            <>
              <div className="sm:hidden">
                <GroceryMobileCards
                  items={filteredGrocery}
                  masterKeySet={masterKeySet}
                  onInlinePatch={handleInlinePatchGrocery}
                  onAddToMaster={handleAddItemsToMaster}
                  onStartEdit={startEditGrocery}
                  onDelete={(id) => onSaveGrocery(groceryItems.filter((g) => g.id !== id))}
                  onResetFilters={() => {
                    setGSearch('');
                    setGFilter('all');
                    setGCatFilter('ALL');
                  }}
                />
              </div>
              <div className="hidden sm:block">
                <GroceryInlineTable
                  items={filteredGrocery}
                  allItemsCount={groceryItems.length}
                  masterKeySet={masterKeySet}
                  gSearch={gSearch}
                  gFilter={gFilter}
                  gCatFilter={gCatFilter}
                  onChangeSearch={setGSearch}
                  onChangeFilter={setGFilter}
                  onChangeCatFilter={setGCatFilter}
                  onInlinePatch={handleInlinePatchGrocery}
                  onAddToMaster={handleAddItemsToMaster}
                  onStartEdit={startEditGrocery}
                  onDelete={(id) => onSaveGrocery(groceryItems.filter((g) => g.id !== id))}
                />
              </div>
            </>
          ) : filteredGrocery.length === 0 ? (
            <div className="p-10 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-400">
              No items match the current filter.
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
                      className="orbit-tap w-9 h-9 -ml-1 -mt-0.5 rounded-xl flex items-center justify-center text-emerald-400 cursor-pointer shrink-0"
                    >
                      {item.checked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-500" />}
                    </button>
                    {item.imageUrl && (
                      <img loading="lazy" decoding="async" src={item.imageUrl} alt={item.name} className="w-10 h-10 rounded-xl object-cover border border-white/10 shrink-0" />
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
                        <div className="text-[10px] font-mono-num text-slate-500 mt-0.5">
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
          <MasterListModal
            isOpen={masterModalOpen}
            masterItems={groceryMasterItems}
            activeItems={groceryItems}
            onClose={() => setMasterModalOpen(false)}
            onSaveMaster={handleSaveMasterList}
            onDeleteMaster={() => { void handleDeleteMasterList(); }}
            onOpenImport={() => setGImportModalOpen(true)}
            onAddMissingToActive={handleAddMissingFromMaster}
            onAddOneToActive={handleAddOneFromMaster}
            onStartFreshMonth={() => { void handleLoadMasterToPantry(true); }}
          />

          <GroceryFilterSheet
            isOpen={filterSheetOpen}
            filteredCount={filteredGrocery.length}
            totalCount={groceryItems.length}
            outOfStockCount={groceryItems.filter((i) => i.stockStatus === 'out_of_stock').length}
            statusCounts={statusCounts}
            masterCount={groceryMasterItems.length}
            gFilter={gFilter}
            gCatFilter={gCatFilter}
            activeFilterCount={activeFilterCount}
            activeShareShopId={activeShareShopId}
            shareBusy={shareBusy}
            copiedList={copiedList}
            gBulkMode={gBulkMode}
            onClose={() => setFilterSheetOpen(false)}
            onChangeFilter={setGFilter}
            onChangeCatFilter={setGCatFilter}
            onRunAction={runMenuAction}
            onOpenMaster={() => setMasterModalOpen(true)}
            onShareLink={() => { void handleShareChecklistLink(); }}
            onOpenImport={() => setGImportModalOpen(true)}
            onCopyText={handleCopyShoppingText}
            onToggleBulk={() => { setShowAddForm(false); setGBulkMode((v) => !v); }}
            onDownloadTemplate={handleDownloadGroceryTemplate}
            onExportMasterCsv={handleExportMasterCsv}
            onExportChecklistCsv={handleExportShoppingExcelCsv}
            onAddMissingFromMaster={handleAddMissingFromMaster}
            onSaveCurrentAsMaster={handleSaveCurrentAsMaster}
            onFreshMonthCheck={() => handleLoadMasterToPantry(true)}
            onResetQtyBlank={() => handleResetAllQuantities('blank')}
            onResetQtyMaster={() => handleResetAllQuantities('master')}
            onClearActiveList={() => { void handleClearActiveList(); }}
          />
          {photoScanOpen && (
            <PhotoToPantryModal
              existingItems={groceryItems}
              onClose={() => setPhotoScanOpen(false)}
              onApply={handleApplyPhotoPantry}
            />
          )}
        </div>
      )}
    </>
  );
};
