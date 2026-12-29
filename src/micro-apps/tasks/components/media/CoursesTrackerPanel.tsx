import React, { useState } from 'react';
import { BookOpen, ExternalLink, Minus, Plus, Trash2 } from 'lucide-react';
import type { CourseItem } from '../../types';

interface CoursesTrackerPanelProps {
  courses: CourseItem[];
  onSaveCourses: (next: CourseItem[]) => void;
}

export const CoursesTrackerPanel: React.FC<CoursesTrackerPanelProps> = ({
  courses,
  onSaveCourses,
}) => {
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [url, setUrl] = useState('');
  const [totalModules, setTotalModules] = useState('10');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const total = Math.max(1, Number(totalModules) || 1);
    const created: CourseItem = {
      id: `crs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      provider: provider.trim() || 'Self-Paced',
      url: url.trim() || undefined,
      totalModules: total,
      completedModules: 0,
      updatedAt: new Date().toISOString(),
    };
    onSaveCourses([created, ...courses]);
    setTitle('');
    setProvider('');
    setUrl('');
    setTotalModules('10');
  };

  const stepProgress = (id: string, delta: number) => {
    onSaveCourses(
      courses.map((c) => {
        if (c.id !== id) return c;
        return {
          ...c,
          completedModules: Math.max(0, Math.min(c.totalModules, c.completedModules + delta)),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  return (
    <div className="space-y-4 text-xs">
      <form
        onSubmit={handleAdd}
        className="p-3.5 rounded-2xl bg-orbit-card border border-white/8 grid grid-cols-1 sm:grid-cols-12 gap-2"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Course title..."
          className="sm:col-span-4 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500"
          required
        />
        <input
          type="text"
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          placeholder="Provider (e.g. Coursera, YouTube)"
          className="sm:col-span-3 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500"
        />
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://... (optional)"
          className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500"
        />
        <input
          type="number"
          min="1"
          max="500"
          value={totalModules}
          onChange={(e) => setTotalModules(e.target.value)}
          aria-label="Total modules"
          className="sm:col-span-1 px-2 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white font-mono-num text-center"
        />
        <button
          type="submit"
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </form>

      {courses.length === 0 ? (
        <div className="p-8 rounded-2xl bg-orbit-card border border-dashed border-white/10 text-center space-y-1 text-slate-400">
          <BookOpen className="w-6 h-6 text-slate-500 mx-auto" />
          <p className="font-semibold text-slate-200">No courses tracked yet</p>
          <p className="text-[11px]">Add online courses, tutorials, or study tracks with module progress.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {courses.map((c) => {
            const pct = Math.round((c.completedModules / Math.max(1, c.totalModules)) * 100);
            return (
              <div
                key={c.id}
                className="p-3.5 rounded-2xl bg-orbit-card border border-white/8 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-white leading-snug">{c.title}</h4>
                    <button
                      type="button"
                      aria-label={`Delete ${c.title}`}
                      onClick={() => onSaveCourses(courses.filter((x) => x.id !== c.id))}
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-400">{c.provider}</div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-num lining-nums tabular-nums">
                    <span className="text-slate-300">
                      {c.completedModules}/{c.totalModules} modules
                    </span>
                    <span className={pct === 100 ? 'text-emerald-400 font-bold' : 'text-indigo-300 font-bold'}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-emerald-400' : 'bg-indigo-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Decrease completed modules"
                      onClick={() => stepProgress(c.id, -1)}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Increase completed modules"
                      onClick={() => stepProgress(c.id, 1)}
                      className="w-7 h-7 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/35 text-emerald-300 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  {c.url && /^https?:\/\//i.test(c.url) && (
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline"
                    >
                      Continue <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
