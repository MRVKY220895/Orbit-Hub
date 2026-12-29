import React, { useMemo, useState } from 'react';
import { Moon, Star } from 'lucide-react';
import type { DailyWellnessLog } from '../types';

interface SleepLogCardProps {
  todayKey: string;
  dailyWellness: Record<string, DailyWellnessLog>;
  onSaveSleep: (dateKey: string, patch: Partial<DailyWellnessLog>) => void;
}

function computeSleepMinutes(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return 0;
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff <= 0) diff += 24 * 60;
  return Math.min(diff, 18 * 60);
}

function fmtHrs(mins?: number): string {
  if (!mins || mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export const SleepLogCard: React.FC<SleepLogCardProps> = ({
  todayKey,
  dailyWellness,
  onSaveSleep,
}) => {
  const current = dailyWellness[todayKey] || {};
  const [start, setStart] = useState(current.sleepStart || '23:00');
  const [end, setEnd] = useState(current.sleepEnd || '07:00');
  const [quality, setQuality] = useState<1 | 2 | 3 | 4 | 5>(current.sleepQuality || 4);
  const [savedNotice, setSavedNotice] = useState(false);

  const last7 = useMemo(() => {
    const out: Array<{ label: string; mins: number; key: string }> = [];
    const now = new Date(`${todayKey}T00:00:00`);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      out.push({
        key,
        label: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
        mins: dailyWellness[key]?.sleepMinutes || 0,
      });
    }
    return out;
  }, [dailyWellness, todayKey]);

  const handleSave = () => {
    const mins = computeSleepMinutes(start, end);
    onSaveSleep(todayKey, {
      sleepStart: start,
      sleepEnd: end,
      sleepMinutes: mins,
      sleepQuality: quality,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="rounded-2xl bg-orbit-card border border-indigo-500/20 p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Moon className="w-4 h-4 text-indigo-300" />
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">Sleep Log</h3>
            <p className="text-[10.5px] text-slate-400">
              Today: <strong className="font-mono-num text-white">{fmtHrs(current.sleepMinutes)}</strong>
              {current.sleepQuality ? ` · ${current.sleepQuality}/5` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-end gap-1 h-8">
          {last7.map((d) => {
            const pct = Math.min(100, Math.round((d.mins / 540) * 100));
            return (
              <div key={d.key} className="flex flex-col items-center gap-0.5" title={`${d.key}: ${fmtHrs(d.mins)}`}>
                <div className="w-2.5 h-5 rounded-sm bg-white/8 overflow-hidden flex items-end">
                  <div
                    className={`w-full rounded-sm ${
                      d.mins >= 420 ? 'bg-emerald-400' : d.mins > 0 ? 'bg-indigo-400' : ''
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[9.5px] text-slate-500 leading-none">{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
        <label className="space-y-1">
          <span className="text-[10px] font-semibold text-slate-400 block">Bedtime</span>
          <input
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white font-mono-num"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-semibold text-slate-400 block">Wake</span>
          <input
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white font-mono-num"
          />
        </label>
        <div className="space-y-1">
          <span className="text-[10px] font-semibold text-slate-400 block">Quality</span>
          <div className="flex items-center gap-0.5 h-[30px]">
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Sleep quality ${n}`}
                onClick={() => setQuality(n)}
                className="p-0.5 cursor-pointer"
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    n <= quality ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="py-1.5 px-3 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-indigo-300 font-bold text-xs cursor-pointer transition h-[30px]"
        >
          {savedNotice ? 'Saved!' : `Log ${fmtHrs(computeSleepMinutes(start, end))}`}
        </button>
      </div>
    </div>
  );
};
