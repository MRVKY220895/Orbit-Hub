import React from 'react';
import { Flame, Plus, Trash2, Check, Calendar } from 'lucide-react';
import { computeStreak } from '../store';
import { HABIT_COLORS } from './habitsMeta';
import type { HabitsAppController } from './useHabitsApp';

export const HabitsListTab: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const {
    db,
    fitnessScore,
    handleAddHabit,
    handleDeleteHabit,
    handleToggleHabitDate,
    heatmapDays,
    last7Days,
    newHabitColor,
    newHabitName,
    newHabitTarget,
    setNewHabitColor,
    setNewHabitName,
    setNewHabitTarget,
    tab,
  } = ctx;

  if (!db || tab !== 'habits') return null;

  return (
    <div className="space-y-4">
      {/* Add Habit Form */}
      <form
        onSubmit={(e) => void handleAddHabit(e)}
        className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 flex flex-wrap items-center gap-2.5"
      >
        <input
          type="text"
          placeholder="New habit (e.g., 3.5L Water, Creatine 5g, Read 20m...)"
          value={newHabitName}
          onChange={(e) => setNewHabitName(e.target.value)}
          className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
        />
        <div className="flex items-center gap-1">
          {HABIT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setNewHabitColor(c)}
              aria-label={`Select color ${c}`}
              className={`w-5 h-5 rounded-full transition cursor-pointer ${
                newHabitColor === c ? 'ring-2 ring-white scale-110' : 'opacity-65 hover:opacity-100'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <select
          value={newHabitTarget}
          onChange={(e) => setNewHabitTarget(Number(e.target.value))}
          className="px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:outline-none"
        >
          {[3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n} className="bg-orbit-card">
              {n}d/wk
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!newHabitName.trim()}
          className="flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-bold text-slate-950 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </form>

      {/* 7-Day Habit Tracker Table */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/6 flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            7-Day Check-In Matrix
          </h2>
          <span className="text-[11px] font-mono-num text-emerald-400">
            {db.habits.length} habits · {fitnessScore.habitAdherencePct}% 30d avg
          </span>
        </div>

        {db.habits.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-10">
            No habits yet. Add your first habit above to start building streaks!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/6 text-[10px] uppercase text-slate-400">
                  <th className="py-2.5 px-3.5">Habit</th>
                  {last7Days.map((d) => (
                    <th key={d.key} className="py-2.5 px-1.5 text-center font-mono-num">
                      <div>{d.short}</div>
                      <div className="text-slate-300">{d.dayNum}</div>
                    </th>
                  ))}
                  <th className="py-2.5 px-2.5 text-center">Streak</th>
                  <th className="py-2.5 px-2.5 text-right" aria-label="Delete" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {db.habits.map((h) => {
                  const streak = computeStreak(h.completedDates);
                  return (
                    <tr key={h.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-3.5 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: h.color }}
                          />
                          <div>
                            <div className="text-xs font-semibold text-white">{h.name}</div>
                            <div className="text-[10px] text-slate-500">
                              {h.targetPerWeek}x / week
                            </div>
                          </div>
                        </div>
                      </td>
                      {last7Days.map((d) => {
                        const done = h.completedDates.includes(d.key);
                        return (
                          <td key={d.key} className="py-3 px-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => void handleToggleHabitDate(h.id, d.key)}
                              aria-label={`${h.name} on ${d.key}`}
                              className={`w-7 h-7 rounded-lg mx-auto flex items-center justify-center border transition cursor-pointer ${
                                done
                                  ? 'text-slate-950 border-transparent'
                                  : 'bg-orbit-bg border-white/10 hover:border-white/30 text-transparent'
                              }`}
                              style={done ? { backgroundColor: h.color } : undefined}
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3 px-2.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-mono-num font-bold">
                          <Flame className="w-3 h-3" /> {streak}d
                        </span>
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteHabit(h.id)}
                          aria-label={`Delete ${h.name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 12-Week Combined Activity Heatmap */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" /> 12-Week Activity Heatmap
          </div>
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <span>Less</span>
            <span className="w-3 h-3 rounded bg-white/5" />
            <span className="w-3 h-3 rounded bg-emerald-500/30" />
            <span className="w-3 h-3 rounded bg-emerald-500/60" />
            <span className="w-3 h-3 rounded bg-emerald-400" />
            <span>More</span>
          </div>
        </div>
        <div className="grid grid-cols-12 sm:grid-cols-21 gap-1.5">
          {heatmapDays.map((d) => {
            const bg =
              d.count === 0
                ? 'bg-white/5'
                : d.count === 1
                ? 'bg-emerald-500/30'
                : d.count <= 3
                ? 'bg-emerald-500/60'
                : 'bg-emerald-400';
            return (
              <div
                key={d.key}
                title={`${d.key}: ${d.count} activities`}
                className={`h-4 rounded ${bg}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
