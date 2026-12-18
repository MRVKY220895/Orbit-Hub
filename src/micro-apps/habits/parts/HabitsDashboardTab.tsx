import React from 'react';
import { Trophy, Calendar } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { formatPace } from '../store';
import type { HabitsAppController } from './useHabitsApp';

export const HabitsDashboardTab: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const { bestStreak, db, exercisePRs, habitsDoneToday, heatmapDays, latestWeight, runStats, setSelectedPlanId, setTab, startWorkoutFromPlan, tab, totalGymVolume, weightDelta } = ctx;
  if (!db) return null;
  return (
    <>
        {tab === 'dashboard' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setTab('habits')}
                className="text-left rounded-2xl bg-orbit-card border border-amber-500/25 p-4 hover:border-amber-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Today's Habits</div>
                <div className="text-2xl font-mono-num font-extrabold text-amber-300 mt-1">
                  {habitsDoneToday}/{db.habits.length}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Best active streak: {bestStreak}d</div>
              </button>
              <button
                type="button"
                onClick={() => setTab('gym')}
                className="text-left rounded-2xl bg-orbit-card border border-emerald-500/25 p-4 hover:border-emerald-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Gym Sessions</div>
                <div className="text-2xl font-mono-num font-extrabold text-emerald-300 mt-1">
                  {db.workoutSessions.length}
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                  Total vol: {totalGymVolume.toLocaleString()} kg
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('running')}
                className="text-left rounded-2xl bg-orbit-card border border-cyan-500/25 p-4 hover:border-cyan-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Monthly Running</div>
                <div className="text-2xl font-mono-num font-extrabold text-cyan-300 mt-1">
                  {runStats.monthKm.toFixed(1)} km
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Goal {db.monthlyRunGoalKm} km · Avg {formatPace(runStats.avgPace)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('gym')}
                className="text-left rounded-2xl bg-orbit-card border border-indigo-500/25 p-4 hover:border-indigo-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Body Weight</div>
                <div className="text-2xl font-mono-num font-extrabold text-indigo-300 mt-1">
                  {latestWeight ? `${latestWeight.weightKg} kg` : '—'}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {weightDelta !== null
                    ? `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg vs prev`
                    : 'Log weight in Gym tab'}
                </div>
              </button>
            </div>

            {/* Quick Start Planned Split + Top PRs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Quick Launch Gym Split
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('gym')}
                    className="text-[11px] font-semibold text-emerald-400 hover:underline"
                  >
                    Manage Splits →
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
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-bold text-slate-950 shrink-0"
                      >
                        Start
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" /> Top Lift PRs
                </h3>
                {exercisePRs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">Log a gym session to see your Personal Records here.</p>
                ) : (
                  <div className="space-y-1.5">
                    {exercisePRs.slice(0, 5).map((pr) => (
                      <div
                        key={pr.name}
                        className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between text-xs"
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

            {/* Fitness Analytics Graphs */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Body Weight Trend (kg)
                </h3>
                {db.bodyWeights.length === 0 ? (
                  <p className="text-xs text-slate-400 py-10 text-center">Log weights to see trend chart</p>
                ) : (
                  <div className="h-44">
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
                  Gym Volume (kg / session)
                </h3>
                {db.workoutSessions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-10 text-center">Finish a workout to see volume chart</p>
                ) : (
                  <div className="h-44">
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
                  <div className="h-44">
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
        )}
    </>
  );
};
