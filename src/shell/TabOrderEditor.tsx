import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, RotateCcw } from 'lucide-react';
import {
  countVisibleItems,
  DOCK_LABELS,
  FINANCE_TAB_LABELS,
  GROUP_DEFAULTS,
  GROUP_HIDDEN_KEY,
  TASKS_TAB_LABELS,
  toggleHiddenId,
  type TabGroupKey,
} from '../core/tabOrder';
import type { TabOrderPreferences } from '../core/types';

interface TabOrderEditorProps {
  prefs: Required<TabOrderPreferences>;
  onChange: (next: Required<TabOrderPreferences>) => void | Promise<void>;
}

const SECTION_META: Array<{ id: TabGroupKey; label: string; labels: Record<string, string> }> = [
  { id: 'dockApps', label: 'Apps', labels: DOCK_LABELS },
  { id: 'financeTabs', label: 'Finances', labels: FINANCE_TAB_LABELS },
  { id: 'tasksTabs', label: 'Life Desk', labels: TASKS_TAB_LABELS },
];

export const TabOrderEditor: React.FC<TabOrderEditorProps> = ({ prefs, onChange }) => {
  const [section, setSection] = useState<TabGroupKey>('dockApps');

  const meta = SECTION_META.find((s) => s.id === section)!;
  const hiddenKey = GROUP_HIDDEN_KEY[section];
  const orderedIds = prefs[section];
  const hiddenIds = prefs[hiddenKey];
  const defaults = GROUP_DEFAULTS[section];
  const visibleCount = countVisibleItems(defaults, hiddenIds);
  const hasHidden = hiddenIds.length > 0;
  const isDefaultOrder = orderedIds.every((id, idx) => id === defaults[idx]);

  const handleMove = (index: number, delta: -1 | 1) => {
    const nextList = [...orderedIds];
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= nextList.length) return;
    [nextList[index], nextList[targetIdx]] = [nextList[targetIdx], nextList[index]];
    void onChange({ ...prefs, [section]: nextList });
  };

  const handleToggle = (id: string) => {
    const nextHidden = toggleHiddenId(hiddenIds, defaults, id);
    if (nextHidden === hiddenIds) return;
    void onChange({ ...prefs, [hiddenKey]: nextHidden });
  };

  const handleShowAll = () => {
    void onChange({ ...prefs, [hiddenKey]: [] });
  };

  const handleResetSection = () => {
    void onChange({ ...prefs, [section]: [...defaults], [hiddenKey]: [] });
  };

  let visibleRank = 0;

  return (
    <div className="space-y-2.5 pt-1">
      {/* Section Tabs with live visible counters */}
      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-orbit-bg border border-white/8">
        {SECTION_META.map((sec) => {
          const secVisible = countVisibleItems(
            GROUP_DEFAULTS[sec.id],
            prefs[GROUP_HIDDEN_KEY[sec.id]]
          );
          const secTotal = GROUP_DEFAULTS[sec.id].length;
          const active = section === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSection(sec.id)}
              className={`py-1.5 px-1 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                active
                  ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>{sec.label}</span>
              <span
                className={`text-[9.5px] font-mono-num px-1 rounded ${
                  secVisible < secTotal
                    ? 'bg-amber-500/18 text-amber-400'
                    : active
                    ? 'text-emerald-400/80'
                    : 'text-slate-500'
                }`}
              >
                {secVisible}/{secTotal}
              </span>
            </button>
          );
        })}
      </div>

      {/* Helper & quick actions */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-[10.5px] text-slate-400">
          Show/hide or reorder · min 1 visible
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {hasHidden && (
            <button
              type="button"
              onClick={handleShowAll}
              className="px-2 py-1 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-400 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3 h-3" /> Show All
            </button>
          )}
          <button
            type="button"
            disabled={!hasHidden && isDefaultOrder}
            onClick={handleResetSection}
            title={`Reset ${meta.label} order & visibility`}
            aria-label={`Reset ${meta.label}`}
            className="p-1.5 rounded-lg border border-white/8 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Rows */}
      <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
        {orderedIds.map((id, idx, arr) => {
          const isHidden = hiddenIds.includes(id);
          const isEnabled = !isHidden;
          const isLastVisible = isEnabled && visibleCount <= 1;
          if (isEnabled) visibleRank += 1;
          const label = meta.labels[id] || id;

          return (
            <div
              key={id}
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition ${
                isEnabled
                  ? 'bg-orbit-bg border-white/8'
                  : 'bg-orbit-bg/50 border-white/5 opacity-60'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-mono-num text-slate-500 w-4 text-center shrink-0">
                  {isEnabled ? visibleRank : '—'}
                </span>
                <span
                  className={`text-xs truncate ${
                    isEnabled ? 'font-medium text-white' : 'text-slate-400 line-through'
                  }`}
                >
                  {label}
                </span>
                {isHidden && (
                  <span className="text-[9.5px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-400 shrink-0">
                    Hidden
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/6 disabled:opacity-20 cursor-pointer"
                  aria-label={`Move ${label} up`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === arr.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/6 disabled:opacity-20 cursor-pointer"
                  aria-label={`Move ${label} down`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isEnabled}
                  aria-label={`${isEnabled ? 'Hide' : 'Show'} ${label}`}
                  disabled={isLastVisible}
                  title={
                    isLastVisible
                      ? 'At least one item must stay visible'
                      : isEnabled
                      ? `Hide ${label}`
                      : `Show ${label}`
                  }
                  onClick={() => handleToggle(id)}
                  className={`relative ml-1 w-9 h-5 rounded-full transition-colors shrink-0 ${
                    isLastVisible ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                  } ${isEnabled ? 'bg-emerald-500' : 'bg-slate-500/45'}`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      isEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
