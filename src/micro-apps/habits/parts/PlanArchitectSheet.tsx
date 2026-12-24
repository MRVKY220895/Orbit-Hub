import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Cpu,
  Download,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Loader2,
  Scale,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { loadOrbisAiConfig } from '../../../core/orbis/geminiEngine';
import {
  loadNeuralModel,
  subscribeNeuralStatus,
} from '../../../core/orbis/neuralEngine';
import type { NeuralStatus } from '../../../core/orbis/types';
import {
  generateGeminiFitnessPlan,
  generateLocalAiFitnessPlan,
  type PlanAiEngine,
} from '../aiPlanGenerator';
import { WEEKDAYS_MON_FIRST } from '../fitnessAnalytics';
import {
  FITNESS_GOAL_META,
  buildSuggestedSchedule,
  deviseFitnessPlan,
} from '../goalPlanEngine';
import type {
  ActivityLevel,
  BodyStatsGoals,
  FitnessGoalType,
  FitnessPlanTargets,
  WeekdayShort,
  WorkoutPlan,
} from '../types';

interface PlanArchitectSheetProps {
  currentWeightKg?: number;
  bodyStats?: BodyStatsGoals;
  monthlyRunGoalKm: number;
  availablePlans: WorkoutPlan[];
  recentAvgWeeklyVolumeKg: number;
  onSave: (payload: {
    bodyStats: BodyStatsGoals;
    plan: FitnessPlanTargets;
    monthlyRunGoalKm: number;
    applySchedule: boolean;
  }) => void;
}

const GOAL_ITEMS: Array<{
  key: FitnessGoalType;
  icon: React.FC<{ className?: string }>;
}> = [
  { key: 'fat_loss', icon: Flame },
  { key: 'muscle_gain', icon: Dumbbell },
  { key: 'recomp', icon: Scale },
  { key: 'strength', icon: Trophy },
  { key: 'endurance', icon: Footprints },
  { key: 'general_health', icon: HeartPulse },
];

const INPUT_CLS =
  'w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-medium text-white placeholder:text-slate-500 transition-colors duration-150 focus:outline-none focus:border-emerald-500';
const NUM_INPUT_CLS = `${INPUT_CLS} font-mono-num`;
const LABEL_CLS = 'block text-xs font-medium text-slate-300 mb-1.5';

/**
 * Dynamic 2-Stage Plan Architect:
 * Stage 1 ('setup'): Goal, biometrics, AI engine & generate.
 * Stage 2 ('plan'):  Dedicated generated plan & editing page — auto-transitions on generate!
 */
