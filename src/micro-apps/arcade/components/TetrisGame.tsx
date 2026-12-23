import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronsDown,
  Pause,
  Play,
  Repeat2,
  RotateCcw,
  RotateCw,
  Trophy,
} from 'lucide-react';
import { isTypingInInput, playArcadeSfx } from '../arcadeAudio';
import { createShuffledBag } from '../arcadeEngine';

interface TetrisGameProps {
  highScore: number;
  onNewHighScore: (score: number) => void;
  onGameEnd?: (score: number) => void;
}

const COLS = 10;
const ROWS = 20;
const CELL = 28;
const LOCK_DELAY_MS = 450;
const MAX_LOCK_RESETS = 12;

const SHAPES: Array<{ id: number; color: string; matrix: number[][] }> = [
  { id: 0, color: '#06B6D4', matrix: [[1, 1, 1, 1]] }, // I
  { id: 1, color: '#F59E0B', matrix: [[1, 1], [1, 1]] }, // O
  { id: 2, color: '#A855F7', matrix: [[0, 1, 0], [1, 1, 1]] }, // T
  { id: 3, color: '#10B981', matrix: [[0, 1, 1], [1, 1, 0]] }, // S
  { id: 4, color: '#F43F5E', matrix: [[1, 1, 0], [0, 1, 1]] }, // Z
  { id: 5, color: '#3B82F6', matrix: [[1, 0, 0], [1, 1, 1]] }, // J
  { id: 6, color: '#F97316', matrix: [[0, 0, 1], [1, 1, 1]] }, // L
];

type Piece = { shapeId: number; x: number; y: number; color: string; matrix: number[][] };

function makePieceFromId(shapeId: number): Piece {
  const s = SHAPES[shapeId] || SHAPES[0];
  const matrix = s.matrix.map((r) => [...r]);
  return {
    shapeId: s.id,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
    color: s.color,
    matrix,
  };
}

function rotateCW(m: number[][]): number[][] {
  const rows = m.length;
  const cols = m[0].length;
  const out: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) out[c][rows - 1 - r] = m[r][c];
  }
  return out;
}

function rotateCCW(m: number[][]): number[][] {
  const rows = m.length;
  const cols = m[0].length;
  const out: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) out[cols - 1 - c][r] = m[r][c];
  }
  return out;
}

function createBoard(): (string | null)[][] {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null));
}

function MiniPiece({ piece, label }: { piece: Piece | null; label: string }) {
  return (
    <div className="rounded-xl bg-orbit-bg border border-white/8 px-2.5 py-2 flex flex-col items-center gap-1 min-w-[66px]">
      <span className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <div className="h-9 flex items-center justify-center">
        {piece ? (
          <div
            className="grid gap-[2px]"
            style={{ gridTemplateColumns: `repeat(${piece.matrix[0].length}, 11px)` }}
          >
            {piece.matrix.flat().map((cell, i) => (
              <div
                key={i}
                className="w-[11px] h-[11px] rounded-[2px]"
                style={{
                  backgroundColor: cell ? piece.color : 'transparent',
                  boxShadow: cell ? 'inset 0 1px 0 rgba(255,255,255,0.35)' : undefined,
                }}
              />
            ))}
          </div>
        ) : (
          <span className="text-[10px] text-slate-600">—</span>
        )}
      </div>
    </div>
  );
}

