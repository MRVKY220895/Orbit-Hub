import React from 'react';
import { Plus, Trash2, CheckSquare, Square, RotateCcw, Pencil, X, ListChecks } from 'lucide-react';
import type { ReusableChecklist } from '../../types';
import type { HomeShopController } from './useHomeShop';

export const HomeShopChecklistsTab: React.FC<{ ctx: HomeShopController }> = ({ ctx }) => {
  const { clCat, clQuickAdd, clRows, clTitle, editingClId, handleSaveChecklist, onSaveChecklists, reusableChecklists, setClCat, setClQuickAdd, setClRows, setClTitle, setEditingClId, subTab } = ctx;
  return (
    <>
      {subTab === 'checklists' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveChecklist}
            className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                <ListChecks className="w-4 h-4" />
                {editingClId ? 'Edit Reusable Checklist' : 'Create Reusable Sticker Checklist'}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-slate-500">Quick Starter:</span>
                {(
                  [
                    ['Exam Day Kit', 'Routine', ['Hall Ticket / Admit Card', 'Photo ID Card', '2 Blue/Black Pens', 'Pencil, Eraser & Scale', 'Transparent Water Bottle', 'Analog Watch']],
                    ['Leaving Home', 'Home', ['Turn off gas regulator', 'Switch off geyser & AC', 'Lock balcony & back door', 'Keys + Wallet + Phone']],
                    ['Weekend Trip', 'Travel', ['Phone Charger & Powerbank', 'Clothes & Innerwear', 'Toiletries & Medicines', 'ID Proof & Cash']],
                  ] as const
                ).map(([presetTitle, presetCat, presetItems]) => (
                  <button
                    key={presetTitle}
                    type="button"
                    onClick={() => {
                      setClTitle(presetTitle);
                      setClCat(presetCat);
                      setClRows([...presetItems]);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white/6 hover:bg-white/12 text-[10px] text-slate-300 cursor-pointer"
                  >
                    + {presetTitle}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                value={clTitle}
                onChange={(e) => setClTitle(e.target.value)}
                placeholder="Checklist Name (e.g. Exam Day Kit, Leaving Home)"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                required
              />
              <select
                value={clCat}
                onChange={(e) => setClCat(e.target.value as ReusableChecklist['category'])}
                className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                <option>Home</option>
                <option>Travel</option>
                <option>Work</option>
                <option>Vehicle</option>
                <option>Routine</option>
                <option>Other</option>
              </select>
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {editingClId ? 'Save' : 'Create'}
                </button>
                {editingClId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClId(null);
                      setClTitle('');
                      setClRows(['', '', '']);
                    }}
                    className="p-2 rounded-xl bg-white/8 text-slate-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Row-by-Row Checklist Builder */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Checklist Items (each item is its own row — press Enter to add next row)</span>
                <button
                  type="button"
                  onClick={() => setClRows((prev) => [...prev, ''])}
                  className="text-cyan-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Row
                </button>
              </div>
              {clRows.map((rowVal, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-5 text-[10px] font-mono-num text-slate-500 text-right">{idx + 1}.</span>
                  <Square className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <input
                    value={rowVal}
                    onChange={(e) =>
                      setClRows((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setClRows((prev) => [...prev.slice(0, idx + 1), '', ...prev.slice(idx + 1)]);
                      }
                    }}
                    placeholder={`Item ${idx + 1} (e.g. Hall Ticket, Pens, Charger)`}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={clRows.length <= 1}
                    onClick={() => setClRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                    title="Remove row"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reusableChecklists.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No reusable checklists yet. Create templates like Leaving Home, Packing, Car Service, or Weekly Cleaning — reset checks in 1 click anytime!
              </div>
            ) : (
              reusableChecklists.map((cl) => {
                const doneCount = cl.items.filter((i) => i.done).length;
                const pct = cl.items.length > 0 ? Math.round((doneCount / cl.items.length) * 100) : 0;
                return (
                  <div key={cl.id} className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{cl.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/15 text-cyan-300">
                            {cl.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {doneCount}/{cl.items.length} completed ({pct}%)
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onSaveChecklists(
                              reusableChecklists.map((x) =>
                                x.id === cl.id
                                  ? { ...x, items: x.items.map((it) => ({ ...it, done: false })) }
                                  : x
                              )
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[10px] font-semibold text-cyan-300 flex items-center gap-1 cursor-pointer"
                          title="Reset all checks to reuse"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClId(cl.id);
                            setClTitle(cl.title);
                            setClCat(cl.category);
                            setClRows(cl.items.length > 0 ? cl.items.map((i) => i.text) : ['']);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveChecklists(reusableChecklists.filter((x) => x.id !== cl.id))}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-white/8 overflow-hidden">
                      <div className="h-full bg-cyan-400 transition-all" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="space-y-1.5">
                      {cl.items.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() =>
                            onSaveChecklists(
                              reusableChecklists.map((x) =>
                                x.id === cl.id
                                  ? {
                                      ...x,
                                      items: x.items.map((y) =>
                                        y.id === it.id ? { ...y, done: !y.done } : y
                                      ),
                                    }
                                  : x
                              )
                            )
                          }
                          className={`w-full text-left px-2.5 py-1.5 rounded-xl border flex items-center gap-2 text-xs transition cursor-pointer ${
                            it.done
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-slate-400 line-through'
                              : 'bg-orbit-bg border-white/6 text-slate-200 hover:border-white/15'
                          }`}
                        >
                          {it.done ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className="flex-1">{it.text}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        value={clQuickAdd[cl.id] || ''}
                        onChange={(e) => setClQuickAdd((p) => ({ ...p, [cl.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (clQuickAdd[cl.id] || '').trim()) {
                            e.preventDefault();
                            const text = clQuickAdd[cl.id].trim();
                            onSaveChecklists(
                              reusableChecklists.map((x) =>
                                x.id === cl.id
                                  ? {
                                      ...x,
                                      items: [...x.items, { id: `ci_${Date.now().toString(36)}`, text, done: false }],
                                    }
                                  : x
                              )
                            );
                            setClQuickAdd((p) => ({ ...p, [cl.id]: '' }));
                          }
                        }}
                        placeholder="+ Add step & press Enter..."
                        className="flex-1 px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/8 text-[11px] text-white"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
};
