/**
 * Synthesized Web Audio API glass chimes for ORBIS HUD states.
 * Zero audio asset downloads, zero network calls, created lazily on user gesture.
 */

let sharedCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak = 0.055,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export type OrbisCueKind = 'wake' | 'listen' | 'confirm' | 'reply' | 'error';

export function playOrbisCue(kind: OrbisCueKind, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  try {
    if (kind === 'wake') {
      playTone(ctx, 440, 587, 0, 0.14, 0.05, 'sine');
      playTone(ctx, 587, 880, 0.08, 0.2, 0.045, 'triangle');
    } else if (kind === 'listen') {
      playTone(ctx, 520, 740, 0, 0.11, 0.045, 'sine');
    } else if (kind === 'confirm') {
      playTone(ctx, 523.25, 659.25, 0, 0.12, 0.05, 'sine');
      playTone(ctx, 659.25, 1046.5, 0.075, 0.18, 0.04, 'triangle');
    } else if (kind === 'reply') {
      playTone(ctx, 660, 620, 0, 0.09, 0.03, 'sine');
    } else if (kind === 'error') {
      playTone(ctx, 260, 190, 0, 0.18, 0.05, 'sawtooth');
    }
  } catch {
    // Non-critical audio feedback failure
  }
}
