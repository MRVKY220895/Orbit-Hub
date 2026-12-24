/** Pure array reorder helpers shared by mouse & touch-hold drag handles across Orbit Hub. */

export function arrayMove<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function resolveDropIndex(
  pointerY: number,
  rects: ReadonlyArray<{ top: number; height: number }>,
  fallbackIdx: number
): number {
  if (rects.length === 0) return fallbackIdx;
  for (let i = 0; i < rects.length; i += 1) {
    const mid = rects[i].top + rects[i].height / 2;
    if (pointerY < mid) return i;
  }
  return rects.length - 1;
}
