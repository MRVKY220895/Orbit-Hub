import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { computePlateBreakdown } from '../fitnessAnalytics';
import { PLATE_COLOR_MAP } from './habitsMeta';

interface PlateCalculatorModalProps {
  initialKg?: number;
}

const PRESETS = [40, 60, 80, 100, 120, 140];

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({ initialKg = 60 }) => {
  const [targetKg, setTargetKg] = useState(initialKg > 0 ? initialKg : 60);
  const [barKg, setBarKg] = useState(20);
  const breakdown = computePlateBreakdown(targetKg, barKg);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-orbit-bg border border-white/8 p-3 space-y-1.5">
          <div className="text-[10px] uppercase font-bold text-slate-400">Target Total (kg)</div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTargetKg((w) => Math.max(0, w - 2.5))}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white cursor-pointer"
              aria-label="Decrease weight"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              step="2.5"
              value={targetKg}
              onChange={(e) => setTargetKg(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-full text-center font-mono-num font-bold text-sm bg-orbit-card border border-white/10 rounded-lg py-1 text-white"
            />
            <button
              type="button"
              onClick={() => setTargetKg((w) => w + 2.5)}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white cursor-pointer"
              aria-label="Increase weight"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-orbit-bg border border-white/8 p-3 space-y-1.5">
          <div className="text-[10px] uppercase font-bold text-slate-400">Barbell Weight</div>
          <div className="grid grid-cols-3 gap-1">
            {[20, 15, 10].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBarKg(b)}
                className={`py-1.5 rounded-lg text-xs font-mono-num font-bold border cursor-pointer ${
                  barKg === b
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-orbit-card border-white/10 text-slate-400'
                }`}
              >
                {b}kg
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((kg) => (
          <button
            key={kg}
            type="button"
            onClick={() => setTargetKg(kg)}
            className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold border cursor-pointer ${
              targetKg === kg
                ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
                : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
            }`}
          >
            {kg} kg
          </button>
        ))}
      </div>

      {/* Visual per-side barbell sleeve */}
      <div className="rounded-2xl bg-orbit-bg border border-white/8 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-300">Load Each Side</span>
          <span className="font-mono-num font-extrabold text-emerald-400">
            {breakdown.perSideKg} kg / side
          </span>
        </div>

        <div className="flex items-center justify-center gap-1 min-h-[76px] py-2">
          <div className="h-3 w-12 rounded-l-full bg-slate-500/60" />
          <div className="w-2.5 h-8 rounded bg-slate-400/80" />
          {breakdown.platesPerSide.length === 0 ? (
            <span className="px-3 text-xs text-slate-400">Empty {barKg} kg bar</span>
          ) : (
            breakdown.platesPerSide.flatMap((item) =>
              Array.from({ length: item.count }, (_, idx) => {
                const heightPx = Math.max(32, Math.min(72, 26 + item.kg * 1.9));
                return (
                  <div
                    key={`${item.kg}-${idx}`}
                    style={{ height: heightPx }}
                    className={`min-w-[26px] px-1 rounded-md border flex items-center justify-center text-[10px] font-mono-num font-extrabold shadow ${
                      PLATE_COLOR_MAP[item.kg] || 'bg-slate-600 text-white'
                    }`}
                  >
                    {item.kg}
                  </div>
                );
              })
            )
          )}
          <div className="h-3 flex-1 max-w-[32px] rounded-r bg-slate-500/50" />
        </div>

        <div className="text-[11px] text-slate-400 flex items-center justify-between border-t border-white/6 pt-2">
          <span>
            Achieved: <strong className="font-mono-num text-white">{breakdown.achievedKg} kg</strong>
          </span>
          {breakdown.remainderPerSideKg > 0 && (
            <span className="text-amber-400">
              ±{breakdown.remainderPerSideKg} kg/side remainder
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
