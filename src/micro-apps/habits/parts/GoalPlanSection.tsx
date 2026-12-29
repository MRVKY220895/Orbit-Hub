import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Pencil,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  Area,
  Bar,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FITNESS_GOAL_META,
  computeGoalPlanVsAchieved,
  type ComparisonStatus,
} from '../goalPlanEngine';
import type { HabitsAppController } from './useHabitsApp';

type ChartMetric = 'volumeKg' | 'runKm' | 'activeMin' | 'sessions';

const STATUS_BADGE: Record<ComparisonStatus, { label: string; cls: string }> = {
  ahead: { label: 'Ahead', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
  on_track: { label: 'On Track', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35' },
  behind: { label: 'Behind', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
  no_data: { label: 'Log', cls: 'bg-white/5 text-slate-400 border-white/10' },
};

const BAR_COLOR: Record<ComparisonStatus, string> = {
  ahead: 'bg-emerald-400',
  on_track: 'bg-cyan-400',
  behind: 'bg-amber-400',
  no_data: 'bg-slate-600/50',
};

export const GoalPlanSection: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const {
    db,
    handleApplySuggestedSchedule,
    handleLogDailyWellness,
    setSheet,
    todayKey,
    weeklySchedule,
    weeklyTrend,
  } = ctx;

  const [chartMetric, setChartMetric] = useState<ChartMetric>('volumeKg');
  const [showDailyLog, setShowDailyLog] = useState(false);

  const todayEntry = db?.dailyWellness?.[todayKey];
  const [stepsDraft, setStepsDraft] = useState('');
  const [proteinDraft, setProteinDraft] = useState('');
  const [waterDraft, setWaterDraft] = useState('');
  const [calDraft, setCalDraft] = useState('');

  const report = useMemo(() => {
    if (!db) return null;
    return computeGoalPlanVsAchieved(db, {
      currentWeeklySchedule: weeklySchedule || undefined,
    });
  }, [db, weeklySchedule]);

  if (!db || !report) return null;

  const plan = db.bodyStats?.plan;
  const meta = plan ? FITNESS_GOAL_META[plan.goalType] : null;
  const overallBadge = STATUS_BADGE[report.overallStatus];

  const openDailyLog = () => {
    setStepsDraft(todayEntry?.steps ? String(todayEntry.steps) : '');
    setProteinDraft(todayEntry?.proteinG ? String(todayEntry.proteinG) : '');
    setWaterDraft(todayEntry?.waterL ? String(todayEntry.waterL) : '');
    setCalDraft(todayEntry?.caloriesKcal ? String(todayEntry.caloriesKcal) : '');
    setShowDailyLog((v) => !v);
  };

  const planRefLine = (() => {
    if (chartMetric === 'volumeKg') return plan?.weeklyVolumeKg || (db.bodyStats?.weeklyWorkoutsGoal || 4) * 3500;
    if (chartMetric === 'runKm') return plan?.weeklyRunKm || db.bodyStats?.weeklyRunGoalKm || 12;
    if (chartMetric === 'activeMin') return plan?.weeklyActiveMin || 150;
    return plan?.weeklyWorkouts || db.bodyStats?.weeklyWorkoutsGoal || 4;
  })();

  return (
    <div className="space-y-4">
      {/* Goal -> Plan Hero Card */}
      <div className="rounded-2xl bg-orbit-card border border-emerald-500/30 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                <Target className="w-3 h-3" />
                {meta ? meta.label : 'No Plan Set'}
              </span>
              {plan && (
                <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-slate-300">
                  {plan.customized ? 'Custom Plan' : 'Smart Plan'}
                </span>
              )}
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${overallBadge.cls}`}>
                {report.overallPct}% · {overallBadge.label}
              </span>
            </div>
            <h2 className="text-sm font-bold text-white">
              Goals vs Plan vs Achieved
            </h2>
            <p className="text-[11px] text-slate-400">
              {plan
                ? `${plan.splitBlueprint}${plan.targetDate ? ` · Target ${plan.targetDate}` : ''}${
                    db.bodyStats?.goalWeightKg ? ` · Goal ${db.bodyStats.goalWeightKg} kg` : ''
                  }`
                : 'Pick a goal to auto-devise an editable training, running, calorie & weekly split plan.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {plan && (
              <button
                type="button"
                onClick={openDailyLog}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 hover:border-cyan-500/40 text-xs font-semibold text-cyan-300 cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" /> Log Today
              </button>
            )}
            <button
              type="button"
              onClick={() => setSheet({ kind: 'plan_architect' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {plan ? <Pencil className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              {plan ? 'Edit Plan' : 'Devise Plan'}
            </button>
          </div>
        </div>

        {/* Overall Attainment Bar */}
        <div className="h-2 rounded-full bg-slate-500/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
            style={{ width: `${Math.min(100, Math.max(0, report.overallPct))}%` }}
          />
        </div>

        {/* Actionable Nudges + 1-Tap Apply Split */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{report.nudges[0]}</span>
          </span>
          {report.scheduleDiffers && plan?.suggestedSchedule && (
            <button
              type="button"
              onClick={() => void handleApplySuggestedSchedule(plan.suggestedSchedule!)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/40 text-indigo-300 text-[10.5px] font-bold cursor-pointer shrink-0"
            >
              <CalendarCheck className="w-3 h-3" /> Apply Plan Split
            </button>
          )}
        </div>
      </div>

      {/* Inline Daily Check-In Quick Form */}
      {showDailyLog && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleLogDailyWellness(todayKey, {
              steps: stepsDraft ? Math.max(0, parseInt(stepsDraft, 10) || 0) : undefined,
              proteinG: proteinDraft ? Math.max(0, parseInt(proteinDraft, 10) || 0) : undefined,
              waterL: waterDraft ? Math.max(0, parseFloat(waterDraft) || 0) : undefined,
              caloriesKcal: calDraft ? Math.max(0, parseInt(calDraft, 10) || 0) : undefined,
            });
            setShowDailyLog(false);
          }}
          className="rounded-2xl bg-orbit-card border border-cyan-500/35 p-3.5 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end"
        >
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Steps Today</label>
            <input
              type="number"
              placeholder={String(plan?.dailySteps || 9000)}
              value={stepsDraft}
              onChange={(e) => setStepsDraft(e.target.value)}
              aria-label="Steps today"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Protein (g)</label>
            <input
              type="number"
              placeholder={String(plan?.dailyProteinG || 140)}
              value={proteinDraft}
              onChange={(e) => setProteinDraft(e.target.value)}
              aria-label="Protein grams today"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Water (L)</label>
            <input
              type="number"
              step="0.1"
              placeholder={String(plan?.dailyWaterL || 3.2)}
              value={waterDraft}
              onChange={(e) => setWaterDraft(e.target.value)}
              aria-label="Water liters today"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Calories (kcal)</label>
            <input
              type="number"
              placeholder={String(plan?.dailyCaloriesKcal || 2000)}
              value={calDraft}
              onChange={(e) => setCalDraft(e.target.value)}
              aria-label="Calories today"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <button
            type="submit"
            className="col-span-2 sm:col-span-1 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save Today
          </button>
        </form>
      )}

      {/* Goals vs Plan vs Achieved Matrix — Table on Desktop, Cards on Mobile */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-white/6 flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Goal · Plan · Achieved Breakdown
          </h3>
          {plan?.notes && (
            <span className="hidden sm:inline text-[10px] text-slate-500 truncate max-w-sm">
              {plan.notes}
            </span>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/6 text-[10px] uppercase text-slate-400">
                <th className="py-2 px-4">Metric</th>
                <th className="py-2 px-3">Goal</th>
                <th className="py-2 px-3">Plan</th>
                <th className="py-2 px-3">Achieved</th>
                <th className="py-2 px-3 w-36">Progress</th>
                <th className="py-2 px-4 text-right">Gap / Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {report.rows.map((r) => {
                const badge = STATUS_BADGE[r.status];
                return (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-semibold text-white">{r.label}</td>
                    <td className="py-2.5 px-3 text-slate-400">{r.goalText}</td>
                    <td className="py-2.5 px-3 font-mono-num text-indigo-300">{r.planText}</td>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-white">{r.achievedText}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                          <div className={`h-full rounded-full ${BAR_COLOR[r.status]}`} style={{ width: `${r.pct}%` }} />
                        </div>
                        <span className="font-mono-num text-[10px] text-slate-400 w-7 text-right">
                          {r.pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <span className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-semibold ${badge.cls}`}>
                        {r.deltaText}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="md:hidden divide-y divide-white/6">
          {report.rows.map((r) => {
            const badge = STATUS_BADGE[r.status];
            return (
              <div key={r.id} className="p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">{r.label}</span>
                  <span className={`px-2 py-0.5 rounded-full border text-[9.5px] font-bold shrink-0 ${badge.cls}`}>
                    {r.deltaText}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 text-[10.5px]">
                  <div className="rounded-lg bg-orbit-bg px-2 py-1">
                    <div className="text-[10px] uppercase text-slate-500">Goal</div>
                    <div className="text-slate-300 truncate">{r.goalText}</div>
                  </div>
                  <div className="rounded-lg bg-orbit-bg px-2 py-1">
                    <div className="text-[10px] uppercase text-slate-500">Plan</div>
                    <div className="font-mono-num text-indigo-300 truncate">{r.planText}</div>
                  </div>
                  <div className="rounded-lg bg-orbit-bg px-2 py-1">
                    <div className="text-[10px] uppercase text-slate-500">Achieved</div>
                    <div className="font-mono-num font-bold text-white truncate">{r.achievedText}</div>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                  <div className={`h-full rounded-full ${BAR_COLOR[r.status]}`} style={{ width: `${r.pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dual Visual Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Plan vs Achieved (Weekly)
            </h3>
            <div className="flex items-center gap-1 bg-orbit-bg p-0.5 rounded-lg border border-white/8">
              {(
                [
                  { id: 'volumeKg', label: 'Vol' },
                  { id: 'runKm', label: 'Run' },
                  { id: 'activeMin', label: 'Min' },
                  { id: 'sessions', label: 'Days' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMetric(m.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    chartMetric === m.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weeklyTrend}>
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} width={38} />
                <Tooltip />
                <ReferenceLine
                  y={planRefLine}
                  stroke="#6366F1"
                  strokeDasharray="4 4"
                  label={{ value: 'Plan', position: 'insideTopRight', fontSize: 10, fill: '#818CF8' }}
                />
                <Bar
                  dataKey={chartMetric}
                  name="Achieved"
                  fill="#10B981"
                  radius={[5, 5, 0, 0]}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              Weight: Actual vs Plan Pace vs Goal
            </h3>
            {report.weightVsPlanKg !== null && (
              <span className="text-[10px] font-mono-num font-bold text-cyan-300">
                {report.weightVsPlanKg > 0 ? '+' : ''}
                {report.weightVsPlanKg} kg vs plan
              </span>
            )}
          </div>
          {report.trajectory.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-center text-xs text-slate-500 px-4">
              Click <strong className="mx-1 text-emerald-400">Devise Plan</strong> with a Current & Goal Weight to project your planned curve.
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={report.trajectory}>
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={34} />
                  <Tooltip />
                  {db.bodyStats?.goalWeightKg && (
                    <ReferenceLine
                      y={db.bodyStats.goalWeightKg}
                      stroke="#10B981"
                      strokeDasharray="3 3"
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="actualKg"
                    name="Actual (kg)"
                    stroke="#38BDF8"
                    fill="#38BDF8"
                    fillOpacity={0.18}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="plannedKg"
                    name="Planned (kg)"
                    stroke="#F59E0B"
                    strokeDasharray="5 4"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