export const TetrisGame: React.FC<TetrisGameProps> = ({
  highScore,
  onNewHighScore,
  onGameEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bagRef = useRef<number[]>(createShuffledBag(SHAPES.length));

  const drawFromBag = useCallback((): Piece => {
    if (bagRef.current.length === 0) bagRef.current = createShuffledBag(SHAPES.length);
    return makePieceFromId(bagRef.current.pop()!);
  }, []);

  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [bannerText, setBannerText] = useState('');
  const [nextPreview, setNextPreview] = useState<Piece>(() => makePieceFromId(2));
  const [holdPreview, setHoldPreview] = useState<Piece | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  const boardRef = useRef<(string | null)[][]>(createBoard());
  const pieceRef = useRef<Piece>(drawFromBag());
  const nextRef = useRef<Piece>(drawFromBag());
  const holdRef = useRef<Piece | null>(null);
  const holdUsedRef = useRef(false);
  const scoreRef = useRef(0);
  const linesRef = useRef(0);
  const levelRef = useRef(1);
  const comboRef = useRef(0);
  const startBestRef = useRef(highScore);
  const lockTimerRef = useRef<number | null>(null);
  const lockResetsRef = useRef(0);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const repeatRef = useRef<number | null>(null);
  const flashRowsRef = useRef<number[]>([]);

  useEffect(() => {
    setNextPreview(nextRef.current);
  }, []);

  const clearLockTimer = () => {
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
  };

  const collides = (board: (string | null)[][], p: Piece, dx = 0, dy = 0, mat = p.matrix) => {
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (!mat[r][c]) continue;
        const nx = p.x + c + dx;
        const ny = p.y + r + dy;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  };

  const drawBevelBlock = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, CELL - 2, CELL - 2, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + 3, y + 2, CELL - 6, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 3, y + CELL - 5, CELL - 6, 3);
  };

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

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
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

    const b = boardRef.current;
    for (let r = 0; r < ROWS; r++) {
      const isFlash = flashRowsRef.current.includes(r);
      for (let c = 0; c < COLS; c++) {
        if (isFlash) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
        } else if (b[r][c]) {
          drawBevelBlock(ctx, c * CELL, r * CELL, b[r][c]!);
        }
      }
    }

    const p = pieceRef.current;
    let ghostDy = 0;
    while (!collides(b, p, 0, ghostDy + 1)) ghostDy++;
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.5;
    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (!p.matrix[r][c]) continue;
        ctx.strokeRect((p.x + c) * CELL + 2.5, (p.y + r + ghostDy) * CELL + 2.5, CELL - 5, CELL - 5);
      }
    }
    ctx.globalAlpha = 1;

    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (!p.matrix[r][c]) continue;
        drawBevelBlock(ctx, (p.x + c) * CELL, (p.y + r) * CELL, p.color);
      }
    }
  }, []);

  const flashBanner = (msg: string) => {
    setBannerText(msg);
    window.setTimeout(() => setBannerText((curr) => (curr === msg ? '' : curr)), 1100);
  };

  const lockAndSpawn = useCallback(() => {
    clearLockTimer();
    lockResetsRef.current = 0;
    const b = boardRef.current;
    const p = pieceRef.current;
    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (!p.matrix[r][c]) continue;
        const ny = p.y + r;
        const nx = p.x + c;
        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
          b[ny][nx] = p.color;
        }
      }
    }

    const fullRows: number[] = [];
    for (let r = 0; r < ROWS; r++) {
      if (b[r].every((cell) => cell !== null)) fullRows.push(r);
    }

    if (fullRows.length > 0) {
      flashRowsRef.current = fullRows;
      draw();
      window.setTimeout(() => {
        flashRowsRef.current = [];
        draw();
      }, 90);
      for (let i = fullRows.length - 1; i >= 0; i--) b.splice(fullRows[i], 1);
      for (let i = 0; i < fullRows.length; i++) b.unshift(Array<string | null>(COLS).fill(null));

      const cleared = fullRows.length;
      const basePts = [0, 100, 300, 500, 800][cleared] || cleared * 250;
      comboRef.current += 1;
      setCombo(comboRef.current);
      setMaxCombo((m) => Math.max(m, comboRef.current));
      linesRef.current += cleared;
      const prevLvl = levelRef.current;
      const nextLvl = Math.floor(linesRef.current / 10) + 1;
      levelRef.current = nextLvl;
      const comboBonus = comboRef.current > 1 ? (comboRef.current - 1) * 50 * nextLvl : 0;
      scoreRef.current += basePts * nextLvl + comboBonus;
      setLines(linesRef.current);
      setLevel(nextLvl);
      setScore(scoreRef.current);
      if (scoreRef.current > startBestRef.current) setIsNewBest(true);
      if (scoreRef.current > highScore) onNewHighScore(scoreRef.current);

      if (cleared === 4) {
        playArcadeSfx('tetris', 36);
        flashBanner(`TETRIS +${basePts * nextLvl}`);
      } else if (nextLvl > prevLvl) {
        playArcadeSfx('levelup', 26);
        flashBanner(`Level ${nextLvl}!`);
      } else {
        playArcadeSfx('clear', 20);
        if (comboRef.current > 1) flashBanner(`${comboRef.current}× Combo!`);
      }
    } else {
      comboRef.current = 0;
      setCombo(0);
    }

    holdUsedRef.current = false;
    pieceRef.current = nextRef.current;
    const freshNext = drawFromBag();
    nextRef.current = freshNext;
    setNextPreview(freshNext);
    if (collides(b, pieceRef.current)) {
      playArcadeSfx('gameover', 50);
      setRunning(false);
      setGameOver(true);
      onGameEnd?.(scoreRef.current);
    }
  }, [draw, drawFromBag, highScore, onNewHighScore, onGameEnd]);

  const scheduleLockIfGrounded = useCallback(() => {
    const b = boardRef.current;
    const p = pieceRef.current;
    if (collides(b, p, 0, 1)) {
      if (lockTimerRef.current === null) {
        lockTimerRef.current = window.setTimeout(() => {
          lockTimerRef.current = null;
          if (collides(boardRef.current, pieceRef.current, 0, 1)) {
            lockAndSpawn();
            draw();
          }
        }, LOCK_DELAY_MS);
      }
    } else {
      clearLockTimer();
    }
  }, [lockAndSpawn, draw]);

  const tryKickRotate = useCallback((ccw = false) => {
    const b = boardRef.current;
    const p = pieceRef.current;
    const rot = ccw ? rotateCCW(p.matrix) : rotateCW(p.matrix);
    const kicks: Array<[number, number]> = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]];
    for (const [dx, dy] of kicks) {
      if (!collides(b, p, dx, dy, rot)) {
        p.x += dx;
        p.y += dy;
        p.matrix = rot;
        playArcadeSfx('rotate', 8);
        if (lockResetsRef.current < MAX_LOCK_RESETS) {
          clearLockTimer();
          lockResetsRef.current += 1;
        }
        scheduleLockIfGrounded();
        return true;
      }
    }
    return false;
  }, [scheduleLockIfGrounded]);

  const stepDown = useCallback((isSoftDrop = false) => {
    const b = boardRef.current;
    const p = pieceRef.current;
    if (!collides(b, p, 0, 1)) {
      p.y += 1;
      if (isSoftDrop) {
        scoreRef.current += 1;
        setScore(scoreRef.current);
        if (scoreRef.current > highScore) onNewHighScore(scoreRef.current);
      }
      clearLockTimer();
    } else {
      scheduleLockIfGrounded();
    }
    draw();
  }, [draw, highScore, onNewHighScore, scheduleLockIfGrounded]);

  const actMove = useCallback(
    (dir: 'left' | 'right' | 'down' | 'rotate' | 'rotateCCW' | 'drop' | 'hold') => {
      if (!running || gameOver) return;
      const b = boardRef.current;
      const p = pieceRef.current;
      if (dir === 'left' || dir === 'right') {
        const dx = dir === 'left' ? -1 : 1;
        if (!collides(b, p, dx, 0)) {
          p.x += dx;
          playArcadeSfx('move', 6);
          if (lockResetsRef.current < MAX_LOCK_RESETS) {
            clearLockTimer();
            lockResetsRef.current += 1;
          }
          scheduleLockIfGrounded();
        }
      } else if (dir === 'down') {
        stepDown(true);
        return;
      } else if (dir === 'rotate') {
        tryKickRotate(false);
      } else if (dir === 'rotateCCW') {
        tryKickRotate(true);
      } else if (dir === 'drop') {
        let dist = 0;
        while (!collides(b, p, 0, 1)) {
          p.y += 1;
          dist += 1;
        }
        scoreRef.current += dist * 2;
        setScore(scoreRef.current);
        if (scoreRef.current > startBestRef.current) setIsNewBest(true);
        if (scoreRef.current > highScore) onNewHighScore(scoreRef.current);
        playArcadeSfx('drop', 18);
        lockAndSpawn();
      } else if (dir === 'hold' && !holdUsedRef.current) {
        clearLockTimer();
        holdUsedRef.current = true;
        const currShape = p.shapeId;
        if (holdRef.current) {
          pieceRef.current = makePieceFromId(holdRef.current.shapeId);
        } else {
          pieceRef.current = nextRef.current;
          const freshNext = drawFromBag();
          nextRef.current = freshNext;
          setNextPreview(freshNext);
        }
        holdRef.current = makePieceFromId(currShape);
        setHoldPreview(holdRef.current);
        playArcadeSfx('rotate', 10);
      }
      draw();
    },
    [running, gameOver, stepDown, tryKickRotate, lockAndSpawn, draw, highScore, onNewHighScore, drawFromBag, scheduleLockIfGrounded]
  );

  const resetGame = useCallback(() => {
    clearLockTimer();
    bagRef.current = createShuffledBag(SHAPES.length);
    boardRef.current = createBoard();
    pieceRef.current = drawFromBag();
    const freshNext = drawFromBag();
    nextRef.current = freshNext;
    holdRef.current = null;
    holdUsedRef.current = false;
    scoreRef.current = 0;
    linesRef.current = 0;
    levelRef.current = 1;
    comboRef.current = 0;
    startBestRef.current = highScore;
    setNextPreview(freshNext);
    setHoldPreview(null);
    setScore(0);
    setLines(0);
    setLevel(1);
    setCombo(0);
    setMaxCombo(0);
    setBannerText('');
    setIsNewBest(false);
    setGameOver(false);
    setRunning(true);
    draw();
  }, [draw, drawFromBag, highScore]);

  const stopRepeat = () => {
    if (repeatRef.current !== null) {
      window.clearInterval(repeatRef.current);
      repeatRef.current = null;
    }
  };

  const startRepeat = (action: 'left' | 'right' | 'down') => {
    actMove(action);
    stopRepeat();
    repeatRef.current = window.setInterval(() => actMove(action), action === 'down' ? 65 : 105);
  };

  useEffect(() => {
    draw();
    return () => {
      clearLockTimer();
      stopRepeat();
    };
  }, [draw]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        setRunning(false);
        stopRepeat();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (!running || gameOver) return;
    const speed = Math.max(95, 640 - (level - 1) * 52);
    const id = window.setInterval(() => stepDown(false), speed);
    return () => window.clearInterval(id);
  }, [running, gameOver, level, stepDown]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'p' || k === 'escape') {
        if (!gameOver) setRunning((r) => !r);
        return;
      }
      if (gameOver && k === ' ') {
        resetGame();
        return;
      }
      if (!running || gameOver) return;
      if (k === 'arrowleft' || k === 'a') actMove('left');
      else if (k === 'arrowright' || k === 'd') actMove('right');
      else if (k === 'arrowdown' || k === 's') actMove('down');
      else if (k === 'arrowup' || k === 'w' || k === 'x') actMove('rotate');
      else if (k === 'z') actMove('rotateCCW');
      else if (k === 'c' || k === 'shift') actMove('hold');
      else if (k === ' ') actMove('drop');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, gameOver, actMove, resetGame]);

  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-start justify-center gap-3.5 sm:gap-6 w-full">
      {/* Mobile HUD: Hold · Score/Best/Lvl · Next · Pause/Reset */}
      <div className="sm:hidden w-full max-w-[330px] flex items-center justify-between gap-2">
        <button type="button" onClick={() => actMove('hold')} className="cursor-pointer p-0 bg-transparent border-0">
          <MiniPiece piece={holdPreview} label="Hold" />
        </button>
        <div className="flex-1 grid grid-cols-2 gap-1 font-mono-num text-[10px] text-center">
          <div className="rounded-lg bg-orbit-bg border border-white/8 py-1">
            <div className="text-slate-500">Score</div>
            <div className="text-xs font-semibold text-white">{score}</div>
          </div>
          <div className="rounded-lg bg-orbit-bg border border-white/8 py-1">
            <div className="text-slate-500">Best</div>
            <div className="text-xs font-semibold text-amber-300">{Math.max(highScore, score)}</div>
          </div>
          <div className="rounded-lg bg-orbit-bg border border-white/8 py-1">
            <div className="text-slate-500">Lines</div>
            <div className="text-xs font-semibold text-cyan-300">{lines}</div>
          </div>
          <div className="rounded-lg bg-orbit-bg border border-white/8 py-1">
            <div className="text-slate-500">Lvl</div>
            <div className="text-xs font-semibold text-emerald-300">{level}</div>
          </div>
        </div>
        <MiniPiece piece={nextPreview} label="Next" />
      </div>

      {/* Playfield */}
      <div
        className="relative w-full max-w-[205px] sm:max-w-[290px] rounded-2xl overflow-hidden border-2 border-white/12 shadow-2xl touch-none select-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchRef.current;
          const t = e.changedTouches[0];
          touchRef.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) actMove('rotate');
          else if (Math.abs(dx) > Math.abs(dy)) actMove(dx > 0 ? 'right' : 'left');
          else if (dy > 58) actMove('drop');
          else if (dy > 16) actMove('down');
        }}
      >
        <canvas ref={canvasRef} className="block w-full h-auto aspect-[10/20]" />
        {bannerText && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-emerald-500/90 text-slate-950 text-[11px] font-bold shadow-lg whitespace-nowrap">
            {bannerText}
          </div>
        )}
        {(!running || gameOver) && (
          <div className="game-overlay absolute inset-0 bg-black/72 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            {gameOver && isNewBest && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/45 text-[10.5px] font-semibold text-amber-300">
                New Personal Best
              </span>
            )}
            <div className="text-xl font-semibold text-white">
              {gameOver ? `Game Over · ${score}` : lines > 0 || score > 0 ? 'Paused' : 'Tetris'}
            </div>
            <p className="text-[11px] text-slate-300">
              {gameOver
                ? `Lines ${lines} · Level ${level} · Max Combo ${maxCombo}×`
                : '7-bag randomizer, Hold (C), Lock delay & wall kicks.'}
            </p>
            <button
              type="button"
              onClick={gameOver ? resetGame : () => setRunning(true)}
              className="orbit-tap inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {gameOver ? 'Play Again' : score > 0 ? 'Resume' : 'Start Tetris'}
            </button>
          </div>
        )}
      </div>

      {/* Mobile Touch Controls (with hold-to-repeat + Hold/Pause/Restart) */}
      <div className="sm:hidden w-full max-w-[330px] space-y-2 select-none">
        <div className="grid grid-cols-5 gap-1.5">
          <button type="button" aria-label="Move Left" onPointerDown={(e) => { e.preventDefault(); startRepeat('left'); }} onPointerUp={stopRepeat} onPointerLeave={stopRepeat} onPointerCancel={stopRepeat} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-cyan-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Rotate" onPointerDown={(e) => { e.preventDefault(); actMove('rotate'); }} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-cyan-500/35 border border-white/10 flex items-center justify-center text-cyan-300 touch-manipulation">
            <RotateCw className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Move Right" onPointerDown={(e) => { e.preventDefault(); startRepeat('right'); }} onPointerUp={stopRepeat} onPointerLeave={stopRepeat} onPointerCancel={stopRepeat} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-cyan-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation">
            <ArrowRight className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Soft Drop" onPointerDown={(e) => { e.preventDefault(); startRepeat('down'); }} onPointerUp={stopRepeat} onPointerLeave={stopRepeat} onPointerCancel={stopRepeat} className="orbit-tap h-12 rounded-xl bg-white/[0.08] active:bg-cyan-500/35 border border-white/10 flex items-center justify-center text-white touch-manipulation">
            <ArrowDown className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Hard Drop" onPointerDown={(e) => { e.preventDefault(); actMove('drop'); }} className="orbit-tap h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/35 active:bg-emerald-500/40 flex items-center justify-center text-emerald-300 touch-manipulation">
            <ChevronsDown className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" onClick={() => actMove('hold')} className="h-9 rounded-lg bg-white/[0.05] border border-white/8 text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer">
            <Repeat2 className="w-3.5 h-3.5" /> Hold
          </button>
          <button type="button" onClick={() => setRunning((r) => !r)} disabled={gameOver} className="h-9 rounded-lg bg-white/[0.05] border border-white/8 text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40">
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Pause' : score > 0 || lines > 0 ? 'Resume' : 'Start'}
          </button>
          <button type="button" onClick={resetGame} className="h-9 rounded-lg bg-white/[0.05] border border-white/8 text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>
      </div>

      {/* Desktop Side Panel */}
      <div className="hidden sm:flex flex-col gap-3 w-52">
        <div className="grid grid-cols-2 gap-2">
          <MiniPiece piece={holdPreview} label="Hold (C)" />
          <MiniPiece piece={nextPreview} label="Next" />
        </div>
        <div className="rounded-xl bg-orbit-bg border border-white/8 p-3.5 space-y-2 text-xs font-mono-num">
          <div className="flex justify-between"><span className="text-slate-400">Score</span><strong className="text-white">{score}</strong></div>
          <div className="flex justify-between"><span className="text-slate-400">Best</span><strong className="text-amber-300 inline-flex items-center gap-1"><Trophy className="w-3 h-3" />{Math.max(highScore, score)}</strong></div>
          <div className="flex justify-between"><span className="text-slate-400">Lines</span><strong className="text-cyan-300">{lines}</strong></div>
          <div className="flex justify-between"><span className="text-slate-400">Level</span><strong className="text-emerald-300">{level}</strong></div>
          {combo > 1 && (
            <div className="flex justify-between"><span className="text-slate-400">Combo</span><strong className="text-amber-300">{combo}×</strong></div>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setRunning((r) => !r)} disabled={gameOver} className="flex-1 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40">
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Pause' : score > 0 || lines > 0 ? 'Resume' : 'Start'}
          </button>
          <button type="button" onClick={resetGame} aria-label="Restart Tetris" className="px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/8 text-xs text-slate-300 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="rounded-xl bg-orbit-bg border border-white/8 p-3 text-[11px] text-slate-400 space-y-1">
          <div className="font-semibold text-slate-200 mb-1">Controls</div>
          <div>← / → or A / D : Move</div>
          <div>↑ / X : Rotate · Z : CCW</div>
          <div>C / Shift : Hold piece</div>
          <div>↓ : Soft · Space : Hard drop</div>
          <div>P / Esc : Pause</div>
        </div>
      </div>
    </div>
  );
};
