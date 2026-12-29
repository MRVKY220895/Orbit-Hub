import React, { useMemo, useState } from 'react';
import { Flame, Gauge } from 'lucide-react';
import { computeCreditCardBillHolds, summarizeCreditCards } from '../../creditCardEngine';
import { computeLoanAnalytics } from '../../loanEngine';
import { formatINR, getMonthKey, type ComputedAccount } from '../../store';
import type { LiabilityItem, PaydayPlan, Transaction } from '../../types';

interface RhythmHeatmapCardProps {
  filteredTransactions: Transaction[];
  allTransactions: Transaction[];
  accounts: ComputedAccount[];
  paydayPlan?: PaydayPlan;
  liabilities?: LiabilityItem[];
  activeMonth: string;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SLOTS = [
  { id: 0, label: 'Morning', sub: '5–11' },
  { id: 1, label: 'Afternoon', sub: '12–16' },
  { id: 2, label: 'Evening', sub: '17–21' },
  { id: 3, label: 'Night', sub: '22–4' },
];

function ArcGauge({
  label,
  value,
  sub,
  pct,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  pct: number;
  color: string;
}) {
  const r = 34;
  const circ = Math.PI * r; // Half circle
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="rounded-xl bg-orbit-bg border border-white/6 p-3 flex flex-col items-center text-center">
      <div className="relative w-24 h-14 flex items-end justify-center overflow-hidden">
        <svg viewBox="0 0 88 50" className="w-24 h-14">
          <path
            d="M 10 44 A 34 34 0 0 1 78 44"
            fill="none"
            stroke="rgba(148,163,184,0.18)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 10 44 A 34 34 0 0 1 78 44"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.23, 1, 0.32, 1)' }}
          />
        </svg>
        <span className="absolute bottom-0 text-sm font-extrabold font-mono-num text-white">
          {value}
        </span>
      </div>
      <span className="text-[11px] font-bold text-slate-200 mt-1">{label}</span>
      <span className="text-[10px] text-slate-400 truncate max-w-full">{sub}</span>
    </div>
  );
}

