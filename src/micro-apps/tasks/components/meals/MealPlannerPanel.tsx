import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ShoppingCart,
} from 'lucide-react';
import { formatMoney, getActiveCurrency } from '../../../../core/currency';
import { orbitPrompt } from '../../../../shell/ConfirmDialog';
import type {
  GroceryPantryItem,
  MealPlanEntry,
  MealPlanTemplate,
  MealSlotKey,
  RecipeItem,
} from '../../types';
import { computePantryMatch, consolidateWeekMissing } from './ingredientAliases';
import {
  addDaysIso,
  DietMark,
  getWeekDates,
  MEAL_SLOT_KEYS,
  MealLogo,
  needsAdvancePrep,
  shortDayLabel,
  SLOT_LABEL,
  startOfWeekMonIso,
  todayIsoKey,
  totalMins,
} from './mealMeta';

interface MealPlannerPanelProps {
  recipes: RecipeItem[];
  mealPlanEntries: MealPlanEntry[];
  mealPlanTemplates: MealPlanTemplate[];
  groceryItems: GroceryPantryItem[];
  isMobile: boolean;
  onSaveEntries: (next: MealPlanEntry[]) => void;
  onSaveTemplates: (next: MealPlanTemplate[]) => void;
  onEditSlot: (date: string, slot: MealSlotKey, existing?: MealPlanEntry) => void;
  onOpenDiff: (weekEntries: MealPlanEntry[]) => void;
  onSchedulePrepReminder: (date: string, title: string) => void;
  onNotify: (msg: string) => void;
}

