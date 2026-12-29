export type CalmSoundMode = 'off' | 'rain' | 'waves' | 'drone';

interface ActiveAudio {
  ctx: AudioContext;
  stop: () => void;
}

let activeAudio: ActiveAudio | null = null;

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const bufferSize = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const out = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
    b6 = white * 0.115926;
  }
  return buffer;
}

export function stopCalmAudio(): void {
  if (!activeAudio) return;
  try {
    activeAudio.stop();
    void activeAudio.ctx.close();
  } catch {
    // ignore audio teardown errors
  }
  activeAudio = null;
}

/**
 * Pure Web Audio synthesized ambient background sound (0 KB network audio, 100% offline).
 */
export function startCalmAudio(mode: CalmSoundMode): void {
  stopCalmAudio();
  if (mode === 'off') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.001;
    master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 0.8);

    const stoppers: Array<() => void> = [];

    if (mode === 'rain' || mode === 'waves') {
      const src = ctx.createBufferSource();
      src.buffer = createPinkNoiseBuffer(ctx, 4);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = mode === 'rain' ? 1150 : 480;

      src.connect(filter);
      if (mode === 'waves') {
        const waveGain = ctx.createGain();
        waveGain.gain.value = 0.65;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.12;
        lfoGain.gain.value = 0.45;
        lfo.connect(lfoGain);
        lfoGain.connect(waveGain.gain);
        filter.connect(waveGain);
        waveGain.connect(master);
        lfo.start();
        stoppers.push(() => lfo.stop());
      } else {
        filter.connect(master);
      }
      src.start();
      stoppers.push(() => src.stop());
    } else {
      // Warm harmonic drone (174 Hz + 261.6 Hz soft sine)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.value = 174;
      osc2.frequency.value = 261.6;
      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      g1.gain.value = 0.22;
      g2.gain.value = 0.12;
      osc1.connect(g1).connect(master);
      osc2.connect(g2).connect(master);
      osc1.start();
      osc2.start();
      stoppers.push(() => {
        osc1.stop();
        osc2.stop();
      });
    }

    activeAudio = {
      ctx,
      stop: () => {
        for (const fn of stoppers) {
          try {
            fn();
          } catch {
            // ignore
          }
        }
      },
    };
  } catch {
    activeAudio = null;
  }
}
