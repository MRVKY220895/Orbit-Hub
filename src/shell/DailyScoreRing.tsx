import React from 'react';
import type { DailyScoreResult } from '../core/dailyScore';

interface DailyScoreRingProps {
  result: DailyScoreResult;
  size?: number;
  stroke?: number;
  onClick?: () => void;
  showLabel?: boolean;
}

export const DailyScoreRing: React.FC<DailyScoreRingProps> = ({
  result,
  size = 44,
  stroke = 4,
  onClick,
  showLabel = false,
}) => {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, result.score));
  const offset = circ * (1 - pct / 100);
  const color =
    pct >= 80 ? '#10B981' : pct >= 45 ? '#38BDF8' : pct > 0 ? '#F59E0B' : 'rgba(148,163,184,0.35)';

  const ring = (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={`Daily score ${pct} percent`}
      title={`Daily Score ${pct}% · ${result.pillars
        .filter((p) => p.active)
        .map((p) => `${p.label} ${p.pct}%`)
        .join(' · ')}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.2)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="orbit-arc-smooth"
        />
      </svg>
      <span
        className="absolute font-mono-num lining-nums tabular-nums font-extrabold text-white leading-none"
        style={{ fontSize: size >= 60 ? 15 : 10.5 }}
      >
        {pct}%
      </span>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="orbit-tap inline-flex items-center gap-2 cursor-pointer focus:outline-none"
      >
        {ring}
        {showLabel && (
          <span className="text-left leading-tight">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Daily Score
            </span>
            <span className="block text-[11px] font-semibold text-white">
              Calm reset daily
            </span>
          </span>
        )}
      </button>
    );
  }
  return ring;
};
