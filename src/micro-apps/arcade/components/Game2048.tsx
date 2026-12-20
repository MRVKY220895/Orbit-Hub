import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

interface Game2048Props {
  highScore: number;
  onNewHighScore: (score: number) => void;
}

const SIZE = 4;

function emptyGrid(): number[][] {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function addRandomTile(grid: number[][]): number[][] {
  const next = grid.map((r) => [...r]);
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (next[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return next;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideRowLeft(row: number[]): { next: number[]; gained: number } {
  const filtered = row.filter((n) => n !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < filtered.length; i++) {
    if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
      const merged = filtered[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(filtered[i]);
    }
  }
  while (out.length < SIZE) out.push(0);
  return { next: out, gained };
}

function tileStyle(val: number): string {
  switch (val) {
    case 0:
      return 'bg-white/5 text-transparent';
    case 2:
      return 'bg-slate-800 text-slate-100';
    case 4:
      return 'bg-slate-700 text-white';
    case 8:
      return 'bg-amber-500/80 text-slate-950';
    case 16:
      return 'bg-orange-500 text-slate-950';
    case 32:
      return 'bg-rose-500 text-white';
    case 64:
      return 'bg-pink-500 text-white';
    case 128:
      return 'bg-indigo-500 text-white';
    case 256:
      return 'bg-cyan-500 text-slate-950';
    case 512:
      return 'bg-emerald-500 text-slate-950';
    case 1024:
      return 'bg-emerald-400 text-slate-950';
    default:
      return 'bg-yellow-400 text-slate-950';
  }
}

export const Game2048: React.FC<Game2048Props> = ({ highScore, onNewHighScore }) => {
  const [grid, setGrid] = useState<number[][]>(() => addRandomTile(addRandomTile(emptyGrid())));
  const [score, setScore] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const reset = () => {
    setGrid(addRandomTile(addRandomTile(emptyGrid())));
    setScore(0);
  };

  const move = useCallback(
    (dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
      setGrid((prev) => {
        let gainedTotal = 0;
        let next = prev.map((r) => [...r]);

        const applyLeft = (g: number[][]) =>
          g.map((row) => {
            const res = slideRowLeft(row);
            gainedTotal += res.gained;
            return res.next;
          });

        if (dir === 'LEFT') {
          next = applyLeft(next);
        } else if (dir === 'RIGHT') {
          next = applyLeft(next.map((r) => [...r].reverse())).map((r) => r.reverse());
        } else if (dir === 'UP') {
          const trans = Array.from({ length: SIZE }, (_, c) => next.map((r) => r[c]));
          const slid = applyLeft(trans);
          next = Array.from({ length: SIZE }, (_, r) => slid.map((c) => c[r]));
        } else {
          const trans = Array.from({ length: SIZE }, (_, c) => next.map((r) => r[c]).reverse());
          const slid = applyLeft(trans).map((r) => r.reverse());
          next = Array.from({ length: SIZE }, (_, r) => slid.map((c) => c[r]));
        }

        const changed = JSON.stringify(next) !== JSON.stringify(prev);
        if (!changed) return prev;

        if (gainedTotal > 0) {
          setScore((s) => {
            const updated = s + gainedTotal;
            if (updated > highScore) onNewHighScore(updated);
            return updated;
          });
        }
        return addRandomTile(next);
      });
    },
    [highScore, onNewHighScore]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a') move('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd') move('RIGHT');
      else if (e.key === 'ArrowUp' || e.key === 'w') move('UP');
      else if (e.key === 'ArrowDown' || e.key === 's') move('DOWN');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full max-w-[440px] flex items-center justify-between text-xs font-mono-num">
        <span className="px-3 py-1 rounded-xl bg-orbit-bg border border-white/10 text-white font-bold">
          Score: {score}
        </span>
        <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold inline-flex items-center gap-1">
          <Trophy className="w-3.5 h-3.5" /> Best: {Math.max(highScore, score)}
        </span>
        <button
          type="button"
          onClick={reset}
          className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      <div
        className="p-2.5 sm:p-3.5 rounded-2xl bg-orbit-bg border border-white/10 grid grid-cols-4 gap-2 sm:gap-3 w-full max-w-[340px] sm:max-w-[420px] aspect-square touch-none select-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          const t = e.changedTouches[0];
          touchStartRef.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
          if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'RIGHT' : 'LEFT');
          else move(dy > 0 ? 'DOWN' : 'UP');
        }}
      >
        {grid.flat().map((val, idx) => (
          <div
            key={idx}
            className={`rounded-xl flex items-center justify-center font-mono-num font-extrabold text-xl sm:text-3xl transition-all ${tileStyle(
              val
            )}`}
          >
            {val > 0 ? val : ''}
          </div>
        ))}
      </div>

      {/* Optional compact mobile swipe buttons */}
      <div className="sm:hidden grid grid-cols-3 gap-1.5 w-44 select-none">
        <div />
        <button type="button" aria-label="Slide Up" onClick={() => move('UP')} className="orbit-tap h-11 rounded-xl bg-white/10 active:bg-amber-500/30 flex items-center justify-center text-white">
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button type="button" aria-label="Slide Left" onClick={() => move('LEFT')} className="orbit-tap h-11 rounded-xl bg-white/10 active:bg-amber-500/30 flex items-center justify-center text-white">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Slide Down" onClick={() => move('DOWN')} className="orbit-tap h-11 rounded-xl bg-white/10 active:bg-amber-500/30 flex items-center justify-center text-white">
          <ArrowDown className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Slide Right" onClick={() => move('RIGHT')} className="orbit-tap h-11 rounded-xl bg-white/10 active:bg-amber-500/30 flex items-center justify-center text-white">
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      <p className="text-[11px] text-slate-400 text-center">Swipe board, tap arrows, or use Arrow Keys / WASD.</p>
    </div>
  );
};
