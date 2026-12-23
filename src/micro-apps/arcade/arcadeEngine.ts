/**
 * Pure, testable Arcade game engine helpers (zero React / DOM dependencies).
 */

export type SnakeDir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export function isOppositeSnakeDir(a: SnakeDir, b: SnakeDir): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

/**
 * Enqueues a direction turn safely into a max-2-slot queue so fast double taps
 * (e.g. UP then LEFT while moving RIGHT) execute cleanly without illegal 180° self-kills.
 */
export function enqueueSnakeDir(currentDir: SnakeDir, queue: SnakeDir[], next: SnakeDir): SnakeDir[] {
  const refDir = queue.length > 0 ? queue[queue.length - 1] : currentDir;
  if (refDir === next || isOppositeSnakeDir(refDir, next)) return queue;
  if (queue.length >= 2) return queue;
  return [...queue, next];
}

export function createShuffledBag(shapeCount = 7, rng: () => number = Math.random): number[] {
  const bag = Array.from({ length: shapeCount }, (_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function slideRow2048(row: number[]): { next: number[]; gained: number; mergedIndices: number[] } {
  const size = row.length;
  const filtered = row.filter((n) => n !== 0);
  const out: number[] = [];
  const mergedIndices: number[] = [];
  let gained = 0;
  for (let i = 0; i < filtered.length; i++) {
    if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
      const merged = filtered[i] * 2;
      mergedIndices.push(out.length);
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(filtered[i]);
    }
  }
  while (out.length < size) out.push(0);
  return { next: out, gained, mergedIndices };
}

export function hasAnyLegalMove2048(grid: number[][]): boolean {
  const n = grid.length;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const val = grid[r][c];
      if (val === 0) return true;
      if (c + 1 < n && grid[r][c + 1] === val) return true;
      if (r + 1 < n && grid[r + 1][c] === val) return true;
    }
  }
  return false;
}

export function maxTile2048(grid: number[][]): number {
  let max = 0;
  for (const row of grid) {
    for (const v of row) if (v > max) max = v;
  }
  return max;
}

export function computeMemoryScore(pairs: number, moves: number, elapsedSec: number, maxCombo: number): number {
  const base = pairs * 160;
  const extraMoves = Math.max(0, moves - pairs);
  const movePenalty = extraMoves * 28;
  const timePenalty = Math.max(0, Math.floor(elapsedSec / 2)) * 4;
  const comboBonus = Math.max(0, maxCombo - 1) * 75;
  return Math.max(100, base - movePenalty - timePenalty + comboBonus);
}

export function computeMemoryStars(pairs: number, moves: number): 1 | 2 | 3 {
  if (moves <= pairs + Math.ceil(pairs * 0.45)) return 3;
  if (moves <= pairs + pairs) return 2;
  return 1;
}
