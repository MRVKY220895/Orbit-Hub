import React from 'react';
import { Info, Trash2 } from 'lucide-react';
import { formatPace } from '../store';
import type { HabitsAppController } from './useHabitsApp';

export const HabitsRunningTab: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const {
    db,
    handleAddRun,
    handleDeleteRun,
    runDate,
    runDist,
    runDur,
    runEffort,
    runRoute,
    runStats,
    setRunDate,
    setRunDist,
    setRunDur,
    setRunEffort,
    setRunRoute,
    setSheet,
    tab,
  } = ctx;

  if (!db || tab !== 'running') return null;

  const weeklyGoal = db.bodyStats?.weeklyRunGoalKm || 12;
  const monthPct = Math.min(100, Math.round((runStats.monthKm / Math.max(1, db.monthlyRunGoalKm)) * 100));
  const weekPct = Math.min(100, Math.round((runStats.weekKm / Math.max(1, weeklyGoal)) * 100));
  const previewPace =
    parseFloat(runDist) > 0 && parseFloat(runDur) > 0
      ? formatPace(parseFloat(runDur) / parseFloat(runDist))
      : null;

  return (
    <div className="space-y-4">
      {/* KPIs + Visual Progress Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-1.5">
          <div className="text-[10px] uppercase text-slate-400 font-bold">This Month</div>
          <div className="text-lg font-mono-num font-extrabold text-cyan-300">
            {runStats.monthKm.toFixed(1)} km
          </div>
          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
            <div className="h-full rounded-full bg-cyan-400" style={{ width: `${monthPct}%` }} />
          </div>
          <div className="text-[10px] text-slate-500">
            {monthPct}% of {db.monthlyRunGoalKm} km
          </div>
        </div>
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-1.5">
          <div className="text-[10px] uppercase text-slate-400 font-bold">This Week</div>
          <div className="text-lg font-mono-num font-extrabold text-emerald-300">
            {runStats.weekKm.toFixed(1)} km
          </div>
          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${weekPct}%` }} />
          </div>
          <div className="text-[10px] text-slate-500">
            {weekPct}% of {weeklyGoal} km
          </div>
        </div>
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5">
          <div className="text-[10px] uppercase text-slate-400 font-bold">Avg Pace</div>
          <div className="text-lg font-mono-num font-extrabold text-white mt-1.5">
            {formatPace(runStats.avgPace)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">{runStats.count} runs total</div>
        </div>
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5">
          <div className="text-[10px] uppercase text-slate-400 font-bold">Longest Run</div>
          <div className="text-lg font-mono-num font-extrabold text-amber-300 mt-1.5">
            {runStats.longestKm.toFixed(1)} km
          </div>
          <button
            type="button"
            onClick={() =>
              setSheet({
                kind: 'guide',
                catalogId: 'Running_Treadmill',
                exerciseName: 'Running, Treadmill',
                refKey: 'Running_Treadmill',
              })
            }
            className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-400 hover:underline cursor-pointer"
          >
            <Info className="w-3 h-3" /> Form Guide
          </button>
        </div>
      </div>

      {/* Log New Run Form */}
      <form
        onSubmit={(e) => void handleAddRun(e)}
        className="rounded-2xl bg-orbit-card border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
      >
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Date</label>
          <input
            type="date"
            value={runDate}
            onChange={(e) => setRunDate(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
          />
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Distance (km)</label>
          <input
            type="number"
            step="0.1"
            placeholder="5.0"
            value={runDist}
            onChange={(e) => setRunDist(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
          />
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Duration (min)</label>
          <input
            type="number"
            step="0.5"
            placeholder="28"
            value={runDur}
            onChange={(e) => setRunDur(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
          />
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Effort</label>
          <select
            value={runEffort}
            onChange={(e) => setRunEffort(e.target.value as 'easy' | 'moderate' | 'hard')}
            className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          >
            <option value="easy" className="bg-orbit-card">Easy</option>
            <option value="moderate" className="bg-orbit-card">Moderate</option>
            <option value="hard" className="bg-orbit-card">Hard / Tempo</option>
          </select>
        </div>
        <div className="col-span-2 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Route / Place</label>
          <input
            type="text"
            placeholder="Park loop..."
            value={runRoute}
            onChange={(e) => setRunRoute(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          />
        </div>
        <div className="col-span-2 sm:col-span-2 space-y-1">
          {previewPace && (
            <div className="text-[10px] text-center font-mono-num text-cyan-400">{previewPace}</div>
          )}
          <button
            type="submit"
            disabled={!runDist || !runDur}
            className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-xs font-bold text-slate-950 cursor-pointer"
          >
            + Log Run
          </button>
        </div>
      </form>

      {/* Runs History */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 divide-y divide-white/6 overflow-hidden">
        {db.runs.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-10">
            No runs logged yet. Record your first run above!
          </p>
        ) : (
          db.runs.map((r) => (
            <div
              key={r.id}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-white/[0.02]"
            >
              <div>
                <div className="text-xs font-bold text-white font-mono-num">
                  {r.distanceKm} km · {r.durationMin} min{' '}
                  <span className="text-cyan-300 ml-1">({formatPace(r.paceMinPerKm)})</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  {r.date} {r.route ? `· ${r.route}` : ''} ·{' '}
                  <span className="capitalize">{r.effort}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteRun(r.id)}
                aria-label="Delete run"
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
