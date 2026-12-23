import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, Eye, EyeOff, Flame, Share2, X } from 'lucide-react';
import { loadMicroAppData } from '../core/db';
import {
  buildMonthlyReceiptData,
  listReceiptMonths,
  renderReceiptCanvas,
  type MonthlyReceiptData,
} from '../core/receiptCard';
import { buildOrbitDeepLink } from '../core/socialShare';
import { SocialShareBar } from './SocialShareBar';
import type { UserProfile } from '../core/types';
import type { FinanceDatabase } from '../micro-apps/finance/types';
import type { HabitsDatabase } from '../micro-apps/habits/types';
import type { TasksDatabase } from '../micro-apps/tasks/types';
import type { TravelDatabase } from '../micro-apps/travel/types';

interface MonthlyReceiptModalProps {
  isOpen: boolean;
  profile: UserProfile;
  onClose: () => void;
}

export const MonthlyReceiptModal: React.FC<MonthlyReceiptModalProps> = ({
  isOpen,
  profile,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [data, setData] = useState<MonthlyReceiptData | null>(null);
  const [months, setMonths] = useState<string[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [rawLoaded, setRawLoaded] = useState<{
    fin: FinanceDatabase | null;
    habits: HabitsDatabase | null;
    tasks: TasksDatabase | null;
    travel: TravelDatabase | null;
  } | null>(null);
  const [roastMode, setRoastMode] = useState(true);
  const [showAmounts, setShowAmounts] = useState(false); // Privacy-first default!
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.all([
      loadMicroAppData<FinanceDatabase>(profile.id, 'finance'),
      loadMicroAppData<HabitsDatabase>(profile.id, 'habits'),
      loadMicroAppData<TasksDatabase>(profile.id, 'tasks'),
      loadMicroAppData<TravelDatabase>(profile.id, 'travel'),
    ]).then(([fin, habits, tasks, travel]) => {
      if (!active) return;
      const available = listReceiptMonths(fin);
      setMonths(available);
      setRawLoaded({ fin, habits, tasks, travel });
      setSelectedMonth((prev) => (prev && available.includes(prev) ? prev : available[0] || ''));
    });
    return () => {
      active = false;
    };
  }, [isOpen, profile.id]);

  useEffect(() => {
    if (!isOpen || !rawLoaded) return;
    setData(
      buildMonthlyReceiptData({
        profileName: profile.name,
        currency: profile.currency || 'INR',
        fin: rawLoaded.fin,
        habits: rawLoaded.habits,
        tasks: rawLoaded.tasks,
        travel: rawLoaded.travel,
        monthKey: selectedMonth || undefined,
      })
    );
  }, [isOpen, rawLoaded, selectedMonth, profile.name, profile.currency]);

  useEffect(() => {
    if (!isOpen || !data || !canvasRef.current) return;
    renderReceiptCanvas(canvasRef.current, data, { roastMode, showAmounts });
  }, [isOpen, data, roastMode, showAmounts]);

  if (!isOpen) return null;

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2200);
  };

  const handleDownload = () => {
    const c = canvasRef.current;
    if (!c || !data) return;
    const url = c.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `Orbit-Receipt-${data.monthKey}.png`;
    a.click();
    flash('Saved 9:16 Story PNG!');
  };

  const handleShare = async () => {
    const c = canvasRef.current;
    if (!c || !data) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
      if (blob && navigator.share && navigator.canShare) {
        const file = new File([blob], `Orbit-Receipt-${data.monthKey}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `My ${data.monthLabel} Orbit Receipt`,
            text: `${roastMode ? data.roastLine : data.cleanLine}\nMade free with Orbit Hub: https://orbit-hub-66a1c.web.app`,
          });
          return;
        }
      }
    } catch {
      // fall through to download
    }
    handleDownload();
  };

  const handleCopyCaption = async () => {
    if (!data) return;
    const txt =
      `My ${data.monthLabel} Orbit Receipt 🧾\n` +
      `• SaaS Budget App Tax Paid: ${data.currency === 'INR' ? '₹0' : '$0'}\n` +
      `• ${roastMode ? data.roastLine : data.cleanLine}\n` +
      `Built private & local-first: https://orbit-hub-66a1c.web.app`;
    try {
      await navigator.clipboard.writeText(txt);
      flash('Caption copied!');
    } catch {
      flash('Copy unavailable in this browser.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Orbit Monthly Receipt Card"
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-orbit-card border border-white/12 p-4 sm:p-5 space-y-3.5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-white">Monthly Receipt &amp; Roast</h2>
            <p className="text-[11px] text-slate-400">
              100% local 9:16 Story card — amounts stay hidden unless you toggle them on.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Monthly Receipt"
            className="w-8 h-8 rounded-xl bg-white/[0.06] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {months.length > 1 && (
            <select
              aria-label="Receipt month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-white/10 bg-orbit-bg text-xs font-mono-num text-white focus:border-cyan-400 focus:outline-none cursor-pointer"
            >
              {months.map((mk) => {
                const [y, m] = mk.split('-').map(Number);
                const lbl = new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-US', {
                  month: 'short',
                  year: 'numeric',
                });
                return (
                  <option key={mk} value={mk} className="bg-orbit-card text-white">
                    {lbl}
                  </option>
                );
              })}
            </select>
          )}
          <button
            type="button"
            aria-pressed={roastMode}
            onClick={() => setRoastMode((v) => !v)}
            className={`orbit-tap flex-1 px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
              roastMode
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                : 'border-white/10 bg-orbit-bg text-slate-300'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" /> {roastMode ? 'Roast' : 'Clean'}
          </button>
          <button
            type="button"
            aria-pressed={showAmounts}
            onClick={() => setShowAmounts((v) => !v)}
            className={`orbit-tap flex-1 px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
              showAmounts
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {showAmounts ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
            {showAmounts ? 'Amounts Shown' : 'Amounts Hidden'}
          </button>
        </div>

        <div className="flex justify-center bg-black/40 rounded-2xl p-2 border border-white/8">
          <canvas
            ref={canvasRef}
            className="w-full max-w-[240px] sm:max-w-[260px] h-auto rounded-xl shadow-lg"
          />
        </div>

        {notice && (
          <p className="text-center text-[11px] font-semibold text-emerald-300">{notice}</p>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="orbit-tap py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="orbit-tap py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
          <button
            type="button"
            onClick={handleCopyCaption}
            className="orbit-tap py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Caption
          </button>
        </div>

        {data && (
          <SocialShareBar
            title={`My ${data.monthLabel} Orbit Receipt`}
            text={`My ${data.monthLabel} Orbit Receipt 🧾 · ${roastMode ? data.roastLine : data.cleanLine}`}
            url={buildOrbitDeepLink({ ref: 'receipt', app: 'finance' })}
            hashtags={['orbithub', 'personalfinance']}
            getFile={async () => {
              const c = canvasRef.current;
              if (!c) return null;
              const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
              return blob ? new File([blob], `Orbit-Receipt-${data.monthKey}.png`, { type: 'image/png' }) : null;
            }}
            onNotify={flash}
          />
        )}
      </div>
    </div>
  );
};
