import { describe, expect, it } from 'vitest';
import {
  computeMemoryScore,
  computeMemoryStars,
  createShuffledBag,
  enqueueSnakeDir,
  hasAnyLegalMove2048,
  maxTile2048,
  slideRow2048,
} from '../arcadeEngine';

describe('Orbit Arcade Engine (v3.59.0)', () => {
  it('queues rapid Snake turns without illegal 180-degree self-collisions', () => {
    expect(enqueueSnakeDir('RIGHT', [], 'LEFT')).toEqual([]);
    const q1 = enqueueSnakeDir('RIGHT', [], 'UP');
    expect(q1).toEqual(['UP']);
    // Rapid double tap: RIGHT -> UP -> LEFT is legal because next move uses UP as reference!
    const q2 = enqueueSnakeDir('RIGHT', q1, 'LEFT');
    expect(q2).toEqual(['UP', 'LEFT']);
    // Opposite of queued UP is blocked, max queue depth is 2
    expect(enqueueSnakeDir('RIGHT', q1, 'DOWN')).toEqual(['UP']);
    expect(enqueueSnakeDir('RIGHT', q2, 'DOWN')).toEqual(['UP', 'LEFT']);
  });

  it('produces complete 7-bag permutations for Tetris', () => {
    const bag = createShuffledBag(7);
    expect(bag.length).toBe(7);
    expect([...bag].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('slides and merges 2048 rows and detects game-over accurately', () => {
    const res = slideRow2048([2, 2, 4, 0]);
    expect(res.next).toEqual([4, 4, 0, 0]);
    expect(res.gained).toBe(4);
    expect(res.mergedIndices).toEqual([0]);

    const deadBoard = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    expect(hasAnyLegalMove2048(deadBoard)).toBe(false);
    expect(maxTile2048(deadBoard)).toBe(4);

    const aliveBoard = deadBoard.map((r) => [...r]);
    aliveBoard[3][3] = 4; // matches aliveBoard[2][3]
    expect(hasAnyLegalMove2048(aliveBoard)).toBe(true);
  });

  it('scores Memory Match accurately with combos and stars', () => {
    const high = computeMemoryScore(8, 10, 20, 4);
    const low = computeMemoryScore(8, 22, 90, 1);
    expect(high).toBeGreaterThan(low);
    expect(computeMemoryStars(8, 11)).toBe(3);
    expect(computeMemoryStars(8, 15)).toBe(2);
    expect(computeMemoryStars(8, 24)).toBe(1);
  });
});
