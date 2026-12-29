import React, { useEffect, useMemo, useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { loadMicroAppData } from '../../../core/db';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import type { TravelDatabase, TravelTrip } from '../../travel/types';
import { YearRoadmapView } from './goals/YearRoadmapView';
import { VisionBoardView } from './goals/VisionBoardView';
import {
  Target,
  Plus,
  Trash2,
  Copy,
  Share2,
  CheckCircle2,
  Circle,
  Calendar,
  Check,
  Clock,
} from 'lucide-react';
import type { GoalCategory, GoalHorizon, LifeGoal, VisionBoardConfig, VisionBoardItem } from '../types';

interface GoalsPanelProps {
  profileId?: string;
  goals: LifeGoal[];
  visionItems?: VisionBoardItem[];
  visionConfig?: VisionBoardConfig;
  onSaveGoals: (next: LifeGoal[]) => void;
  onSaveVisionItems?: (next: VisionBoardItem[]) => void;
  onSaveVisionConfig?: (next: VisionBoardConfig) => void;
  onSyncGoalCalendar: (goal: LifeGoal | null, deletedId?: string) => void;
}

const CAT_META: Record<GoalCategory, { label: string; cls: string }> = {
  career: { label: 'Career', cls: 'bg-indigo-500/15 text-indigo-300' },
  finance: { label: 'Finance', cls: 'bg-emerald-500/15 text-emerald-300' },
  health: { label: 'Health & Fitness', cls: 'bg-cyan-500/15 text-cyan-300' },
  travel: { label: 'Travel', cls: 'bg-purple-500/15 text-purple-300' },
  learning: { label: 'Learning', cls: 'bg-amber-500/15 text-amber-300' },
  personal: { label: 'Personal', cls: 'bg-pink-500/15 text-pink-300' },
};

function getTimePendingInfo(targetDate?: string): {
  label: string;
  tone: 'overdue' | 'soon' | 'normal' | 'none';
} {
  if (!targetDate) return { label: 'No deadline set', tone: 'none' };
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMid = new Date(`${targetDate}T00:00:00`).getTime();
  const diffDays = Math.round((targetMid - todayMid) / 86400000);

  if (diffDays < 0) {
    const overdue = Math.abs(diffDays);
    return { label: `${overdue} day${overdue === 1 ? '' : 's'} overdue`, tone: 'overdue' };
  }
  if (diffDays === 0) return { label: 'Due Today!', tone: 'soon' };
  if (diffDays <= 14) return { label: `${diffDays} day${diffDays === 1 ? '' : 's'} pending`, tone: 'soon' };
  if (diffDays < 60) {
    const wks = Math.floor(diffDays / 7);
    const remD = diffDays % 7;
    return { label: `${wks}w ${remD}d pending`, tone: 'normal' };
  }
  const months = Math.floor(diffDays / 30);
  const remDays = diffDays % 30;
  return {
    label: `${months} mo${months === 1 ? '' : 's'}${remDays > 0 ? ` ${remDays}d` : ''} pending`,
    tone: 'normal',
  };
}

function buildWhatsAppGoalText(goal: LifeGoal): string {
  const pendingPct = Math.max(0, 100 - goal.progressPct);
  const timeInfo = getTimePendingInfo(goal.targetDate);
  const lines = [
    `🎯 *${goal.title}* (${goal.horizon === 'short' ? 'Short-Term' : 'Long-Term'} Goal)`,
    `📂 Category: ${CAT_META[goal.category].label}`,
    `📊 Completed: *${goal.progressPct}%* (${pendingPct}% pending)`,
  ];
  if (goal.targetValue && goal.targetValue > 0) {
    const cur = goal.currentValue || 0;
    const rem = Math.max(0, goal.targetValue - cur);
    const u = goal.unit ? ` ${goal.unit}` : '';
    lines.push(`🔢 Progress: *${cur}${u}* / ${goal.targetValue}${u} (${rem}${u} left)`);
  }
  if (goal.targetDate) {
    lines.push(`📅 Target Date: *${goal.targetDate}* (${timeInfo.label})`);
  }
  if (goal.milestones.length > 0) {
    const doneCnt = goal.milestones.filter((m) => m.done).length;
    lines.push(`✅ Milestones (${doneCnt}/${goal.milestones.length}):`);
    goal.milestones.forEach((m) => lines.push(`  ${m.done ? '✅' : '⬜'} ${m.text}`));
  }
  if (goal.notes) lines.push(`📝 Note: ${goal.notes}`);
  return lines.join('\n');
}

function buildWhatsAppAllGoalsText(goals: LifeGoal[]): string {
  const shortG = goals.filter((g) => g.horizon === 'short');
  const longG = goals.filter((g) => g.horizon === 'long');
  const lines: string[] = ['🎯 *My Orbit Hub Goals Update*', ''];

  const renderGroup = (heading: string, list: LifeGoal[]) => {
    if (list.length === 0) return;
    lines.push(`*${heading}:*`);
    for (const g of list) {
      const pendingPct = Math.max(0, 100 - g.progressPct);
      const timeInfo = getTimePendingInfo(g.targetDate);
      const qty =
        g.targetValue && g.targetValue > 0
          ? ` [${g.currentValue || 0}/${g.targetValue}${g.unit ? ` ${g.unit}` : ''}]`
          : '';
      lines.push(
        `• *${g.title}*${qty} — ${g.progressPct}% done (${pendingPct}% left)${
          g.targetDate ? ` | Target: ${g.targetDate} (${timeInfo.label})` : ''
        }`
      );
    }
    lines.push('');
  };

  renderGroup('Short-Term Goals', shortG);
  renderGroup('Long-Term Goals', longG);
  return lines.join('\n').trim();
}

export const GoalsPanel: React.FC<GoalsPanelProps> = ({
  profileId,
  goals,
  visionItems = [],
  visionConfig,
  onSaveGoals,
  onSaveVisionItems,
  onSaveVisionConfig,
  onSyncGoalCalendar,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'roadmap' | 'vision'>('list');
  const [trips, setTrips] = useState<TravelTrip[]>([]);
  const [filterHorizon, setFilterHorizon] = useState<'all' | GoalHorizon>('all');

  useEffect(() => {
    if (!profileId || viewMode !== 'roadmap') return;
    loadMicroAppData<TravelDatabase>(profileId, 'travel')
      .then((tdb) => {
        if (tdb?.trips) setTrips(tdb.trips);
      })
      .catch(() => {});
  }, [profileId, viewMode]);

  const handleRescheduleGoalMonth = (goalId: string, monthIndex: number, year: number) => {
    const targetDate = `${year}-${String(monthIndex + 1).padStart(2, '0')}-28`;
    const target = goals.find((g) => g.id === goalId);
    if (!target) return;
    const updated = { ...target, targetDate, updatedAt: new Date().toISOString() };
    onSaveGoals(goals.map((g) => (g.id === goalId ? updated : g)));
    onSyncGoalCalendar(updated);
  };
  const [title, setTitle] = useState('');
  const [horizon, setHorizon] = useState<GoalHorizon>('short');
  const [category, setCategory] = useState<GoalCategory>('personal');
  const [targetDate, setTargetDate] = useState('');
  const [targetVal, setTargetVal] = useState('');
  const [unit, setUnit] = useState('');
  const [notes, setNotes] = useState('');
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return goals.filter((g) => filterHorizon === 'all' || g.horizon === filterHorizon);
  }, [goals, filterHorizon]);

  const shortCount = goals.filter((g) => g.horizon === 'short').length;
  const longCount = goals.filter((g) => g.horizon === 'long').length;
  const avgProgress =
    goals.length > 0 ? Math.round(goals.reduce((a, g) => a + g.progressPct, 0) / goals.length) : 0;

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const parsedTarget = parseFloat(targetVal);
    const item: LifeGoal = {
      id: `gl_${Date.now().toString(36)}`,
      title: title.trim(),
      horizon,
      category,
      targetDate: targetDate || undefined,
      currentValue: Number.isFinite(parsedTarget) && parsedTarget > 0 ? 0 : undefined,
      targetValue: Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : undefined,
      unit: unit.trim() || undefined,
      progressPct: 0,
      milestones: [],
      notes: notes.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    onSaveGoals([item, ...goals]);
    onSyncGoalCalendar(item);
    setTitle('');
    setTargetDate('');
    setTargetVal('');
    setUnit('');
    setNotes('');
  };

  const handleUpdateGoal = (updated: LifeGoal) => {
    const next = goals.map((g) =>
      g.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : g
    );
    onSaveGoals(next);
    onSyncGoalCalendar(updated);
  };

  const handleDeleteGoal = async (id: string) => {
    const g = goals.find((x) => x.id === id);
    if (!(await orbitConfirm({ title: 'Delete Goal', message: `Delete goal "${g?.title || 'this goal'}"? This also removes its Calendar target.` }))) {
      return;
    }
    onSaveGoals(goals.filter((x) => x.id !== id));
    onSyncGoalCalendar(null, id);
  };

  const copyForWhatsApp = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const openWhatsApp = (text: string) => {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <div className="space-y-5">
      {/* Goals / Roadmap / Vision Mode Switcher */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8 w-full sm:w-auto">
          {(
            [
              { id: 'list', label: 'Goals' },
              { id: 'roadmap', label: 'Roadmap' },
              { id: 'vision', label: 'Vision' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === m.id
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'roadmap' ? (
        <YearRoadmapView
          goals={goals}
          trips={trips}
          onRescheduleGoalMonth={handleRescheduleGoalMonth}
        />
      ) : viewMode === 'vision' ? (
        <VisionBoardView
          items={visionItems}
          goals={goals}
          config={visionConfig}
          onSaveItems={(next) => onSaveVisionItems?.(next)}
          onSaveConfig={(next) => onSaveVisionConfig?.(next)}
        />
      ) : (
      <>
      {/* Top Filter, Summary & Share All Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All Goals (${goals.length})` },
              { id: 'short', label: `Short-Term (${shortCount})` },
              { id: 'long', label: `Long-Term (${longCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterHorizon(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                filterHorizon === f.id
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
          {goals.length > 0 && (
            <span className="px-2.5 py-1 rounded-xl bg-orbit-card border border-white/8 text-[11px] font-mono-num text-emerald-300 font-bold">
              Avg: {avgProgress}%
            </span>
          )}
        </div>

        {goals.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyForWhatsApp(buildWhatsAppAllGoalsText(goals), 'all')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200"
            >
              {copiedId === 'all' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedId === 'all' ? 'Copied for WhatsApp!' : 'Copy All for WhatsApp'}
            </button>
            <button
              type="button"
              onClick={() => openWhatsApp(buildWhatsAppAllGoalsText(goals))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
            >
              <Share2 className="w-3.5 h-3.5" /> Open WhatsApp
            </button>
          </div>
        )}
      </div>

      {/* Add New Goal Form */}
      <form
        onSubmit={handleAddGoal}
        className="rounded-2xl bg-orbit-card border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
      >
        <div className="col-span-2 sm:col-span-4">
          <label className="text-[10px] text-slate-400 block mb-1">Goal Title *</label>
          <input
            type="text"
            placeholder="e.g., Run 100 km, Read 12 Books, Lose 5 kg..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          />
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Horizon</label>
          <select
            value={horizon}
            onChange={(e) => setHorizon(e.target.value as GoalHorizon)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          >
            <option value="short" className="bg-orbit-card">Short-Term</option>
            <option value="long" className="bg-orbit-card">Long-Term</option>
          </select>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as GoalCategory)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          >
            {(Object.keys(CAT_META) as GoalCategory[]).map((k) => (
              <option key={k} value={k} className="bg-orbit-card">
                {CAT_META[k].label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Target Date</label>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
          />
        </div>
        <div className="col-span-1 sm:col-span-2">
          <button
            type="submit"
            disabled={!title.trim()}
            className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950 inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Goal
          </button>
        </div>

        {/* Optional Measurable Target + Notes */}
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Target Qty (optional)</label>
          <input
            type="number"
            placeholder="e.g., 100"
            value={targetVal}
            onChange={(e) => setTargetVal(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
          />
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Unit (optional)</label>
          <input
            type="text"
            placeholder={`km / books / kg / ${getCurrencySymbol()}`}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          />
        </div>
        <div className="col-span-2 sm:col-span-8">
          <label className="text-[10px] text-slate-400 block mb-1">Why this matters / notes</label>
          <input
            type="text"
            placeholder="Key motivation or strategy..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          />
        </div>
      </form>

      {/* Goals Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-10 text-center space-y-2">
          <Target className="w-8 h-8 text-amber-400 mx-auto" />
          <p className="text-xs text-slate-400">
            No goals yet. Add a Short-Term or Long-Term goal above — target dates sync to Calendar and track exact days pending!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((goal) => {
            const mText = milestoneInputs[goal.id] || '';
            const timeInfo = getTimePendingInfo(goal.targetDate);
            const pendingPct = Math.max(0, 100 - goal.progressPct);
            const timeBadgeCls =
              timeInfo.tone === 'overdue'
                ? 'bg-rose-500/20 text-rose-400'
                : timeInfo.tone === 'soon'
                ? 'bg-amber-500/20 text-amber-300'
                : timeInfo.tone === 'normal'
                ? 'bg-cyan-500/15 text-cyan-300'
                : 'bg-white/5 text-slate-400';

            return (
              <div
                key={goal.id}
                className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            goal.horizon === 'short'
                              ? 'bg-cyan-500/15 text-cyan-300'
                              : 'bg-purple-500/15 text-purple-300'
                          }`}
                        >
                          {goal.horizon === 'short' ? 'Short-Term' : 'Long-Term'}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${CAT_META[goal.category].cls}`}>
                          {CAT_META[goal.category].label}
                        </span>
                        <span className={`inline-flex items-center gap-1 text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${timeBadgeCls}`}>
                          <Clock className="w-3 h-3" /> {timeInfo.label}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{goal.title}</h3>
                      {goal.targetDate && (
                        <div className="text-[10px] font-mono-num text-slate-400 inline-flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 text-emerald-400" /> Target Date: {goal.targetDate}
                        </div>
                      )}
                      {goal.notes && <p className="text-xs text-slate-400 mt-1">{goal.notes}</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quantitative Progress (if targetValue set) */}
                  {goal.targetValue && goal.targetValue > 0 && (
                    <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/6 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                      <span className="text-slate-400">
                        Current ({goal.unit || 'units'}):
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={goal.currentValue ?? 0}
                          onChange={(e) => {
                            const cur = parseFloat(e.target.value) || 0;
                            const pct = Math.min(100, Math.max(0, Math.round((cur / goal.targetValue!) * 100)));
                            handleUpdateGoal({
                              ...goal,
                              currentValue: cur,
                              progressPct: pct,
                              completed: pct >= 100,
                            });
                          }}
                          className="w-20 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                        />
                        <span className="text-slate-300">
                          / {goal.targetValue} {goal.unit || ''}
                        </span>
                        <span className="text-amber-300 font-bold">
                          ({Math.max(0, goal.targetValue - (goal.currentValue || 0))} left)
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Progress Bar + Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className="font-bold text-emerald-300">{goal.progressPct}% Completed</span>
                      <span className="text-slate-400">{pendingPct}% Pending</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${goal.progressPct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={goal.progressPct}
                      onChange={(e) =>
                        handleUpdateGoal({
                          ...goal,
                          progressPct: Number(e.target.value),
                          completed: Number(e.target.value) === 100,
                        })
                      }
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                  </div>

                  {/* Milestones */}
                  <div className="space-y-1.5">
                    {goal.milestones.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            const nextMs = goal.milestones.map((x) =>
                              x.id === m.id ? { ...x, done: !x.done } : x
                            );
                            const doneCnt = nextMs.filter((x) => x.done).length;
                            const pct =
                              nextMs.length > 0
                                ? Math.round((doneCnt / nextMs.length) * 100)
                                : goal.progressPct;
                            handleUpdateGoal({ ...goal, milestones: nextMs, progressPct: pct });
                          }}
                          className="flex items-center gap-1.5 text-left flex-1"
                        >
                          {m.done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className={m.done ? 'line-through text-slate-500' : 'text-slate-200'}>
                            {m.text}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateGoal({
                              ...goal,
                              milestones: goal.milestones.filter((x) => x.id !== m.id),
                            })
                          }
                          className="text-slate-500 hover:text-rose-400 text-[10px]"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        placeholder="+ Add milestone & press Enter..."
                        value={mText}
                        onChange={(e) =>
                          setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && mText.trim()) {
                            e.preventDefault();
                            handleUpdateGoal({
                              ...goal,
                              milestones: [
                                ...goal.milestones,
                                { id: `ms_${Date.now().toString(36)}`, text: mText.trim(), done: false },
                              ],
                            });
                            setMilestoneInputs((prev) => ({ ...prev, [goal.id]: '' }));
                          }
                        }}
                        className="flex-1 px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Copy for WhatsApp & Send on WhatsApp Footer */}
                <div className="pt-2.5 border-t border-white/6 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => copyForWhatsApp(buildWhatsAppGoalText(goal), goal.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200"
                  >
                    {copiedId === goal.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedId === goal.id ? 'Copied!' : 'Copy for WhatsApp'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openWhatsApp(buildWhatsAppGoalText(goal))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300"
                  >
                    <Share2 className="w-3 h-3" /> Open WhatsApp
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </>
      )}
    </div>
  );
};
