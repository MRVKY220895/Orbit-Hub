import React, { useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { formatINR, formatMonthLabel } from '../../store';
import type { Transaction } from '../../types';

interface SpendingCalendarHeatmapProps {
  allTransactions: Transaction[];
  activeMonth: string; // YYYY-MM
  onDrillDownCategory: (category: string) => void;
}

interface DayCell {
  key: string; // YYYY-MM-DD
  label: string;
  dayNum: number;
  inMonth: boolean;
  spent: number;
  income: number;
  count: number;
  topCats: Array<{ name: string; amount: number }>;
}

type HeatRange = 'month' | '12w';

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toDayKey(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export const SpendingCalendarHeatmap: React.FC<SpendingCalendarHeatmapProps> = ({
  allTransactions,
  activeMonth,
  onDrillDownCategory,
}) => {
  const [range, setRange] = useState<HeatRange>('month');
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const dayMap = useMemo(() => {
    const map = new Map<string, { spent: number; income: number; count: number; cats: Map<string, number> }>();
    for (const t of allTransactions) {
      if (t.deletedAt || t.type === 'transfer') continue;
      const d = new Date(t.timestamp);
      const k = toDayKey(d);
      const cur = map.get(k) || { spent: 0, income: 0, count: 0, cats: new Map<string, number>() };
      if (t.type === 'expense') {
        cur.spent += t.amount;
        cur.count += 1;
        cur.cats.set(t.category, (cur.cats.get(t.category) || 0) + t.amount);
      } else if (t.type === 'income') {
        cur.income += t.amount;
      }
      map.set(k, cur);
    }
    return map;
  }, [allTransactions]);

  const { cells, maxSpent, noSpendCount, activeCount } = useMemo(() => {
    const list: DayCell[] = [];
    const buildCell = (d: Date, inMonth: boolean): DayCell => {
      const key = toDayKey(d);
      const entry = dayMap.get(key);
      const topCats = entry
        ? Array.from(entry.cats.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([name, amount]) => ({ name, amount }))
        : [];
      return {
        key,
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
        dayNum: d.getDate(),
        inMonth,
        spent: entry?.spent || 0,
        income: entry?.income || 0,
        count: entry?.count || 0,
        topCats,
      };
    };

    if (range === 'month') {
      const [yStr, mStr] = activeMonth.split('-');
      const year = Number(yStr) || new Date().getFullYear();
      const monthIdx = (Number(mStr) || 1) - 1;
      const firstDay = new Date(year, monthIdx, 1);
      const lastDay = new Date(year, monthIdx + 1, 0);
      const startPad = firstDay.getDay();
      for (let i = 0; i < startPad; i++) {
        const d = new Date(year, monthIdx, 1 - (startPad - i));
        list.push(buildCell(d, false));
      }
      for (let day = 1; day <= lastDay.getDate(); day++) {
        list.push(buildCell(new Date(year, monthIdx, day), true));
      }
    } else {
      const end = new Date();
      end.setHours(0, 0, 0, 0);
      const totalDays = 84; // 12 full weeks
      const start = new Date(end);
      start.setDate(end.getDate() - (totalDays - 1));
      const pad = start.getDay();
      for (let i = 0; i < pad; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() - (pad - i));
        list.push(buildCell(d, false));
      }
      for (let i = 0; i < totalDays; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        list.push(buildCell(d, true));
      }
    }

    const real = list.filter((c) => c.inMonth);
    const max = Math.max(...real.map((c) => c.spent), 1);
    const noSpend = real.filter((c) => c.spent === 0).length;
    const active = real.filter((c) => c.spent > 0).length;
    return { cells: list, maxSpent: max, noSpendCount: noSpend, activeCount: active };
  }, [dayMap, activeMonth, range]);

  const tileTone = (spent: number, inMonth: boolean) => {
    if (!inMonth) return 'opacity-20 bg-white/[0.02] border-transparent';
    if (spent <= 0) return 'bg-slate-500/10 border-white/6 hover:border-emerald-500/40 text-slate-400';
    const ratio = spent / maxSpent;
    if (ratio < 0.2) return 'bg-emerald-500/20 border-emerald-500/30 text-white';
    if (ratio < 0.45) return 'bg-emerald-500/38 border-emerald-400/45 text-white';
    if (ratio < 0.72) return 'bg-amber-500/38 border-amber-400/50 text-white';
    return 'bg-rose-500/45 border-rose-400/60 text-white';
  };

  const selectedCell = cells.find((c) => c.key === selectedDayKey && c.inMonth);

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-400 shrink-0" />
            Spending Intensity Calendar
          </h3>
          <p className="text-[11px] text-slate-400">
            {range === 'month' ? formatMonthLabel(activeMonth) : 'Last 12 weeks'} ·{' '}
            <strong className="text-emerald-400">{noSpendCount} no-spend</strong> · {activeCount} active days
          </p>
        </div>
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-bg border border-white/8 shrink-0">
          <button
            type="button"
            onClick={() => setRange('month')}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
              range === 'month' ? 'bg-emerald-500/18 text-emerald-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setRange('12w')}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
              range === '12w' ? 'bg-emerald-500/18 text-emerald-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            12 Weeks
          </button>
        </div>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 gap-1.5 text-[10px] text-slate-500 text-center font-semibold">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      {/* Intensity Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((c) => {
          const isSel = selectedDayKey === c.key && c.inMonth;
          return (
            <button
              key={c.key}
              type="button"
              disabled={!c.inMonth}
              onClick={() => setSelectedDayKey((cur) => (cur === c.key ? null : c.key))}
              title={`${c.label}: ${c.spent > 0 ? formatINR(c.spent) : 'No spend'}${c.count > 0 ? ` (${c.count} txns)` : ''}`}
              className={`relative rounded-lg border transition-transform duration-150 ${
                range === 'month' ? 'h-10 sm:h-11 p-1 flex flex-col justify-between items-start' : 'h-6 sm:h-7'
              } ${tileTone(c.spent, c.inMonth)} ${
                c.inMonth ? 'cursor-pointer hover:scale-[1.03]' : 'pointer-events-none'
              } ${isSel ? 'ring-2 ring-white/80' : ''}`}
            >
              {range === 'month' && c.inMonth && (
                <>
                  <span className="text-[10px] font-semibold leading-none opacity-85">{c.dayNum}</span>
                  {c.spent > 0 && (
                    <span className="text-[10px] font-mono-num font-bold leading-none truncate w-full text-left">
                      {formatINR(c.spent, true)}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <span>No spend</span>
          <span className="w-3 h-3 rounded bg-slate-500/15 border border-white/10" />
          <span className="w-3 h-3 rounded bg-emerald-500/30" />
          <span className="w-3 h-3 rounded bg-emerald-500/60" />
          <span className="w-3 h-3 rounded bg-amber-500/65" />
          <span className="w-3 h-3 rounded bg-rose-500/75" />
          <span>Spike</span>
        </div>
        <span>Tap any day to inspect</span>
      </div>

      {/* Inline Selected Day Breakdown */}
      {selectedCell && (
        <div className="rounded-xl bg-orbit-bg border border-emerald-500/25 p-3 space-y-2 orbit-enter-card">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white">{selectedCell.label}</span>
            <span className="font-mono-num">
              {selectedCell.spent > 0 ? (
                <strong className="text-rose-400">-{formatINR(selectedCell.spent)}</strong>
              ) : (
                <strong className="text-emerald-400">No-spend day</strong>
              )}
              {selectedCell.income > 0 && (
                <span className="ml-2 text-emerald-400">+{formatINR(selectedCell.income)}</span>
              )}
            </span>
          </div>
          {selectedCell.topCats.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedCell.topCats.map((tc) => (
                <button
                  key={tc.name}
                  type="button"
                  onClick={() => onDrillDownCategory(tc.name)}
                  className="px-2 py-1 rounded-lg bg-orbit-card border border-white/8 hover:border-emerald-500/40 text-[10.5px] font-medium text-slate-200 cursor-pointer"
                >
                  {tc.name}: <span className="font-mono-num text-white">{formatINR(tc.amount, true)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
