import React, { useEffect, useRef } from 'react';
import type { ThemePaletteId } from '../core/types';

interface Particle {
  kind: 'ripple' | 'snow' | 'bubble' | 'glow' | 'petal' | 'mote';
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  ph: number;
  a: number;
  maxR: number;
  sp: number;
  rot: number;
  vr: number;
  col: string;
}

function createSceneParticles(id: ThemePaletteId, w: number, h: number, count: number): Particle[] {
  const arr: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    if (id === 'teal') {
      arr.push({
        kind: 'ripple',
        x: w * (0.28 + Math.random() * 0.65),
        y: h * (0.22 + Math.random() * 0.68),
        r: Math.random() * 34,
        maxR: 28 + Math.random() * 32,
        sp: 0.14 + Math.random() * 0.14,
        vx: 0,
        vy: 0,
        ph: 0,
        a: 0.42,
        rot: 0,
        vr: 0,
        col: '255,255,255',
      });
    } else if (id === 'indigo') {
      arr.push({
        kind: 'snow',
        x,
        y,
        r: 1.0 + Math.random() * 2.1,
        vx: -0.22 + Math.random() * 0.18,
        vy: 0.28 + Math.random() * 0.42,
        ph: Math.random() * 6.28,
        a: 0.35 + Math.random() * 0.48,
        maxR: 0,
        sp: 0,
        rot: 0,
        vr: 0,
        col: '255,255,255',
      });
    } else if (id === 'nordic') {
      arr.push({
        kind: 'bubble',
        x: w * (0.3 + Math.random() * 0.68),
        y,
        r: 1.2 + Math.random() * 2.8,
        vx: 0,
        vy: -(0.24 + Math.random() * 0.36),
        ph: Math.random() * 6.28,
        a: 0.28 + Math.random() * 0.38,
        maxR: 0,
        sp: 0,
        rot: 0,
        vr: 0,
        col: '224,242,254',
      });
    } else if (id === 'obsidian') {
      arr.push({
        kind: 'glow',
        x,
        y,
        r: 1.4 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.24,
        vy: -0.08 + (Math.random() - 0.5) * 0.18,
        ph: Math.random() * 6.28,
        a: 1,
        maxR: 0,
        sp: 0.024 + Math.random() * 0.02,
        rot: 0,
        vr: 0,
        col: i % 3 === 0 ? '251,191,36' : '52,211,153',
      });
    } else if (id === 'navy') {
      arr.push({
        kind: 'glow',
        x: w * (0.32 + Math.random() * 0.66),
        y,
        r: 1.2 + Math.random() * 2.0,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.06 + (Math.random() - 0.5) * 0.12,
        ph: Math.random() * 6.28,
        a: 1,
        maxR: 0,
        sp: 0.02 + Math.random() * 0.018,
        rot: 0,
        vr: 0,
        col: i % 2 === 0 ? '251,191,36' : '186,230,253',
      });
    } else if (id === 'jarvis') {
      arr.push({
        kind: 'glow',
        x,
        y,
        r: 1.0 + Math.random() * 1.6,
        vx: 0.16 + Math.random() * 0.28,
        vy: (Math.random() - 0.5) * 0.06,
        ph: Math.random() * 6.28,
        a: 1,
        maxR: 0,
        sp: 0.032,
        rot: 0,
        vr: 0,
        col: '34,211,238',
      });
    } else if (id === 'pine') {
      const isPetal = i % 3 === 0;
      arr.push({
        kind: isPetal ? 'petal' : 'mote',
        x,
        y,
        r: isPetal ? 2.6 + Math.random() * 2.0 : 1.1 + Math.random() * 1.5,
        vx: -(0.22 + Math.random() * 0.26),
        vy: isPetal ? 0.18 + Math.random() * 0.2 : -0.08 + Math.random() * 0.14,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.025,
        col: isPetal ? '244,191,204' : '255,250,220',
        ph: Math.random() * 6.28,
        a: 0.72,
        maxR: 0,
        sp: 0,
      });
    } else if (id === 'espresso') {
      const isStar = i < 6;
      arr.push(
        isStar
          ? {
              kind: 'glow',
              x: w * (0.45 + Math.random() * 0.52),
              y: h * (0.08 + Math.random() * 0.42),
              r: 1.0 + Math.random() * 1.0,
              vx: 0,
              vy: 0,
              ph: Math.random() * 6.28,
              a: 1,
              maxR: 0,
              sp: 0.025,
              rot: 0,
              vr: 0,
              col: '254,243,199',
            }
          : {
              kind: 'mote',
              x,
              y: h * (0.48 + Math.random() * 0.48),
              r: 0.9 + Math.random() * 1.6,
              vx: 0.28 + Math.random() * 0.34,
              vy: -0.04 + (Math.random() - 0.5) * 0.08,
              ph: Math.random() * 6.28,
              a: 0.58,
              maxR: 0,
              sp: 0,
              rot: 0,
              vr: 0,
              col: '245,222,196',
            }
      );
    } else if (id === 'olive') {
      arr.push({
        kind: 'mote',
        x,
        y,
        r: 1.1 + Math.random() * 1.8,
        vx: 0.14 + Math.random() * 0.22,
        vy: -0.08 + (Math.random() - 0.5) * 0.12,
        ph: Math.random() * 6.28,
        a: 0.58,
        maxR: 0,
        sp: 0,
        rot: 0,
        vr: 0,
        col: '254,243,199',
      });
    } else {
      arr.push({
        kind: 'mote',
        x,
        y,
        r: 1.0 + Math.random() * 1.6,
        vx: 0.08 + Math.random() * 0.14,
        vy: -0.05 + (Math.random() - 0.5) * 0.08,
        ph: Math.random() * 6.28,
        a: 0.58,
        maxR: 0,
        sp: 0,
        rot: 0,
        vr: 0,
        col: '255,244,214',
      });
    }
  }
  return arr;
}

