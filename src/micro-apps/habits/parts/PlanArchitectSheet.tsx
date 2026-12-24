import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Cpu,
  Download,
  Loader2,
  Sparkles,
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

const GOAL_KEYS: FitnessGoalType[] = [
  'fat_loss',
  'muscle_gain',
  'recomp',
  'strength',
  'endurance',
  'general_health',
];

export const PlanArchitectSheet: React.FC<PlanArchitectSheetProps> = ({
  currentWeightKg,
  bodyStats,
  monthlyRunGoalKm,
  availablePlans,
  recentAvgWeeklyVolumeKg,
  onSave,
}) => {
  const existingPlan = bodyStats?.plan;

  // Step 1: Goal, Engine & Biometric Inputs
  const [goalType, setGoalType] = useState<FitnessGoalType>(existingPlan?.goalType || 'fat_loss');
  const [engine, setEngine] = useState<PlanAiEngine>('formula');
  const [aiNotes, setAiNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [neuralStatus, setNeuralStatus] = useState<NeuralStatus | null>(null);
  const [geminiConfigured] = useState(() => Boolean(loadOrbisAiConfig().geminiApiKey.trim()));

  const [weightDraft, setWeightDraft] = useState(
    currentWeightKg ? String(currentWeightKg) : existingPlan?.startWeightKg ? String(existingPlan.startWeightKg) : '72'
  );
  const [goalWeightDraft, setGoalWeightDraft] = useState(
    bodyStats?.goalWeightKg ? String(bodyStats.goalWeightKg) : ''
  );
  const [heightDraft, setHeightDraft] = useState(bodyStats?.heightCm ? String(bodyStats.heightCm) : '172');
  const [ageDraft, setAgeDraft] = useState(bodyStats?.age ? String(bodyStats.age) : '28');
  const [sex, setSex] = useState<'male' | 'female'>(bodyStats?.sex || 'male');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(bodyStats?.activityLevel || 'moderate');
  const [targetDateDraft, setTargetDateDraft] = useState(existingPlan?.targetDate || '');

  // Step 2: Editable Plan Draft
  const [planDraft, setPlanDraft] = useState<FitnessPlanTargets | null>(() => existingPlan || null);
  const [defaultRestSec, setDefaultRestSec] = useState(String(bodyStats?.defaultRestSec || 90));
  const [rationale, setRationale] = useState<string>('');
  const [warning, setWarning] = useState<string>('');
  const [applySchedule, setApplySchedule] = useState(true);

  useEffect(() => {
    return subscribeNeuralStatus(setNeuralStatus);
  }, []);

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

  const localReady = neuralStatus?.phase === 'ready';
  const localLoading = neuralStatus?.phase === 'downloading';

  return (
    <div className="space-y-4">
      {/* 1. Choose Goal */}
      <div className="space-y-2">
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
          1. Primary Fitness Goal
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {GOAL_KEYS.map((gk) => {
            const m = FITNESS_GOAL_META[gk];
            const active = goalType === gk;
            return (
              <button
                key={gk}
                type="button"
                onClick={() => setGoalType(gk)}
                className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-orbit-bg border-white/8 text-slate-300 hover:border-white/20'
                }`}
              >
                <div className="text-xs font-bold truncate">{m.label}</div>
                <div className="text-[9.5px] text-slate-400 truncate">
                  {m.defaultWorkouts}d lift · {m.defaultRunKm}km
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Biometrics, AI Engine & Constraints */}
      <div className="rounded-2xl bg-orbit-bg border border-white/8 p-3 space-y-2.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          2. Your Stats & Planner Engine
        </div>

        {/* Engine Switcher: Smart Formula | Gemini AI | Local AI */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-orbit-card border border-white/8">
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
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Contextual Engine Status Pills */}
        {engine === 'gemini' && !geminiConfigured && (
          <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 px-2.5 py-2 text-[10.5px] text-amber-300">
            No Gemini API key saved yet. Add it in <strong>App Settings → ORBIS AI</strong>, then come back to generate.
          </div>
        )}
        {engine === 'local' && (
          <div className="rounded-xl bg-orbit-card border border-white/10 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <span className="text-slate-300 min-w-0">
              {neuralStatus?.message || 'On-device private AI'}
              {localLoading && ` (${Math.round((neuralStatus?.progress || 0) * 100)}%)`}
            </span>
            {!localReady && neuralStatus?.webGpuAvailable && (
              <button
                type="button"
                disabled={localLoading}
                onClick={() => void loadNeuralModel()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-bold cursor-pointer disabled:opacity-50 shrink-0"
              >
                {localLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Download className="w-3 h-3" />
                )}
                {localLoading ? 'Loading...' : 'Load Local Model'}
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Current (kg)</label>
            <input
              type="number"
              step="0.1"
              value={weightDraft}
              onChange={(e) => setWeightDraft(e.target.value)}
              aria-label="Current weight kg"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Goal (kg)</label>
            <input
              type="number"
              step="0.1"
              placeholder="e.g. 72"
              value={goalWeightDraft}
              onChange={(e) => setGoalWeightDraft(e.target.value)}
              aria-label="Goal weight kg"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Height (cm)</label>
            <input
              type="number"
              value={heightDraft}
              onChange={(e) => setHeightDraft(e.target.value)}
              aria-label="Height cm"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Age</label>
            <input
              type="number"
              value={ageDraft}
              onChange={(e) => setAgeDraft(e.target.value)}
              aria-label="Age"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Sex</label>
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value as 'male' | 'female')}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
            >
              <option value="male" className="bg-orbit-card">Male</option>
              <option value="female" className="bg-orbit-card">Female</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Activity</label>
            <select
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
            >
              <option value="sedentary" className="bg-orbit-card">Sedentary</option>
              <option value="light" className="bg-orbit-card">Light</option>
              <option value="moderate" className="bg-orbit-card">Moderate</option>
              <option value="active" className="bg-orbit-card">Very Active</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-[10px] text-slate-400 block mb-0.5">Target Date (optional)</label>
            <input
              type="date"
              value={targetDateDraft}
              onChange={(e) => setTargetDateDraft(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
        </div>

        {(engine === 'gemini' || engine === 'local') && (
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">
              Preferences / Constraints (for AI)
            </label>
            <textarea
              rows={2}
              value={aiNotes}
              onChange={(e) => setAiNotes(e.target.value)}
              placeholder="e.g., Vegetarian, 40 min sessions, knee pain — prefer light cardio & morning lifts"
              aria-label="AI plan preferences"
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500 resize-none"
            />
          </div>
        )}

        <button
          type="button"
          disabled={generating}
          onClick={() => void handleGenerate()}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer"
        >
          {generating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {generating
            ? engine === 'gemini'
              ? 'Asking Gemini AI...'
              : 'Generating on Local AI...'
            : engine === 'gemini'
            ? 'Generate with Gemini AI'
            : engine === 'local'
            ? 'Generate with Local AI'
            : planDraft
            ? 'Recalculate Smart Plan'
            : 'Generate Smart Plan'}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-3 py-2 text-[11px] text-rose-300 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {rationale && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-[11px] text-emerald-300">
          {rationale}
        </div>
      )}
      {warning && (
        <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 px-3 py-2 text-[11px] text-amber-300 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}

      {/* 3. Fully Editable Devised Plan */}
      {planDraft && (
        <div className="space-y-3 rounded-2xl bg-orbit-bg border border-indigo-500/30 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-300">
              3. Editable Plan Targets
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/6 border border-white/10 text-[10px] font-semibold text-slate-300">
              {planDraft.customized ? 'Custom Edited' : 'Auto Devised'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Workouts / wk</label>
              <input
                type="number"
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
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Run (km / wk)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={planDraft.weeklyRunKm}
                onChange={(e) => {
                  const wk = Math.max(0, parseFloat(e.target.value) || 0);
                  patchPlan({ weeklyRunKm: wk, monthlyRunKm: Math.round(wk * 4.3) });
                }}
                aria-label="Plan weekly run km"
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Run (km / mo)</label>
              <input
                type="number"
                step="1"
                min="0"
                value={planDraft.monthlyRunKm}
                onChange={(e) => patchPlan({ monthlyRunKm: Math.max(0, parseFloat(e.target.value) || 0) })}
                aria-label="Plan monthly run km"
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Active Min / wk</label>
              <input
                type="number"
                step="10"
                min="30"
                value={planDraft.weeklyActiveMin}
                onChange={(e) => patchPlan({ weeklyActiveMin: Math.max(30, parseInt(e.target.value, 10) || 150) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Volume (kg / wk)</label>
              <input
                type="number"
                step="500"
                min="0"
                value={planDraft.weeklyVolumeKg}
                onChange={(e) => patchPlan({ weeklyVolumeKg: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Rest Timer (s)</label>
              <input
                type="number"
                step="15"
                min="15"
                value={defaultRestSec}
                onChange={(e) => setDefaultRestSec(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Calories / day</label>
              <input
                type="number"
                step="50"
                value={planDraft.dailyCaloriesKcal ?? ''}
                onChange={(e) =>
                  patchPlan({ dailyCaloriesKcal: parseInt(e.target.value, 10) || undefined })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Protein (g / day)</label>
              <input
                type="number"
                step="5"
                value={planDraft.dailyProteinG ?? ''}
                onChange={(e) =>
                  patchPlan({ dailyProteinG: parseInt(e.target.value, 10) || undefined })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Water (L / day)</label>
              <input
                type="number"
                step="0.1"
                value={planDraft.dailyWaterL ?? ''}
                onChange={(e) =>
                  patchPlan({ dailyWaterL: parseFloat(e.target.value) || undefined })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Steps / day</label>
              <input
                type="number"
                step="500"
                value={planDraft.dailySteps}
                onChange={(e) => patchPlan({ dailySteps: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Pace (kg / wk)</label>
              <input
                type="number"
                step="0.05"
                value={planDraft.weeklyKgDelta ?? 0}
                onChange={(e) => patchPlan({ weeklyKgDelta: parseFloat(e.target.value) || 0 })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">Target Date</label>
              <input
                type="date"
                value={planDraft.targetDate || ''}
                onChange={(e) => patchPlan({ targetDate: e.target.value || undefined })}
                className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Plan Blueprint / Label</label>
            <input
              type="text"
              value={planDraft.splitBlueprint}
              onChange={(e) => patchPlan({ splitBlueprint: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
            />
          </div>

          {availablePlans.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Editable Weekly Split Schedule
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {WEEKDAYS_MON_FIRST.map((day) => (
                  <div key={day} className="space-y-0.5">
                    <span className="text-[10px] font-bold text-slate-400">{day}</span>
                    <select
                      value={planDraft.suggestedSchedule?.[day] || 'rest'}
                      onChange={(e) => handleScheduleDay(day, e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white"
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
            <label className="text-[10px] text-slate-400 block mb-0.5">Coaching Notes</label>
            <textarea
              rows={2}
              value={planDraft.notes || ''}
              onChange={(e) => patchPlan({ notes: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white resize-none"
            />
          </div>

          <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={applySchedule}
              onChange={(e) => setApplySchedule(e.target.checked)}
              className="rounded accent-emerald-500"
            />
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>Apply this Mon–Sun split to my Gym Routine & sync Calendar</span>
          </label>

          <button
            type="button"
            onClick={() => {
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
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" /> Save Editable Plan
          </button>
        </div>
      )}
    </div>
  );
};
