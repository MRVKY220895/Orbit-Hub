import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { isTypingInInput, playArcadeSfx } from '../arcadeAudio';
import { enqueueSnakeDir, type SnakeDir } from '../arcadeEngine';

interface SnakeXenziaGameProps {
  highScore: number;
  onNewHighScore: (score: number) => void;
  onGameEnd?: (score: number) => void;
}

const COLS = 20;
const ROWS = 16;
const CELL = 26;
const BONUS_EVERY = 5;
const BONUS_DURATION_MS = 6500;

type Point = { x: number; y: number };
type FloatingText = { x: number; y: number; text: string; createdAt: number; color: string };
type SpeedPreset = 'relaxed' | 'classic' | 'fast' | 'adaptive';

function spawnFreeCell(occupied: Point[]): Point {
  const taken = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export const SnakeXenziaGame: React.FC<SnakeXenziaGameProps> = ({
  highScore,
  onNewHighScore,
  onGameEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [nokiaMode, setNokiaMode] = useState(true);
  const [wrapWalls, setWrapWalls] = useState(true);
  const [speedMode, setSpeedMode] = useState<SpeedPreset>('adaptive');
  const [showPad, setShowPad] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768 : true
  );
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [foodsEaten, setFoodsEaten] = useState(0);
  const [length, setLength] = useState(3);
  const [isNewBest, setIsNewBest] = useState(false);

  const snakeRef = useRef<Point[]>([
    { x: 10, y: 8 },
    { x: 9, y: 8 },
    { x: 8, y: 8 },
  ]);
  const dirRef = useRef<SnakeDir>('RIGHT');
  const dirQueueRef = useRef<SnakeDir[]>([]);
  const foodRef = useRef<Point>({ x: 15, y: 8 });
  const bonusRef = useRef<{ pos: Point; expiresAt: number } | null>(null);
  const floatersRef = useRef<FloatingText[]>([]);
  const scoreRef = useRef(0);
  const foodsRef = useRef(0);
  const startBestRef = useRef(highScore);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const tickMs =
    speedMode === 'relaxed'
      ? 145
      : speedMode === 'classic'
      ? 110
      : speedMode === 'fast'
      ? 72
      : Math.max(66, 130 - Math.floor(foodsEaten / 3) * 7);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = COLS * CELL;
    const H = ROWS * CELL;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = nokiaMode ? '#9BBC0F' : '#090C12';
    ctx.fillRect(0, 0, W, H);

    // Subtle dot-matrix / grid
    ctx.strokeStyle = nokiaMode ? 'rgba(15, 56, 15, 0.10)' : 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL, 0);
      ctx.lineTo(x * CELL, H);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL);
      ctx.lineTo(W, y * CELL);
      ctx.stroke();
    }

    // Solid-wall border cue
    if (!wrapWalls) {
      ctx.strokeStyle = nokiaMode ? '#0F380F' : 'rgba(244,63,94,0.6)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    }

    // Regular food
    const f = foodRef.current;
    const fx = f.x * CELL + CELL / 2;
    const fy = f.y * CELL + CELL / 2;
    ctx.fillStyle = nokiaMode ? '#0F380F' : '#F43F5E';
    ctx.beginPath();
    ctx.arc(fx, fy, CELL * 0.34, 0, Math.PI * 2);
    ctx.fill();
    if (!nokiaMode) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(fx - 3, fy - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Timed Bonus Bug (Nokia style!)
    const bonus = bonusRef.current;
    if (bonus) {
      const rem = Math.max(0, (bonus.expiresAt - Date.now()) / BONUS_DURATION_MS);
      const bx = bonus.pos.x * CELL + CELL / 2;
      const by = bonus.pos.y * CELL + CELL / 2;
      ctx.strokeStyle = nokiaMode ? '#0F380F' : '#FBBF24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bx, by, CELL * 0.44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rem);
      ctx.stroke();
      ctx.fillStyle = nokiaMode ? '#0F380F' : '#F59E0B';
      ctx.beginPath();
      ctx.arc(bx, by, CELL * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snake body segments (smooth rounded pills + directional eyes)
    const snake = snakeRef.current;
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const pad = i === 0 ? 1.5 : 2.5;
      const rx = seg.x * CELL + pad;
      const ry = seg.y * CELL + pad;
      const rw = CELL - pad * 2;
      const radius = i === 0 ? 7 : 5;

      ctx.fillStyle = nokiaMode
        ? i === 0
          ? '#0F380F'
          : i % 2 === 0
          ? '#306230'
          : '#255025'
        : i === 0
        ? '#34D399'
        : '#10B981';
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rw, radius);
      ctx.fill();

      if (i === 0) {
        const d = dirRef.current;
        const eyeColor = nokiaMode ? '#9BBC0F' : '#052E16';
        ctx.fillStyle = eyeColor;
        const cx = seg.x * CELL + CELL / 2;
        const cy = seg.y * CELL + CELL / 2;
        const off = 4.5;
        const eyes: [number, number][] =
          d === 'RIGHT'
            ? [[cx + 4, cy - off], [cx + 4, cy + off]]
            : d === 'LEFT'
            ? [[cx - 4, cy - off], [cx - 4, cy + off]]
            : d === 'UP'
            ? [[cx - off, cy - 4], [cx + off, cy - 4]]
            : [[cx - off, cy + 4], [cx + off, cy + 4]];
        for (const [ex, ey] of eyes) {
          ctx.beginPath();
          ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Floating score popups
    const now = Date.now();
    floatersRef.current = floatersRef.current.filter((fl) => now - fl.createdAt < 750);
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ui-monospace, monospace';
    for (const fl of floatersRef.current) {
      const progress = (now - fl.createdAt) / 750;
      ctx.globalAlpha = 1 - progress;
      ctx.fillStyle = nokiaMode ? '#0F380F' : fl.color;
      ctx.fillText(fl.text, fl.x * CELL + CELL / 2, fl.y * CELL - progress * 22);
    }
    ctx.globalAlpha = 1;
  }, [nokiaMode, wrapWalls]);

  const queueDir = useCallback((d: SnakeDir) => {
    dirQueueRef.current = enqueueSnakeDir(dirRef.current, dirQueueRef.current, d);
    playArcadeSfx('move', 8);
  }, []);

  const resetGame = useCallback(() => {
    snakeRef.current = [
      { x: 10, y: 8 },
      { x: 9, y: 8 },
      { x: 8, y: 8 },
    ];
    dirRef.current = 'RIGHT';
    dirQueueRef.current = [];
    foodRef.current = spawnFreeCell(snakeRef.current);
    bonusRef.current = null;
    floatersRef.current = [];
    scoreRef.current = 0;
    foodsRef.current = 0;
    startBestRef.current = highScore;
    setScore(0);
    setFoodsEaten(0);
    setLength(3);
    setIsNewBest(false);
    setGameOver(false);
    setRunning(true);
    draw();
  }, [draw, highScore]);

  useEffect(() => {
    draw();
  }, [draw]);

  // Auto-pause when tab/app goes to background
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') setRunning(false);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'arrowup' || k === 'w') queueDir('UP');
      else if (k === 'arrowdown' || k === 's') queueDir('DOWN');
      else if (k === 'arrowleft' || k === 'a') queueDir('LEFT');
      else if (k === 'arrowright' || k === 'd') queueDir('RIGHT');
      else if (k === ' ' || k === 'p') {
        if (gameOver) resetGame();
        else setRunning((r) => !r);
      } else if (k === 'r') {
        resetGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameOver, resetGame, queueDir]);

  useEffect(() => {
    if (!running || gameOver) return;
    const timer = window.setInterval(() => {
      if (dirQueueRef.current.length > 0) {
        dirRef.current = dirQueueRef.current.shift()!;
      }
      if (bonusRef.current && Date.now() >= bonusRef.current.expiresAt) {
        bonusRef.current = null;
      }

      const head = snakeRef.current[0];
      let nx = head.x + (dirRef.current === 'RIGHT' ? 1 : dirRef.current === 'LEFT' ? -1 : 0);
      let ny = head.y + (dirRef.current === 'DOWN' ? 1 : dirRef.current === 'UP' ? -1 : 0);

      if (wrapWalls) {
        nx = (nx + COLS) % COLS;
        ny = (ny + ROWS) % ROWS;
      } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        playArcadeSfx('gameover', 45);
        setRunning(false);
        setGameOver(true);
        onGameEnd?.(scoreRef.current);
        return;
      }

      const willEat = nx === foodRef.current.x && ny === foodRef.current.y;
      const bonusHit = Boolean(bonusRef.current && nx === bonusRef.current.pos.x && ny === bonusRef.current.pos.y);
      const bodyToCheck = willEat ? snakeRef.current : snakeRef.current.slice(0, -1);

      if (bodyToCheck.some((s) => s.x === nx && s.y === ny)) {
        playArcadeSfx('gameover', 45);
        setRunning(false);
        setGameOver(true);
        onGameEnd?.(scoreRef.current);
        return;
      }

      const nextSnake = [{ x: nx, y: ny }, ...snakeRef.current];
      if (bonusHit && bonusRef.current) {
        const rem = Math.max(0.2, (bonusRef.current.expiresAt - Date.now()) / BONUS_DURATION_MS);
        const pts = Math.round(25 + rem * 35);
        scoreRef.current += pts;
        floatersRef.current.push({ x: nx, y: ny, text: `+${pts}`, createdAt: Date.now(), color: '#FBBF24' });
        bonusRef.current = null;
        playArcadeSfx('bonus', 28);
      }

      if (willEat) {
        foodsRef.current += 1;
        scoreRef.current += 10;
        setFoodsEaten(foodsRef.current);
        setLength(nextSnake.length);
        floatersRef.current.push({ x: nx, y: ny, text: '+10', createdAt: Date.now(), color: '#34D399' });
        foodRef.current = spawnFreeCell(bonusRef.current ? [...nextSnake, bonusRef.current.pos] : nextSnake);
        playArcadeSfx('eat', 14);
        if (foodsRef.current % BONUS_EVERY === 0 && !bonusRef.current) {
          bonusRef.current = {
            pos: spawnFreeCell([...nextSnake, foodRef.current]),
            expiresAt: Date.now() + BONUS_DURATION_MS,
          };
        }
      } else {
        nextSnake.pop();
      }

      if (willEat || bonusHit) {
        setScore(scoreRef.current);
        if (scoreRef.current > startBestRef.current) setIsNewBest(true);
        if (scoreRef.current > highScore) onNewHighScore(scoreRef.current);
      }

      snakeRef.current = nextSnake;
      draw();
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [running, gameOver, wrapWalls, tickMs, highScore, onNewHighScore, onGameEnd, draw]);

  return (
    <div className="flex flex-col items-center gap-3.5 w-full">
      {/* Compact Stats + Options Bar */}
      <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-mono-num">
          <span className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-white font-semibold">
            {score}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-300 font-semibold inline-flex items-center gap-1">
            <Trophy className="w-3 h-3" /> {Math.max(highScore, score)}
          </span>
          <span className="hidden sm:inline-flex px-2 py-1 rounded-lg bg-orbit-bg border border-white/8 text-slate-400">
            Len {length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setNokiaMode((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/8 text-[11px] font-medium text-slate-200 cursor-pointer"
          >
            {nokiaMode ? 'Nokia LCD' : 'Neon Dark'}
          </button>
          <button
            type="button"
            onClick={() => setWrapWalls((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/8 text-[11px] font-medium text-slate-200 cursor-pointer"
          >
            {wrapWalls ? 'Wrap: ON' : 'Solid Walls'}
          </button>
          <select
            aria-label="Snake speed"
            value={speedMode}
            onChange={(e) => setSpeedMode(e.target.value as SpeedPreset)}
            className="media-select min-w-[114px] px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-slate-200"
          >
            <option value="adaptive">Adaptive</option>
            <option value="relaxed">Relaxed</option>
            <option value="classic">Classic</option>
            <option value="fast">Fast</option>
          </select>
          <button
            type="button"
            onClick={() => setShowPad((v) => !v)}
            title="Toggle touch D-pad"
            className={`p-1.5 rounded-lg border text-[11px] cursor-pointer ${
              showPad
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-white/[0.04] border-white/8 text-slate-400'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Playfield (swipeable, crisp HiDPI canvas) */}
      <div
        className="relative w-full max-w-[520px] rounded-2xl overflow-hidden border-2 border-white/12 shadow-2xl touch-none select-none"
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
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 'RIGHT' : 'LEFT');
          else queueDir(dy > 0 ? 'DOWN' : 'UP');
        }}
      >
        <canvas ref={canvasRef} className="block w-full h-auto aspect-[20/16]" />
        {(!running || gameOver) && (
          <div className="game-overlay absolute inset-0 bg-black/72 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            {gameOver && isNewBest && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/45 text-[10.5px] font-semibold text-amber-300">
                New Personal Best
              </span>
            )}
            <div className="text-lg sm:text-xl font-semibold text-white">
              {gameOver ? `Game Over · ${score}` : score > 0 ? 'Paused' : 'Snake Xenzia'}
            </div>
            <p className="text-[11px] text-slate-300 max-w-xs">
              {gameOver
                ? `Length ${length} · ${foodsEaten} eaten · Every 5th apple spawns a timed golden bonus.`
                : 'Swipe board, tap D-pad, or use Arrow Keys / WASD · Space pauses.'}
            </p>
            <button
              type="button"
              onClick={gameOver ? resetGame : () => setRunning(true)}
              className="orbit-tap inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {gameOver ? 'Play Again' : score > 0 ? 'Resume' : 'Start Game'}
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          disabled={gameOver}
          className="orbit-tap px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'Pause' : score > 0 ? 'Resume' : 'Start'}
        </button>
        <button
          type="button"
          onClick={resetGame}
          className="orbit-tap px-3.5 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/8 text-xs font-medium text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Restart
        </button>
      </div>

      {showPad && (
        <div className="grid grid-cols-3 gap-2 w-52 select-none">
          <div />
          <button
            type="button"
            aria-label="Move Up"
            onPointerDown={(e) => { e.preventDefault(); queueDir('UP'); }}
            className="orbit-tap h-14 rounded-2xl bg-white/[0.08] active:bg-emerald-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move Left"
            onPointerDown={(e) => { e.preventDefault(); queueDir('LEFT'); }}
            className="orbit-tap h-14 rounded-2xl bg-white/[0.08] active:bg-emerald-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            aria-label="Move Down"
            onPointerDown={(e) => { e.preventDefault(); queueDir('DOWN'); }}
            className="orbit-tap h-14 rounded-2xl bg-white/[0.08] active:bg-emerald-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer"
          >
            <ArrowDown className="w-6 h-6" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onPointerDown={(e) => { e.preventDefault(); queueDir('RIGHT'); }}
            className="orbit-tap h-14 rounded-2xl bg-white/[0.08] active:bg-emerald-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation cursor-pointer"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      )}
    </div>
  );
};
