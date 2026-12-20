import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Trophy, ArrowLeft, ArrowRight, ArrowDown, RotateCw, ChevronsDown } from 'lucide-react';

interface TetrisGameProps {
  highScore: number;
  onNewHighScore: (score: number) => void;
}

const COLS = 10;
const ROWS = 20;
const CELL = 30;

const SHAPES: Array<{ color: string; matrix: number[][] }> = [
  { color: '#06B6D4', matrix: [[1, 1, 1, 1]] }, // I
  { color: '#F59E0B', matrix: [[1, 1], [1, 1]] }, // O
  { color: '#A855F7', matrix: [[0, 1, 0], [1, 1, 1]] }, // T
  { color: '#10B981', matrix: [[0, 1, 1], [1, 1, 0]] }, // S
  { color: '#F43F5E', matrix: [[1, 1, 0], [0, 1, 1]] }, // Z
  { color: '#3B82F6', matrix: [[1, 0, 0], [1, 1, 1]] }, // J
  { color: '#F97316', matrix: [[0, 0, 1], [1, 1, 1]] }, // L
];

type Piece = { x: number; y: number; color: string; matrix: number[][] };

function randomPiece(): Piece {
  const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  const matrix = s.matrix.map((r) => [...r]);
  return {
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
    color: s.color,
    matrix,
  };
}

function rotateMatrix(m: number[][]): number[][] {
  const rows = m.length;
  const cols = m[0].length;
  const out: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out[c][rows - 1 - r] = m[r][c];
    }
  }
  return out;
}

function createBoard(): (string | null)[][] {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null));
}