export const PlanArchitectSheet: React.FC<PlanArchitectSheetProps> = ({
  currentWeightKg,
  bodyStats,
  monthlyRunGoalKm,
  availablePlans,
  recentAvgWeeklyVolumeKg,
  onSave,
}) => {
  const existingPlan = bodyStats?.plan;
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [stage, setStage] = useState<'setup' | 'plan'>(() => (existingPlan ? 'plan' : 'setup'));
  const [dir, setDir] = useState<'next' | 'prev'>('next');

  const [goalType, setGoalType] = useState<FitnessGoalType>(existingPlan?.goalType || 'fat_loss');
  const [engine, setEngine] = useState<PlanAiEngine>('formula');
  const [aiNotes, setAiNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [neuralStatus, setNeuralStatus] = useState<NeuralStatus | null>(null);
  const [geminiConfigured] = useState(() => Boolean(loadOrbisAiConfig().geminiApiKey.trim()));

  const [weightDraft, setWeightDraft] = useState(
    currentWeightKg
      ? String(currentWeightKg)
      : existingPlan?.startWeightKg
      ? String(existingPlan.startWeightKg)
      : '72'
  );
  const [goalWeightDraft, setGoalWeightDraft] = useState(
    bodyStats?.goalWeightKg ? String(bodyStats.goalWeightKg) : ''
  );
  const [heightDraft, setHeightDraft] = useState(
    bodyStats?.heightCm ? String(bodyStats.heightCm) : '172'
  );
  const [ageDraft, setAgeDraft] = useState(bodyStats?.age ? String(bodyStats.age) : '28');
  const [sex, setSex] = useState<'male' | 'female'>(bodyStats?.sex || 'male');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    bodyStats?.activityLevel || 'moderate'
  );
  const [targetDateDraft, setTargetDateDraft] = useState(existingPlan?.targetDate || '');

  const [planDraft, setPlanDraft] = useState<FitnessPlanTargets | null>(() => existingPlan || null);
  const [defaultRestSec, setDefaultRestSec] = useState(String(bodyStats?.defaultRestSec || 90));
  const [rationale, setRationale] = useState<string>('');
  const [warning, setWarning] = useState<string>('');
  const [applySchedule, setApplySchedule] = useState(true);

  useEffect(() => {
    return subscribeNeuralStatus(setNeuralStatus);
  }, []);

  const goStage = (next: 'setup' | 'plan') => {
    if (next === 'plan' && !planDraft) return;
    setDir(next === 'plan' ? 'next' : 'prev');
    setStage(next);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleGenerate = async () => {
    setErrorMsg('');
    const input = {
      goalType,
      currentWeightKg: parseFloat(weightDraft) || currentWeightKg || 72,
      goalWeightKg: parseFloat(goalWeightDraft) || undefined,
      heightCm: parseFloat(heightDraft) || undefined,
      age: parseInt(ageDraft, 10) || undefined,
      sex,
      activityLevel,
      targetDate: targetDateDraft || undefined,
      availablePlans,
      recentAvgWeeklyVolumeKg,
    };

    if (engine === 'formula') {
      const res = deviseFitnessPlan(input);
      setPlanDraft(res.plan);
      setTargetDateDraft(res.plan.targetDate || '');
      setRationale(res.rationale);
      setWarning(res.warning || '');
      setDir('next');
      setStage('plan');
      scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    setGenerating(true);
    try {
      const res =
        engine === 'gemini'
          ? await generateGeminiFitnessPlan(input, aiNotes)
          : await generateLocalAiFitnessPlan(input, aiNotes);
      setPlanDraft(res.plan);
      setTargetDateDraft(res.plan.targetDate || '');
      setRationale(res.rationale);
      setWarning(res.warning || '');
      setDir('next');
      setStage('plan');
      scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate AI plan.');
    } finally {
      setGenerating(false);
    }
  };

  const patchPlan = (patch: Partial<FitnessPlanTargets>) => {
    setPlanDraft((curr) => (curr ? { ...curr, ...patch, customized: true } : curr));
  };

  const handleScheduleDay = (day: WeekdayShort, splitId: string) => {
    setPlanDraft((curr) => {
      if (!curr) return curr;
      const nextSched = { ...(curr.suggestedSchedule || {}), [day]: splitId };
      return { ...curr, suggestedSchedule: nextSched, customized: true };
    });
  };

  const handleSaveClick = () => {
    if (!planDraft) return;
    const savedStats: BodyStatsGoals = {
      heightCm: parseFloat(heightDraft) || undefined,
      goalWeightKg: parseFloat(goalWeightDraft) || undefined,
      age: parseInt(ageDraft, 10) || undefined,
      sex,
      activityLevel,
      weeklyWorkoutsGoal: planDraft.weeklyWorkouts,
      weeklyRunGoalKm: planDraft.weeklyRunKm,
      defaultRestSec: Math.min(300, Math.max(15, parseInt(defaultRestSec, 10) || 90)),
      plan: {
        ...planDraft,
        updatedAt: new Date().toISOString(),
      },
    };
    onSave({
      bodyStats: savedStats,
      plan: savedStats.plan!,
      monthlyRunGoalKm: planDraft.monthlyRunKm || monthlyRunGoalKm,
      applySchedule,
    });
  };

  const localReady = neuralStatus?.phase === 'ready';
  const localLoading = neuralStatus?.phase === 'downloading';

  const generateLabel = generating
    ? engine === 'gemini'
      ? 'Asking Gemini AI...'
      : 'Generating on Local AI...'
    : engine === 'gemini'
    ? 'Generate with Gemini AI'
    : engine === 'local'
    ? 'Generate with Local AI'
    : planDraft
    ? 'Regenerate Smart Plan'
    : 'Generate Smart Plan';

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Dynamic 2-Stage Stepper Header */}
      <div className="shrink-0 px-4 sm:px-6 pt-3 pb-2.5 border-b border-white/8 bg-orbit-card">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-orbit-bg border border-white/10">
          <button
            type="button"
            onClick={() => goStage('setup')}
            className={`orbit-tap py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 ${
              stage === 'setup'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span className="font-mono-num">1</span>
            <span>Setup &amp; Goal</span>
          </button>
          <button
            type="button"
            disabled={!planDraft}
            onClick={() => goStage('plan')}
            className={`orbit-tap py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
              stage === 'plan'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span className="font-mono-num">2</span>
            <span>Plan &amp; Edit</span>
          </button>
        </div>
      </div>

      {/* Focused Stage Body */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
        {stage === 'setup' ? (
          <div
            key="stage_setup"
            className={`${dir === 'prev' ? 'orbit-stage-prev' : 'orbit-view-enter'} space-y-5`}
          >
            {/* Goal Selection */}
            <section className="space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-white">Choose your goal</h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sets your baseline lift frequency, cardio mileage, and daily calorie pace.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {GOAL_ITEMS.map(({ key, icon: Icon }) => {
                  const m = FITNESS_GOAL_META[key];
                  const active = goalType === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setGoalType(key)}
                      aria-pressed={active}
                      className={`orbit-tap p-3 rounded-2xl border text-left transition-colors duration-150 cursor-pointer flex flex-col gap-1.5 min-h-[76px] ${
                        active
                          ? 'bg-emerald-500/12 border-emerald-500/60 text-white'
                          : 'bg-orbit-bg border-white/10 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                        {active && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-snug text-white">{m.label}</div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {m.defaultWorkouts} lifts · {m.defaultRunKm} km/wk
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Body Metrics & Planner Engine */}
            <section className="rounded-2xl bg-orbit-bg border border-white/10 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-white">Your stats</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pick a planner engine to generate a dedicated, editable plan view.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/10 shrink-0">
                  {(
                    [
                      { id: 'formula', label: 'Smart', icon: Zap },
                      { id: 'gemini', label: 'Gemini AI', icon: Sparkles },
                      { id: 'local', label: 'Local AI', icon: Cpu },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = engine === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setEngine(opt.id);
                          setErrorMsg('');
                        }}
                        className={`orbit-tap inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {engine === 'gemini' && !geminiConfigured && (
                <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 px-3.5 py-2.5 text-xs text-amber-300 leading-relaxed">
                  No Gemini API key saved yet. Switch AI Brain to Gemini in <strong>App Settings → ORBIS AI</strong> to add your key.
                </div>
              )}

              {engine === 'local' && (
                <div className="rounded-xl bg-orbit-card border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  <span className="text-slate-300 min-w-0">
                    {neuralStatus?.message || 'On-device private AI'}
                    {localLoading && ` (${Math.round((neuralStatus?.progress || 0) * 100)}%)`}
                  </span>
                  {!localReady && neuralStatus?.webGpuAvailable && (
                    <button
                      type="button"
                      disabled={localLoading}
                      onClick={() => void loadNeuralModel()}
                      className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
                    >
                      {localLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {localLoading ? 'Loading...' : 'Load Local Model'}
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="pa-weight" className={LABEL_CLS}>
                    Current (kg)
                  </label>
                  <input
                    id="pa-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={weightDraft}
                    onChange={(e) => setWeightDraft(e.target.value)}
                    aria-label="Current weight kg"
                    className={NUM_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="pa-goal-weight" className={LABEL_CLS}>
                    Goal (kg)
                  </label>
                  <input
                    id="pa-goal-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    placeholder="e.g. 72"
                    value={goalWeightDraft}
                    onChange={(e) => setGoalWeightDraft(e.target.value)}
                    aria-label="Goal weight kg"
                    className={NUM_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="pa-height" className={LABEL_CLS}>
                    Height (cm)
                  </label>
                  <input
                    id="pa-height"
                    type="number"
                    inputMode="numeric"
                    value={heightDraft}
                    onChange={(e) => setHeightDraft(e.target.value)}
                    aria-label="Height cm"
                    className={NUM_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="pa-age" className={LABEL_CLS}>
                    Age
                  </label>
                  <input
                    id="pa-age"
                    type="number"
                    inputMode="numeric"
                    value={ageDraft}
                    onChange={(e) => setAgeDraft(e.target.value)}
                    aria-label="Age"
                    className={NUM_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="pa-sex" className={LABEL_CLS}>
                    Sex
                  </label>
                  <select
                    id="pa-sex"
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'male' | 'female')}
                    className={INPUT_CLS}
                  >
                    <option value="male" className="bg-orbit-card">Male</option>
                    <option value="female" className="bg-orbit-card">Female</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pa-activity" className={LABEL_CLS}>
                    Activity level
                  </label>
                  <select
                    id="pa-activity"
                    value={activityLevel}
                    onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                    className={INPUT_CLS}
                  >
                    <option value="sedentary" className="bg-orbit-card">Sedentary</option>
                    <option value="light" className="bg-orbit-card">Light</option>
                    <option value="moderate" className="bg-orbit-card">Moderate</option>
                    <option value="active" className="bg-orbit-card">Very Active</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label htmlFor="pa-target-date" className={LABEL_CLS}>
                    Target date (optional)
                  </label>
                  <input
                    id="pa-target-date"
                    type="date"
                    value={targetDateDraft}
                    onChange={(e) => setTargetDateDraft(e.target.value)}
                    className={NUM_INPUT_CLS}
                  />
                </div>
              </div>

              {(engine === 'gemini' || engine === 'local') && (
                <div>
                  <label htmlFor="pa-ai-notes" className={LABEL_CLS}>
                    Preferences &amp; constraints
                  </label>
                  <textarea
                    id="pa-ai-notes"
                    rows={2}
                    value={aiNotes}
                    onChange={(e) => setAiNotes(e.target.value)}
                    placeholder="e.g., Vegetarian, 40 min sessions, knee pain — prefer light cardio & morning lifts"
                    aria-label="AI plan preferences"
                    className={`${INPUT_CLS} resize-none`}
                  />
                </div>
              )}
            </section>

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        ) : (
          planDraft && (
            <div key="stage_plan" className="orbit-stage-next space-y-4">
              {rationale && (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300 leading-relaxed">
                  {rationale}
                </div>
              )}
              {warning && (
                <div className="rounded-2xl bg-amber-500/12 border border-amber-500/35 px-4 py-3 text-xs text-amber-300 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{warning}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-white">Your generated plan</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Adjust any number below — changes sync across Gym, Diet, and Stats.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-orbit-bg border border-white/10 text-xs font-medium text-slate-300">
                  {planDraft.customized ? 'Custom Edited' : 'Auto Devised'}
                </span>
              </div>

              {/* Live Headline Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  ['Workouts', `${planDraft.weeklyWorkouts} / wk`],
                  ['Running', `${planDraft.weeklyRunKm} km / wk`],
                  [
                    'Calories',
                    planDraft.dailyCaloriesKcal
                      ? `${planDraft.dailyCaloriesKcal.toLocaleString()} kcal`
                      : '—',
                  ],
                  [
                    'Protein',
                    planDraft.dailyProteinG ? `${planDraft.dailyProteinG} g / day` : '—',
                  ],
                ].map(([lbl, val]) => (
                  <div
                    key={lbl}
                    className="rounded-2xl bg-orbit-bg border border-white/10 px-3.5 py-2.5"
                  >
                    <div className="text-xs text-slate-400">{lbl}</div>
                    <div className="font-mono-num text-sm font-bold text-white mt-0.5">{val}</div>
                  </div>
                ))}
              </div>

              {/* Cluster 1: Training & Cardio */}
              <div className="rounded-2xl bg-orbit-bg border border-white/10 p-4 space-y-3">
                <h5 className="text-xs font-semibold text-white">Training &amp; cardio</h5>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="pa-workouts" className={LABEL_CLS}>
                      Workouts / wk
                    </label>
                    <input
                      id="pa-workouts"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="7"
                      value={planDraft.weeklyWorkouts}
                      onChange={(e) => {
                        const n = Math.min(7, Math.max(1, parseInt(e.target.value, 10) || 1));
                        patchPlan({
                          weeklyWorkouts: n,
                          suggestedSchedule: buildSuggestedSchedule(availablePlans, n),
                        });
                      }}
                      aria-label="Plan weekly workouts"
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-run-wk" className={LABEL_CLS}>
                      Run (km / wk)
                    </label>
                    <input
                      id="pa-run-wk"
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
                      value={planDraft.weeklyRunKm}
                      onChange={(e) => {
                        const wk = Math.max(0, parseFloat(e.target.value) || 0);
                        patchPlan({ weeklyRunKm: wk, monthlyRunKm: Math.round(wk * 4.3) });
                      }}
                      aria-label="Plan weekly run km"
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-run-mo" className={LABEL_CLS}>
                      Run (km / mo)
                    </label>
                    <input
                      id="pa-run-mo"
                      type="number"
                      inputMode="numeric"
                      step="1"
                      min="0"
                      value={planDraft.monthlyRunKm}
                      onChange={(e) =>
                        patchPlan({ monthlyRunKm: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      aria-label="Plan monthly run km"
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-active-min" className={LABEL_CLS}>
                      Active min / wk
                    </label>
                    <input
                      id="pa-active-min"
                      type="number"
                      inputMode="numeric"
                      step="10"
                      min="30"
                      value={planDraft.weeklyActiveMin}
                      onChange={(e) =>
                        patchPlan({
                          weeklyActiveMin: Math.max(30, parseInt(e.target.value, 10) || 150),
                        })
                      }
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-volume" className={LABEL_CLS}>
                      Volume (kg / wk)
                    </label>
                    <input
                      id="pa-volume"
                      type="number"
                      inputMode="numeric"
                      step="500"
                      min="0"
                      value={planDraft.weeklyVolumeKg}
                      onChange={(e) =>
                        patchPlan({
                          weeklyVolumeKg: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-rest" className={LABEL_CLS}>
                      Rest timer (s)
                    </label>
                    <input
                      id="pa-rest"
                      type="number"
                      inputMode="numeric"
                      step="15"
                      min="15"
                      value={defaultRestSec}
                      onChange={(e) => setDefaultRestSec(e.target.value)}
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                </div>
              </div>

              {/* Cluster 2: Nutrition & Pace */}
              <div className="rounded-2xl bg-orbit-bg border border-white/10 p-4 space-y-3">
                <h5 className="text-xs font-semibold text-white">Nutrition &amp; daily pace</h5>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="pa-kcal" className={LABEL_CLS}>
                      Calories / day
                    </label>
                    <input
                      id="pa-kcal"
                      type="number"
                      inputMode="numeric"
                      step="50"
                      value={planDraft.dailyCaloriesKcal ?? ''}
                      onChange={(e) =>
                        patchPlan({ dailyCaloriesKcal: parseInt(e.target.value, 10) || undefined })
                      }
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-protein" className={LABEL_CLS}>
                      Protein (g / day)
                    </label>
                    <input
                      id="pa-protein"
                      type="number"
                      inputMode="numeric"
                      step="5"
                      value={planDraft.dailyProteinG ?? ''}
                      onChange={(e) =>
                        patchPlan({ dailyProteinG: parseInt(e.target.value, 10) || undefined })
                      }
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-water" className={LABEL_CLS}>
                      Water (L / day)
                    </label>
                    <input
                      id="pa-water"
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      value={planDraft.dailyWaterL ?? ''}
                      onChange={(e) =>
                        patchPlan({ dailyWaterL: parseFloat(e.target.value) || undefined })
                      }
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-steps" className={LABEL_CLS}>
                      Steps / day
                    </label>
                    <input
                      id="pa-steps"
                      type="number"
                      inputMode="numeric"
                      step="500"
                      value={planDraft.dailySteps}
                      onChange={(e) =>
                        patchPlan({
                          dailySteps: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-pace" className={LABEL_CLS}>
                      Pace (kg / wk)
                    </label>
                    <input
                      id="pa-pace"
                      type="number"
                      inputMode="decimal"
                      step="0.05"
                      value={planDraft.weeklyKgDelta ?? 0}
                      onChange={(e) =>
                        patchPlan({ weeklyKgDelta: parseFloat(e.target.value) || 0 })
                      }
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label htmlFor="pa-plan-date" className={LABEL_CLS}>
                      Target date
                    </label>
                    <input
                      id="pa-plan-date"
                      type="date"
                      value={planDraft.targetDate || ''}
                      onChange={(e) => patchPlan({ targetDate: e.target.value || undefined })}
                      className={NUM_INPUT_CLS}
                    />
                  </div>
                </div>
              </div>

              {/* Cluster 3: Weekly Split & Coaching Notes */}
              <div className="rounded-2xl bg-orbit-bg border border-white/10 p-4 space-y-4">
                <div>
                  <label htmlFor="pa-blueprint" className={LABEL_CLS}>
                    Plan blueprint label
                  </label>
                  <input
                    id="pa-blueprint"
                    type="text"
                    value={planDraft.splitBlueprint}
                    onChange={(e) => patchPlan({ splitBlueprint: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>

                {availablePlans.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white">Weekly split schedule</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {WEEKDAYS_MON_FIRST.map((day) => (
                        <div key={day}>
                          <label htmlFor={`pa-day-${day}`} className="block text-xs text-slate-400 mb-1">
                            {day}
                          </label>
                          <select
                            id={`pa-day-${day}`}
                            value={planDraft.suggestedSchedule?.[day] || 'rest'}
                            onChange={(e) => handleScheduleDay(day, e.target.value)}
                            className={INPUT_CLS}
                          >
                            <option value="rest" className="bg-orbit-card">Rest</option>
                            {availablePlans.map((p) => (
                              <option key={p.id} value={p.id} className="bg-orbit-card">
                                {p.shortName || p.name.split(/[\s(]/)[0]}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="pa-notes" className={LABEL_CLS}>
                    Coaching notes
                  </label>
                  <textarea
                    id="pa-notes"
                    rows={2}
                    value={planDraft.notes || ''}
                    onChange={(e) => patchPlan({ notes: e.target.value })}
                    placeholder="Optional reminders, injury modifications, or meal cues"
                    className={`${INPUT_CLS} resize-none`}
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={applySchedule}
                    onChange={(e) => setApplySchedule(e.target.checked)}
                    className="w-4 h-4 rounded accent-emerald-500 shrink-0"
                  />
                  <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Apply this Mon–Sun split to my Gym Routine &amp; sync Calendar</span>
                </label>
              </div>
            </div>
          )
        )}
      </div>

      {/* Pinned Stage Footer */}
      <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-white/10 bg-orbit-card flex items-center justify-between gap-2.5">
        {stage === 'setup' ? (
          <>
            {planDraft ? (
              <button
                type="button"
                onClick={() => goStage('plan')}
                className="orbit-tap px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                View Plan →
              </button>
            ) : (
              <span className="hidden sm:inline text-xs text-slate-400">
                Opens your plan on a clean review page
              </span>
            )}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate()}
              className="orbit-tap flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{generateLabel}</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => goStage('setup')}
              className="orbit-tap min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-slate-200 hover:border-white/25 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Edit Inputs</span>
            </button>
            <button
              type="button"
              onClick={handleSaveClick}
              className="orbit-tap flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Save Editable Plan</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
