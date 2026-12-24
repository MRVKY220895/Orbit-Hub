import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, Plus, ArrowLeftRight, Info, PenLine } from 'lucide-react';
import type { CatalogExercise } from '../types';
import { ExerciseVisual } from './ExerciseVisual';

export interface ManualExerciseInput {
  name: string;
  muscleGroup: string;
  targetSets: number;
  targetReps: string;
  restSec: number;
  refUrl?: string;
}

interface ExercisePickerSheetProps {
  catalog: CatalogExercise[];
  syncing: boolean;
  mode: 'add_to_plan' | 'swap_plan' | 'add_to_live' | 'swap_live' | 'browse';
  defaultRestSec?: number;
  onSyncFull: () => void;
  onSelect: (ex: CatalogExercise) => void;
  onAddManual: (manual: ManualExerciseInput) => void;
}

const MUSCLE_OPTIONS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Core',
  'Forearms',
  'Cardio',
  'HIIT',
  'Conditioning',
  'Plyometrics',
  'Mobility / Yoga',
  'Full Body',
];

const CATEGORY_CHIPS = [
  { id: 'all', label: 'All' },
  { id: 'strength', label: 'Strength' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'hiit', label: 'HIIT' },
  { id: 'conditioning', label: 'Conditioning' },
  { id: 'plyometrics', label: 'Plyo' },
  { id: 'core', label: 'Core' },
  { id: 'stretching', label: 'Mobility' },
] as const;

