/**
 * Zero-dependency Web Audio SFX + gentle mobile haptics for Orbit Arcade.
 * 100% offline, CSP-safe (no external audio files), unlocked lazily on first gesture.
 */

const MUTE_KEY = 'orbit_arcade_muted_v1';

export type ArcadeSfx =
  | 'move'
  | 'rotate'
  | 'drop'
  | 'eat'
  | 'bonus'
  | 'clear'
  | 'tetris'
  | 'levelup'
  | 'merge'
  | 'flip'
  | 'match'
  | 'miss'
  | 'gameover'
  | 'win'
  | 'undo';

let ctx: AudioContext | null = null;
let cachedMuted: boolean | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function isArcadeMuted(): boolean {
  if (cachedMuted !== null) return cachedMuted;
  try {
    cachedMuted = localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    cachedMuted = false;
  }
  return cachedMuted;
}

export function setArcadeMuted(muted: boolean): void {
  cachedMuted = muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function triggerHaptic(pattern: number | number[] = 12): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported vibration API
  }
}

function tone(
  ac: AudioContext,
  freq: number,
  dur: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.08,
  delay = 0,
  endFreq?: number
): void {
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + dur);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function playArcadeSfx(name: ArcadeSfx, hapticMs?: number): void {
  if (hapticMs) triggerHaptic(hapticMs);
  if (isArcadeMuted()) return;
  const ac = getCtx();
  if (!ac) return;
  try {
    switch (name) {
      case 'move':
        tone(ac, 260, 0.03, 'triangle', 0.025);
        break;
      case 'rotate':
        tone(ac, 420, 0.045, 'triangle', 0.045, 0, 560);
        break;
      case 'drop':
        tone(ac, 150, 0.08, 'sine', 0.08, 0, 65);
        break;
      case 'eat':
        tone(ac, 520, 0.06, 'square', 0.04, 0, 740);
        tone(ac, 780, 0.07, 'triangle', 0.05, 0.045);
        break;
      case 'bonus':
        tone(ac, 587, 0.07, 'triangle', 0.07, 0);
        tone(ac, 880, 0.09, 'triangle', 0.07, 0.06);
        tone(ac, 1175, 0.14, 'triangle', 0.08, 0.13);
        break;
      case 'clear':
        tone(ac, 440, 0.08, 'triangle', 0.07, 0);
        tone(ac, 660, 0.12, 'triangle', 0.08, 0.06);
        break;
      case 'tetris':
        tone(ac, 523, 0.08, 'triangle', 0.09, 0);
        tone(ac, 659, 0.08, 'triangle', 0.09, 0.06);
        tone(ac, 784, 0.09, 'triangle', 0.09, 0.12);
        tone(ac, 1046, 0.22, 'triangle', 0.11, 0.18);
        break;
      case 'levelup':
        tone(ac, 440, 0.09, 'sine', 0.08, 0);
        tone(ac, 554, 0.09, 'sine', 0.08, 0.07);
        tone(ac, 659, 0.1, 'sine', 0.09, 0.14);
        tone(ac, 880, 0.18, 'sine', 0.09, 0.21);
        break;
      case 'merge':
        tone(ac, 360, 0.06, 'sine', 0.06, 0, 520);
        break;
      case 'flip':
        tone(ac, 340, 0.035, 'triangle', 0.035, 0, 480);
        break;
      case 'match':
        tone(ac, 523, 0.07, 'sine', 0.07, 0);
        tone(ac, 784, 0.12, 'sine', 0.08, 0.06);
        break;
      case 'miss':
        tone(ac, 240, 0.09, 'sawtooth', 0.035, 0, 170);
        break;
      case 'undo':
        tone(ac, 380, 0.06, 'triangle', 0.045, 0, 260);
        break;
      case 'win':
        tone(ac, 523, 0.1, 'triangle', 0.09, 0);
        tone(ac, 659, 0.1, 'triangle', 0.09, 0.08);
        tone(ac, 784, 0.1, 'triangle', 0.09, 0.16);
        tone(ac, 1046, 0.26, 'triangle', 0.1, 0.24);
        break;
      case 'gameover':
        tone(ac, 330, 0.12, 'sawtooth', 0.05, 0, 260);
        tone(ac, 260, 0.14, 'sawtooth', 0.05, 0.11, 180);
        tone(ac, 190, 0.25, 'sawtooth', 0.055, 0.23, 95);
        break;
    }
  } catch {
    // ignore audio scheduling issues
  }
}

export function isTypingInInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}
