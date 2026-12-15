import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import type { GoalCategory, GoalHorizon, LifeGoal } from '../types';

interface GoalsPanelProps {
  goals: LifeGoal[];
  onSaveGoals: (next: LifeGoal[]) => void;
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

function formatGoalShareText(goal: LifeGoal): string {
  const lines = [
    `🎯 *${goal.title}* (${goal.horizon === 'short' ? 'Short-Term' : 'Long-Term'} Goal)`,
    `Category: ${CAT_META[goal.category].label} | Progress: ${goal.progressPct}%`,
  ];
  if (goal.targetDate) lines.push(`Target Date: ${goal.targetDate}`);
  if (goal.milestones.length > 0) {
    lines.push('Milestones:');
    goal.milestones.forEach((m) => lines.push(`${m.done ? '✅' : '⬜'} ${m.text}`));
  }
  if (goal.notes) lines.push(`Notes: ${goal.notes}`);
  return lines.join('\n');
}

function formatAllGoalsShareText(goals: LifeGoal[]): string {
  const shortG = goals.filter((g) => g.horizon === 'short');
  const longG = goals.filter((g) => g.horizon === 'long');
  const lines: string[] = ['🎯 *My Orbit Hub Goals*', ''];
  if (shortG.length > 0) {
    lines.push('*Short-Term Goals:*');
    shortG.forEach((g) =>
      lines.push(`• ${g.title} — ${g.progressPct}%${g.targetDate ? ` (by ${g.targetDate})` : ''}`)
    );
    lines.push('');
  }
  if (longG.length > 0) {
    lines.push('*Long-Term Goals:*');
    longG.forEach((g) =>
      lines.push(`• ${g.title} — ${g.progressPct}%${g.targetDate ? ` (by ${g.targetDate})` : ''}`)
    );
  }
  return lines.join('\n').trim();
}

export const GoalsPanel: React.FC<GoalsPanelProps> = ({
  goals,
  onSaveGoals,
  onSyncGoalCalendar,
}) => {
  const [filterHorizon, setFilterHorizon] = useState<'all' | GoalHorizon>('all');
  const [title, setTitle] = useState('');
  const [horizon, setHorizon] = useState<GoalHorizon>('short');
  const [category, setCategory] = useState<GoalCategory>('personal');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return goals.filter((g) => filterHorizon === 'all' || g.horizon === filterHorizon);
  }, [goals, filterHorizon]);

  const shortCount = goals.filter((g) => g.horizon === 'short').length;
  const longCount = goals.filter((g) => g.horizon === 'long').length;

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const item: LifeGoal = {
      id: `gl_${Date.now().toString(36)}`,
      title: title.trim(),
      horizon,
      category,
      targetDate: targetDate || undefined,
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
    setNotes('');
  };

  const handleUpdateGoal = (updated: LifeGoal) => {
    const next = goals.map((g) =>
      g.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : g
    );
    onSaveGoals(next);
    onSyncGoalCalendar(updated);
  };

  const handleDeleteGoal = (id: string) => {
    onSaveGoals(goals.filter((g) => g.id !== id));
    onSyncGoalCalendar(null, id);
  };

  const copyText = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const shareWhatsApp = (text: string) => {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <div className="space-y-5">
      {/* Top Filter & Share All Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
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
                  : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {goals.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyText(formatAllGoalsShareText(goals), 'all')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200"
            >
              {copiedId === 'all' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              Copy All
            </button>
            <button
              type="button"
              onClick={() => shareWhatsApp(formatAllGoalsShareText(goals))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
            >
              <Share2 className="w-3.5 h-3.5" /> Share All on WhatsApp
            </button>
          </div>
        )}
      </div>

      {/* Add New Goal Form */}
      <form
        onSubmit={handleAddGoal}
        className="rounded-2xl bg-[#12151E] border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
      >
        <div className="col-span-2 sm:col-span-4">
          <label className="text-[10px] text-slate-400 block mb-1">Goal Title *</label>
          <input
            type="text"
            placeholder="e.g., Run Half Marathon, Save Emergency Fund..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          />
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Horizon</label>
          <select
            value={horizon}
            onChange={(e) => setHorizon(e.target.value as GoalHorizon)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          >
            <option value="short" className="bg-[#12151E]">Short-Term</option>
            <option value="long" className="bg-[#12151E]">Long-Term</option>
          </select>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as GoalCategory)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          >
            {(Object.keys(CAT_META) as GoalCategory[]).map((k) => (
              <option key={k} value={k} className="bg-[#12151E]">
                {CAT_META[k].label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <label className="text-[10px] text-slate-400 block mb-1">Target Date (Calendar)</label>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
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
        <div className="col-span-2 sm:col-span-12">
          <input
            type="text"
            placeholder="Why this matters / key notes (optional)..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          />
        </div>
      </form>

      {/* Goals Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-10 text-center space-y-2">
          <Target className="w-8 h-8 text-amber-400 mx-auto" />
          <p className="text-xs text-slate-400">
            No goals here yet. Add a Short-Term or Long-Term goal above — target dates automatically sync to Calendar!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((goal) => {
            const mText = milestoneInputs[goal.id] || '';
            return (
              <div
                key={goal.id}
                className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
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
                        {goal.targetDate && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-num text-amber-300">
                            <Calendar className="w-3 h-3" /> {goal.targetDate}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-white">{goal.title}</h3>
                      {goal.notes && <p className="text-xs text-slate-400 mt-0.5">{goal.notes}</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Progress Slider */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className="text-slate-400">Progress</span>
                      <span className="font-bold text-emerald-300">{goal.progressPct}%</span>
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
                        placeholder="+ Add milestone..."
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
                        className="flex-1 px-2.5 py-1 rounded-lg bg-[#0B0D12] border border-white/10 text-[11px] text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Copy & WhatsApp Share Footer */}
                <div className="pt-2.5 border-t border-white/6 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(formatGoalShareText(goal), goal.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-300"
                  >
                    {copiedId === goal.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => shareWhatsApp(formatGoalShareText(goal))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300"
                  >
                    <Share2 className="w-3 h-3" /> WhatsApp
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