export const ExercisePickerSheet: React.FC<ExercisePickerSheetProps> = ({
  catalog,
  syncing,
  mode,
  defaultRestSec = 90,
  onSyncFull,
  onSelect,
  onAddManual,
}) => {
  const [view, setView] = useState<'library' | 'manual'>('library');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [muscle, setMuscle] = useState('all');
  const [equip, setEquip] = useState('all');

  // Manual exercise form state
  const [manualName, setManualName] = useState('');
  const [manualMuscle, setManualMuscle] = useState('Chest');
  const [manualSets, setManualSets] = useState('3');
  const [manualReps, setManualReps] = useState('8-12');
  const [manualRest, setManualRest] = useState(String(defaultRestSec));
  const [manualUrl, setManualUrl] = useState('');

  const muscles = useMemo(() => {
    const set = new Set<string>();
    for (const ex of catalog) ex.primaryMuscles.forEach((m) => set.add(m));
    return ['all', ...Array.from(set).sort()];
  }, [catalog]);

  const equips = useMemo(() => {
    const set = new Set<string>();
    for (const ex of catalog) if (ex.equipment) set.add(ex.equipment);
    return ['all', ...Array.from(set).sort()];
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog
      .filter((ex) => {
        if (category !== 'all' && ex.category.toLowerCase() !== category) return false;
        if (muscle !== 'all' && !ex.primaryMuscles.includes(muscle)) return false;
        if (equip !== 'all' && ex.equipment !== equip) return false;
        if (q && !ex.name.toLowerCase().includes(q) && !ex.primaryMuscles.join(' ').toLowerCase().includes(q) && !ex.category.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .slice(0, 80);
  }, [catalog, category, query, muscle, equip]);

  const actionIcon =
    mode === 'swap_plan' || mode === 'swap_live' ? (
      <ArrowLeftRight className="w-3.5 h-3.5" />
    ) : mode === 'browse' ? (
      <Info className="w-3.5 h-3.5" />
    ) : (
      <Plus className="w-3.5 h-3.5" />
    );

  const manualSubmitLabel =
    mode === 'swap_plan' || mode === 'swap_live'
      ? 'Swap with Custom Exercise'
      : 'Add Exercise Manually';

  return (
    <div className="space-y-3">
      {/* Library vs Add Manual Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-orbit-bg border border-white/8">
        <button
          type="button"
          onClick={() => setView('library')}
          className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
            view === 'library'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          Library
        </button>
        <button
          type="button"
          onClick={() => {
            if (!manualName && query.trim()) setManualName(query.trim());
            setView('manual');
          }}
          className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
            view === 'manual'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <PenLine className="w-3.5 h-3.5" />
          Add Manual
        </button>
      </div>

      {view === 'manual' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualName.trim()) return;
            onAddManual({
              name: manualName.trim(),
              muscleGroup: manualMuscle,
              targetSets: Math.min(12, Math.max(1, parseInt(manualSets, 10) || 3)),
              targetReps: manualReps.trim() || '10',
              restSec: Math.min(300, Math.max(15, parseInt(manualRest, 10) || defaultRestSec)),
              refUrl: manualUrl.trim() || undefined,
            });
          }}
          className="space-y-3 rounded-2xl bg-orbit-bg border border-white/8 p-3.5"
        >
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Exercise Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="e.g., Cable Bulgarian Split Squat"
              aria-label="Manual exercise name"
              className="w-full px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Muscle Group
              </label>
              <select
                value={manualMuscle}
                onChange={(e) => setManualMuscle(e.target.value)}
                aria-label="Manual exercise muscle group"
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white"
              >
                {MUSCLE_OPTIONS.map((m) => (
                  <option key={m} value={m} className="bg-orbit-card">
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Rest (sec)
              </label>
              <input
                type="number"
                step="15"
                min="15"
                max="300"
                value={manualRest}
                onChange={(e) => setManualRest(e.target.value)}
                aria-label="Manual exercise rest seconds"
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Target Sets
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={manualSets}
                onChange={(e) => setManualSets(e.target.value)}
                aria-label="Manual exercise sets"
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Target Reps
              </label>
              <input
                type="text"
                value={manualReps}
                onChange={(e) => setManualReps(e.target.value)}
                placeholder="8-12"
                aria-label="Manual exercise reps"
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              Form Video URL (optional)
            </label>
            <input
              type="url"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              aria-label="Manual exercise video URL"
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={!manualName.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {manualSubmitLabel}
          </button>
        </form>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              {catalog.length} exercises available
            </span>
            {catalog.length < 100 && (
              <button
                type="button"
                disabled={syncing}
                onClick={onSyncFull}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Loading...' : 'Load More'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORY_CHIPS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`orbit-tap shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition cursor-pointer ${
                  category === c.id
                    ? 'bg-emerald-500/18 border-emerald-500/45 text-emerald-300'
                    : 'bg-orbit-bg border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bench, burpees, rowing, HIIT, yoga..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={muscle}
              onChange={(e) => setMuscle(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white capitalize"
            >
              {muscles.map((m) => (
                <option key={m} value={m} className="bg-orbit-card capitalize">
                  {m === 'all' ? 'All Muscles' : m}
                </option>
              ))}
            </select>
            <select
              value={equip}
              onChange={(e) => setEquip(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white capitalize"
            >
              {equips.map((eq) => (
                <option key={eq} value={eq} className="bg-orbit-card capitalize">
                  {eq === 'all' ? 'All Equipment' : eq}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 max-h-[48vh] overflow-y-auto pr-0.5">
            {filtered.length === 0 ? (
              <div className="text-center py-6 space-y-2">
                <p className="text-xs text-slate-500">No matching exercises found.</p>
                <button
                  type="button"
                  onClick={() => {
                    setManualName(query.trim());
                    setView('manual');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add {query.trim() ? `"${query.trim()}"` : 'Custom'} Manually
                </button>
              </div>
            ) : (
              filtered.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onSelect(ex)}
                  className="w-full p-2 rounded-xl bg-orbit-bg border border-white/6 hover:border-emerald-500/40 flex items-center justify-between gap-2.5 text-left transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ExerciseVisual catalogId={ex.id} name={ex.name} size={40} showPhoto />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{ex.name}</div>
                      <div className="text-[10px] text-slate-400 capitalize truncate">
                        {ex.primaryMuscles.join(', ')} · {ex.equipment} · {ex.level}
                      </div>
                    </div>
                  </div>
                  <span className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 shrink-0">
                    {actionIcon}
                  </span>
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
};