interface LiveSceneCanvasProps {
  palette: ThemePaletteId;
  active: boolean;
  variant?: 'banner' | 'ambient';
}

/**
 * Lightweight 60fps GPU canvas ambient layer (ripples, snowfall, fireflies, bubbles, petals, motes)
 * over the crisp WebP theme scene. Honors prefers-reduced-motion and pauses when tab is hidden.
 */
export const LiveSceneCanvas: React.FC<LiveSceneCanvasProps> = ({
  palette,
  active,
  variant = 'banner',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!active || reduced) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let rafId: number | null = null;
    let w = 0;
    let h = 0;
    let pts: Particle[] = [];
    const isAmb = variant === 'ambient';
    const alphaScale = isAmb ? 0.55 : 1;
    const count = isAmb ? 16 : palette === 'indigo' ? 32 : palette === 'teal' ? 5 : 22;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(120, Math.round(rect.width));
      h = Math.max(80, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pts = createSceneParticles(palette, w, h, count);
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    let tick = 0;
    const draw = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      tick += 1;
      ctx.clearRect(0, 0, w, h);

      for (const p of pts) {
        if (p.kind === 'ripple') {
          p.r += p.sp;
          if (p.r > p.maxR) {
            p.r = 2;
            p.x = w * (0.28 + Math.random() * 0.65);
            p.y = h * (0.22 + Math.random() * 0.68);
          }
          const a = Math.max(0, (1 - p.r / p.maxR) * p.a * alphaScale);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 1.45, p.r * 0.55, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        } else if (p.kind === 'snow') {
          p.y += p.vy;
          p.x += p.vx + Math.sin(tick * 0.015 + p.ph) * 0.16;
          if (p.y > h + 4) {
            p.y = -4;
            p.x = Math.random() * w;
          }
          if (p.x < -4) p.x = w + 4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${(p.a * alphaScale).toFixed(3)})`;
          ctx.fill();
        } else if (p.kind === 'bubble') {
          p.y += p.vy;
          p.x += Math.sin(tick * 0.02 + p.ph) * 0.18;
          if (p.y < -6) {
            p.y = h + 6;
            p.x = w * (0.3 + Math.random() * 0.68);
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${p.col},${(p.a * alphaScale).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, Math.max(0.4, p.r * 0.25), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${(p.a * 0.9 * alphaScale).toFixed(3)})`;
          ctx.fill();
        } else if (p.kind === 'glow') {
          p.x += p.vx;
          p.y += p.vy + Math.sin(tick * 0.014 + p.ph) * 0.08;
          if (p.x > w + 8) p.x = -8;
          if (p.x < -8) p.x = w + 8;
          if (p.y > h + 8) p.y = -8;
          if (p.y < -8) p.y = h + 8;
          const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(tick * p.sp + p.ph));
          const rad = p.r * 3.4;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
          g.addColorStop(0, `rgba(${p.col},${(0.95 * pulse * alphaScale).toFixed(3)})`);
          g.addColorStop(0.35, `rgba(${p.col},${(0.4 * pulse * alphaScale).toFixed(3)})`);
          g.addColorStop(1, `rgba(${p.col},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'petal') {
          p.x += p.vx;
          p.y += p.vy + Math.sin(tick * 0.02 + p.ph) * 0.14;
          p.rot += p.vr;
          if (p.y > h + 8) {
            p.y = -6;
            p.x = Math.random() * w;
          }
          if (p.x < -8) p.x = w + 6;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = `rgba(${p.col},${(p.a * alphaScale).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          p.x += p.vx;
          p.y += p.vy + Math.sin(tick * 0.015 + p.ph) * 0.08;
          if (p.x > w + 6) p.x = -6;
          if (p.x < -6) p.x = w + 6;
          if (p.y > h + 6) p.y = -6;
          if (p.y < -6) p.y = h + 6;
          const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tick * 0.02 + p.ph));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.col},${(p.a * tw * alphaScale).toFixed(3)})`;
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [palette, active, variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block absolute inset-0 w-full h-full transition-opacity duration-300 ${
        active ? (variant === 'ambient' ? 'opacity-70' : 'opacity-100') : 'opacity-0'
      }`}
    />
  );
};

export const LiveSceneFxLayer: React.FC<{ palette: ThemePaletteId; active: boolean }> = ({
  palette,
  active,
}) => {
  if (!active) return null;
  if (palette === 'pine' || palette === 'olive') {
    return (
      <div className="orbit-live-fx" aria-hidden="true">
        <div className="orbit-fx-ray" />
      </div>
    );
  }
  if (palette === 'nordic') {
    return (
      <div className="orbit-live-fx" aria-hidden="true">
        <div className="orbit-fx-ray orbit-fx-ray-nordic" />
      </div>
    );
  }
  if (palette === 'navy') {
    return (
      <div className="orbit-live-fx" aria-hidden="true">
        <div className="orbit-fx-lantern-glow" />
      </div>
    );
  }
  if (palette === 'espresso') {
    return (
      <div className="orbit-live-fx" aria-hidden="true">
        <div className="orbit-fx-moon-glow" />
      </div>
    );
  }
  if (palette === 'jarvis') {
    return (
      <div className="orbit-live-fx" aria-hidden="true">
        <div className="orbit-fx-horizon-sweep" />
      </div>
    );
  }
  return null;
};
