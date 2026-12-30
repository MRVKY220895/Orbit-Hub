import React, { useMemo, useState } from 'react';
import { Award, Download, ShieldCheck, X } from 'lucide-react';

interface MilestoneBadgeModalProps {
  bestStreak: number;
  workoutCount: number;
  onClose: () => void;
}

const THEMES = [
  { id: 'obsidian', label: 'Obsidian', bg1: '#0B0D12', bg2: '#111827', accent: '#10B981', ink: '#F8FAFC' },
  { id: 'sunrise', label: 'Sunrise', bg1: '#1E1B4B', bg2: '#4C1D95', accent: '#FBBF24', ink: '#FFFFFF' },
  { id: 'ocean', label: 'Ocean', bg1: '#082F49', bg2: '#0F172A', accent: '#38BDF8', ink: '#E0F2FE' },
] as const;

export const MilestoneBadgeModal: React.FC<MilestoneBadgeModalProps> = ({
  bestStreak,
  workoutCount,
  onClose,
}) => {
  const badges = useMemo(() => {
    const out: Array<{ id: string; title: string; subtitle: string }> = [
      { id: 'daily', title: 'Consistent Builder', subtitle: 'Showing up daily in Orbit Hub' },
    ];
    if (bestStreak >= 7) out.push({ id: 's7', title: '7-Day Streak', subtitle: 'One full week of focus & consistency' });
    if (bestStreak >= 30) out.push({ id: 's30', title: '30-Day Streak', subtitle: 'One full month of steady momentum' });
    if (workoutCount >= 1) out.push({ id: 'w1', title: 'First Session Complete', subtitle: 'Started the strength journey' });
    if (workoutCount >= 25) out.push({ id: 'w25', title: '25 Workouts Logged', subtitle: 'Steady discipline pays off' });
    if (workoutCount >= 100) out.push({ id: 'w100', title: '100 Workouts Club', subtitle: 'Triple-digit dedication' });
    return out;
  }, [bestStreak, workoutCount]);

  const [selectedId, setSelectedId] = useState(badges[0].id);
  const [themeId, setThemeId] = useState<(typeof THEMES)[number]['id']>('obsidian');
  const activeBadge = badges.find((b) => b.id === selectedId) || badges[0];
  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Accent ring
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(540, 440, 175, 0, Math.PI * 2);
    ctx.stroke();

    // Inner glow fill
    ctx.fillStyle = `${theme.accent}22`;
    ctx.beginPath();
    ctx.arc(540, 440, 160, 0, Math.PI * 2);
    ctx.fill();

    // Crisp geometric medal glyph
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 540, 444);

    // Milestone title & subtitle (strictly privacy-safe!)
    ctx.fillStyle = theme.ink;
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText(activeBadge.title, 540, 720);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 32px system-ui, sans-serif';
    ctx.fillText(activeBadge.subtitle, 540, 790);

    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('ORBIT HUB · MILESTONE BADGE', 540, 960);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `orbit-badge-${activeBadge.id}.png`;
    a.click();
  };

  return (
    <div
      className="orbit-sheet-fade fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Privacy-Safe Milestone Badge"
        className="orbit-enter-soft w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl p-5 pb-safe space-y-4 text-xs"
      >
        <div className="sm:hidden flex justify-center -mt-2 mb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Shareable Milestone Badge</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close badge modal"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Preview */}
        <div
          className="rounded-2xl p-6 text-center space-y-3 border border-white/10"
          style={{ background: `linear-gradient(135deg, ${theme.bg1}, ${theme.bg2})` }}
        >
          <div
            className="w-20 h-20 rounded-full mx-auto flex items-center justify-center border-2"
            style={{ borderColor: theme.accent, backgroundColor: `${theme.accent}22`, color: theme.accent }}
          >
            <Award className="w-9 h-9" />
          </div>
          <div>
            <div className="text-lg font-extrabold" style={{ color: theme.ink }}>
              {activeBadge.title}
            </div>
            <div className="text-xs text-slate-300/80 mt-0.5">{activeBadge.subtitle}</div>
          </div>
          <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300/90">
            <ShieldCheck className="w-3 h-3" /> Zero private numbers shared
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedId(b.id)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                selectedId === b.id
                  ? 'bg-emerald-500/18 border-emerald-500/40 text-emerald-300'
                  : 'bg-orbit-bg border-white/8 text-slate-400'
              }`}
            >
              {b.title}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer ${
                  themeId === t.id
                    ? 'border-white text-white bg-white/10'
                    : 'border-white/10 text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download PNG
          </button>
        </div>
      </div>
    </div>
  );
};
