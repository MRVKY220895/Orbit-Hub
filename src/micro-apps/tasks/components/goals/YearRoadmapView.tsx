import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Compass, Target } from 'lucide-react';
import type { TravelTrip } from '../../../travel/types';
import type { LifeGoal } from '../../types';

interface YearRoadmapViewProps {
  goals: LifeGoal[];
  trips: TravelTrip[];
  onRescheduleGoalMonth: (goalId: string, monthIndex: number, year: number) => void;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const QUARTERS: Array<{ label: string; months: number[] }> = [
  { label: 'Q1', months: [0, 1, 2] },
  { label: 'Q2', months: [3, 4, 5] },
  { label: 'Q3', months: [6, 7, 8] },
  { label: 'Q4', months: [9, 10, 11] },
];

export const YearRoadmapView: React.FC<YearRoadmapViewProps> = ({
  goals,
  trips,
  onRescheduleGoalMonth,
}) => {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [quarterIdx, setQuarterIdx] = useState(Math.floor(new Date().getMonth() / 3));

  const data = useMemo(() => {
    const byMonth = MONTHS.map((_, mIdx) => {
      const prefix = `${year}-${String(mIdx + 1).padStart(2, '0')}`;
      const mGoals = goals.filter((g) => g.targetDate?.startsWith(prefix));
      const mTrips = trips.filter(
        (t) =>
          t.status !== 'inactive' &&
          (t.startDate.startsWith(prefix) || t.endDate.startsWith(prefix))
      );
      const conflict = mGoals.length > 0 && mTrips.length > 0;
      return { mIdx, label: MONTHS[mIdx], goals: mGoals, trips: mTrips, conflict };
    });
    const undatedGoals = goals.filter((g) => !g.targetDate);
    return { byMonth, undatedGoals };
  }, [goals, trips, year]);

  const activeQuarterMonths = QUARTERS[quarterIdx].months;

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-emerald-400" /> Year-at-a-Glance Roadmap ({year})
          </h3>
          <p className="text-[11px] text-slate-400">
            Overlay goals &amp; trips across the year. Overlap highlights mark busy months.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {[currentYear, currentYear + 1].map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setYear(y)}
              className={`px-2.5 py-1 rounded-lg border font-mono-num font-bold cursor-pointer ${
                year === y
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-orbit-card border-white/10 text-slate-400'
              }`}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Quarter Switcher (zero inner horizontal scroll!) */}
      <div className="sm:hidden grid grid-cols-4 gap-1 p-1 rounded-xl bg-orbit-card border border-white/8">
        {QUARTERS.map((q, idx) => (
          <button
            key={q.label}
            type="button"
            onClick={() => setQuarterIdx(idx)}
            className={`py-1.5 rounded-lg font-bold text-xs cursor-pointer transition ${
              quarterIdx === idx ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
            }`}
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Mobile: Selected Quarter Vertical Cards */}
      <div className="sm:hidden space-y-2.5">
        {activeQuarterMonths.map((mIdx) => {
          const m = data.byMonth[mIdx];
          return (
            <div
              key={m.mIdx}
              className={`p-3 rounded-2xl bg-orbit-card border space-y-2 ${
                m.conflict ? 'border-amber-500/40' : 'border-white/8'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-white">{m.label} {year}</span>
                {m.conflict && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                    <AlertTriangle className="w-3 h-3" /> Overlap
                  </span>
                )}
              </div>
              {m.goals.length === 0 && m.trips.length === 0 ? (
                <p className="text-[11px] text-slate-500">Clear month — open for focus.</p>
              ) : (
                <div className="space-y-1.5">
                  {m.goals.map((g) => (
                    <div
                      key={g.id}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-1.5 text-emerald-200 font-semibold min-w-0 truncate">
                        <Target className="w-3 h-3 shrink-0" /> {g.title}
                      </span>
                      <select
                        aria-label={`Move ${g.title} target month`}
                        value={m.mIdx}
                        onChange={(e) => onRescheduleGoalMonth(g.id, Number(e.target.value), year)}
                        className="px-1.5 py-0.5 rounded bg-orbit-card border border-white/10 text-[10px] text-slate-200 shrink-0"
                      >
                        {MONTHS.map((mn, i) => (
                          <option key={mn} value={i}>{mn}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                  {m.trips.map((t) => (
                    <div
                      key={t.id}
                      className="px-2.5 py-1.5 rounded-xl bg-sky-500/12 border border-sky-500/30 flex items-center gap-1.5 text-sky-200 font-semibold"
                    >
                      <Compass className="w-3 h-3 shrink-0" />
                      <span className="truncate">{t.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop: Full 12-Month Timeline Grid */}
      <div className="hidden sm:grid sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {data.byMonth.map((m) => (
          <div
            key={m.mIdx}
            className={`p-3 rounded-2xl bg-orbit-card border min-h-[116px] space-y-2 ${
              m.conflict ? 'border-amber-500/45' : 'border-white/8'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-white">{m.label}</span>
              {m.conflict && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                  <AlertTriangle className="w-2.5 h-2.5" /> Busy
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {m.goals.map((g) => (
                <div
                  key={g.id}
                  className="px-2 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/30 space-y-1"
                >
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-200 truncate">
                    <Target className="w-3 h-3 shrink-0" /> {g.title}
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                    <span className="font-mono-num">{g.progressPct}%</span>
                    <select
                      aria-label={`Move ${g.title} to month`}
                      value={m.mIdx}
                      onChange={(e) => onRescheduleGoalMonth(g.id, Number(e.target.value), year)}
                      className="px-1 py-0.5 rounded bg-orbit-bg border border-white/10 text-[10px] text-slate-300 cursor-pointer"
                    >
                      {MONTHS.map((mn, i) => (
                        <option key={mn} value={i}>{mn}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
              {m.trips.map((t) => (
                <div
                  key={t.id}
                  className="px-2 py-1 rounded-lg bg-sky-500/12 border border-sky-500/30 flex items-center gap-1 text-[11px] font-semibold text-sky-200 truncate"
                >
                  <Compass className="w-3 h-3 shrink-0" /> {t.title}
                </div>
              ))}
              {m.goals.length === 0 && m.trips.length === 0 && (
                <p className="text-[10.5px] text-slate-500 pt-2">Open month</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {data.undatedGoals.length > 0 && (
        <div className="p-3 rounded-2xl bg-orbit-card border border-white/8 space-y-2">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            Unscheduled Goals ({data.undatedGoals.length}) — assign a target month
          </div>
          <div className="flex flex-wrap gap-2">
            {data.undatedGoals.map((g) => (
              <div
                key={g.id}
                className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 flex items-center gap-2"
              >
                <span className="text-xs font-semibold text-white">{g.title}</span>
                <select
                  aria-label={`Schedule ${g.title}`}
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value !== '') {
                      onRescheduleGoalMonth(g.id, Number(e.target.value), year);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded bg-orbit-card border border-white/10 text-[10px] text-emerald-300 cursor-pointer"
                >
                  <option value="" disabled>Pick month</option>
                  {MONTHS.map((mn, i) => (
                    <option key={mn} value={i}>{mn} {year}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