export const RhythmHeatmapCard: React.FC<RhythmHeatmapCardProps> = ({
  filteredTransactions,
  allTransactions,
  accounts,
  paydayPlan,
  liabilities = [],
  activeMonth,
}) => {
  const [selectedCell, setSelectedCell] = useState<{ dayIdx: number; slotIdx: number } | null>(null);

  const { matrix, maxAmt, peak } = useMemo(() => {
    const grid = DAYS.map((_, d) =>
      SLOTS.map((__, s) => ({ dayIdx: d, slotIdx: s, spend: 0, count: 0 }))
    );
    let max = 0;
    let best = { dayIdx: 0, slotIdx: 0, spend: 0, count: 0 };

    for (const t of filteredTransactions) {
      if (t.type !== 'expense' || t.amount <= 0) continue;
      const dt = new Date(t.timestamp);
      const d = dt.getDay();
      const hr = dt.getHours();
      const s = hr >= 5 && hr < 12 ? 0 : hr >= 12 && hr < 17 ? 1 : hr >= 17 && hr < 22 ? 2 : 3;
      grid[d][s].spend += t.amount;
      grid[d][s].count += 1;
      if (grid[d][s].spend > max) {
        max = grid[d][s].spend;
        best = grid[d][s];
      }
    }
    return { matrix: grid, maxAmt: Math.max(max, 1), peak: best };
  }, [filteredTransactions]);

  const gauges = useMemo(() => {
    const inc = filteredTransactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const exp = filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const savingsPct = inc > 0 ? Math.max(0, Math.round(((inc - exp) / inc) * 100)) : 0;

    const ccSummary = summarizeCreditCards(accounts);
    const holds = computeCreditCardBillHolds(
      allTransactions,
      accounts,
      paydayPlan?.envelopes || [],
      paydayPlan?.hubAccount
    );
    const ccPct = ccSummary.overallUtilizationPct;

    const activeLoans = liabilities
      .map((l) => computeLoanAnalytics(l))
      .filter((a) => a.livePrincipal > 0);
    const monthlyEmi = activeLoans.reduce((s, a) => s + a.effectiveEmi, 0);
    const monthInc = allTransactions
      .filter((t) => !t.deletedAt && t.type === 'income' && getMonthKey(t.timestamp) === activeMonth)
      .reduce((s, t) => s + t.amount, 0);
    const dtiBase = inc > 0 ? inc : monthInc;
    const dtiPct = dtiBase > 0 ? Math.round((monthlyEmi / dtiBase) * 100) : 0;

    return { savingsPct, inc, ccPct, ccCount: ccSummary.cards.length, totalHold: holds.totalHold, dtiPct, monthlyEmi };
  }, [filteredTransactions, allTransactions, accounts, paydayPlan, liabilities, activeMonth]);

  const cellStyle = (spend: number) => {
    if (spend <= 0) return 'bg-slate-500/10 border-white/5 text-slate-400';
    const r = spend / maxAmt;
    if (r < 0.25) return 'bg-cyan-500/20 border-cyan-400/28 text-white';
    if (r < 0.55) return 'bg-indigo-500/28 border-indigo-400/38 text-white';
    if (r < 0.8) return 'bg-amber-500/35 border-amber-400/48 text-white';
    return 'bg-rose-500/42 border-rose-400/58 text-white';
  };

  const activeInfo = selectedCell
    ? matrix[selectedCell.dayIdx][selectedCell.slotIdx]
    : peak.spend > 0
    ? peak
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* 3 Radial Health Gauges */}
      <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3.5">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Gauge className="w-4 h-4 text-emerald-400 shrink-0" />
            Financial Health Gauges
          </h3>
          <p className="text-[11px] text-slate-400">Instant pulse of savings, credit load &amp; EMIs</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <ArcGauge
            label="Savings Pace"
            value={gauges.inc > 0 ? `${gauges.savingsPct}%` : '—'}
            sub={gauges.savingsPct >= 20 ? 'Healthy' : gauges.inc > 0 ? 'Aim ≥20%' : 'No income'}
            pct={gauges.savingsPct}
            color={gauges.savingsPct >= 20 ? '#10B981' : gauges.savingsPct >= 10 ? '#F59E0B' : '#F43F5E'}
          />
          <ArcGauge
            label="Card Util."
            value={gauges.ccCount > 0 ? `${gauges.ccPct}%` : '0%'}
            sub={gauges.ccCount > 0 ? `Hold ${formatINR(gauges.totalHold, true)}` : 'No cards'}
            pct={gauges.ccPct}
            color={gauges.ccPct > 70 ? '#F43F5E' : gauges.ccPct > 30 ? '#F59E0B' : '#06B6D4'}
          />
          <ArcGauge
            label="Debt / Income"
            value={`${gauges.dtiPct}%`}
            sub={gauges.monthlyEmi > 0 ? `${formatINR(gauges.monthlyEmi, true)}/mo` : 'Debt free'}
            pct={gauges.dtiPct}
            color={gauges.dtiPct > 40 ? '#F43F5E' : gauges.dtiPct > 25 ? '#F59E0B' : '#14B8A6'}
          />
        </div>
      </div>

      {/* 7x4 Day-of-Week x Time-of-Day Heatmap Matrix */}
      <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400 shrink-0" />
              When Your Money Leaks (Day × Time)
            </h3>
            <p className="text-[11px] text-slate-400">
              {activeInfo && activeInfo.spend > 0 ? (
                <>
                  {selectedCell ? 'Selected' : 'Peak window'}:{' '}
                  <strong className="text-amber-300">
                    {DAYS[activeInfo.dayIdx]} {SLOTS[activeInfo.slotIdx].label}
                  </strong>{' '}
                  · <strong className="font-mono-num text-white">{formatINR(activeInfo.spend, true)}</strong>{' '}
                  ({activeInfo.count} txn{activeInfo.count === 1 ? '' : 's'})
                </>
              ) : (
                'Tap any cell to inspect day & time spend'
              )}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[300px] space-y-1.5">
            <div className="grid grid-cols-5 gap-1.5 text-[10px] text-slate-400 font-semibold">
              <span />
              {SLOTS.map((s) => (
                <div key={s.id} className="text-center leading-tight">
                  <div>{s.label}</div>
                  <div className="text-[10px] text-slate-500 font-normal">{s.sub}</div>
                </div>
              ))}
            </div>
            {DAYS.map((day, dIdx) => (
              <div key={day} className="grid grid-cols-5 gap-1.5 items-center">
                <span className="text-[10.5px] font-semibold text-slate-300">{day}</span>
                {SLOTS.map((slot) => {
                  const cell = matrix[dIdx][slot.id];
                  const isSel = selectedCell?.dayIdx === dIdx && selectedCell?.slotIdx === slot.id;
                  return (
                    <button
                      key={`${dIdx}_${slot.id}`}
                      type="button"
                      onClick={() =>
                        setSelectedCell(isSel ? null : { dayIdx: dIdx, slotIdx: slot.id })
                      }
                      title={`${day} ${slot.label}: ${formatINR(cell.spend)} (${cell.count} txns)`}
                      className={`h-8 rounded-lg border text-[10px] font-mono-num font-semibold text-white transition-transform duration-150 cursor-pointer hover:scale-[1.03] ${cellStyle(cell.spend)} ${
                        isSel ? 'ring-2 ring-white/80' : ''
                      }`}
                    >
                      {cell.spend > 0 ? formatINR(cell.spend, true) : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
