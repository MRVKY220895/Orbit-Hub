import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { BodyWeightEntry } from '../types';
import { formatDaysAgoLabel, formatGymShortDate } from './habitsMeta';

interface BodyWeightSheetProps {
  entries: BodyWeightEntry[];
  latestWeight?: BodyWeightEntry;
  weightDelta: number | null;
  bmi: number | null;
  bmiCategory: string | null;
  kgToGoal: number | null;
  weightDate: string;
  weightInput: string;
  weightNote: string;
  editingWeightId: string | null;
  editWeightVal: string;
  editWeightDate: string;
  setWeightDate: (v: string) => void;
  setWeightInput: (v: string) => void;
  setWeightNote: (v: string) => void;
  setEditingWeightId: (id: string | null) => void;
  setEditWeightVal: (v: string) => void;
  setEditWeightDate: (v: string) => void;
  onLogWeight: (e: React.FormEvent) => void;
  onSaveEditedWeight: (id: string) => void;
  onDeleteWeight: (id: string) => void;
}

export const BodyWeightSheet: React.FC<BodyWeightSheetProps> = ({
  entries,
  latestWeight,
  weightDelta,
  bmi,
  bmiCategory,
  kgToGoal,
  weightDate,
  weightInput,
  weightNote,
  editingWeightId,
  editWeightVal,
  editWeightDate,
  setWeightDate,
  setWeightInput,
  setWeightNote,
  setEditingWeightId,
  setEditWeightVal,
  setEditWeightDate,
  onLogWeight,
  onSaveEditedWeight,
  onDeleteWeight,
}) => {
  return (
    <div className="space-y-4 text-xs">
      {/* Compact Stats Summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-orbit-bg border border-white/10 p-3">
          <div className="text-[11px] text-slate-400">Current</div>
          <div className="text-base font-bold tabular-nums text-white mt-0.5">
            {latestWeight ? `${latestWeight.weightKg} kg` : '—'}
          </div>
          {latestWeight && (
            <div className="text-[11px] text-slate-400 mt-0.5">
              {formatDaysAgoLabel(latestWeight.date)}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-orbit-bg border border-white/10 p-3">
          <div className="text-[11px] text-slate-400">Change</div>
          <div
            className={`text-base font-bold tabular-nums mt-0.5 ${
              weightDelta === null
                ? 'text-slate-400'
                : weightDelta <= 0
                ? 'text-emerald-400'
                : 'text-amber-400'
            }`}
          >
            {weightDelta === null ? '—' : `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg`}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">vs previous</div>
        </div>

        <div className="rounded-xl bg-orbit-bg border border-white/10 p-3">
          <div className="text-[11px] text-slate-400">BMI</div>
          <div className="text-base font-bold tabular-nums text-white mt-0.5">
            {bmi !== null ? bmi : '—'}
          </div>
          <div className="text-[11px] text-emerald-400 mt-0.5 truncate">
            {kgToGoal !== null
              ? kgToGoal > 0
                ? `${kgToGoal} kg left`
                : 'At goal'
              : bmiCategory || 'Set height'}
          </div>
        </div>
      </div>

      {/* Log New Weight Form */}
      <form
        onSubmit={onLogWeight}
        className="rounded-2xl bg-orbit-bg border border-white/10 p-3.5 space-y-2.5"
      >
        <div className="text-xs font-semibold text-white">Log new weight</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="bw-date" className="block text-[11px] text-slate-400 mb-1">
              Date
            </label>
            <input
              id="bw-date"
              type="date"
              value={weightDate}
              onChange={(e) => setWeightDate(e.target.value)}
              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs tabular-nums text-white"
            />
          </div>
          <div>
            <label htmlFor="bw-kg" className="block text-[11px] text-slate-400 mb-1">
              Weight (kg)
            </label>
            <input
              id="bw-kg"
              type="number"
              inputMode="decimal"
              step="0.1"
              placeholder="kg"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs tabular-nums text-white placeholder:text-slate-400"
            />
          </div>
        </div>
        <input
          type="text"
          placeholder="Note (optional, e.g., morning fasted)"
          value={weightNote}
          onChange={(e) => setWeightNote(e.target.value)}
          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={!weightInput}
          className="orbit-tap w-full min-h-[42px] py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-500/20 disabled:text-slate-400 disabled:cursor-not-allowed text-xs font-bold text-slate-950 cursor-pointer transition-colors"
        >
          Log Weight
        </button>
      </form>

      {/* Full Logged History */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">
            History <span className="text-slate-400 tabular-nums">({entries.length})</span>
          </span>
        </div>
        {entries.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center rounded-xl bg-orbit-bg border border-white/10">
            No weight entries logged yet.
          </p>
        ) : (
          <div className="divide-y divide-white/8 rounded-2xl bg-orbit-bg border border-white/10 px-3 max-h-60 overflow-y-auto">
            {entries.map((bw) => (
              <div key={bw.id} className="py-2.5 flex items-center justify-between gap-2">
                {editingWeightId === bw.id ? (
                  <div className="flex items-center gap-1.5 w-full">
                    <input
                      type="date"
                      value={editWeightDate}
                      onChange={(e) => setEditWeightDate(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs tabular-nums text-white min-w-0 flex-1"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      value={editWeightVal}
                      onChange={(e) => setEditWeightVal(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs tabular-nums text-white w-16"
                    />
                    <button
                      type="button"
                      onClick={() => onSaveEditedWeight(bw.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white tabular-nums">
                        {formatGymShortDate(bw.date)}
                        <span className="text-slate-400 font-normal ml-1.5">
                          · {formatDaysAgoLabel(bw.date)}
                        </span>
                      </div>
                      {bw.note && (
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">{bw.note}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="tabular-nums font-bold text-white">{bw.weightKg} kg</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingWeightId(bw.id);
                          setEditWeightVal(String(bw.weightKg));
                          setEditWeightDate(bw.date);
                        }}
                        aria-label="Edit weight entry"
                        className="p-1.5 text-slate-400 hover:text-emerald-400 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteWeight(bw.id)}
                        aria-label="Delete weight entry"
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
