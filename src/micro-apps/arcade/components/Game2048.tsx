import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  RotateCcw,
  Trophy,
  Undo2,
} from 'lucide-react';
import { isTypingInInput, playArcadeSfx } from '../arcadeAudio';
import { hasAnyLegalMove2048, maxTile2048, slideRow2048 } from '../arcadeEngine';

interface Game2048Props {
  highScore: number;
  onNewHighScore: (score: number) => void;
  onGameEnd?: (score: number) => void;
}

type BoardSize = 4 | 5;
type Saved2048State = {
  grid: number[][];
  score: number;
  moves: number;
  wonShown: boolean;
};

function storageKey(size: BoardSize): string {
  return `orbit_2048_state_v2_${size}`;
}

function emptyGrid(size: BoardSize): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

function addRandomTile(grid: number[][]): { grid: number[][]; spawnedIdx: number } {
  const size = grid.length;
  const next = grid.map((r) => [...r]);
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (next[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return { grid: next, spawnedIdx: -1 };
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return { grid: next, spawnedIdx: r * size + c };
}

function freshBoard(size: BoardSize): Saved2048State {
  const a = addRandomTile(emptyGrid(size));
  const b = addRandomTile(a.grid);
  return { grid: b.grid, score: 0, moves: 0, wonShown: false };
}

function loadSaved(size: BoardSize): Saved2048State {
  try {
    const raw = localStorage.getItem(storageKey(size));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Saved2048State>;
      if (Array.isArray(parsed.grid) && parsed.grid.length === size && parsed.grid.every((r) => Array.isArray(r) && r.length === size)) {
        return {
          grid: parsed.grid,
          score: Number(parsed.score || 0),
          moves: Number(parsed.moves || 0),
          wonShown: Boolean(parsed.wonShown),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return freshBoard(size);
}

function tileStyle(val: number): string {
  switch (val) {
    case 0: return 'bg-white/[0.04] text-transparent';
    case 2: return 'bg-slate-800 text-slate-100 border border-white/8';
    case 4: return 'bg-slate-700 text-white border border-white/10';
    case 8: return 'bg-amber-500/85 text-slate-950';
    case 16: return 'bg-orange-500 text-slate-950';
    case 32: return 'bg-rose-500 text-white';
    case 64: return 'bg-pink-500 text-white';
    case 128: return 'bg-indigo-500 text-white';
    case 256: return 'bg-cyan-500 text-slate-950';
    case 512: return 'bg-emerald-500 text-slate-950';
    case 1024: return 'bg-emerald-400 text-slate-950';
    case 2048: return 'bg-yellow-400 text-slate-950 ring-2 ring-yellow-200/70';
    default: return 'bg-fuchsia-400 text-slate-950';
  }
}

export const Game2048: React.FC<Game2048Props> = ({ highScore, onNewHighScore, onGameEnd }) => {
  const [size, setSize] = useState<BoardSize>(4);
  const [board, setBoard] = useState<Saved2048State>(() => loadSaved(4));
  const [undoSnap, setUndoSnap] = useState<Saved2048State | null>(null);
  const [spawnIdx, setSpawnIdx] = useState<number>(-1);
  const [mergedSet, setMergedSet] = useState<Set<number>>(() => new Set());
  const [gainPopup, setGainPopup] = useState<{ val: number; id: number } | null>(null);
  const [winOverlay, setWinOverlay] = useState(false);
  const [showPad, setShowPad] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : true
  );
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const isGameOver = !hasAnyLegalMove2048(board.grid);
  const bestTile = maxTile2048(board.grid);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey(size), JSON.stringify(board));
    } catch {
      // ignore storage errors
    }
  }, [size, board]);

  const switchSize = (nextSize: BoardSize) => {
    if (nextSize === size) return;
    setSize(nextSize);
    setBoard(loadSaved(nextSize));
    setUndoSnap(null);
    setWinOverlay(false);
    setSpawnIdx(-1);
    setMergedSet(new Set());
  };

  const reset = useCallback(() => {
    setBoard(freshBoard(size));
    setUndoSnap(null);
    setWinOverlay(false);
    setSpawnIdx(-1);
    setMergedSet(new Set());
    setGainPopup(null);
  }, [size]);

  const undo = useCallback(() => {
    if (!undoSnap) return;
    setBoard(undoSnap);
    setUndoSnap(null);
    setWinOverlay(false);
    playArcadeSfx('undo', 10);
  }, [undoSnap]);

  const move = useCallback(
    (dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
      if (winOverlay) return;
      setBoard((prev) => {
        const n = prev.grid.length;
        let gainedTotal = 0;
        const mergedCells = new Set<number>();
        let nextGrid = prev.grid.map((r) => [...r]);

        if (dir === 'LEFT') {
          nextGrid = nextGrid.map((row, r) => {
            const res = slideRow2048(row);
            gainedTotal += res.gained;
            res.mergedIndices.forEach((c) => mergedCells.add(r * n + c));
            return res.next;
          });
        } else if (dir === 'RIGHT') {
          nextGrid = nextGrid.map((row, r) => {
            const res = slideRow2048([...row].reverse());
            gainedTotal += res.gained;
            res.mergedIndices.forEach((c) => mergedCells.add(r * n + (n - 1 - c)));
            return res.next.reverse();
          });
        } else if (dir === 'UP') {
          const cols = Array.from({ length: n }, (_, c) => nextGrid.map((r) => r[c]));
          const slid = cols.map((col, c) => {
            const res = slideRow2048(col);
            gainedTotal += res.gained;
            res.mergedIndices.forEach((r) => mergedCells.add(r * n + c));
            return res.next;
          });
          nextGrid = Array.from({ length: n }, (_, r) => slid.map((c) => c[r]));
        } else {
          const cols = Array.from({ length: n }, (_, c) => nextGrid.map((r) => r[c]).reverse());
          const slid = cols.map((col, c) => {
            const res = slideRow2048(col);
            gainedTotal += res.gained;
            res.mergedIndices.forEach((r) => mergedCells.add((n - 1 - r) * n + c));
            return res.next.reverse();
          });
          nextGrid = Array.from({ length: n }, (_, r) => slid.map((c) => c[r]));
        }

        const changed = nextGrid.some((row, r) => row.some((v, c) => v !== prev.grid[r][c]));
        if (!changed) return prev;

        setUndoSnap(prev);
        const { grid: spawnedGrid, spawnedIdx } = addRandomTile(nextGrid);
        setSpawnIdx(spawnedIdx);
        setMergedSet(mergedCells);

        const nextScore = prev.score + gainedTotal;
        if (gainedTotal > 0) {
          playArcadeSfx('merge', 10);
          setGainPopup({ val: gainedTotal, id: Date.now() });
          if (size === 4 && nextScore > highScore) onNewHighScore(nextScore);
        } else {
          playArcadeSfx('move', 5);
        }

        const hit2048 = !prev.wonShown && maxTile2048(spawnedGrid) >= 2048;
        if (hit2048) {
          playArcadeSfx('win', 35);
          setWinOverlay(true);
          if (size === 4) onGameEnd?.(nextScore);
        } else if (!hasAnyLegalMove2048(spawnedGrid)) {
          playArcadeSfx('gameover', 40);
          if (size === 4) onGameEnd?.(nextScore);
        }

        return {
          grid: spawnedGrid,
          score: nextScore,
          moves: prev.moves + 1,
          wonShown: prev.wonShown || hit2048,
        };
      });
    },
    [winOverlay, size, highScore, onNewHighScore, onGameEnd]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
      }
      if (k === 'arrowleft' || k === 'a') move('LEFT');
      else if (k === 'arrowright' || k === 'd') move('RIGHT');
      else if (k === 'arrowup' || k === 'w') move('UP');
      else if (k === 'arrowdown' || k === 's') move('DOWN');
      else if (k === 'z') undo();
      else if (k === 'r') reset();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, undo, reset]);

  const tileTextCls = (val: number) => {
    if (size === 5) {
      if (val >= 1024) return 'text-xs sm:text-base';
      return 'text-sm sm:text-xl';
    }
    if (val >= 1024) return 'text-base sm:text-2xl';
    return 'text-xl sm:text-3xl';
  };

  return (
    <div className="flex flex-col items-center gap-3.5 w-full">
      {/* Header Controls */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
        <div className="flex items-center gap-1.5 relative">
          <span className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-white font-semibold">
            {board.score}
          </span>
          {gainPopup && (
            <span
              key={gainPopup.id}
              className="arcade-tile-pop absolute -top-5 left-2 text-[10.5px] font-bold text-emerald-400 pointer-events-none"
            >
              +{gainPopup.val}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-300 font-semibold inline-flex items-center gap-1">
            <Trophy className="w-3 h-3" /> {Math.max(highScore, size === 4 ? board.score : 0)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-lg bg-orbit-bg border border-white/10">
            {([4, 5] as BoardSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => switchSize(sz)}
                className={`px-2 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                  size === sz ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!undoSnap}
            onClick={undo}
            aria-label="Undo move"
            title="Undo last move (Z)"
            className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowPad((v) => !v)}
            title="Toggle arrows"
            className={`p-1.5 rounded-lg border cursor-pointer ${
              showPad ? 'bg-amber-500/15 border-amber-500/35 text-amber-300' : 'bg-white/[0.04] border-white/8 text-slate-400'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={reset}
            aria-label="Restart 2048"
            className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Board (works with both Touch swipe & Mouse drag!) */}
      <div
        className={`relative p-2.5 sm:p-3 rounded-2xl bg-orbit-bg border border-white/10 grid ${
          size === 5 ? 'grid-cols-5 gap-1.5 sm:gap-2' : 'grid-cols-4 gap-2 sm:gap-2.5'
        } w-full max-w-[340px] sm:max-w-[420px] aspect-square touch-none select-none`}
        onPointerDown={(e) => {
          dragStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = dragStartRef.current;
          dragStartRef.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'RIGHT' : 'LEFT');
          else move(dy > 0 ? 'DOWN' : 'UP');
        }}
      >
        {board.grid.flat().map((val, idx) => {
          const anim = mergedSet.has(idx)
            ? 'arcade-tile-merge'
            : idx === spawnIdx && val > 0
            ? 'arcade-tile-pop'
            : '';
          return (
            <div
              key={`${idx}_${val}`}
              className={`rounded-xl flex items-center justify-center font-mono-num font-bold ${tileTextCls(val)} ${tileStyle(val)} ${anim}`}
            >
              {val > 0 ? val : ''}
            </div>
          );
        })}

        {(isGameOver || winOverlay) && (
          <div className="game-overlay absolute inset-0 rounded-2xl bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="text-xl font-semibold text-white">
              {winOverlay ? '2048 Reached!' : 'No More Moves'}
            </div>
            <p className="text-xs text-slate-300 font-mono-num">
              Score {board.score} · Top Tile {bestTile} · {board.moves} moves
            </p>
            <div className="flex gap-2">
              {winOverlay && (
                <button
                  type="button"
                  onClick={() => setWinOverlay(false)}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  Keep Going
                </button>
              )}
              {isGameOver && undoSnap && (
                <button
                  type="button"
                  onClick={undo}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={reset}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-xs font-semibold text-slate-950 cursor-pointer"
              >
                New Game
              </button>
            </div>
          </div>
        )}
      </div>

      {showPad && (
        <div className="grid grid-cols-3 gap-1.5 w-48 select-none">
          <div />
          <button type="button" aria-label="Slide Up" onPointerDown={(e) => { e.preventDefault(); move('UP'); }} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-amber-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer">
            <ArrowUp className="w-5 h-5" />
          </button>
          <div />
          <button type="button" aria-label="Slide Left" onPointerDown={(e) => { e.preventDefault(); move('LEFT'); }} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-amber-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Slide Down" onPointerDown={(e) => { e.preventDefault(); move('DOWN'); }} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-amber-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer">
            <ArrowDown className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Slide Right" onPointerDown={(e) => { e.preventDefault(); move('RIGHT'); }} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-amber-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer">
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      )}

      <p className="text-[11px] text-slate-500 text-center">
        Swipe/drag board, use Arrows or WASD · Z to Undo · Auto-saved{size === 5 ? ' (5×5 casual)' : ''}.
      </p>
    </div>
  );
};
