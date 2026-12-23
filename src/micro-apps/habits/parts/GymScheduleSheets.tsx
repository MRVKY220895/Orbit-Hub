import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Calendar,
  Check,
  Copy,
  Download,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../core/imageCompress';
import { SocialShareBar } from '../../../shell/SocialShareBar';
import { encodeSplitShareCode } from '../exerciseCatalog';
import { WEEKDAYS_MON_FIRST, dateKeyOffset } from '../fitnessAnalytics';
import { toDateKey } from '../store';
import type { WeekdayShort, WorkoutPlan, WorkoutSession } from '../types';

/* ==================== 1. EDIT WEEKLY SCHEDULE ==================== */
export const EditScheduleSheet: React.FC<{
  plans: WorkoutPlan[];
  schedule: Record<WeekdayShort, string>;
  onSave: (next: Record<WeekdayShort, string>) => void;
}> = ({ plans, schedule, onSave }) => {
  const [draft, setDraft] = useState<Record<WeekdayShort, string>>({ ...schedule });
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-slate-400">
        Assign a workout split (or Rest Day) to each weekday. Saving automatically updates split day labels & Life Desk Calendar reminders.
      </p>
      <div className="space-y-2">
        {WEEKDAYS_MON_FIRST.map((day) => (
          <div
            key={day}
            className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-orbit-bg border border-white/8"
          >
            <span className="text-xs font-bold text-white w-12">{day}</span>
            <select
              value={draft[day] || 'rest'}
              onChange={(e) => setDraft({ ...draft, [day]: e.target.value })}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
            >
              <option value="rest" className="bg-orbit-card">Rest / Recovery</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id} className="bg-orbit-card">
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onSave(draft)}
        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
      >
        Save Weekly Schedule & Sync Calendar
      </button>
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
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
            Split Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Push Day (Chest & Shoulders)"
            className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Short Tag (Strip)
            </label>
            <input
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="Push"
              maxLength={12}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Guide Video URL
            </label>
            <input
              type="url"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="https://youtube.com/..."
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">
            Scheduled Weekdays
          </label>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS_MON_FIRST.map((day) => {
              const active = dayLabel.toLowerCase().includes(day.toLowerCase());
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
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
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-bold text-xs cursor-pointer"
        >
          {editingPlan ? 'Save Split Changes' : 'Create Workout Split'}
        </button>
      </form>

      {!editingPlan && (
        <div className="pt-3 border-t border-white/8 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
            Or Import Shared Split Code
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={importCode}
              onChange={(e) => setImportCode(e.target.value)}
              placeholder="Paste ORBIT-SPLIT:... code"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
            <button
              type="button"
              onClick={async () => {
                const ok = await onImportCode(importCode);
                if (ok) setImportCode('');
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs cursor-pointer shrink-0"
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
      <div className="rounded-xl bg-orbit-bg border border-white/8 p-3 space-y-1.5">
        <div className="text-xs font-bold text-white">{plan.name}</div>
        <div className="text-[11px] text-slate-400">
          {plan.dayLabel} · {plan.exercises.length} exercises
        </div>
        <div className="pt-1 text-[11px] text-slate-300 space-y-0.5">
          {plan.exercises.slice(0, 8).map((ex) => (
            <div key={ex.id} className="truncate">
              • {ex.name}{' '}
              <span className="text-slate-400 font-mono-num">
                ({ex.targetSets}×{ex.targetReps})
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          1-Tap Import Code
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            readOnly
            value={code}
            className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-[10px] font-mono-num text-emerald-300"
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
              <span className="text-[10px] text-slate-500">
                Auto-compressed & synced to Life Desk Calendar
              </span>
            </>
          )}
        </button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Label</label>
          <input
            type="text"
            value={photoLabel}
            onChange={(e) => setPhotoLabel(e.target.value)}
            placeholder="e.g., Push Pump"
            className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          />
        </div>
        {!attachToLive && (
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
        )}
      </div>

      {!attachToLive && (
        <>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Split</label>
            <select
              value={splitId}
              onChange={(e) => setSplitId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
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
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Duration (min)
              </label>
              <input
                type="number"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Total Volume (kg)
              </label>
              <input
                type="number"
                value={totalVolumeKg}
                onChange={(e) => setTotalVolumeKg(e.target.value)}
                placeholder="Optional"
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              PR / Note
            </label>
            <input
              type="text"
              value={prNote}
              onChange={(e) => setPrNote(e.target.value)}
              placeholder="e.g., Bench 77.5kg × 8 PR"
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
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
        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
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
        <div className="flex items-center gap-1 bg-orbit-bg p-1 rounded-xl border border-white/8">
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
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                range === r.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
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
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" /> Open Calendar
          </button>
        )}
      </div>

      {photoSessions.length === 0 ? (
        <div className="rounded-2xl bg-orbit-bg border border-white/8 p-8 text-center space-y-1">
          <p className="text-xs font-semibold text-slate-300">No progress photos in this window</p>
          <p className="text-[11px] text-slate-500">
            Tap the Camera icon to capture a workout snap and build your visual timeline.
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
                <div className="text-[10px] font-mono-num text-slate-400">
                  {s.date} · {s.totalVolumeKg.toLocaleString()} kg
                </div>
                {s.prHighlights?.[0] && (
                  <div className="text-[10px] font-semibold text-amber-300 truncate">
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
