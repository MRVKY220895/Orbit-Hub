import { describe, expect, it } from 'vitest';
import { arrayMove, resolveDropIndex } from '../dragReorder';

describe('dragReorder helpers', () => {
  it('moves items forward and backward without mutating input', () => {
    const src = ['a', 'b', 'c', 'd'];
    expect(arrayMove(src, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(arrayMove(src, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(arrayMove(src, 1, 1)).toEqual(['a', 'b', 'c', 'd']);
    expect(arrayMove(src, -1, 2)).toEqual(['a', 'b', 'c', 'd']);
    expect(src).toEqual(['a', 'b', 'c', 'd']);
  });

  it('resolves target drop index from pointer Y relative to row midpoints', () => {
    const rects = [
      { top: 0, height: 40 },   // mid 20
      { top: 48, height: 40 },  // mid 68
      { top: 96, height: 40 },  // mid 116
    ];
    expect(resolveDropIndex(5, rects, 2)).toBe(0);
    expect(resolveDropIndex(50, rects, 0)).toBe(1);
    expect(resolveDropIndex(90, rects, 0)).toBe(2);
    expect(resolveDropIndex(180, rects, 0)).toBe(2);
  });
});