export const MealPlannerPanel: React.FC<MealPlannerPanelProps> = ({
  recipes,
  mealPlanEntries,
  mealPlanTemplates,
  groceryItems,
  isMobile,
  onSaveEntries,
  onSaveTemplates,
  onEditSlot,
  onOpenDiff,
  onSchedulePrepReminder,
  onNotify,
}) => {
  const today = todayIsoKey();
  const [view, setView] = useState<'week' | 'month'>('week');
  const [weekStart, setWeekStart] = useState(() => startOfWeekMonIso(today));
  const [activeDay, setActiveDay] = useState(today);
  const [monthCursor, setMonthCursor] = useState(() => today.slice(0, 7));

  const recipeById = useMemo(
    () => new Map(recipes.filter((r) => !r.deletedAt).map((r) => [r.id, r])),
    [recipes]
  );

  const entryMap = useMemo(() => {
    const map = new Map<string, MealPlanEntry>();
    for (const e of mealPlanEntries) {
      if (!e.deletedAt) map.set(`${e.date}::${e.slot}`, e);
    }
    return map;
  }, [mealPlanEntries]);

  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const weekEntries = useMemo(() => {
    const out: MealPlanEntry[] = [];
    for (const d of weekDates) {
      for (const s of MEAL_SLOT_KEYS) {
        const hit = entryMap.get(`${d}::${s}`);
        if (hit) out.push(hit);
      }
    }
    return out;
  }, [weekDates, entryMap]);

  const weekDiff = useMemo(
    () => consolidateWeekMissing(weekEntries, recipes, groceryItems),
    [weekEntries, recipes, groceryItems]
  );

  const metrics = useMemo(() => {
    let totalMeals = 0;
    let homeCooked = 0;
    let leftovers = 0;
    let eatOut = 0;
    let cookedDone = 0;
    let totalCookMins = 0;
    const dietCounts = { veg: 0, vegan: 0, egg: 0, 'non-veg': 0 };
    const dayStats = new Map<string, { mins: number; diets: Set<RecipeItem['diet']>; prepDish?: string }>();

    for (const d of weekDates) {
      const ds = { mins: 0, diets: new Set<RecipeItem['diet']>(), prepDish: undefined as string | undefined };
      for (const s of MEAL_SLOT_KEYS) {
        const e = entryMap.get(`${d}::${s}`);
        if (!e) continue;
        totalMeals++;
        if (e.cooked) cookedDone++;
        if (e.kind === 'eat_out') eatOut++;
        else if (e.kind === 'leftover') {
          leftovers++;
          const r = e.recipeId ? recipeById.get(e.recipeId) : undefined;
          if (r) ds.diets.add(r.diet);
        } else if (e.kind === 'recipe' && e.recipeId) {
          homeCooked++;
          const r = recipeById.get(e.recipeId);
          if (r) {
            const tm = totalMins(r);
            ds.mins += tm;
            totalCookMins += tm;
            dietCounts[r.diet] = (dietCounts[r.diet] || 0) + 1;
            ds.diets.add(r.diet);
            if (!ds.prepDish && needsAdvancePrep(r)) ds.prepDish = r.name;
          }
        }
      }
      dayStats.set(d, ds);
    }
    return {
      totalMeals,
      homeCooked,
      leftovers,
      eatOut,
      cookedDone,
      totalCookMins,
      dietCounts,
      dayStats,
      cookedPct: totalMeals > 0 ? Math.round((cookedDone / totalMeals) * 100) : 0,
    };
  }, [weekDates, entryMap, recipeById]);

  const toggleCooked = (entry: MealPlanEntry) => {
    const now = new Date().toISOString();
    const next = mealPlanEntries.map((x) =>
      x.id === entry.id || (x.date === entry.date && x.slot === entry.slot)
        ? { ...x, cooked: !x.cooked, updatedAt: now }
        : x
    );
    onSaveEntries(next);
  };

  const handleCopyLastWeek = () => {
    const prevStart = addDaysIso(weekStart, -7);
    const now = new Date().toISOString();
    const additions: MealPlanEntry[] = [];
    for (let i = 0; i < 7; i++) {
      const srcDate = addDaysIso(prevStart, i);
      const dstDate = weekDates[i];
      for (const s of MEAL_SLOT_KEYS) {
        const src = entryMap.get(`${srcDate}::${s}`);
        if (!src || entryMap.has(`${dstDate}::${s}`)) continue;
        additions.push({
          ...src,
          id: `mp_${dstDate}_${s}`,
          date: dstDate,
          cooked: false,
          updatedAt: now,
        });
      }
    }
    if (additions.length === 0) {
      onNotify('No empty slots to copy from last week.');
      return;
    }
    onSaveEntries([...mealPlanEntries, ...additions]);
    onNotify(`Copied ${additions.length} meal(s) from last week!`);
  };

  const handleSaveTemplate = async () => {
    if (weekEntries.length === 0) {
      onNotify('Plan at least one meal first.');
      return;
    }
    const name = await orbitPrompt({
      title: 'Save Meal Template',
      message: 'Name this weekly meal template:',
      defaultValue: 'Regular Work Week',
      confirmLabel: 'Save Template',
    });
    if (!name?.trim()) return;
    const tpl: MealPlanTemplate = {
      id: `mtpl_${Date.now().toString(36)}`,
      name: name.trim(),
      slots: weekEntries.map((e) => ({
        dayOffset: Math.max(0, weekDates.indexOf(e.date)),
        slot: e.slot,
        kind: e.kind,
        recipeId: e.recipeId,
        servings: e.servings,
        note: e.note,
      })),
      updatedAt: new Date().toISOString(),
    };
    onSaveTemplates([tpl, ...mealPlanTemplates]);
    onNotify(`Saved template "${tpl.name}"`);
  };

  const applyTemplate = (tplId: string) => {
    const tpl = mealPlanTemplates.find((t) => t.id === tplId);
    if (!tpl) return;
    const now = new Date().toISOString();
    const byKey = new Map(mealPlanEntries.map((e) => [`${e.date}::${e.slot}`, e]));
    for (const s of tpl.slots) {
      const dstDate = weekDates[Math.min(6, Math.max(0, s.dayOffset))];
      byKey.set(`${dstDate}::${s.slot}`, {
        id: `mp_${dstDate}_${s.slot}`,
        date: dstDate,
        slot: s.slot,
        kind: s.kind,
        recipeId: s.recipeId,
        servings: s.servings,
        note: s.note,
        cooked: false,
        updatedAt: now,
      });
    }
    onSaveEntries(Array.from(byKey.values()));
    onNotify(`Applied template "${tpl.name}"`);
  };

  const renderSlotSummary = (e?: MealPlanEntry) => {
    if (!e) return { label: '+ Add meal', sub: '', diet: undefined as RecipeItem['diet'] | undefined, muted: true };
    if (e.kind === 'eat_out') return { label: e.note || 'Eat Out', sub: 'Dining / Skip', diet: undefined, muted: false };
    if (e.kind === 'note') return { label: e.note || 'Quick note', sub: 'Note', diet: undefined, muted: false };
    const r = e.recipeId ? recipeById.get(e.recipeId) : undefined;
    if (!r) return { label: 'Deleted — tap to replace', sub: e.note || '', diet: undefined, muted: false };
    if (e.kind === 'leftover') {
      return { label: e.note || `Leftover ${r.name}`, sub: `${e.servings || r.servings}s · Leftover`, diet: r.diet, muted: false };
    }
    return { label: r.name, sub: `${e.servings || r.servings}s · ${totalMins(r)}m`, diet: r.diet, muted: false };
  };

  // Month Calendar grid
  const monthCells = useMemo(() => {
    const [y, m] = monthCursor.split('-').map(Number);
    const first = new Date(y, (m || 1) - 1, 1);
    const daysInMonth = new Date(y, m || 1, 0).getDate();
    const leadBlanks = (first.getDay() + 6) % 7;
    const cells: Array<{ blank?: boolean; date?: string; dayNum?: number }> = Array.from(
      { length: leadBlanks },
      () => ({ blank: true })
    );
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        dayNum: d,
      });
    }
    return cells;
  }, [monthCursor]);

  const weekLabel = `${shortDayLabel(weekDates[0]).monthShort} ${shortDayLabel(weekDates[0]).dateNum} – ${
    shortDayLabel(weekDates[6]).monthShort
  } ${shortDayLabel(weekDates[6]).dateNum}`;
  const monthTitle = (() => {
    const [y, m] = monthCursor.split('-').map(Number);
    return new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  })();

  const shiftMonth = (delta: number) => {
    const [y, m] = monthCursor.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1 + delta, 1);
    setMonthCursor(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  };

  const hrs = (metrics.totalCookMins / 60).toFixed(1);

  return (
    <div className="space-y-3.5 text-xs">
      {/* Header + Summary Metrics Strip */}
      <div className="p-3.5 rounded-2xl bg-orbit-card border border-white/8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => (view === 'week' ? setWeekStart(addDaysIso(weekStart, -7)) : shiftMonth(-1))}
              className="p-1.5 rounded-lg bg-orbit-bg border border-white/8 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <div className="px-1.5 font-bold text-white text-sm">
              {view === 'week' ? weekLabel : monthTitle}
            </div>
            <button
              type="button"
              onClick={() => (view === 'week' ? setWeekStart(addDaysIso(weekStart, 7)) : shiftMonth(1))}
              className="p-1.5 rounded-lg bg-orbit-bg border border-white/8 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Next period"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setWeekStart(startOfWeekMonIso(today));
                setActiveDay(today);
                setMonthCursor(today.slice(0, 7));
              }}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 cursor-pointer"
            >
              Today
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center p-0.5 rounded-lg bg-orbit-bg border border-white/8 font-semibold">
              <button
                type="button"
                onClick={() => setView('week')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  view === 'week' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                }`}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setView('month')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  view === 'month' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                }`}
              >
                Month
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenDiff(weekEntries)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Missing ({weekDiff.missing.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-white/6 font-mono-num">
          <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/6">
            <span className="font-sans text-[10.5px] text-slate-400 block">Cooked Progress</span>
            <strong className="text-white text-sm">
              {metrics.cookedDone}/{metrics.totalMeals} ({metrics.cookedPct}%)
            </strong>
            <div className="h-1 rounded-full bg-white/10 mt-1 overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${metrics.cookedPct}%` }} />
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/6">
            <span className="font-sans text-[10.5px] text-slate-400 block">Kitchen Time</span>
            <strong className="text-white text-sm">~{hrs} hrs/wk</strong>
            <span className="block text-[10px] text-slate-500 font-sans">
              {metrics.homeCooked} cooked · {metrics.leftovers} leftover · {metrics.eatOut} out
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/6">
            <span className="font-sans text-[10.5px] text-slate-400 block">Diet Balance</span>
            <div className="flex flex-wrap items-center gap-2.5 mt-1 font-sans text-slate-200 font-semibold">
              <span className="inline-flex items-center gap-1">
                <DietMark diet="veg" /> {metrics.dietCounts.veg + metrics.dietCounts.vegan}
              </span>
              <span className="inline-flex items-center gap-1">
                <DietMark diet="egg" /> {metrics.dietCounts.egg}
              </span>
              <span className="inline-flex items-center gap-1">
                <DietMark diet="non-veg" /> {metrics.dietCounts['non-veg']}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenDiff(weekEntries)}
            className="text-left p-2.5 rounded-xl bg-orbit-bg border border-white/6 hover:border-emerald-500/40 cursor-pointer"
          >
            <span className="font-sans text-[10.5px] text-slate-400 block">Pantry &amp; Cost</span>
            <strong className="text-amber-300 text-sm">{weekDiff.missing.length} to buy</strong>
            <span className="block text-[10px] text-emerald-400 font-sans">
              {weekDiff.inPantry.length} stocked
              {weekDiff.estTotalCost > 0
                ? ` · ~${formatMoney(weekDiff.estTotalCost, getActiveCurrency(), { decimals: 0 })}`
                : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Month View */}
      {view === 'month' ? (
        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-semibold text-slate-500">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{isMobile ? d[0] : d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell, idx) => {
              if (cell.blank || !cell.date) {
                return <div key={`b_${idx}`} className="rounded-xl bg-orbit-bg/30 min-h-[52px] sm:min-h-[68px]" />;
              }
              const dayMeals = MEAL_SLOT_KEYS.map((s) => entryMap.get(`${cell.date}::${s}`)).filter(
                (x): x is MealPlanEntry => Boolean(x)
              );
              const cookedCount = dayMeals.filter((x) => x.cooked).length;
              const missingAny = dayMeals.some((x) => {
                if (x.kind !== 'recipe' || !x.recipeId) return false;
                const r = recipeById.get(x.recipeId);
                return r ? !computePantryMatch(r, groceryItems).allReady : false;
              });
              const isToday = cell.date === today;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => {
                    setActiveDay(cell.date!);
                    setWeekStart(startOfWeekMonIso(cell.date!));
                    setView('week');
                  }}
                  className={`text-left p-1.5 sm:p-2 rounded-xl border min-h-[52px] sm:min-h-[68px] flex flex-col justify-between cursor-pointer transition ${
                    isToday
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-white/6 bg-orbit-card hover:border-white/20'
                  }`}
                >
                  <span className={`font-mono-num text-[11px] font-semibold ${isToday ? 'text-emerald-400' : 'text-slate-300'}`}>
                    {cell.dayNum}
                  </span>
                  {dayMeals.length > 0 && (
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1 flex-wrap">
                        {dayMeals.slice(0, 4).map((m, mi) => (
                          <span
                            key={m.id}
                            className={`w-1.5 h-1.5 rounded-full ${
                              mi < cookedCount
                                ? 'bg-emerald-400'
                                : missingAny
                                ? 'bg-amber-400'
                                : 'bg-indigo-400'
                            }`}
                          />
                        ))}
                      </div>
                      {!isMobile && (
                        <span className="text-[10px] text-slate-400 font-mono-num">
                          {dayMeals.length} meal{dayMeals.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-slate-400 pt-1">
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Cooked</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Missing pantry</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-400" /> Ready</span>
          </div>
        </div>
      ) : isMobile ? (
        /* Mobile Week View: Day strip + stacked meal cards */
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {weekDates.map((d) => {
              const meta = shortDayLabel(d);
              const ds = metrics.dayStats.get(d);
              const active = d === activeDay;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setActiveDay(d)}
                  className={`px-3 py-1.5 rounded-xl border shrink-0 flex flex-col items-center cursor-pointer transition ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                      : 'bg-orbit-card border-white/8 text-slate-400'
                  }`}
                >
                  <span className="text-[11px] font-semibold">
                    {meta.day} <span className="font-mono-num">{meta.dateNum}</span>
                  </span>
                  <span className="text-[10px] font-mono-num opacity-75">{ds?.mins || 0}m</span>
                </button>
              );
            })}
          </div>

          {metrics.dayStats.get(activeDay)?.prepDish && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 flex items-center justify-between gap-2 text-[11px]">
              <span className="truncate">
                Prep evening before: <strong>{metrics.dayStats.get(activeDay)?.prepDish}</strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  onSchedulePrepReminder(
                    addDaysIso(activeDay, -1),
                    `Prep for ${metrics.dayStats.get(activeDay)?.prepDish}`
                  )
                }
                className="font-bold underline shrink-0 cursor-pointer"
              >
                + Remind
              </button>
            </div>
          )}

          <div className="space-y-2">
            {MEAL_SLOT_KEYS.map((slot) => {
              const entry = entryMap.get(`${activeDay}::${slot}`);
              const info = renderSlotSummary(entry);
              return (
                <div
                  key={slot}
                  className={`p-3 rounded-2xl bg-orbit-card border flex items-center justify-between gap-2.5 ${
                    entry?.cooked ? 'border-emerald-500/35' : 'border-white/8'
                  }`}
                >
                  {entry && (
                    <button
                      type="button"
                      onClick={() => toggleCooked(entry)}
                      className={`w-7 h-7 rounded-lg border shrink-0 flex items-center justify-center cursor-pointer ${
                        entry.cooked
                          ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                          : 'border-white/15 bg-orbit-bg text-transparent'
                      }`}
                      title="Mark cooked"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditSlot(activeDay, slot, entry)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                      <MealLogo meal={slot} className="w-3.5 h-3.5" />
                      <span>{SLOT_LABEL[slot]}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {info.diet && <DietMark diet={info.diet} />}
                      <span
                        className={`text-sm font-bold truncate ${
                          entry?.cooked
                            ? 'line-through text-slate-400'
                            : info.muted
                            ? 'text-slate-500 font-medium'
                            : 'text-white'
                        }`}
                      >
                        {info.label}
                      </span>
                    </div>
                    {info.sub && <div className="text-[11px] text-slate-400">{info.sub}</div>}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditSlot(activeDay, slot, entry)}
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-200 shrink-0 cursor-pointer"
                  >
                    {info.muted ? '+' : 'Edit'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Desktop 7-Day Grid */
        <div className="grid grid-cols-7 gap-2">
          {weekDates.map((d) => {
            const meta = shortDayLabel(d);
            const ds = metrics.dayStats.get(d);
            const isToday = d === today;
            return (
              <div
                key={d}
                className={`p-2.5 rounded-2xl bg-orbit-card border space-y-2 min-w-0 ${
                  isToday ? 'border-emerald-500/45' : 'border-white/8'
                }`}
              >
                <div className="pb-1.5 border-b border-white/6 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">
                      {meta.day} <span className="font-mono-num text-slate-400 font-medium">{meta.dateNum}</span>
                    </span>
                    <span className="font-mono-num text-[10.5px] text-slate-400">{ds?.mins || 0}m</span>
                  </div>
                  <div className="flex items-center justify-between min-h-[16px]">
                    <span className="inline-flex items-center gap-1">
                      {Array.from(ds?.diets || []).map((dt) => (
                        <DietMark key={dt} diet={dt} />
                      ))}
                    </span>
                    {ds?.prepDish && (
                      <button
                        type="button"
                        onClick={() => onSchedulePrepReminder(addDaysIso(d, -1), `Prep for ${ds.prepDish}`)}
                        title={`Add evening-before reminder (${addDaysIso(d, -1)}) for ${ds.prepDish}`}
                        className="text-[10px] font-bold text-amber-300 hover:underline cursor-pointer"
                      >
                        Prep!
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {MEAL_SLOT_KEYS.map((slot) => {
                    const entry = entryMap.get(`${d}::${slot}`);
                    const info = renderSlotSummary(entry);
                    return (
                      <div
                        key={slot}
                        className={`p-2 rounded-xl border transition ${
                          entry?.cooked
                            ? 'border-emerald-500/35 bg-emerald-500/5'
                            : info.muted
                            ? 'border-dashed border-white/10 hover:bg-white/[0.02]'
                            : 'border-white/6 bg-orbit-bg hover:border-emerald-500/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MealLogo meal={slot} className="w-3 h-3" />
                            {info.diet && <DietMark diet={info.diet} />}
                          </span>
                          <div className="flex items-center gap-1">
                            {entry && (
                              <button
                                type="button"
                                onClick={() => toggleCooked(entry)}
                                className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                                  entry.cooked
                                    ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                                    : 'border-white/20 text-transparent'
                                }`}
                                title="Mark cooked"
                              >
                                <Check className="w-2.5 h-2.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditSlot(d, slot, entry)}
                              className="text-indigo-300 font-semibold hover:underline cursor-pointer"
                            >
                              {info.muted ? '+' : 'Edit'}
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditSlot(d, slot, entry)}
                          className="w-full text-left mt-1 cursor-pointer"
                        >
                          <div
                            className={`text-[11px] leading-snug ${
                              entry?.cooked
                                ? 'line-through text-slate-400'
                                : info.muted
                                ? 'text-slate-500'
                                : 'font-semibold text-white'
                            }`}
                          >
                            {info.label}
                          </div>
                          {info.sub && <div className="text-[10px] text-slate-500 truncate">{info.sub}</div>}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Templates & Quick Copy Bar */}
      <div className="p-3 rounded-2xl bg-orbit-card border border-white/8 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyLastWeek}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
          >
            <Copy className="w-3 h-3" /> Copy Last Week
          </button>
          <button
            type="button"
            onClick={handleSaveTemplate}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
          >
            <BookmarkPlus className="w-3 h-3" /> Save Template
          </button>
          {mealPlanTemplates.length > 0 && (
            <select
              aria-label="Apply saved meal template"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyTemplate(e.target.value);
                e.target.value = '';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-[11px] text-slate-200 cursor-pointer"
            >
              <option value="">Load Template…</option>
              {mealPlanTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
          <CalendarIcon className="w-3 h-3" /> Tap any meal slot to edit, search recipes, or scale servings
        </div>
      </div>
    </div>
  );
};
