import React, { useState } from 'react';
import {
  Bell,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { MEAL_SLOTS } from '../../caltrackEngine';
import type { CalTrackFoodItem } from '../../types';
import { CalTrackSheets } from './CalTrackSheets';
import type { CalTrackController } from './useCalTrack';

interface CalTrackDietTabProps {
  ct: CalTrackController;
  onOpenCalendar?: () => void;
  goalWeightKg?: number;
  heightCm?: number;
}

const ARC_LEN = 257.6;

export const CalTrackDietTab: React.FC<CalTrackDietTabProps> = ({
  ct,
  onOpenCalendar,
  goalWeightKg,
  heightCm = 174,
}) => {
  const {
    activeDateKey,
    activeWeight,
    dayOffset,
    dayTotals,
    deleteFoodItem,
    goalSpec,
    logFoodItem,
    reusableLibrary,
    selectedChartIdx,
    setCalSheet,
    setDayOffset,
    setSelectedChartIdx,
    setWaterCups,
    settings,
    updateFoodQty,
    updateReminders,
    waterBurstCup,
    weekData,
  } = ct;

  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);

  const budget = goalSpec.targetKcal + dayTotals.burnedKcal;
  const rem = budget - dayTotals.kcal;
  const ratio = Math.min(1, Math.max(0, dayTotals.kcal / Math.max(1, budget)));
  const arcOffset = ARC_LEN * (1 - ratio);

  const targetL = (settings.waterTargetCups * 0.25).toFixed(1);
  const currentL = (dayTotals.waterMl / 1000).toFixed(2);
  const cupCount = Math.min(12, Math.max(8, settings.waterTargetCups));

  const maxChartVal = Math.max(2500, goalSpec.targetKcal + 300, ...weekData.map((d) => d.kcal + 100));
  const avgKcal = Math.round(weekData.reduce((s, d) => s + d.kcal, 0) / Math.max(1, weekData.filter((d) => d.kcal > 0).length || 1));
  const targetLinePct = Math.min(92, Math.round((goalSpec.targetKcal / maxChartVal) * 100));
  const selDay = weekData[selectedChartIdx] || weekData[weekData.length - 1];

  const hM = (heightCm > 100 ? heightCm : 174) / 100;
  const bmi = Number((activeWeight / (hM * hM)).toFixed(1));
  const bmiMeta =
    bmi < 18.5
      ? { label: 'Underweight', cls: 'bg-sky-500/15 border-sky-500/35 text-sky-300' }
      : bmi < 25
      ? { label: 'Healthy', cls: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' }
      : bmi < 30
      ? { label: 'Overweight', cls: 'bg-amber-500/15 border-amber-500/35 text-amber-300' }
      : { label: 'Obese', cls: 'bg-rose-500/15 border-rose-500/35 text-rose-300' };
  const pinLeft = Math.min(94, Math.max(6, Math.round(((bmi - 15) / (34 - 15)) * 100)));
  const hasAnyWeekData = weekData.some((d) => d.kcal > 0);
  const targetWeight = goalWeightKg || activeWeight;
  const weightDiff = Math.abs(activeWeight - targetWeight).toFixed(1);

  const dateLabel = (() => {
    if (dayOffset === 0) {
      const d = new Date();
      return `Today · ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
    }
    if (dayOffset === -1) return 'Yesterday';
    const d = new Date(`${activeDateKey}T00:00:00`);
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  })();

  const slotColor = (meal: CalTrackFoodItem['meal']) => {
    if (meal === 'Breakfast') return '#38BDF8';
    if (meal === 'Lunch') return '#10B981';
    if (meal === 'Dinner') return '#F59E0B';
    return '#A855F7';
  };

  return (
    <div className="space-y-4 pb-6 lg:pb-24">
      {/* Quiet Date & Goal Pill Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDayOffset((d) => Math.max(-14, d - 1))}
            aria-label="Previous day"
            className="orbit-tap w-8 h-8 rounded-full bg-orbit-card border border-white/8 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="orbit-tap px-3 py-1.5 rounded-full bg-orbit-card border border-white/8 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>{dateLabel}</span>
          </button>
          <button
            type="button"
            disabled={dayOffset >= 0}
            onClick={() => setDayOffset((d) => Math.min(0, d + 1))}
            aria-label="Next day"
            className="orbit-tap w-8 h-8 rounded-full bg-orbit-card border border-white/8 text-slate-300 hover:text-white disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCalSheet({ kind: 'goals' })}
            className="orbit-tap px-2.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold text-[11px] cursor-pointer"
          >
            {goalSpec.mode.short}
          </button>
          <button
            type="button"
            onClick={() => setCalSheet({ kind: 'reminders' })}
            aria-label="Diet interval reminders"
            title="Interval Reminders"
            className="orbit-tap w-8 h-8 rounded-full bg-orbit-card border border-white/8 text-amber-400 flex items-center justify-center cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCalSheet({ kind: 'summary' })}
            className="orbit-tap px-3 py-1.5 rounded-full bg-orbit-card border border-white/8 text-xs font-semibold text-cyan-400 cursor-pointer"
          >
            Report
          </button>
        </div>
      </div>

      {/* 12-Col Sculpted Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT 7 Cols: Energy Gauge + Quick Re-Log + Meals Timeline */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          {/* Sculpted Hero Card */}
          <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 sm:p-5 space-y-4 orbit-stagger-1">
            {/* Semicircular Energy Arc Gauge */}
            <div className="flex flex-col items-center text-center pt-1">
              <div className="relative w-52 h-28 flex items-end justify-center overflow-hidden">
                <svg viewBox="0 0 200 108" className="w-52 h-28">
                  <path
                    d="M 18 98 A 82 82 0 0 1 182 98"
                    fill="none"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 18 98 A 82 82 0 0 1 182 98"
                    fill="none"
                    stroke={rem < 0 ? '#FB7185' : '#10B981'}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ARC_LEN}
                    strokeDashoffset={arcOffset}
                    className="orbit-arc-smooth"
                  />
                </svg>
                <div className="absolute bottom-1 flex flex-col items-center">
                  <div className="text-3xl font-extrabold font-mono-num text-white tracking-tight leading-none">
                    {Math.abs(rem).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {rem >= 0 ? 'kcal remaining' : 'kcal over target'}
                  </div>
                </div>
              </div>

              {/* Hairline-Separated Triad (Target · Food · Exercise) */}
              <div className="grid grid-cols-3 divide-x divide-white/10 w-full max-w-sm pt-3 mt-1">
                <div>
                  <div className="font-bold font-mono-num text-sm text-white">
                    {goalSpec.targetKcal.toLocaleString()}
                  </div>
                  <div className="text-[10.5px] text-slate-400">Target</div>
                </div>
                <div>
                  <div className="font-bold font-mono-num text-sm text-cyan-400">
                    {dayTotals.kcal.toLocaleString()}
                  </div>
                  <div className="text-[10.5px] text-slate-400">Food</div>
                </div>
                <div>
                  <div className="font-bold font-mono-num text-sm text-amber-400">
                    +{dayTotals.burnedKcal}
                  </div>
                  <div className="text-[10.5px] text-slate-400">Exercise</div>
                </div>
              </div>
            </div>

            {/* 4 Crisp Macro Progress Bars */}
            <div className="pt-4 border-t border-white/8 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {(
                [
                  ['Protein', dayTotals.proteinG, goalSpec.proteinTargetG, '#10B981'],
                  ['Carbs', dayTotals.carbsG, goalSpec.carbsTargetG, '#38BDF8'],
                  ['Fat', dayTotals.fatG, goalSpec.fatTargetG, '#F59E0B'],
                  ['Fiber', dayTotals.fiberG, goalSpec.fiberTargetG, '#818CF8'],
                ] as const
              ).map(([label, cur, max, color]) => {
                const w = Math.min(100, Math.round((cur / Math.max(1, max)) * 100));
                const left = Math.max(0, max - cur);
                return (
                  <div key={label} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs gap-1">
                      <span className="font-semibold text-white">{label}</span>
                      <span className="font-mono-num text-[10.5px] text-slate-400">
                        {cur}/{max}g
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-500/20 overflow-hidden">
                      <div
                        className="h-full rounded-full orbit-bar-fill"
                        style={{ width: `${w}%`, backgroundColor: color }}
                      />
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-500">{left}g left</div>
                  </div>
                );
              })}
            </div>

            {/* Tactile 8+ Cup Hydration Strip */}
            <div className="pt-3.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2.5">
              <div className="space-y-1.5 flex-1 min-w-[200px]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white inline-flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-cyan-400" />
                    Water {currentL} / {targetL} L
                  </span>
                  <span className="text-[10.5px] text-slate-400">Tap cup (250 ml)</span>
                </div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: cupCount }, (_, idx) => {
                    const filled = idx < dayTotals.waterCups;
                    const bursting = waterBurstCup === idx + 1;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void setWaterCups(idx + 1)}
                        aria-label={`Water cup ${idx + 1}`}
                        title={`${(idx + 1) * 250} ml`}
                        className={`orbit-tap flex-1 h-6 rounded-lg cursor-pointer transition-colors duration-200 border ${
                          filled
                            ? 'bg-cyan-400 border-cyan-500/60'
                            : 'bg-slate-500/12 border-white/15 hover:bg-slate-500/25'
                        } ${bursting ? 'orbit-cup-pop' : ''}`}
                      />
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCalSheet({ kind: 'micros' })}
                className="orbit-tap px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-cyan-400 cursor-pointer shrink-0"
              >
                Micros
              </button>
            </div>

            {/* Mobile/Tablet Primary Actions (inline — zero peeking gap above bottom nav) */}
            <div className="lg:hidden pt-3 border-t border-white/8 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalSheet({ kind: 'scan' })}
                className="orbit-tap flex-1 py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 shadow cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Scan / Snap Meal Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setCalSheet({ kind: 'add_food' })}
                className="orbit-tap py-3 px-3.5 rounded-2xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Log Food</span>
              </button>
            </div>
          </div>

          {/* Quick Re-Log Saved Meals Snap Strip */}
          <div className="space-y-2 orbit-stagger-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick Re-Log
              </span>
              <button
                type="button"
                onClick={() => setCalSheet({ kind: 'add_food', initialTab: 'reuse' })}
                className="text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
              >
                Reuse History
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {reusableLibrary.slice(0, 6).map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() =>
                    void logFoodItem({
                      meal: sf.meal,
                      name: sf.name,
                      qty: sf.lastQty || 1,
                      unitLabel: sf.unitLabel,
                      ingredientsText: sf.ingredientsText,
                      kcal: sf.kcal,
                      proteinG: sf.proteinG,
                      carbsG: sf.carbsG,
                      fatG: sf.fatG,
                      fiberG: sf.fiberG,
                      sugarG: sf.sugarG,
                      sodiumMg: sf.sodiumMg,
                      photoDataUrl: sf.photoDataUrl,
                      source: 'saved',
                    })
                  }
                  className="orbit-tap orbit-card-lift p-3 rounded-2xl bg-orbit-card border border-white/10 text-left space-y-1 cursor-pointer min-w-0"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {sf.photoDataUrl && (
                      <img
                        src={sf.photoDataUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="w-4 h-4 rounded object-cover shrink-0"
                      />
                    )}
                    <span className="font-semibold text-xs text-white truncate flex-1">{sf.name}</span>
                    {sf.timesLogged > 0 && (
                      <span className="text-[11px] font-mono-num text-cyan-400 shrink-0">{sf.timesLogged}×</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400">
                    <span>{sf.kcal} kcal</span>
                    <span className="text-emerald-400 font-bold">{sf.proteinG}g P</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Meals Timeline Sections */}
          <div className="space-y-3 orbit-stagger-3">
            {MEAL_SLOTS.map((slot) => {
              const items = dayTotals.items.filter((x) => x.meal === slot);
              const sCal = items.reduce((a, b) => a + Math.round(b.kcal * (b.qty || 1)), 0);
              const sP = items.reduce((a, b) => a + Math.round(b.proteinG * (b.qty || 1)), 0);
              return (
                <div
                  key={slot}
                  className="rounded-2xl bg-orbit-card border border-white/10 overflow-hidden"
                >
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="font-bold text-sm text-white">{slot}</span>
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {sCal} kcal · {sP}g P
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCalSheet({ kind: 'add_food', defaultSlot: slot })}
                      title={`Add to ${slot}`}
                      aria-label={`Add to ${slot}`}
                      className="orbit-tap w-8 h-8 rounded-full bg-orbit-bg border border-white/8 text-emerald-400 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {items.length > 0 && (
                    <div className="divide-y divide-white/8 border-t border-white/8 px-4">
                      {items.map((it) => {
                        const qty = it.qty || 1;
                        return (
                          <div key={it.id} className="py-3 space-y-2">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                {it.photoDataUrl ? (
                                  <img
                                    src={it.photoDataUrl}
                                    alt={it.name}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/10"
                                  />
                                ) : (
                                  <div
                                    className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-bold text-xs bg-orbit-bg border border-white/8"
                                    style={{ color: slotColor(it.meal) }}
                                  >
                                    {it.meal.slice(0, 1)}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs text-white truncate">
                                    {it.name}{' '}
                                    {qty !== 1 && (
                                      <span className="font-mono-num text-cyan-400">({qty}×)</span>
                                    )}
                                  </div>
                                  <div className="font-mono-num text-[10.5px] text-slate-400 mt-0.5">
                                    {Math.round(it.kcal * qty)} kcal · {Math.round(it.proteinG * qty)}P ·{' '}
                                    {Math.round(it.carbsG * qty)}C · {Math.round((it.fiberG || 0) * qty)}g Fib
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setEditingQtyId(editingQtyId === it.id ? null : it.id)}
                                  title="Quick scale quantity"
                                  aria-label={`Quick scale ${it.name}`}
                                  className="orbit-tap px-2 h-7 rounded-full bg-orbit-bg border border-white/10 text-[10px] font-mono-num font-bold text-cyan-400 hover:border-cyan-500/40 flex items-center justify-center cursor-pointer"
                                >
                                  {qty}×
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCalSheet({ kind: 'edit_food', item: it })}
                                  title="Edit recipe, ingredients & AI calibrate"
                                  aria-label={`Edit meal ${it.name}`}
                                  className="orbit-tap w-7 h-7 rounded-full bg-orbit-bg border border-white/10 text-slate-400 hover:text-emerald-400 flex items-center justify-center cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteFoodItem(it.id)}
                                  title="Remove item"
                                  aria-label={`Remove ${it.name}`}
                                  className="orbit-tap w-7 h-7 rounded-full bg-orbit-bg border border-white/8 text-rose-400 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {editingQtyId === it.id && (
                              <div className="flex flex-wrap items-center gap-1.5 pl-12 orbit-enter-card">
                                <span className="text-[10px] text-slate-400 mr-0.5">Qty:</span>
                                {[0.5, 1, 1.5, 2, 3].map((v) => (
                                  <button
                                    key={v}
                                    type="button"
                                    onClick={() => {
                                      void updateFoodQty(it.id, v);
                                      setEditingQtyId(null);
                                    }}
                                    className={`orbit-tap px-2 py-1 rounded-lg font-mono-num text-[10.5px] font-bold border cursor-pointer ${
                                      qty === v
                                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                        : 'bg-orbit-bg border-white/10 text-slate-300'
                                    }`}
                                  >
                                    {v}×
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingQtyId(null);
                                    setCalSheet({ kind: 'edit_food', item: it });
                                  }}
                                  className="orbit-tap ml-auto px-2 py-1 rounded-lg bg-indigo-500/18 border border-indigo-500/40 text-indigo-300 font-bold text-[10px] cursor-pointer"
                                >
                                  AI Re-check
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT 5 Cols: 7-Day Balance + Sliding BMI + Interval Reminders */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          {/* 7-Day Intake vs Target Chart */}
          <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 sm:p-5 space-y-3 orbit-stagger-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">7-Day Intake vs Target</div>
                <div className="text-[11px] font-semibold text-emerald-400 mt-0.5 truncate">
                  {selDay.label} · {selDay.kcal.toLocaleString()} kcal · {selDay.proteinG}g P
                </div>
              </div>
              <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                Avg {avgKcal.toLocaleString()}
              </span>
            </div>

            <div className="relative h-32 pt-4 flex items-end justify-between gap-2">
              <div
                className="absolute left-0 right-0 border-t border-dashed border-slate-400/50 pointer-events-none flex justify-end"
                style={{ bottom: `calc(${targetLinePct * 0.72}% + 22px)` }}
              >
                <span className="-mt-4 px-1 text-[11px] font-mono-num text-slate-500">
                  Target {goalSpec.targetKcal.toLocaleString()}
                </span>
              </div>
              {!hasAnyWeekData && (
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[11px] text-slate-500 pointer-events-none">
                  Log meals to build your 7-day trend
                </div>
              )}
              <div className="absolute left-0 right-0 bottom-[21px] border-b border-white/10 pointer-events-none" />
              {weekData.map((d, idx) => {
                const h = d.kcal > 0 ? Math.min(100, Math.max(10, Math.round((d.kcal / maxChartVal) * 100))) : 3;
                const sel = idx === selectedChartIdx;
                return (
                  <button
                    key={d.dateKey}
                    type="button"
                    onClick={() => setSelectedChartIdx(idx)}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer"
                  >
                    <div
                      className={`w-full max-w-[26px] rounded-t-md transition-[height,background-color] duration-300 ${
                        sel
                          ? d.kcal > 0
                            ? 'bg-emerald-400'
                            : 'bg-emerald-500/45'
                          : 'bg-slate-500/25 hover:bg-slate-500/40'
                      }`}
                      style={{ height: `${h * 0.72}%` }}
                    />
                    <span
                      className={`text-[11px] font-mono-num ${
                        sel ? 'font-bold text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {d.short}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weight Goal & Live Sliding BMI Pin */}
          <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 sm:p-5 space-y-3 orbit-stagger-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">BMI &amp; Weight Goal</span>
              <button
                type="button"
                onClick={() => setCalSheet({ kind: 'bmi' })}
                title="Edit height, weight & goal"
                aria-label="Edit BMI"
                className="orbit-tap w-8 h-8 rounded-full bg-orbit-bg border border-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="font-mono-num text-sm font-bold text-white">
                {activeWeight} kg{' '}
                {goalWeightKg && (
                  <span className="text-slate-400 font-normal">→ {goalWeightKg} kg</span>
                )}
              </div>
              <span className={`px-2 py-0.5 rounded-full border font-mono-num font-bold text-[11px] ${bmiMeta.cls}`}>
                BMI {bmi} · {bmiMeta.label}
              </span>
            </div>
            <div className="relative pt-1.5 pb-1">
              <div className="grid grid-cols-4 h-1.5 rounded-full overflow-hidden gap-0.5">
                <div className="bg-sky-400" />
                <div className="bg-emerald-400" />
                <div className="bg-amber-400" />
                <div className="bg-rose-400" />
              </div>
              <div
                className="absolute top-0.5 w-3 h-3 rounded-full bg-white border-2 border-orbit-card shadow transition-[left] duration-300"
                style={{ left: `calc(${pinLeft}% - 6px)` }}
              />
            </div>
            <div className="text-[11px] font-mono-num text-slate-400">
              {goalWeightKg
                ? `${weightDiff} kg remaining · ${goalSpec.mode.short}`
                : 'Tap edit to set height & target weight'}
            </div>
          </div>

          {/* Interval Reminders Compact Card */}
          <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 sm:p-5 space-y-2.5 orbit-stagger-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">Interval Reminders</span>
              <button
                type="button"
                onClick={() => setCalSheet({ kind: 'reminders' })}
                title="Configure intervals & alert tones"
                aria-label="Edit reminders"
                className="orbit-tap w-7 h-7 rounded-full bg-orbit-bg border border-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
            <div className="divide-y divide-white/8">
              {(settings.reminders || []).slice(0, 3).map((r, idx) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{r.title}</div>
                    <div className="text-[10.5px] text-slate-400">
                      {r.mode === 'interval' ? `Every ${r.everyMin}m` : `Daily at ${r.time}`} · {r.tone}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={r.enabled}
                    aria-label={`Toggle ${r.title}`}
                    onClick={() => {
                      const next = (settings.reminders || []).map((x, i) =>
                        i === idx
                          ? { ...x, enabled: !x.enabled, lastTriggeredAt: new Date().toISOString() }
                          : x
                      );
                      void updateReminders(next);
                    }}
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 ${
                      r.enabled ? 'bg-emerald-500' : 'bg-slate-500/45'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow orbit-toggle-thumb ${
                        r.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Floating Action Pill (no awkward full-width white strip!) */}
      <div className="hidden lg:flex justify-center pt-2">
        <div className="inline-flex items-center gap-2 p-2 rounded-2xl bg-orbit-card border border-white/10 shadow-[0_14px_40px_rgba(0,0,0,0.18)] w-full max-w-xl">
          <button
            type="button"
            onClick={() => setCalSheet({ kind: 'scan' })}
            className="orbit-tap flex-1 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Scan / Snap Meal Photo</span>
          </button>
          <button
            type="button"
            onClick={() => setCalSheet({ kind: 'add_food' })}
            className="orbit-tap py-3 px-4 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>Log Food</span>
          </button>
        </div>
      </div>

      <CalTrackSheets ct={ct} />
    </div>
  );
};
