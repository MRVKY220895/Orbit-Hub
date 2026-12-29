import React, { useState } from 'react';
import { BarChart3, Calendar, Play, Trophy, Wind } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { computeDailyScore } from '../../../core/dailyScore';
import { DailyScoreRing } from '../../../shell/DailyScoreRing';
import { BreathingResetModal } from '../../../shell/BreathingResetModal';
import { formatPace } from '../store';
import { SleepLogCard } from './SleepLogCard';
import type { HabitsAppController } from './useHabitsApp';

export const HabitsDashboardTab: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const {
    activeDayPlan,
    bestStreak,
    db,
    exercisePRs,
    fitnessScore,
    habitsDoneToday,
    heatmapDays,
    latestWeight,
    runStats,
    setSelectedPlanId,
    setTab,
    startWorkoutFromPlan,
    tab,
    todayDow,
    totalGymVolume,
    weightDelta,
  } = ctx;

  const [calmOpen, setCalmOpen] = useState(false);
  if (!db || tab !== 'dashboard') return null;

  const todayKey = new Date().toISOString().slice(0, 10);
  const workoutDoneToday = db.workoutSessions.some((s) => s.date === todayKey);
  const dietLoggedToday = (db.calTrackLogs || []).some((l) => l.date === todayKey);
  const dailyScore = computeDailyScore({
    dueTasksDone: 0,
    dueTasksTotal: 0,
    habitsDone: habitsDoneToday,
    habitsTotal: db.habits.length,
    workoutDone: workoutDoneToday,
    dietLogged: dietLoggedToday,
  });

  return (
    <div className="space-y-4">
      {/* Today's Hero Card + Daily Score Ring */}
      <div className="rounded-2xl bg-orbit-card border border-emerald-500/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <DailyScoreRing result={dailyScore} size={56} stroke={4.5} />
          <div className="space-y-0.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Today · {todayDow}
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              {activeDayPlan ? activeDayPlan.name : 'Rest & Active Recovery Day'}
            </h2>
            <p className="text-[11px] text-slate-400">
              {dailyScore.pillars
                .filter((p) => p.active)
                .map((p) => `${p.label}: ${p.summary}`)
                .join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCalmOpen(true)}
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500/15 border border-teal-500/35 text-xs font-semibold text-teal-300 cursor-pointer"
          >
            <Wind className="w-3.5 h-3.5" /> Calm
          </button>
          <button
            type="button"
            onClick={() => setTab('diet')}
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-500/35 text-xs font-semibold text-sky-300 cursor-pointer"
          >
            Diet
          </button>
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-cyan-300 cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" /> Analytics
          </button>
          {activeDayPlan && (
            <button
              type="button"
              onClick={() => {
                setSelectedPlanId(activeDayPlan.id);
                startWorkoutFromPlan(activeDayPlan);
                setTab('gym');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Start Lift
            </button>
          )}
        </div>
      </div>

      {/* Daily Sleep Log + 7-Day Trend */}
      <SleepLogCard
        todayKey={todayKey}
        dailyWellness={db.dailyWellness || {}}
        onSaveSleep={(dKey, patch) => {
          void ctx.persistPatch((curr) => ({
            ...curr,
            dailyWellness: {
              ...(curr.dailyWellness || {}),
              [dKey]: { ...(curr.dailyWellness?.[dKey] || {}), ...patch },
            },
          }));
        }}
      />

      {calmOpen && <BreathingResetModal onClose={() => setCalmOpen(false)} />}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setTab('habits')}
          className="text-left rounded-2xl bg-orbit-card border border-amber-500/25 p-3.5 hover:border-amber-400/60 transition cursor-pointer"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Today's Habits</div>
          <div className="text-2xl font-mono-num font-extrabold text-amber-300 mt-1">
            {habitsDoneToday}/{db.habits.length}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Best streak: {bestStreak}d</div>
        </button>
        <button
          type="button"
          onClick={() => setTab('gym')}
          className="text-left rounded-2xl bg-orbit-card border border-emerald-500/25 p-3.5 hover:border-emerald-400/60 transition cursor-pointer"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Gym Sessions</div>
          <div className="text-2xl font-mono-num font-extrabold text-emerald-300 mt-1">
            {db.workoutSessions.length}
          </div>
          <div className="text-[10px] text-slate-500 font-mono-num mt-0.5">
            Vol: {totalGymVolume.toLocaleString()} kg
          </div>
        </button>
        <button
          type="button"
          onClick={() => setTab('running')}
          className="text-left rounded-2xl bg-orbit-card border border-cyan-500/25 p-3.5 hover:border-cyan-400/60 transition cursor-pointer"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Monthly Running</div>
          <div className="text-2xl font-mono-num font-extrabold text-cyan-300 mt-1">
            {runStats.monthKm.toFixed(1)} km
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Goal {db.monthlyRunGoalKm} km · {formatPace(runStats.avgPace)}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setTab('analytics')}
          className="text-left rounded-2xl bg-orbit-card border border-indigo-500/25 p-3.5 hover:border-indigo-400/60 transition cursor-pointer"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Body Weight</div>
          <div className="text-2xl font-mono-num font-extrabold text-indigo-300 mt-1">
            {latestWeight ? `${latestWeight.weightKg} kg` : '—'}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {weightDelta !== null
              ? `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg vs prev`
              : 'Log weight in Gym'}
          </div>
        </button>
      </div>

      {/* Quick Start Planned Splits + Top PRs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Quick Launch Split
            </h3>
            <button
              type="button"
              onClick={() => setTab('gym')}
              className="text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer"
            >
              Open Gym →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {db.workoutPlans.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{p.name}</div>
                  <div className="text-[10px] text-slate-400">
                    {p.dayLabel} · {p.exercises.length} exercises
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlanId(p.id);
                    startWorkoutFromPlan(p);
                    setTab('gym');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-bold text-slate-950 shrink-0 cursor-pointer"
                >
                  Start
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" /> Top Lift PRs
            </h3>
            <button
              type="button"
              onClick={() => setTab('analytics')}
              className="text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
            >
              1RM Curves ↗
            </button>
          </div>
          {exercisePRs.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">Log a gym session to see your Personal Records here.</p>
          ) : (
            <div className="space-y-1.5">
              {exercisePRs.slice(0, 5).map((pr) => (
                <div
                  key={pr.name}
                  className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between text-xs gap-2"
                >
                  <span className="text-white truncate">{pr.name}</span>
                  <span className="font-mono-num font-bold text-amber-300 shrink-0">
                    {pr.weightKg} kg × {pr.reps}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Compact Trends Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
            Body Weight (kg)
          </h3>
          {db.bodyWeights.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">Log weights to see trend chart</p>
          ) : (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={db.bodyWeights
                    .slice(0, 12)
                    .reverse()
                    .map((bw) => ({ date: bw.date.slice(5), kg: bw.weightKg }))}
                >
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={32} />
                  <Tooltip />
                  <Area type="monotone" dataKey="kg" stroke="#6366F1" fill="#6366F1" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Gym Volume (kg)
          </h3>
          {db.workoutSessions.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">Finish a workout to see volume</p>
          ) : (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={db.workoutSessions
                    .slice(0, 8)
                    .reverse()
                    .map((s) => ({ date: s.date.slice(5), vol: s.totalVolumeKg }))}
                >
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={36} />
                  <Tooltip />
                  <Bar dataKey="vol" fill="#10B981" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            Running Distance (km)
          </h3>
          {db.runs.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">Log runs to see distance chart</p>
          ) : (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={db.runs
                    .slice(0, 8)
                    .reverse()
                    .map((r) => ({ date: r.date.slice(5), km: r.distanceKm }))}
                >
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={28} />
                  <Tooltip />
                  <Bar dataKey="km" fill="#06B6D4" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 12-Week Heatmap */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" /> 12-Week Consistency Heatmap
          </div>
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className="text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer"
          >
            Full Analytics →
          </button>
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
            return <div key={d.key} title={`${d.key}: ${d.count} activities`} className={`h-4 rounded ${bg}`} />;
          })}
        </div>
      </div>
    </div>
  );
};
