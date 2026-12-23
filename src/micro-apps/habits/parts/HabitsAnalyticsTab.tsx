import React, { useMemo, useState } from 'react';
import {
  Activity,
  Flame,
  Footprints,
  HeartPulse,
  Settings2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeMuscleGroupBalance,
  dateKeyOffset,
} from '../fitnessAnalytics';
import { formatPace } from '../store';
import type { HabitsAppController } from './useHabitsApp';

type RangeKey = '7d' | '30d' | '90d' | 'all';

export const HabitsAnalyticsTab: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const {
    bodyAnalytics,
    db,
    exercisePRs,
    fitnessScore,
    handleSaveBodyStats,
    historyByExercise,
    muscleRecovery,
    runStats,
    tab,
    weeklyTrend,
  } = ctx;

  const [range, setRange] = useState<RangeKey>('30d');
  const [selectedEx, setSelectedEx] = useState<string>('');
  const [showGoals, setShowGoals] = useState(false);

  const [heightDraft, setHeightDraft] = useState('');
  const [goalWeightDraft, setGoalWeightDraft] = useState('');
  const [weeklyWorkoutsDraft, setWeeklyWorkoutsDraft] = useState('');
  const [weeklyRunDraft, setWeeklyRunDraft] = useState('');
  const [monthlyRunDraft, setMonthlyRunDraft] = useState('');
  const [defaultRestDraft, setDefaultRestDraft] = useState('');

  const cutoff = useMemo(() => {
    if (range === 'all') return '';
    return dateKeyOffset(range === '7d' ? -6 : range === '30d' ? -29 : -89);
  }, [range]);

  const filteredSessions = useMemo(
    () =>
      (db?.workoutSessions || [])
        .filter((s) => !cutoff || s.date >= cutoff)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [db?.workoutSessions, cutoff]
  );

  const filteredRuns = useMemo(
    () =>
      (db?.runs || [])
        .filter((r) => !cutoff || r.date >= cutoff)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [db?.runs, cutoff]
  );

  const rangeMuscleBalance = useMemo(
    () =>
      computeMuscleGroupBalance(
        db?.workoutSessions || [],
        db?.workoutPlans || [],
        cutoff || undefined
      ),
    [db?.workoutSessions, db?.workoutPlans, cutoff]
  );

  const loggedExercises = useMemo(
    () => Array.from(historyByExercise.keys()).sort(),
    [historyByExercise]
  );

  const activeExercise = selectedEx && historyByExercise.has(selectedEx)
    ? selectedEx
    : loggedExercises[0] || '';
  const exerciseHistory = activeExercise ? historyByExercise.get(activeExercise) || [] : [];

  if (!db || tab !== 'analytics') return null;

  const openGoalsEditor = () => {
    setHeightDraft(db.bodyStats?.heightCm ? String(db.bodyStats.heightCm) : '');
    setGoalWeightDraft(db.bodyStats?.goalWeightKg ? String(db.bodyStats.goalWeightKg) : '');
    setWeeklyWorkoutsDraft(String(db.bodyStats?.weeklyWorkoutsGoal || 4));
    setWeeklyRunDraft(String(db.bodyStats?.weeklyRunGoalKm || 12));
    setMonthlyRunDraft(String(db.monthlyRunGoalKm || 50));
    setDefaultRestDraft(String(db.bodyStats?.defaultRestSec || 90));
    setShowGoals((v) => !v);
  };

  const rangeVolumeKg = filteredSessions.reduce((s, x) => s + x.totalVolumeKg, 0);
  const avgSessionOverload = (() => {
    const arr = filteredSessions.filter((s) => typeof s.overloadPct === 'number');
    if (arr.length === 0) return null;
    return Math.round((arr.reduce((s, x) => s + (x.overloadPct || 0), 0) / arr.length) * 10) / 10;
  })();

  const runEffortSplit = filteredRuns.reduce(
    (acc, r) => {
      acc[r.effort] += 1;
      return acc;
    },
    { easy: 0, moderate: 0, hard: 0 }
  );

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-orbit-card p-1 rounded-xl border border-white/8">
          {(
            [
              { id: '7d', label: '7D' },
              { id: '30d', label: '30D' },
              { id: '90d', label: '90D' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                range === opt.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openGoalsEditor}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 cursor-pointer"
        >
          <Settings2 className="w-3.5 h-3.5 text-emerald-400" />
          Body & Goals
        </button>
      </div>

      {/* Collapsible Body Stats & Fitness Goals Editor */}
      {showGoals && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveBodyStats(
              {
                heightCm: parseFloat(heightDraft) || undefined,
                goalWeightKg: parseFloat(goalWeightDraft) || undefined,
                weeklyWorkoutsGoal: Math.max(1, parseInt(weeklyWorkoutsDraft, 10) || 4),
                weeklyRunGoalKm: Math.max(1, parseFloat(weeklyRunDraft) || 12),
                defaultRestSec: Math.min(300, Math.max(15, parseInt(defaultRestDraft, 10) || 90)),
              },
              parseFloat(monthlyRunDraft) || 50
            );
            setShowGoals(false);
          }}
          className="rounded-2xl bg-orbit-card border border-emerald-500/35 p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 items-end"
        >
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Height (cm)</label>
            <input
              type="number"
              placeholder="175"
              value={heightDraft}
              onChange={(e) => setHeightDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Goal Weight (kg)</label>
            <input
              type="number"
              step="0.1"
              placeholder="72"
              value={goalWeightDraft}
              onChange={(e) => setGoalWeightDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Workouts / wk</label>
            <input
              type="number"
              min="1"
              max="14"
              value={weeklyWorkoutsDraft}
              onChange={(e) => setWeeklyWorkoutsDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Run Goal (km/wk)</label>
            <input
              type="number"
              step="1"
              value={weeklyRunDraft}
              onChange={(e) => setWeeklyRunDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Run Goal (km/mo)</label>
            <input
              type="number"
              step="1"
              value={monthlyRunDraft}
              onChange={(e) => setMonthlyRunDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Rest Timer (s)</label>
            <input
              type="number"
              step="15"
              value={defaultRestDraft}
              onChange={(e) => setDefaultRestDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <button
            type="submit"
            className="py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save Goals
          </button>
        </form>
      )}

      {/* Top 4 Health & Fitness KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-orbit-card border border-emerald-500/25 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1">
            <HeartPulse className="w-3.5 h-3.5 text-emerald-400" /> Consistency Score
          </div>
          <div className="text-2xl font-mono-num font-extrabold text-emerald-400 mt-1">
            {fitnessScore.score}
            <span className="text-xs font-normal text-slate-400">/100</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Habits {fitnessScore.habitAdherencePct}% · Gym {fitnessScore.workoutGoalPct}%
          </div>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-indigo-500/25 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-indigo-400" /> Volume ({range.toUpperCase()})
          </div>
          <div className="text-2xl font-mono-num font-extrabold text-indigo-300 mt-1">
            {rangeVolumeKg.toLocaleString()}
            <span className="text-xs font-normal text-slate-400"> kg</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {filteredSessions.length} {filteredSessions.length === 1 ? 'session' : 'sessions'}
            {avgSessionOverload !== null
              ? ` · Avg ${avgSessionOverload >= 0 ? '+' : ''}${avgSessionOverload}%`
              : ''}
          </div>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-cyan-500/25 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-cyan-400" /> Active Min / Week
          </div>
          <div className="text-2xl font-mono-num font-extrabold text-cyan-300 mt-1">
            {fitnessScore.activeMinutesThisWeek}
            <span className="text-xs font-normal text-slate-400"> min</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            WHO target: 150m/wk ({Math.min(100, Math.round((fitnessScore.activeMinutesThisWeek / 150) * 100))}%)
          </div>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-amber-500/25 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-amber-400" /> Body BMI & Goal
          </div>
          <div className="text-2xl font-mono-num font-extrabold text-amber-300 mt-1">
            {bodyAnalytics.bmi !== null
              ? bodyAnalytics.bmi
              : bodyAnalytics.latestKg !== null
              ? `${bodyAnalytics.latestKg}kg`
              : '—'}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {bodyAnalytics.bmiCategory
              ? `${bodyAnalytics.bmiCategory}${bodyAnalytics.kgToGoal !== null ? ` · ${bodyAnalytics.kgToGoal > 0 ? `${bodyAnalytics.kgToGoal}kg left` : 'Goal hit'}` : ''}`
              : 'Set height in Body & Goals'}
          </div>
        </div>
      </div>

      {/* Muscle Group Recovery Readiness Strip */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Muscle Recovery Readiness
          </h3>
          <span className="text-[10px] text-slate-400">
            Based on days since each muscle group was trained
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {muscleRecovery.map((m) => {
            const cls =
              m.status === 'recovering'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : m.status === 'ready'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-cyan-500/35 bg-cyan-500/8 text-cyan-300';
            return (
              <div key={m.muscle} className={`p-2 rounded-xl border text-center ${cls}`}>
                <div className="text-[11px] font-bold truncate">{m.muscle}</div>
                <div className="text-[10px] opacity-85 mt-0.5">{m.label}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Row 1 Charts: Weekly Volume & Muscle Balance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              8-Week Training Volume (kg)
            </h3>
            <span className="text-[10px] text-slate-400">Gym load + weekly active time</span>
          </div>
          {weeklyTrend.every((w) => w.volumeKg === 0) ? (
            <p className="text-xs text-slate-500 py-14 text-center">
              Log workouts to visualize weekly volume & progressive overload.
            </p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyTrend}>
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={40} />
                  <Tooltip />
                  <Bar dataKey="volumeKg" name="Volume (kg)" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
            Muscle Group Balance (Working Sets)
          </h3>
          {rangeMuscleBalance.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">
              Complete working sets (warmup excluded) to see muscle distribution.
            </p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {rangeMuscleBalance.map((row) => (
                <div key={row.muscle} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-white">{row.muscle}</span>
                    <span className="font-mono-num text-slate-400">
                      {row.sets} {row.sets === 1 ? 'set' : 'sets'} ({row.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/6 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-400"
                      style={{ width: `${Math.max(6, row.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 2 Charts: Est. 1RM Progression & Body Weight + Rolling Avg */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" /> Est. 1RM Strength Curve
            </h3>
            {loggedExercises.length > 0 && (
              <select
                value={activeExercise}
                onChange={(e) => setSelectedEx(e.target.value)}
                aria-label="Select exercise for 1RM progression"
                className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white max-w-[190px]"
              >
                {loggedExercises.map((name) => (
                  <option key={name} value={name} className="bg-orbit-card">
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {exerciseHistory.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">
              Log weighted sets to track Epley estimated 1-Rep Max progression.
            </p>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={exerciseHistory}>
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={34} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="est1RM"
                    name="Est. 1RM (kg)"
                    stroke="#F59E0B"
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              Body Weight + 7-Day Avg
            </h3>
            {db.bodyStats?.goalWeightKg && (
              <span className="text-[10px] font-mono-num text-emerald-400">
                Goal: {db.bodyStats.goalWeightKg} kg
              </span>
            )}
          </div>
          {bodyAnalytics.points.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">
              Log body weights in the Gym tab to see moving average & goal trend.
            </p>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={bodyAnalytics.points}>
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={34} />
                  <Tooltip />
                  {db.bodyStats?.goalWeightKg && (
                    <ReferenceLine
                      y={db.bodyStats.goalWeightKg}
                      stroke="#10B981"
                      strokeDasharray="4 4"
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="weightKg"
                    name="Weight (kg)"
                    stroke="#6366F1"
                    fill="#6366F1"
                    fillOpacity={0.18}
                  />
                  <Line
                    type="monotone"
                    dataKey="rollingAvg7"
                    name="7-day Avg"
                    stroke="#38BDF8"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 3 Charts: Running Distance/Pace & Habit 30d Adherence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 inline-flex items-center gap-1">
              <Footprints className="w-3.5 h-3.5" /> Running Analytics
            </h3>
            <span className="text-[10px] font-mono-num text-slate-400">
              Avg {formatPace(runStats.avgPace)} · {runEffortSplit.easy}E / {runEffortSplit.moderate}M / {runEffortSplit.hard}H
            </span>
          </div>
          {weeklyTrend.every((w) => w.runKm === 0) ? (
            <p className="text-xs text-slate-500 py-14 text-center">
              Log runs to track weekly km distance vs your target.
            </p>
          ) : (
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyTrend}>
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={30} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="runKm"
                    name="Weekly km"
                    stroke="#06B6D4"
                    fill="#06B6D4"
                    fillOpacity={0.22}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Habit Adherence (30 Days)
            </h3>
            <span className="text-[11px] font-mono-num font-bold text-white">
              {fitnessScore.habitAdherencePct}% avg
            </span>
          </div>
          {fitnessScore.habitRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">
              Add habits in the Habits tab to track 30-day adherence rates.
            </p>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {fitnessScore.habitRows.map((h) => (
                <div key={h.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <span className="font-semibold text-white truncate">{h.name}</span>
                    <span className="font-mono-num text-slate-400 shrink-0">
                      {h.completedCount}/{h.expectedCount} · {h.ratePct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/6 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(4, h.ratePct)}%`, backgroundColor: h.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full PR Table */}
      {exercisePRs.length > 0 && (
        <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/6 text-xs font-bold uppercase tracking-wider text-amber-300">
            All Personal Records & Est. 1RM
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/6 text-[10px] uppercase text-slate-400">
                  <th className="py-2 px-4">Exercise</th>
                  <th className="py-2 px-3 text-right">Best Set</th>
                  <th className="py-2 px-3 text-right">Est. 1RM</th>
                  <th className="py-2 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {exercisePRs.map((pr) => (
                  <tr key={pr.name} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-4 font-semibold text-white">{pr.name}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-slate-200">
                      {pr.weightKg} kg × {pr.reps}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num font-bold text-amber-300">
                      {pr.est1RM} kg
                    </td>
                    <td className="py-2 px-4 text-right font-mono-num text-slate-400">{pr.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
