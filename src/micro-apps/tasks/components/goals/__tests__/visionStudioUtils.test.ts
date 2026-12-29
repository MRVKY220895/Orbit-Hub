import { describe, expect, it } from 'vitest';
import {
  applyVisionPreset,
  buildVisionShareCaption,
  DEFAULT_VISION_CONFIG,
  ensureVisionPlacement,
} from '../visionStudioUtils';
import type { VisionBoardItem } from '../../../types';

const basePhoto = (id: string): VisionBoardItem => ({
  id,
  imageDataUrl: 'data:image/jpeg;base64,aaa',
  caption: `Photo ${id}`,
  createdAt: '2026-12-29T00:00:00Z',
});

describe('visionStudioUtils', () => {
  it('auto-places legacy VisionBoardItem entries without coordinates', () => {
    const out = ensureVisionPlacement([basePhoto('1'), basePhoto('2')], 'scrapbook');
    expect(out[0].x).toBeTypeOf('number');
    expect(out[0].w).toBeGreaterThan(20);
    expect(out[1].frame).toBe('cream');
    expect(out[0].x).not.toBe(out[1].x);
  });

  it('switches cleanly between scrapbook, editorial, and freeform presets', () => {
    const items = [basePhoto('1'), basePhoto('2')];
    const ed = applyVisionPreset(items, 'editorial');
    expect(ed[0].rotation).toBe(0);
    expect(ed[0].frame).toBe('none');

    const blank = applyVisionPreset(ed, 'freeform');
    expect(blank.every((i) => i.hiddenFromBoard)).toBe(true);
  });

  it('builds a clean share caption using stamp text and photo count', () => {
    const cap = buildVisionShareCaption({ ...DEFAULT_VISION_CONFIG, stampText: '2027' }, 4);
    expect(cap).toContain('2027');
    expect(cap).toContain('4 pinned dreams');
  });
});
