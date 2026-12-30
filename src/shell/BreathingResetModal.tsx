import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, Wind, X } from 'lucide-react';
import { startCalmAudio, stopCalmAudio, type CalmSoundMode } from '../core/calmAudio';

interface BreathingResetModalProps {
  onClose: () => void;
}

type PatternId = 'calm' | 'box' | '478';

const PATTERNS: Record<
  PatternId,
  { label: string; phases: Array<{ label: string; sec: number; scale: number }> }
> = {
  calm: {
    label: 'Calm 4-4-6',
    phases: [
      { label: 'Inhale', sec: 4, scale: 1.32 },
      { label: 'Hold', sec: 4, scale: 1.32 },
      { label: 'Exhale', sec: 6, scale: 0.78 },
    ],
  },
  box: {
    label: 'Box 4-4-4-4',
    phases: [
      { label: 'Inhale', sec: 4, scale: 1.32 },
      { label: 'Hold', sec: 4, scale: 1.32 },
      { label: 'Exhale', sec: 4, scale: 0.78 },
      { label: 'Rest', sec: 4, scale: 0.78 },
    ],
  },
  '478': {
    label: '4-7-8 Reset',
    phases: [
      { label: 'Inhale', sec: 4, scale: 1.32 },
      { label: 'Hold', sec: 7, scale: 1.32 },
      { label: 'Exhale', sec: 8, scale: 0.78 },
    ],
  },
};

const DURATIONS = [
  { label: '90s', sec: 90 },
  { label: '2m', sec: 120 },
  { label: '4m', sec: 240 },
];

export const BreathingResetModal: React.FC<BreathingResetModalProps> = ({ onClose }) => {
  const [pattern, setPattern] = useState<PatternId>('calm');
  const [durationSec, setDurationSec] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [running, setRunning] = useState(false);
  const [sound, setSound] = useState<CalmSoundMode>('off');
  const [elapsed, setElapsed] = useState(0);

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    []
  );

  useEffect(() => {
    if (!running) {
      stopCalmAudio();
      return;
    }
    startCalmAudio(sound);
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          stopCalmAudio();
          return 0;
        }
        return s - 1;
      });
      setElapsed((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, sound]);

  useEffect(() => () => stopCalmAudio(), []);

  const cycle = PATTERNS[pattern].phases;
  const totalCycleSec = cycle.reduce((s, p) => s + p.sec, 0);
  let mod = elapsed % totalCycleSec;
  let currentPhase = cycle[0];
  let phaseSecLeft = currentPhase.sec;
  for (const p of cycle) {
    if (mod < p.sec) {
      currentPhase = p;
      phaseSecLeft = p.sec - mod;
      break;
    }
    mod -= p.sec;
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleReset = (sec = durationSec) => {
    setRunning(false);
    setDurationSec(sec);
    setSecondsLeft(sec);
    setElapsed(0);
    stopCalmAudio();
  };

  return (
    <div
      className="orbit-sheet-fade fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCalmAudio();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Calm Breathing Reset"
        className="orbit-enter-soft w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl p-5 pb-safe space-y-5 text-center"
      >
        <div className="sm:hidden flex justify-center -mt-2 mb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-left">
            <Wind className="w-4 h-4 text-teal-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Quick Calm</h3>
              <p className="text-[10.5px] text-slate-400">Offline guided breathing · 0 KB audio</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCalmAudio();
              onClose();
            }}
            aria-label="Close Quick Calm"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pattern & Duration Selector */}
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-orbit-bg border border-white/8">
            {(Object.keys(PATTERNS) as PatternId[]).map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => {
                  setPattern(pid);
                  setElapsed(0);
                }}
                className={`py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer transition ${
                  pattern === pid
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/35'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {PATTERNS[pid].label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-1.5">
            {DURATIONS.map((d) => (
              <button
                key={d.sec}
                type="button"
                onClick={() => handleReset(d.sec)}
                className={`px-3 py-1 rounded-lg text-[11px] font-mono-num font-bold cursor-pointer border ${
                  durationSec === d.sec
                    ? 'bg-emerald-500/18 border-emerald-500/40 text-emerald-300'
                    : 'bg-orbit-bg border-white/8 text-slate-400'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pacer Ring */}
        <div className="relative h-48 flex items-center justify-center">
          <div
            className="w-32 h-32 rounded-full border-2 border-teal-400/50 bg-teal-500/12 flex flex-col items-center justify-center transition-transform ease-in-out"
            style={{
              transform: reducedMotion || !running ? 'scale(1)' : `scale(${currentPhase.scale})`,
              transitionDuration: reducedMotion ? '0ms' : `${Math.max(1, currentPhase.sec)}s`,
            }}
          >
            <div className="text-sm font-extrabold text-teal-300">
              {secondsLeft === 0 ? 'Done' : running ? currentPhase.label : 'Ready'}
            </div>
            <div className="text-2xl font-mono-num lining-nums tabular-nums font-black text-white mt-0.5">
              {secondsLeft === 0 ? '00:00' : running ? phaseSecLeft : `${mm}:${ss}`}
            </div>
            {running && (
              <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">
                {mm}:{ss} left
              </div>
            )}
          </div>
        </div>

        {/* Sound Selector */}
        <div className="flex items-center justify-center gap-1.5">
          {(['off', 'rain', 'waves', 'drone'] as CalmSoundMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSound(mode)}
              className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer capitalize ${
                sound === mode
                  ? 'bg-cyan-500/18 border-cyan-500/40 text-cyan-300'
                  : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {mode === 'off' ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              {mode}
            </button>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              if (secondsLeft === 0) handleReset(durationSec);
              setRunning((r) => !r);
            }}
            className="orbit-tap min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            {running ? 'Pause' : secondsLeft === 0 ? 'Restart' : 'Begin'}
          </button>
          <button
            type="button"
            onClick={() => handleReset(durationSec)}
            aria-label="Reset breathing timer"
            className="orbit-tap min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
