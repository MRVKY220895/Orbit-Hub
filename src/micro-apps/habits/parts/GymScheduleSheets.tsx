import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  GripVertical,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../core/imageCompress';
import { SocialShareBar } from '../../../shell/SocialShareBar';
import { useDragReorder } from '../../../shell/useDragReorder';
import { encodeSplitShareCode } from '../exerciseCatalog';
import { WEEKDAYS_MON_FIRST, dateKeyOffset } from '../fitnessAnalytics';
import { toDateKey } from '../store';
import type { PlannedExercise, WeekdayShort, WorkoutPlan, WorkoutSession } from '../types';
import { MUSCLE_GROUP_OPTIONS, estimateWorkoutMinutes, formatGymShortDate } from './habitsMeta';

/* ==================== 1. EDIT WEEKLY SCHEDULE (Expandable + Day Exercise Edit) ==================== */
export const EditScheduleSheet: React.FC<{
  plans: WorkoutPlan[];
  schedule: Record<WeekdayShort, string>;
  onSave: (next: Record<WeekdayShort, string>) => void;
  onEditPlanExercises?: (planId: string) => void;
  onCreateSplit?: () => void;
}> = ({ plans, schedule, onSave, onEditPlanExercises, onCreateSplit }) => {
  const [draft, setDraft] = useState<Record<WeekdayShort, string>>({ ...schedule });
  const [expandedDay, setExpandedDay] = useState<WeekdayShort | null>(null);

  return (
    <div className="space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-slate-400 leading-relaxed">
          Choose a routine for each day. Expand any day to preview or edit its exercises.
        </p>
        {onCreateSplit && (
          <button
            type="button"
            onClick={onCreateSplit}
            className="orbit-tap px-2.5 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-xs font-semibold text-emerald-400 whitespace-nowrap cursor-pointer shrink-0"
          >
            + New Split
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        {WEEKDAYS_MON_FIRST.map((day) => {
          const splitId = draft[day] || 'rest';
          const plan = splitId === 'rest' ? undefined : plans.find((p) => p.id === splitId);
          const isOpen = expandedDay === day;

          return (
            <div
              key={day}
              className="rounded-xl bg-orbit-bg border border-white/10 overflow-hidden"
            >
              <div className="flex items-center gap-2 px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => setExpandedDay(isOpen ? null : day)}
                  aria-label={`Toggle ${day} exercises`}
                  aria-expanded={isOpen}
                  className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer shrink-0"
                >
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
                <span className="text-xs font-semibold text-white w-9 shrink-0">{day}</span>
                <select
                  aria-label={`Routine for ${day}`}
                  value={splitId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setDraft({ ...draft, [day]: nextId });
                    if (nextId !== 'rest') setExpandedDay(day);
                  }}
                  className="media-select flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                >
                  <option value="rest" className="bg-orbit-card">Rest / Recovery</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id} className="bg-orbit-card">
                      {p.name}
                    </option>
                  ))}
                </select>
                {plan && (
                  <span className="hidden sm:inline text-xs tabular-nums text-slate-400 shrink-0">
                    {plan.exercises.length} ex
                  </span>
                )}
              </div>

              {isOpen && (
                <div className="px-3 pb-3 pt-2 border-t border-white/8 space-y-2 orbit-enter-card">
                  {!plan ? (
                    <p className="text-xs text-slate-400">
                      Rest &amp; recovery day — pick a split above to schedule training.
                    </p>
                  ) : (
                    <>
                      {plan.exercises.length === 0 ? (
                        <p className="text-xs text-slate-400">No exercises added yet.</p>
                      ) : (
                        <div className="space-y-1">
                          {plan.exercises.map((ex, i) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/8"
                            >
                              <span className="text-white truncate">
                                <span className="text-slate-400 tabular-nums mr-1.5">{i + 1}.</span>
                                {ex.name}
                              </span>
                              <span className="text-slate-400 tabular-nums shrink-0">
                                {ex.targetSets}×{ex.targetReps} · {ex.restSec}s
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      {onEditPlanExercises && (
                        <button
                          type="button"
                          onClick={() => onEditPlanExercises(plan.id)}
                          className="orbit-tap w-full py-2 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-xs font-semibold text-emerald-400 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Add / Edit Exercises for {day}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="sticky -bottom-4 -mx-4 px-4 py-3 mt-2 bg-orbit-card border-t border-white/8">
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="orbit-tap w-full min-h-[42px] py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          Save Weekly Schedule &amp; Sync Calendar
        </button>
      </div>
    </div>
  );
};

/* ==================== 1B. EDIT SINGLE EXERCISE ==================== */
export const ExerciseEditSheet: React.FC<{
  exercise: PlannedExercise;
  onSave: (patch: Partial<Omit<PlannedExercise, 'id'>>) => void;
  onDelete: () => void;
}> = ({ exercise, onSave, onDelete }) => {
  const [name, setName] = useState(exercise.name);
  const [muscleGroup, setMuscleGroup] = useState(exercise.muscleGroup || 'Chest');
  const [targetSets, setTargetSets] = useState(String(exercise.targetSets || 3));
  const [targetReps, setTargetReps] = useState(exercise.targetReps || '8-12');
  const [restSec, setRestSec] = useState(String(exercise.restSec || 90));
  const [refUrl, setRefUrl] = useState(exercise.refUrl || '');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onSave({
          name: name.trim(),
          muscleGroup,
          targetSets: Math.min(12, Math.max(1, parseInt(targetSets, 10) || 3)),
          targetReps: targetReps.trim() || '8-12',
          restSec: Math.min(300, Math.max(15, parseInt(restSec, 10) || 90)),
          refUrl: refUrl.trim() || undefined,
        });
      }}
      className="space-y-3.5 text-xs"
    >
      <div>
        <label htmlFor="ex-edit-name" className="block text-xs font-medium text-slate-300 mb-1.5">
          Exercise name
        </label>
        <input
          id="ex-edit-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Edit exercise name"
          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="ex-edit-muscle" className="block text-xs font-medium text-slate-300 mb-1.5">
            Muscle / category
          </label>
          <select
            id="ex-edit-muscle"
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value)}
            aria-label="Edit exercise muscle group"
            className="media-select w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          >
            {Array.from(new Set([muscleGroup, ...MUSCLE_GROUP_OPTIONS])).map((m) => (
              <option key={m} value={m} className="bg-orbit-card">
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ex-edit-rest" className="block text-xs font-medium text-slate-300 mb-1.5">
            Rest (seconds)
          </label>
          <input
            id="ex-edit-rest"
            type="number"
            inputMode="numeric"
            min="15"
            max="300"
            step="15"
            value={restSec}
            onChange={(e) => setRestSec(e.target.value)}
            aria-label="Edit exercise rest seconds"
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="ex-edit-sets" className="block text-xs font-medium text-slate-300 mb-1.5">
            Target sets
          </label>
          <input
            id="ex-edit-sets"
            type="number"
            inputMode="numeric"
            min="1"
            max="12"
            value={targetSets}
            onChange={(e) => setTargetSets(e.target.value)}
            aria-label="Edit exercise target sets"
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
          />
        </div>
        <div>
          <label htmlFor="ex-edit-reps" className="block text-xs font-medium text-slate-300 mb-1.5">
            Reps / duration
          </label>
          <input
            id="ex-edit-reps"
            type="text"
            value={targetReps}
            onChange={(e) => setTargetReps(e.target.value)}
            placeholder="8-12 or 45s"
            aria-label="Edit exercise target reps"
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
          />
        </div>
      </div>

      <div>
        <label htmlFor="ex-edit-url" className="block text-xs font-medium text-slate-300 mb-1.5">
          Form video URL (optional)
        </label>
        <input
          id="ex-edit-url"
          type="url"
          value={refUrl}
          onChange={(e) => setRefUrl(e.target.value)}
          placeholder="https://youtube.com/..."
          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onDelete}
          className="orbit-tap min-h-[42px] px-3.5 rounded-xl bg-orbit-bg border border-rose-500/35 text-rose-400 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" /> Remove
        </button>
        <button
          type="submit"
          className="orbit-tap flex-1 min-h-[42px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          Save Exercise
        </button>
      </div>
    </form>
  );
};

/* ==================== 1C. MANAGE SPLIT / DAY EXERCISES ==================== */
export const SplitExercisesSheet: React.FC<{
  plan: WorkoutPlan;
  onAddExercise: () => void;
  onEditExercise: (exerciseId: string) => void;
  onReorderExercises: (fromIdx: number, toIdx: number) => void;
  onRemoveExercise: (exerciseId: string) => void;
  onBackToSchedule?: () => void;
}> = ({ plan, onAddExercise, onEditExercise, onReorderExercises, onRemoveExercise, onBackToSchedule }) => {
  const estMin = estimateWorkoutMinutes(plan.exercises);
  const drag = useDragReorder({
    itemCount: plan.exercises.length,
    onReorder: onReorderExercises,
  });

  return (
    <div className="space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/8">
        <div className="min-w-0">
          <div className="text-sm font-bold text-white truncate">{plan.name}</div>
          <div className="text-xs text-slate-400 tabular-nums mt-0.5">
            {plan.exercises.length} exercises · ~{estMin} min · {plan.dayLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={onAddExercise}
          className="orbit-tap px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" /> Add Exercise
        </button>
      </div>

      {plan.exercises.length === 0 ? (
        <div className="rounded-2xl bg-orbit-bg border border-white/10 p-6 text-center text-xs text-slate-400">
          No exercises in this split yet. Tap <strong>Add Exercise</strong> to pick from the library or add manually.
        </div>
      ) : (
        <div ref={drag.containerRef} className="space-y-2">
          {plan.exercises.map((ex, idx) => {
            const itemProps = drag.getItemProps(idx);
            return (
              <div
                key={ex.id}
                ref={itemProps.ref}
                data-dragging={itemProps['data-dragging']}
                className={`p-2.5 rounded-xl bg-orbit-bg border border-white/10 flex items-center justify-between gap-2 ${itemProps.className}`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    {...drag.getHandleProps(idx, ex.name)}
                    className="p-1 rounded-md text-slate-400 hover:text-emerald-400 cursor-grab active:cursor-grabbing shrink-0"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-white truncate">{ex.name}</div>
                    <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {ex.muscleGroup} · {ex.targetSets}×{ex.targetReps} · {ex.restSec}s rest
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditExercise(ex.id)}
                    aria-label={`Edit ${ex.name}`}
                    className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/12 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveExercise(ex.id)}
                    aria-label={`Remove ${ex.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onBackToSchedule && (
        <button
          type="button"
          onClick={onBackToSchedule}
          className="orbit-tap w-full py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
        >
          ← Back to Weekly Schedule
        </button>
      )}
    </div>
  );
};

/* ==================== 2. CREATE / EDIT SPLIT + IMPORT ==================== */
export const SplitEditorSheet: React.FC<{
  editingPlan?: WorkoutPlan;
  onSave: (payload: {
    editingId?: string;
    name: string;
    shortName: string;
    dayLabel: string;
    refUrl?: string;
  }) => void;
  onImportCode: (raw: string) => Promise<boolean>;
}> = ({ editingPlan, onSave, onImportCode }) => {
  const [name, setName] = useState(editingPlan?.name || '');
  const [shortName, setShortName] = useState(editingPlan?.shortName || '');
  const [dayLabel, setDayLabel] = useState(editingPlan?.dayLabel || 'Mon / Thu');
  const [refUrl, setRefUrl] = useState(editingPlan?.refUrl || '');
  const [importCode, setImportCode] = useState('');

  const toggleDay = (day: WeekdayShort) => {
    const parts = dayLabel
      .split(/[/,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const active = parts.some((p) => p.toLowerCase() === day.toLowerCase());
    const next = active
      ? parts.filter((p) => p.toLowerCase() !== day.toLowerCase())
      : [...parts, day];
    setDayLabel(next.join(' / '));
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave({
            editingId: editingPlan?.id,
            name: name.trim(),
            shortName: shortName.trim(),
            dayLabel: dayLabel.trim() || 'Flexible',
            refUrl: refUrl.trim() || undefined,
          });
        }}
        className="space-y-3"
      >
        <div>
          <label className="text-xs font-medium text-slate-300 block mb-1.5">Split name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Push Day (Chest & Shoulders)"
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1.5">Short tag</label>
            <input
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="Push"
              maxLength={12}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1.5">Guide video URL</label>
            <input
              type="url"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="https://youtube.com/..."
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-300 block mb-1.5">Scheduled weekdays</label>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS_MON_FIRST.map((day) => {
              const active = dayLabel.toLowerCase().includes(day.toLowerCase());
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    active
                      ? 'bg-emerald-500/18 border-emerald-500/50 text-emerald-400'
                      : 'bg-orbit-bg border-white/10 text-slate-400'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="submit"
          disabled={!name.trim()}
          className="orbit-tap w-full min-h-[42px] py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-500/20 disabled:text-slate-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          {editingPlan ? 'Save Split Changes' : 'Create Workout Split'}
        </button>
      </form>

      {!editingPlan && (
        <div className="pt-3 border-t border-white/8 space-y-2">
          <div className="text-xs font-semibold text-slate-300">Or import shared split code</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={importCode}
              onChange={(e) => setImportCode(e.target.value)}
              placeholder="Paste ORBIT-SPLIT:... code"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
            />
            <button
              type="button"
              onClick={async () => {
                const ok = await onImportCode(importCode);
                if (ok) setImportCode('');
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 font-semibold text-xs cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> Import
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==================== 3. SHARE WORKOUT SPLIT ==================== */
export const SplitShareSheet: React.FC<{
  plan: WorkoutPlan;
  onNotify: (msg: string) => void;
}> = ({ plan, onNotify }) => {
  const [copied, setCopied] = useState(false);
  const code = useMemo(() => encodeSplitShareCode(plan), [plan]);
  const summaryLines = plan.exercises
    .slice(0, 6)
    .map((ex) => `• ${ex.name} (${ex.targetSets}×${ex.targetReps})`)
    .join('\n');
  const shareText = `My Orbit Hub workout split: ${plan.name} (${plan.dayLabel})\n${summaryLines}\n\nImport code:\n${code}`;

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-orbit-bg border border-white/10 p-3 space-y-1.5">
        <div className="text-xs font-bold text-white">{plan.name}</div>
        <div className="text-xs text-slate-400">
          {plan.dayLabel} · {plan.exercises.length} exercises
        </div>
        <div className="pt-1 text-xs text-slate-300 space-y-0.5">
          {plan.exercises.slice(0, 8).map((ex) => (
            <div key={ex.id} className="truncate">
              • {ex.name}{' '}
              <span className="text-slate-400 tabular-nums">
                ({ex.targetSets}×{ex.targetReps})
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-slate-300">1-tap import code</div>
        <div className="flex gap-2">
          <input
            type="text"
            readOnly
            value={code}
            className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-emerald-400"
          />
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard?.writeText(code).catch(() => {});
              setCopied(true);
              onNotify('ORBIT-SPLIT code copied!');
              window.setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <SocialShareBar
        title={`${plan.name} — Orbit Hub Split`}
        text={shareText}
        hashtags={['Fitness', 'WorkoutSplit', 'OrbitHub']}
        app="habits"
        ref="split"
        label="Share Split Directly"
        onNotify={onNotify}
      />
    </div>
  );
};

/* ==================== 4. PHOTO-TO-RECORD LOG SHEET ==================== */
export const PhotoLogSheet: React.FC<{
  plans: WorkoutPlan[];
  defaultDate?: string;
  defaultPlan?: WorkoutPlan;
  attachToLive?: boolean;
  onSave: (payload: {
    date: string;
    splitId?: string;
    planName: string;
    durationMin: number;
    totalVolumeKg: number;
    prNote?: string;
    photoLabel?: string;
    photoDataUrl?: string;
    attachToLive?: boolean;
  }) => void;
}> = ({ plans, defaultDate, defaultPlan, attachToLive, onSave }) => {
  const [date, setDate] = useState(defaultDate || toDateKey(new Date()));
  const [splitId, setSplitId] = useState(defaultPlan?.id || plans[0]?.id || '');
  const [durationMin, setDurationMin] = useState('45');
  const [totalVolumeKg, setTotalVolumeKg] = useState('');
  const [photoLabel, setPhotoLabel] = useState('');
  const [prNote, setPrNote] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [compressing, setCompressing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedSplit = plans.find((p) => p.id === splitId);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setCompressing(true);
    try {
      const res = await compressImageFileToDataUrl(file, {
        maxDim: 960,
        quality: 0.78,
        preferWebP: true,
      });
      setPhotoDataUrl(res.dataUrl);
    } finally {
      setCompressing(false);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {photoDataUrl ? (
        <div className="relative rounded-2xl overflow-hidden border border-white/10 h-44 bg-orbit-bg">
          <img src={photoDataUrl} alt="Workout progress preview" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => setPhotoDataUrl('')}
            aria-label="Remove photo"
            className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-500 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={compressing}
          className="w-full h-32 rounded-2xl border-2 border-dashed border-white/15 hover:border-emerald-500/50 bg-orbit-bg flex flex-col items-center justify-center gap-1.5 text-slate-300 cursor-pointer transition"
        >
          {compressing ? (
            <span className="text-xs">Compressing photo...</span>
          ) : (
            <>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold">Tap to snap or pick workout photo</span>
              <span className="text-xs text-slate-400">
                Auto-compressed &amp; synced to Life Desk Calendar
              </span>
            </>
          )}
        </button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium text-slate-300 block mb-1">Label</label>
          <input
            type="text"
            value={photoLabel}
            onChange={(e) => setPhotoLabel(e.target.value)}
            placeholder="e.g., Push Pump"
            className="w-full min-h-[38px] px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          />
        </div>
        {!attachToLive && (
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[38px] px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
            />
          </div>
        )}
      </div>

      {!attachToLive && (
        <>
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">Split</label>
            <select
              value={splitId}
              onChange={(e) => setSplitId(e.target.value)}
              className="media-select w-full min-h-[38px] px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id} className="bg-orbit-card">
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Duration (min)</label>
              <input
                type="number"
                inputMode="numeric"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full min-h-[38px] px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Total volume (kg)</label>
              <input
                type="number"
                inputMode="numeric"
                value={totalVolumeKg}
                onChange={(e) => setTotalVolumeKg(e.target.value)}
                placeholder="Optional"
                className="w-full min-h-[38px] px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">PR / note</label>
            <input
              type="text"
              value={prNote}
              onChange={(e) => setPrNote(e.target.value)}
              placeholder="e.g., Bench 77.5kg × 8 PR"
              className="w-full min-h-[38px] px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() =>
          onSave({
            date,
            splitId: selectedSplit?.id,
            planName: selectedSplit?.name || 'Workout Session',
            durationMin: parseInt(durationMin, 10) || 45,
            totalVolumeKg: parseFloat(totalVolumeKg) || 0,
            prNote,
            photoLabel,
            photoDataUrl: photoDataUrl || undefined,
            attachToLive,
          })
        }
        className="orbit-tap w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
      >
        <ImagePlus className="w-4 h-4" />
        {attachToLive ? 'Attach Photo to Live Workout' : 'Save Photo & Session to Calendar'}
      </button>
    </div>
  );
};

/* ==================== 5. PROGRESS PHOTO REEL ==================== */
export const PhotoReelSheet: React.FC<{
  sessions: WorkoutSession[];
  onOpenCalendar?: () => void;
}> = ({ sessions, onOpenCalendar }) => {
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const photoSessions = useMemo(() => {
    const cutoff =
      range === 'all'
        ? ''
        : dateKeyOffset(range === '7d' ? -6 : range === '30d' ? -29 : -89);
    return sessions.filter((s) => Boolean(s.photoDataUrl) && (!cutoff || s.date >= cutoff));
  }, [sessions, range]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-orbit-bg p-1 rounded-xl border border-white/10">
          {(
            [
              { id: '7d', label: '7D' },
              { id: '30d', label: 'Month' },
              { id: '90d', label: '3M' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                range === r.id ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {onOpenCalendar && (
          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" /> Open Calendar
          </button>
        )}
      </div>

      {photoSessions.length === 0 ? (
        <div className="rounded-2xl bg-orbit-bg border border-white/10 p-8 text-center space-y-1">
          <p className="text-xs font-semibold text-slate-300">No progress photos in this window</p>
          <p className="text-xs text-slate-400">
            Tap Photo in Gym Tools to capture a workout snap and build your timeline.
          </p>
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 orbit-gym-snap">
          {photoSessions.map((s) => (
            <div
              key={s.id}
              className="w-48 shrink-0 rounded-2xl overflow-hidden border border-white/10 bg-orbit-bg"
            >
              <div className="h-44 overflow-hidden">
                <img
                  src={s.photoDataUrl}
                  alt={s.photoLabel || s.planName}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-2.5 space-y-0.5">
                <div className="text-xs font-bold text-white truncate">
                  {s.photoLabel || s.planName}
                </div>
                <div className="text-xs tabular-nums text-slate-400">
                  {formatGymShortDate(s.date)} · {s.totalVolumeKg.toLocaleString()} kg
                </div>
                {s.prHighlights?.[0] && (
                  <div className="text-xs font-semibold text-amber-400 truncate">
                    {s.prHighlights[0]}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
