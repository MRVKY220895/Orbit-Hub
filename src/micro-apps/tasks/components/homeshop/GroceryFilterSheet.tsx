import React from 'react';
import {
  Check,
  Copy,
  Download,
  Eraser,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  Star,
  Table2,
  Trash2,
} from 'lucide-react';
import { MobileSheet } from '../../../../shell/MobileSheet';
import { GROCERY_CATS } from './homeShopMeta';

export type GroceryStatusFilter =
  | 'all'
  | 'out_of_stock'
  | 'need_to_check'
  | 'to_buy'
  | 'running_low'
  | 'in_pantry'
  | 'not_required'
  | 'checked';

interface GroceryFilterSheetProps {
  isOpen: boolean;
  filteredCount: number;
  totalCount: number;
  outOfStockCount: number;
  statusCounts: {
    all: number;
    need_to_check: number;
    to_buy: number;
    in_pantry: number;
    not_required: number;
    checked: number;
  };
  masterCount: number;
  gFilter: GroceryStatusFilter;
  gCatFilter: string;
  activeFilterCount: number;
  activeShareShopId?: string | null;
  shareBusy: boolean;
  copiedList: boolean;
  gBulkMode: boolean;
  onClose: () => void;
  onChangeFilter: (f: GroceryStatusFilter) => void;
  onChangeCatFilter: (c: string) => void;
  onRunAction: (fn: () => void) => void;
  onOpenMaster: () => void;
  onShareLink: () => void;
  onOpenImport: () => void;
  onCopyText: () => void;
  onToggleBulk: () => void;
  onDownloadTemplate: () => void;
  onExportMasterCsv: () => void;
  onExportChecklistCsv: () => void;
  onAddMissingFromMaster: () => void;
  onSaveCurrentAsMaster: () => void;
  onFreshMonthCheck: () => void;
  onResetQtyBlank: () => void;
  onResetQtyMaster: () => void;
  onClearActiveList: () => void;
}

