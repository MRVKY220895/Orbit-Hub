import { describe, expect, it } from 'vitest';
import { isStaleChunkError } from '../chunkRecovery';

describe('chunkRecovery', () => {
  it('detects dynamic import and chunk-load errors accurately', () => {
    expect(
      isStaleChunkError(
        new TypeError(
          'Failed to fetch dynamically imported module: https://orbit-hub-66a1c.web.app/assets/CommunityApp-CQQ5tapg.js'
        )
      )
    ).toBe(true);
    expect(isStaleChunkError('Loading chunk 12 failed')).toBe(true);
    expect(isStaleChunkError('Failed to load module script: not a valid JavaScript MIME type')).toBe(true);
    expect(isStaleChunkError('Permission denied writing Firestore doc')).toBe(false);
  });
});
