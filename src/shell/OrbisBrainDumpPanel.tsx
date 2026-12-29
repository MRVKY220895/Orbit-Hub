import React, { useMemo, useState } from 'react';
import { Check, Layers, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { formatMoney } from '../core/currency';
import { parseBrainDump } from '../core/orbis/brainDump';
import type { OrbisAction, OrbisAliasRule, OrbisHistoryStats } from '../core/orbis/types';

interface OrbisBrainDumpPanelProps {
  history: OrbisHistoryStats;
  aliases: OrbisAliasRule[];
  currency: string;
  busy: boolean;
  geminiAvailable: boolean;
  initialText?: string;
  onAiSort?: (rawText: string) => Promise<OrbisAction[] | null>;
  onCommitSelected: (actions: OrbisAction[]) => Promise<void>;
  onCancel: () => void;
}

const KIND_META: Record<OrbisAction['kind'], { label: string; cls: string }> = {
  add_transaction: { label: 'Finance', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  add_grocery: { label: 'Grocery', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  add_task: { label: 'Task', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  add_reminder: { label: 'Reminder', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  log_run: { label: 'Run', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  toggle_habit: { label: 'Habit', cls: 'bg-pink-500/15 text-pink-300 border-pink-500/30' },
  navigate: { label: 'Open', cls: 'bg-white/10 text-slate-300 border-white/15' },
};

function describeAction(a: OrbisAction, currency: string): string {
  switch (a.kind) {
    case 'add_transaction':
      return `${a.txType === 'income' ? '+' : '-'}${formatMoney(a.amount, currency)} · ${a.category} (${a.account})`;
    case 'add_grocery':
      return `${a.name}${a.qty ? ` · ${a.qty}` : ''}`;
    case 'add_task':
      return a.title;
    case 'add_reminder':
      return a.title;
    case 'log_run':
      return `${a.distanceKm} km run in ${a.durationMin}m`;
    case 'toggle_habit':
      return `Mark "${a.habitName}" done`;
    case 'navigate':
      return `Open ${a.label}`;
  }
}

function getActionMetaText(a: OrbisAction): string {
  switch (a.kind) {
    case 'add_transaction':
      return a.date;
    case 'add_task':
      return a.dueDate ? `Due ${a.dueDate}` : `${a.priority} priority`;
    case 'add_reminder':
      return `${a.date}${a.time ? ` · ${a.time}` : ''}`;
    case 'add_grocery':
      return a.stockStatus === 'running_low' ? 'Running Low' : 'Need to Buy';
    default:
      return a.reason;
  }
}

export const OrbisBrainDumpPanel: React.FC<OrbisBrainDumpPanelProps> = ({
  history,
  aliases,
  currency,
  busy,
  geminiAvailable,
  initialText = '',
  onAiSort,
  onCommitSelected,
  onCancel,
}) => {
  const [raw, setRaw] = useState(initialText);
  const [drafts, setDrafts] = useState<OrbisAction[]>(() =>
    initialText.trim() ? parseBrainDump(initialText, history, aliases) : []
  );
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() =>
    new Set((initialText.trim() ? parseBrainDump(initialText, history, aliases) : []).map((a) => a.id))
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [aiSorting, setAiSorting] = useState(false);

  const selectedActions = useMemo(
    () => drafts.filter((d) => checkedIds.has(d.id)),
    [drafts, checkedIds]
  );

  const handleSortLocal = () => {
    const parsed = parseBrainDump(raw, history, aliases);
    setDrafts(parsed);
    setCheckedIds(new Set(parsed.map((a) => a.id)));
    setEditingId(null);
  };

  const handleSmartSortAi = async () => {
    if (!onAiSort || !raw.trim()) return;
    setAiSorting(true);
    try {
      const aiItems = await onAiSort(raw.trim());
      if (aiItems && aiItems.length > 0) {
        setDrafts(aiItems);
        setCheckedIds(new Set(aiItems.map((a) => a.id)));
        setEditingId(null);
      } else {
        handleSortLocal();
      }
    } finally {
      setAiSorting(false);
    }
  };

  const toggleId = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateDraftLabel = (id: string, text: string) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        if (d.kind === 'add_task' || d.kind === 'add_reminder') return { ...d, title: text };
        if (d.kind === 'add_grocery') return { ...d, name: text };
        if (d.kind === 'add_transaction') return { ...d, notes: text };
        return d;
      })
    );
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    setCheckedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" /> Brain Dump
          </h3>
          <p className="text-[11px] text-slate-400">
            Paste one messy note — ORBIS splits it offline. Nothing is saved until you confirm.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300 cursor-pointer shrink-0"
        >
          Back
        </button>
      </div>

      <textarea
        rows={3}
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        placeholder="e.g. Pay EB 2000 Friday, buy milk and onions, call dentist tomorrow 4pm, leg day Thursday"
        className="w-full p-2.5 rounded-xl bg-orbit-bg border border-white/12 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/55 focus:outline-none resize-none"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSortLocal}
          disabled={!raw.trim() || busy || aiSorting}
          className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/35 text-emerald-300 font-bold text-xs cursor-pointer disabled:opacity-40"
        >
          <Layers className="w-3.5 h-3.5" /> Sort Free (Offline)
        </button>
        {geminiAvailable && onAiSort && (
          <button
            type="button"
            onClick={handleSmartSortAi}
            disabled={!raw.trim() || busy || aiSorting}
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/18 hover:bg-indigo-500/28 border border-indigo-500/35 text-indigo-300 font-semibold text-xs cursor-pointer disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" /> {aiSorting ? 'Sorting...' : 'Smart Sort (AI)'}
          </button>
        )}
      </div>

      {drafts.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-semibold">
              Review items ({selectedActions.length}/{drafts.length} selected)
            </span>
            <button
              type="button"
              onClick={() =>
                setCheckedIds(
                  selectedActions.length === drafts.length ? new Set() : new Set(drafts.map((d) => d.id))
                )
              }
              className="text-cyan-300 hover:underline cursor-pointer"
            >
              {selectedActions.length === drafts.length ? 'Clear all' : 'Select all'}
            </button>
          </div>

          <div className="space-y-1.5">
            {drafts.map((a) => {
              const checked = checkedIds.has(a.id);
              const meta = KIND_META[a.kind];
              const isEditing = editingId === a.id;
              const editVal =
                a.kind === 'add_task' || a.kind === 'add_reminder'
                  ? a.title
                  : a.kind === 'add_grocery'
                  ? a.name
                  : a.kind === 'add_transaction'
                  ? a.notes
                  : describeAction(a, currency);

              return (
                <div
                  key={a.id}
                  className={`p-2.5 rounded-xl border flex items-start gap-2 transition ${
                    checked
                      ? 'bg-orbit-bg border-white/12'
                      : 'bg-orbit-bg/40 border-white/5 opacity-60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    aria-label={`Select ${describeAction(a, currency)}`}
                    onChange={() => toggleId(a.id)}
                    className="mt-0.5 accent-emerald-500 cursor-pointer shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${meta.cls}`}>
                        {meta.label}
                      </span>
                      <span className="text-[10.5px] text-slate-400 font-mono-num">
                        {getActionMetaText(a)}
                      </span>
                    </div>
                    {isEditing ? (
                      <input
                        autoFocus
                        type="text"
                        value={editVal}
                        onChange={(e) => updateDraftLabel(a.id, e.target.value)}
                        onBlur={() => setEditingId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setEditingId(null);
                        }}
                        className="w-full px-2 py-1 rounded-lg bg-orbit-card border border-cyan-400/50 text-xs text-white focus:outline-none"
                      />
                    ) : (
                      <div className="text-xs font-semibold text-white break-words">
                        {describeAction(a, currency)}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(a.kind === 'add_task' ||
                      a.kind === 'add_reminder' ||
                      a.kind === 'add_grocery' ||
                      a.kind === 'add_transaction') && (
                      <button
                        type="button"
                        onClick={() => setEditingId(isEditing ? null : a.id)}
                        aria-label="Edit item"
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeDraft(a.id)}
                      aria-label="Remove item"
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={selectedActions.length === 0 || busy}
            onClick={() => onCommitSelected(selectedActions)}
            className="orbit-tap w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            Add {selectedActions.length} Selected
          </button>
        </div>
      )}
    </div>
  );
};
