import React, { useEffect, useRef } from 'react';
import { sampleOrbisAudio } from '../core/orbis/geminiTts';
import type { ThemeMode } from '../core/types';

interface OrbisVoiceStageProps {
  mode: 'idle' | 'listening' | 'thinking' | 'speaking';
  theme: ThemeMode;
  statusLabel: string;
  caption?: string;
  captionProgress?: number; // 0..1 live word progression while speaking
  onOrbClick: () => void;
}

/**
 * Full-stage 60fps real-time audio-reactive visualizer for ORBIS.
 * - JARVIS theme: Stark Arc-Reactor HUD (segmented concentric rings + radial FFT spikes + telemetry ticks)
 * - Dark/Light theme: Gemini-style fluid aurora wave orb oscillating with real voice energy
 */
export const OrbisVoiceStage: React.FC<OrbisVoiceStageProps> = ({
  mode,
  theme,
  statusLabel,
  caption,
  captionProgress = 0,
  onOrbClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  const themeRef = useRef(theme);
  modeRef.current = mode;
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const bands = new Float32Array(64);
    let rafId = 0;
    let rot = 0;
    let t = 0;

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const size = canvas.clientWidth || 260;
      if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const curMode = modeRef.current;
      const curTheme = themeRef.current;
      const isJarvis = curTheme === 'jarvis';
      const isLight = curTheme === 'light';

      const energy = sampleOrbisAudio(bands, curMode === 'listening');
      const speedMult =
        curMode === 'thinking' ? 2.8 : curMode === 'speaking' ? 1.55 : curMode === 'listening' ? 1.3 : 0.45;

      if (!reducedMotion) {
        rot += 0.012 * speedMult;
        t += 0.032 * (curMode === 'idle' ? 0.65 : 1.35);
      }

      const primary =
        curMode === 'listening'
          ? '#fb7185'
          : isJarvis
          ? '#22d3ee'
          : curMode === 'speaking'
          ? '#38bdf8'
          : '#10b981';
      const secondary =
        curMode === 'listening'
          ? '#f59e0b'
          : isJarvis
          ? '#f59e0b'
          : '#818cf8';

      // Soft ambient reactor glow
      const glowRadius = size * (0.34 + energy * 0.14);
      const grad = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, glowRadius);
      grad.addColorStop(0, isJarvis ? 'rgba(34, 211, 238, 0.34)' : curMode === 'listening' ? 'rgba(251, 113, 133, 0.30)' : 'rgba(56, 189, 248, 0.28)');
      grad.addColorStop(0.55, isJarvis ? 'rgba(6, 182, 212, 0.11)' : 'rgba(16, 185, 129, 0.09)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      if (isJarvis) {
        // ---- JARVIS Stark Arc-Reactor HUD ----
        const rOuter = size * 0.42;
        const rMid = size * 0.31;
        const rInner = size * 0.20;

        // 1. Subtle degree reticle ticks
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot * 0.35);
        for (let i = 0; i < 48; i++) {
          const ang = (i / 48) * Math.PI * 2;
          const major = i % 6 === 0;
          const len = major ? 8 : 4;
          ctx.strokeStyle = major ? 'rgba(34, 211, 238, 0.65)' : 'rgba(34, 211, 238, 0.24)';
          ctx.lineWidth = major ? 1.6 : 1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (rOuter - len), Math.sin(ang) * (rOuter - len));
          ctx.lineTo(Math.cos(ang) * rOuter, Math.sin(ang) * rOuter);
          ctx.stroke();
        }
        ctx.restore();

        // 2. Real-time radial FFT audio spikes pulsing outward from rMid
        const spikeCount = 56;
        for (let i = 0; i < spikeCount; i++) {
          const ang = (i / spikeCount) * Math.PI * 2 - Math.PI / 2;
          const val = bands[i % bands.length];
          const len = 3 + val * (size * 0.145);
          ctx.strokeStyle = i % 7 === 0 ? secondary : primary;
          ctx.globalAlpha = 0.45 + val * 0.55;
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * rMid, cy + Math.sin(ang) * rMid);
          ctx.lineTo(cx + Math.cos(ang) * (rMid + len), cy + Math.sin(ang) * (rMid + len));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // 3. Counter-rotating segmented arc rings
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-rot * 1.15);
        ctx.lineWidth = 3;
        ctx.strokeStyle = primary;
        for (let a = 0; a < 3; a++) {
          const start = a * ((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, rMid - 7, start, start + 1.25);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot * 1.6);
        ctx.lineWidth = 2;
        ctx.strokeStyle = secondary;
        ctx.beginPath();
        ctx.arc(0, 0, rInner + 6, 0, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, rInner + 6, Math.PI, Math.PI * 1.65);
        ctx.stroke();
        ctx.restore();

        // 4. Inner breathing core
        const coreR = rInner * (0.72 + energy * 0.3);
        const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreR);
        coreGrad.addColorStop(0, '#e0f2fe');
        coreGrad.addColorStop(0.45, primary);
        coreGrad.addColorStop(1, 'rgba(6, 182, 212, 0.08)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // ---- Gemini-Style Fluid Aurora Wave Orb ----
        const baseR = size * (0.27 + energy * 0.08);
        const layers = [
          { color: curMode === 'listening' ? 'rgba(251,113,133,0.45)' : 'rgba(56,189,248,0.45)', freq: 3, amp: 14, phase: 0 },
          { color: curMode === 'listening' ? 'rgba(245,158,11,0.42)' : 'rgba(16,185,129,0.44)', freq: 4, amp: 12, phase: 2.1 },
          { color: 'rgba(129,140,248,0.40)', freq: 5, amp: 10, phase: 4.2 },
        ];

        for (const layer of layers) {
          ctx.beginPath();
          const steps = 90;
          for (let i = 0; i <= steps; i++) {
            const theta = (i / steps) * Math.PI * 2;
            const bandVal = bands[i % bands.length];
            const ripple =
              Math.sin(theta * layer.freq + t * 1.6 + layer.phase) * (3 + layer.amp * energy) +
              bandVal * 12;
            const r = baseR + ripple;
            const x = cx + Math.cos(theta) * r;
            const y = cy + Math.sin(theta) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.strokeStyle = layer.color;
          ctx.lineWidth = isLight ? 2.8 : 2.5;
          ctx.stroke();
          ctx.fillStyle = layer.color.replace(/0\.\d+\)/, '0.10)');
          ctx.fill();
        }

        // Smooth inner luminous core
        const orbGrad = ctx.createRadialGradient(
          cx - baseR * 0.25,
          cy - baseR * 0.25,
          2,
          cx,
          cy,
          baseR * 0.85
        );
        orbGrad.addColorStop(0, isLight ? '#ffffff' : '#e0f2fe');
        orbGrad.addColorStop(0.5, primary);
        orbGrad.addColorStop(1, secondary);
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * (0.62 + energy * 0.14), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 select-none min-h-[280px]">
      <button
        type="button"
        onClick={onOrbClick}
        aria-label={mode === 'listening' ? 'Stop listening' : 'Tap orb to talk to ORBIS'}
        className="relative group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 rounded-full"
      >
        <canvas
          ref={canvasRef}
          className="w-[240px] h-[240px] sm:w-[270px] sm:h-[270px] block"
        />
      </button>

      <div className="mt-2 text-center space-y-2 w-full max-w-md px-2">
        <div
          className={`text-[11px] font-mono font-bold uppercase tracking-[0.22em] ${
            mode === 'listening'
              ? 'text-rose-400'
              : mode === 'speaking'
              ? 'text-sky-400'
              : mode === 'thinking'
              ? 'text-cyan-400'
              : theme === 'jarvis'
              ? 'text-cyan-300'
              : 'text-emerald-400'
          }`}
        >
          {statusLabel}
        </div>
        {caption && (() => {
          const words = caption.split(/\s+/).filter(Boolean);
          if (mode === 'speaking' && words.length > 0) {
            const p = Math.min(1, Math.max(0, captionProgress));
            const activeIdx = Math.min(words.length - 1, Math.floor(p * words.length));
            // Running teleprompter window centered on the currently spoken word (never truncated with "...")
            const winStart = Math.max(0, activeIdx - 6);
            const winEnd = Math.min(words.length, Math.max(winStart + 14, activeIdx + 8));
            const visible = words.slice(winStart, winEnd);
            return (
              <p
                aria-live="polite"
                className="text-xs sm:text-[13px] leading-relaxed min-h-[3.1rem] flex flex-wrap justify-center gap-x-1 gap-y-0.5 transition-all"
              >
                {visible.map((w, i) => {
                  const globalIdx = winStart + i;
                  const isCurrent = globalIdx === activeIdx;
                  const isSpoken = globalIdx < activeIdx;
                  return (
                    <span
                      key={`${globalIdx}-${w}`}
                      className={`transition-colors duration-150 ${
                        isCurrent
                          ? theme === 'jarvis'
                            ? 'text-cyan-200 font-bold underline decoration-cyan-400/70 underline-offset-4'
                            : 'text-sky-300 font-bold'
                          : isSpoken
                          ? 'text-slate-100'
                          : 'text-slate-400/65'
                      }`}
                    >
                      {w}
                    </span>
                  );
                })}
              </p>
            );
          }
          return (
            <div className="max-h-20 overflow-y-auto px-1">
              <p className="text-xs text-slate-300 leading-relaxed">{caption}</p>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
