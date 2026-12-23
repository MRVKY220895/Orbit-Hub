import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, Plus, ArrowLeftRight, Info } from 'lucide-react';
import type { CatalogExercise } from '../types';
import { ExerciseVisual } from './ExerciseVisual';

interface ExercisePickerSheetProps {
  catalog: CatalogExercise[];
  syncing: boolean;
  mode: 'add_to_plan' | 'swap_plan' | 'add_to_live' | 'swap_live' | 'browse';
  onSyncFull: () => void;
  onSelect: (ex: CatalogExercise) => void;
}

export const ExercisePickerSheet: React.FC<ExercisePickerSheetProps> = ({
  catalog,
  syncing,
  mode,
  onSyncFull,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [equip, setEquip] = useState('all');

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
        if (muscle !== 'all' && !ex.primaryMuscles.includes(muscle)) return false;
        if (equip !== 'all' && ex.equipment !== equip) return false;
        if (q && !ex.name.toLowerCase().includes(q) && !ex.primaryMuscles.join(' ').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .slice(0, 60);
  }, [catalog, query, muscle, equip]);

  const actionIcon =
    mode === 'swap_plan' || mode === 'swap_live' ? (
      <ArrowLeftRight className="w-3.5 h-3.5" />
    ) : mode === 'browse' ? (
      <Info className="w-3.5 h-3.5" />
    ) : (
      <Plus className="w-3.5 h-3.5" />
    );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {catalog.length} exercises available ({catalog.length > 100 ? 'Full DB cached' : 'Offline core'})
        </span>
        {catalog.length < 100 && (
          <button
            type="button"
            disabled={syncing}
            onClick={onSyncFull}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync 897 DB'}
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search bench, squat, curl, chest..."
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

      <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-0.5">
        {filtered.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">No matching exercises found.</p>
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
    </div>
  );
};