export const TetrisGame: React.FC<TetrisGameProps> = ({ highScore, onNewHighScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [nextPreview, setNextPreview] = useState<Piece>(() => randomPiece());

  const boardRef = useRef<(string | null)[][]>(createBoard());
  const pieceRef = useRef<Piece>(randomPiece());
  const nextRef = useRef<Piece>(nextPreview);
  const scoreRef = useRef(0);
  const linesRef = useRef(0);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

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

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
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

    // Locked blocks
    const b = boardRef.current;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (b[r][c]) {
          ctx.fillStyle = b[r][c]!;
          ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
        }
      }
    }

    // Ghost piece
    const p = pieceRef.current;
    let ghostDy = 0;
    while (!collides(b, p, 0, ghostDy + 1)) ghostDy++;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (!p.matrix[r][c]) continue;
        ctx.fillRect((p.x + c) * CELL + 1, (p.y + r + ghostDy) * CELL + 1, CELL - 2, CELL - 2);
      }
    }

    // Active piece
    ctx.fillStyle = p.color;
    for (let r = 0; r < p.matrix.length; r++) {
      for (let c = 0; c < p.matrix[r].length; c++) {
        if (!p.matrix[r][c]) continue;
        ctx.fillRect((p.x + c) * CELL + 1, (p.y + r) * CELL + 1, CELL - 2, CELL - 2);
      }
    }
  }, []);

  const lockAndSpawn = useCallback(() => {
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

    // Clear full rows
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (b[r].every((cell) => cell !== null)) {
        b.splice(r, 1);
        b.unshift(Array<string | null>(COLS).fill(null));
        cleared++;
        r++;
      }
    }

    if (cleared > 0) {
      const pts = [0, 100, 300, 500, 800][cleared] || cleared * 250;
      linesRef.current += cleared;
      const nextLvl = Math.floor(linesRef.current / 10) + 1;
      scoreRef.current += pts * nextLvl;
      setLines(linesRef.current);
      setLevel(nextLvl);
      setScore(scoreRef.current);
      if (scoreRef.current > highScore) onNewHighScore(scoreRef.current);
    }

    pieceRef.current = nextRef.current;
    const freshNext = randomPiece();
    nextRef.current = freshNext;
    setNextPreview(freshNext);
    if (collides(b, pieceRef.current)) {
      setRunning(false);
      setGameOver(true);
    }
  }, [highScore, onNewHighScore]);

  const stepDown = useCallback(() => {
    const b = boardRef.current;
    const p = pieceRef.current;
    if (!collides(b, p, 0, 1)) {
      p.y += 1;
    } else {
      lockAndSpawn();
    }
    draw();
  }, [draw, lockAndSpawn]);

  const actMove = useCallback(
    (dir: 'left' | 'right' | 'down' | 'rotate' | 'drop') => {
      if (!running || gameOver) return;
      const b = boardRef.current;
      const p = pieceRef.current;
      if (dir === 'left') {
        if (!collides(b, p, -1, 0)) p.x -= 1;
      } else if (dir === 'right') {
        if (!collides(b, p, 1, 0)) p.x += 1;
      } else if (dir === 'down') {
        stepDown();
        return;
      } else if (dir === 'rotate') {
        const rot = rotateMatrix(p.matrix);
        if (!collides(b, p, 0, 0, rot)) p.matrix = rot;
        else if (!collides(b, p, -1, 0, rot)) {
          p.x -= 1;
          p.matrix = rot;
        } else if (!collides(b, p, 1, 0, rot)) {
          p.x += 1;
          p.matrix = rot;
        }
      } else if (dir === 'drop') {
        while (!collides(b, p, 0, 1)) p.y += 1;
        lockAndSpawn();
      }
      draw();
    },
    [running, gameOver, stepDown, lockAndSpawn, draw]
  );

  const resetGame = useCallback(() => {
    boardRef.current = createBoard();
    pieceRef.current = randomPiece();
    const freshNext = randomPiece();
    nextRef.current = freshNext;
    setNextPreview(freshNext);
    scoreRef.current = 0;
    linesRef.current = 0;
    setScore(0);
    setLines(0);
    setLevel(1);
    setGameOver(false);
    setRunning(true);
    draw();
  }, [draw]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    if (!running || gameOver) return;
    const speed = Math.max(110, 620 - (level - 1) * 55);
    const id = window.setInterval(stepDown, speed);
    return () => window.clearInterval(id);
  }, [running, gameOver, level, stepDown]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!running || gameOver) return;
      const b = boardRef.current;
      const p = pieceRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a') {
        if (!collides(b, p, -1, 0)) p.x -= 1;
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        if (!collides(b, p, 1, 0)) p.x += 1;
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        stepDown();
        return;
      } else if (e.key === 'ArrowUp' || e.key === 'w') {
        const rot = rotateMatrix(p.matrix);
        if (!collides(b, p, 0, 0, rot)) p.matrix = rot;
        else if (!collides(b, p, -1, 0, rot)) {
          p.x -= 1;
          p.matrix = rot;
        } else if (!collides(b, p, 1, 0, rot)) {
          p.x += 1;
          p.matrix = rot;
        }
      } else if (e.key === ' ') {
        while (!collides(b, p, 0, 1)) p.y += 1;
        lockAndSpawn();
      } else if (e.key === 'p' || e.key === 'P') {
        setRunning((r) => !r);
      }
      draw();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, gameOver, draw, stepDown, lockAndSpawn]);

  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-start justify-center gap-4 sm:gap-6 w-full">
      {/* Compact mobile stats strip */}
      <div className="sm:hidden w-full max-w-[300px] grid grid-cols-4 gap-1.5 text-center font-mono-num text-[10px]">
        <div className="rounded-xl bg-orbit-bg border border-white/8 py-1.5">
          <div className="text-slate-400">Score</div>
          <div className="font-bold text-white text-xs">{score}</div>
        </div>
        <div className="rounded-xl bg-orbit-bg border border-white/8 py-1.5">
          <div className="text-slate-400">Best</div>
          <div className="font-bold text-amber-300 text-xs">{Math.max(highScore, score)}</div>
        </div>
        <div className="rounded-xl bg-orbit-bg border border-white/8 py-1.5">
          <div className="text-slate-400">Lines</div>
          <div className="font-bold text-cyan-300 text-xs">{lines}</div>
        </div>
        <div className="rounded-xl bg-orbit-bg border border-white/8 py-1.5">
          <div className="text-slate-400">Lvl</div>
          <div className="font-bold text-emerald-300 text-xs">{level}</div>
        </div>
      </div>

      <div
        className="relative w-full max-w-[260px] sm:max-w-[300px] rounded-2xl overflow-hidden border-4 border-white/10 shadow-2xl touch-none select-none"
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
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) {
            actMove('rotate');
          } else if (Math.abs(dx) > Math.abs(dy)) {
            actMove(dx > 0 ? 'right' : 'left');
          } else if (dy > 55) {
            actMove('drop');
          } else if (dy > 16) {
            actMove('down');
          }
        }}
      >
        <canvas ref={canvasRef} width={COLS * CELL} height={ROWS * CELL} className="block w-full h-auto" />
        {(!running || gameOver) && (
          <div className="game-overlay absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <div className="text-xl font-extrabold text-white">
              {gameOver ? `Game Over · ${score}` : 'Tetris'}
            </div>
            <p className="text-xs text-slate-300">
              Tap/swipe board, use buttons below, or Arrows / Space
            </p>
            <button
              type="button"
              onClick={gameOver ? resetGame : () => setRunning(true)}
              className="orbit-tap flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
            >
              <Play className="w-4 h-4" /> {gameOver ? 'Play Again' : 'Start Tetris'}
            </button>
          </div>
        )}
      </div>

      {/* Thumb-friendly touch controls */}
      <div className="sm:hidden w-full max-w-[300px] grid grid-cols-5 gap-1.5 select-none">
        <button type="button" aria-label="Move Left" onClick={() => actMove('left')} className="orbit-tap h-12 rounded-xl bg-white/10 active:bg-cyan-500/35 flex items-center justify-center text-white">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Rotate" onClick={() => actMove('rotate')} className="orbit-tap h-12 rounded-xl bg-white/10 active:bg-cyan-500/35 flex items-center justify-center text-cyan-300">
          <RotateCw className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Move Right" onClick={() => actMove('right')} className="orbit-tap h-12 rounded-xl bg-white/10 active:bg-cyan-500/35 flex items-center justify-center text-white">
          <ArrowRight className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Soft Drop" onClick={() => actMove('down')} className="orbit-tap h-12 rounded-xl bg-white/10 active:bg-cyan-500/35 flex items-center justify-center text-white">
          <ArrowDown className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Hard Drop" onClick={() => actMove('drop')} className="orbit-tap h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/35 active:bg-emerald-500/40 flex items-center justify-center text-emerald-300">
          <ChevronsDown className="w-5 h-5" />
        </button>
      </div>

      <div className="hidden sm:block w-56 space-y-3">
        {/* Next Piece Preview */}
        <div className="rounded-2xl bg-orbit-bg border border-white/8 p-3.5 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Next Piece</div>
          <div className="flex items-center justify-center h-16">
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${nextPreview.matrix[0].length}, 18px)` }}
            >
              {nextPreview.matrix.flat().map((cell, idx) => (
                <div
                  key={idx}
                  className="w-[18px] h-[18px] rounded-[3px]"
                  style={{ backgroundColor: cell ? nextPreview.color : 'transparent' }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-orbit-bg border border-white/8 p-3.5 space-y-2 text-xs font-mono-num">
          <div className="flex justify-between">
            <span className="text-slate-400">Score</span>
            <strong className="text-white">{score}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Best</span>
            <strong className="text-amber-300 inline-flex items-center gap-1">
              <Trophy className="w-3 h-3" /> {Math.max(highScore, score)}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Lines</span>
            <strong className="text-cyan-300">{lines}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Level</span>
            <strong className="text-emerald-300">{level}</strong>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            disabled={gameOver}
            className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Pause' : 'Resume'}
          </button>
          <button
            type="button"
            onClick={resetGame}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl bg-orbit-bg border border-white/8 p-3 text-[11px] text-slate-400 space-y-1">
          <div className="font-bold text-slate-200">Controls</div>
          <div>← / → : Move Left / Right</div>
          <div>↑ : Rotate Piece</div>
          <div>↓ : Soft Drop</div>
          <div>Space : Hard Drop</div>
        </div>
      </div>
    </div>
  );
};
