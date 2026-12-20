import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Trophy, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

interface SnakeXenziaGameProps {
  highScore: number;
  onNewHighScore: (score: number) => void;
}

const COLS = 20;
const ROWS = 16;
const CELL = 28;

type Point = { x: number; y: number };
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

function spawnFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export const SnakeXenziaGame: React.FC<SnakeXenziaGameProps> = ({ highScore, onNewHighScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [nokiaMode, setNokiaMode] = useState(true);
  const [wrapWalls, setWrapWalls] = useState(true);
  const [speedMs, setSpeedMs] = useState(115);
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);

  const snakeRef = useRef<Point[]>([
    { x: 10, y: 8 },
    { x: 9, y: 8 },
    { x: 8, y: 8 },
  ]);
  const dirRef = useRef<Dir>('RIGHT');
  const nextDirRef = useRef<Dir>('RIGHT');
  const foodRef = useRef<Point>({ x: 15, y: 8 });
  const scoreRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = nokiaMode ? '#9BBC0F' : '#0B0D12';
    ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);

    // Subtle pixel grid
    ctx.strokeStyle = nokiaMode ? 'rgba(15, 56, 15, 0.12)' : 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL, 0);
      ctx.lineTo(x * CELL, ROWS * CELL);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL);
      ctx.lineTo(COLS * CELL, y * CELL);
      ctx.stroke();
    }

    // Food
    const f = foodRef.current;
    ctx.fillStyle = nokiaMode ? '#0F380F' : '#F43F5E';
    ctx.fillRect(f.x * CELL + 3, f.y * CELL + 3, CELL - 6, CELL - 6);

    // Snake
    snakeRef.current.forEach((seg, idx) => {
      ctx.fillStyle = nokiaMode
        ? idx === 0
          ? '#0F380F'
          : '#306230'
        : idx === 0
        ? '#34D399'
        : '#10B981';
      ctx.fillRect(seg.x * CELL + 1.5, seg.y * CELL + 1.5, CELL - 3, CELL - 3);
    });
  }, [nokiaMode]);

  const resetGame = useCallback(() => {
    snakeRef.current = [
      { x: 10, y: 8 },
      { x: 9, y: 8 },
      { x: 8, y: 8 },
    ];
    dirRef.current = 'RIGHT';
    nextDirRef.current = 'RIGHT';
    foodRef.current = spawnFood(snakeRef.current);
    scoreRef.current = 0;
    setScore(0);
    setGameOver(false);
    setRunning(true);
    draw();
  }, [draw]);

  const setDirection = useCallback((d: Dir) => {
    const curr = dirRef.current;
    if (
      (curr === 'UP' && d === 'DOWN') ||
      (curr === 'DOWN' && d === 'UP') ||
      (curr === 'LEFT' && d === 'RIGHT') ||
      (curr === 'RIGHT' && d === 'LEFT')
    ) {
      return;
    }
    nextDirRef.current = d;
  }, []);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setDirection('UP');
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setDirection('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setDirection('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setDirection('RIGHT');
      else if (e.key === ' ') {
        if (gameOver) resetGame();
        else setRunning((r) => !r);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameOver, resetGame, setDirection]);

  useEffect(() => {
    if (!running || gameOver) return;
    const timer = window.setInterval(() => {
      dirRef.current = nextDirRef.current;
      const head = snakeRef.current[0];
      let nx = head.x + (dirRef.current === 'RIGHT' ? 1 : dirRef.current === 'LEFT' ? -1 : 0);
      let ny = head.y + (dirRef.current === 'DOWN' ? 1 : dirRef.current === 'UP' ? -1 : 0);

      if (wrapWalls) {
        nx = (nx + COLS) % COLS;
        ny = (ny + ROWS) % ROWS;
      } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        setRunning(false);
        setGameOver(true);
        return;
      }

      const willEat = nx === foodRef.current.x && ny === foodRef.current.y;
      const bodyToCheck = willEat ? snakeRef.current : snakeRef.current.slice(0, -1);
      if (bodyToCheck.some((s) => s.x === nx && s.y === ny)) {
        setRunning(false);
        setGameOver(true);
        return;
      }

      const nextSnake = [{ x: nx, y: ny }, ...snakeRef.current];
      if (willEat) {
        scoreRef.current += 10;
        setScore(scoreRef.current);
        if (scoreRef.current > highScore) onNewHighScore(scoreRef.current);
        foodRef.current = spawnFood(nextSnake);
      } else {
        nextSnake.pop();
      }
      snakeRef.current = nextSnake;
      draw();
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [running, gameOver, wrapWalls, speedMs, highScore, onNewHighScore, draw]);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Header & Controls */}
      <div className="w-full max-w-[568px] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-mono-num">
          <span className="px-3 py-1 rounded-xl bg-orbit-bg border border-white/10 text-white font-bold">
            Score: {score}
          </span>
          <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold inline-flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5" /> Best: {Math.max(highScore, score)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setNokiaMode((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300"
          >
            {nokiaMode ? 'Nokia LCD' : 'Neon Dark'}
          </button>
          <button
            type="button"
            onClick={() => setWrapWalls((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300"
          >
            {wrapWalls ? 'Wrap: ON' : 'Walls: Solid'}
          </button>
          <select
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-slate-200"
          >
            <option value={150} className="bg-orbit-card">Relaxed</option>
            <option value={115} className="bg-orbit-card">Classic</option>
            <option value={75} className="bg-orbit-card">Fast</option>
          </select>
        </div>
      </div>

      {/* Canvas (swipeable, zero-overflow on 390px phones) */}
      <div
        className="relative w-full max-w-[460px] rounded-2xl overflow-hidden border-4 border-white/10 shadow-2xl touch-none select-none"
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
          if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? 'RIGHT' : 'LEFT');
          else setDirection(dy > 0 ? 'DOWN' : 'UP');
        }}
      >
        <canvas ref={canvasRef} width={COLS * CELL} height={ROWS * CELL} className="block w-full h-auto" />
        {(!running || gameOver) && (
          <div className="game-overlay absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="text-lg font-extrabold text-white">
              {gameOver ? `Game Over · Score ${score}` : 'Snake Xenzia'}
            </div>
            <p className="text-[11px] text-slate-300">Swipe board, tap D-pad, or use Arrow Keys / WASD.</p>
            <button
              type="button"
              onClick={gameOver ? resetGame : () => setRunning(true)}
              className="orbit-tap flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
            >
              <Play className="w-4 h-4" /> {gameOver ? 'Play Again' : 'Start Game'}
            </button>
          </div>
        )}
      </div>

      {/* Action Buttons + Thumb-Friendly Touch D-Pad */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          disabled={gameOver}
          className="orbit-tap px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5"
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'Pause' : 'Resume'}
        </button>
        <button
          type="button"
          onClick={resetGame}
          className="orbit-tap px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Restart
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 w-48 select-none">
        <div />
        <button
          type="button"
          aria-label="Move Up"
          onClick={() => setDirection('UP')}
          className="orbit-tap h-14 rounded-2xl bg-white/10 active:bg-emerald-500/35 hover:bg-emerald-500/20 flex items-center justify-center text-white touch-manipulation"
        >
          <ArrowUp className="w-6 h-6" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Left"
          onClick={() => setDirection('LEFT')}
          className="orbit-tap h-14 rounded-2xl bg-white/10 active:bg-emerald-500/35 hover:bg-emerald-500/20 flex items-center justify-center text-white touch-manipulation"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <button
          type="button"
          aria-label="Move Down"
          onClick={() => setDirection('DOWN')}
          className="orbit-tap h-14 rounded-2xl bg-white/10 active:bg-emerald-500/35 hover:bg-emerald-500/20 flex items-center justify-center text-white touch-manipulation"
        >
          <ArrowDown className="w-6 h-6" />
        </button>
        <button
          type="button"
          aria-label="Move Right"
          onClick={() => setDirection('RIGHT')}
          className="orbit-tap h-14 rounded-2xl bg-white/10 active:bg-emerald-500/35 hover:bg-emerald-500/20 flex items-center justify-center text-white touch-manipulation"
        >
          <ArrowRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