export const GroceryFilterSheet: React.FC<GroceryFilterSheetProps> = ({
  isOpen,
  filteredCount,
  totalCount,
  outOfStockCount,
  statusCounts,
  masterCount,
  gFilter,
  gCatFilter,
  activeFilterCount,
  activeShareShopId,
  shareBusy,
  copiedList,
  gBulkMode,
  onClose,
  onChangeFilter,
  onChangeCatFilter,
  onRunAction,
  onOpenMaster,
  onShareLink,
  onOpenImport,
  onCopyText,
  onToggleBulk,
  onDownloadTemplate,
  onExportMasterCsv,
  onExportChecklistCsv,
  onAddMissingFromMaster,
  onSaveCurrentAsMaster,
  onFreshMonthCheck,
  onResetQtyBlank,
  onResetQtyMaster,
  onClearActiveList,
}) => (
  <MobileSheet
    isOpen={isOpen}
    title="Filter & Sheet Tools"
    subtitle={`${filteredCount} of ${totalCount} items shown`}
    onClose={onClose}
  >
    <div className="space-y-4 text-xs">
      <div className="space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Pantry Status
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${statusCounts.all})` },
              { id: 'out_of_stock', label: `Need to Buy (${outOfStockCount})` },
              { id: 'need_to_check', label: `Need to check (${statusCounts.need_to_check})` },
              { id: 'to_buy', label: `To Buy + Low (${statusCounts.to_buy})` },
              { id: 'running_low', label: 'Running Low' },
              { id: 'in_pantry', label: `In stock (${statusCounts.in_pantry})` },
              { id: 'not_required', label: `Not required (${statusCounts.not_required})` },
              { id: 'checked', label: `In Cart (${statusCounts.checked})` },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onChangeFilter(st.id)}
              className={`orbit-tap px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                gFilter === st.id
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-orbit-bg border-white/10 text-slate-300'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1.5">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Category
        </span>
        <select
          value={gCatFilter}
          onChange={(e) => onChangeCatFilter(e.target.value)}
          className="w-full h-11 px-3 rounded-xl bg-orbit-bg border border-white/10 text-xs sm:text-sm text-slate-100"
        >
          <option value="ALL" className="bg-orbit-card">All Categories</option>
          {GROCERY_CATS.map((c) => (
            <option key={c} value={c} className="bg-orbit-card">{c}</option>
          ))}
        </select>
      </label>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={() => {
            onChangeFilter('all');
            onChangeCatFilter('ALL');
          }}
          className="orbit-tap w-full py-2.5 rounded-xl bg-white/6 text-slate-200 font-semibold cursor-pointer"
        >
          Clear Filters
        </button>
      )}

      <div className="border-t border-white/8 pt-3 space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          Master &amp; Share
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onRunAction(onOpenMaster)}
            className="orbit-tap min-h-[44px] px-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-300 font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Star className="w-4 h-4 shrink-0" />
            <span className="truncate">Master ({masterCount})</span>
          </button>
          <button
            type="button"
            disabled={shareBusy}
            onClick={() => onRunAction(onShareLink)}
            className="orbit-tap min-h-[44px] px-3 rounded-xl bg-cyan-500/12 border border-cyan-500/30 text-cyan-300 font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{activeShareShopId ? 'Update Link' : 'Live Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => onRunAction(onOpenImport)}
            className="orbit-tap min-h-[44px] px-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 font-semibold flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span className="truncate">Import Sheet</span>
          </button>
          <button
            type="button"
            onClick={() => onRunAction(onCopyText)}
            className="orbit-tap min-h-[44px] px-3 rounded-xl bg-orbit-bg border border-white/10 text-slate-200 font-semibold flex items-center gap-2 cursor-pointer"
          >
            {copiedList ? <Check className="w-4 h-4 text-emerald-400 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
            <span className="truncate">Copy Text</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => onRunAction(onToggleBulk)}
          className="orbit-tap w-full min-h-[42px] px-3 rounded-xl bg-orbit-bg border border-white/10 text-slate-200 font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Table2 className="w-4 h-4 text-indigo-300 shrink-0" />
          <span>{gBulkMode ? 'Exit Bulk Edit' : 'Bulk Edit Active List'}</span>
        </button>
      </div>

      <div className="border-t border-white/8 pt-3 space-y-1">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          Exports (3)
        </div>
        <button type="button" onClick={() => onRunAction(onDownloadTemplate)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2.5 text-left cursor-pointer">
          <Download className="w-4 h-4 text-slate-400 shrink-0" /> Master List Template (CSV)
        </button>
        <button type="button" onClick={() => onRunAction(onExportMasterCsv)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2.5 text-left cursor-pointer">
          <Download className="w-4 h-4 text-amber-300 shrink-0" /> Current Master List (CSV)
        </button>
        <button type="button" onClick={() => onRunAction(onExportChecklistCsv)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2.5 text-left cursor-pointer">
          <Download className="w-4 h-4 text-indigo-300 shrink-0" /> Current Checklist Items (CSV)
        </button>
      </div>

      <div className="border-t border-white/8 pt-3 space-y-1">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          Reset Active List
        </div>
        {masterCount > 0 && (
          <button type="button" onClick={() => onRunAction(onAddMissingFromMaster)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-emerald-500/12 text-emerald-300 flex items-center gap-2.5 text-left cursor-pointer">
            <Plus className="w-4 h-4 shrink-0" /> Add Missing from Master
          </button>
        )}
        {totalCount > 0 && (
          <button type="button" onClick={() => onRunAction(onSaveCurrentAsMaster)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2.5 text-left cursor-pointer">
            <Star className="w-4 h-4 text-amber-300 shrink-0" /> Save Current List as Master
          </button>
        )}
        {masterCount > 0 && (
          <button type="button" onClick={() => onRunAction(onFreshMonthCheck)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-sky-500/12 text-sky-300 flex items-center gap-2.5 text-left cursor-pointer">
            <RefreshCw className="w-4 h-4 shrink-0" /> Start Fresh Monthly Check
          </button>
        )}
        <button type="button" onClick={() => onRunAction(onResetQtyBlank)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-amber-500/12 text-amber-300 flex items-center gap-2.5 text-left cursor-pointer">
          <Eraser className="w-4 h-4 shrink-0" /> Reset All Qty to Blank
        </button>
        {masterCount > 0 && (
          <button type="button" onClick={() => onRunAction(onResetQtyMaster)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-white/8 text-slate-200 flex items-center gap-2.5 text-left cursor-pointer">
            <RotateCcw className="w-4 h-4 text-slate-400 shrink-0" /> Restore Master Quantities
          </button>
        )}
        {totalCount > 0 && (
          <button type="button" onClick={() => onRunAction(onClearActiveList)} className="orbit-tap w-full min-h-[42px] px-3 rounded-xl hover:bg-rose-500/12 text-rose-300 flex items-center gap-2.5 text-left cursor-pointer">
            <Trash2 className="w-4 h-4 shrink-0" /> Clear Active List…
          </button>
        )}
      </div>
    </div>
  </MobileSheet>
);
