import React from 'react';

export type OrbisOrbMode = 'idle' | 'active' | 'listening' | 'speaking' | 'thinking';

interface OrbisCoreOrbProps {
  mode?: OrbisOrbMode;
  neuralActive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  primaryColor?: string;
  secondaryColor?: string;
  coreBg?: string;
}

/**
 * Reusable JARVIS-style concentric rotating Arc-Reactor orb for ORBIS.
 * Pure SVG + CSS keyframes (hardware-accelerated transform/opacity, prefers-reduced-motion safe).
 */
export const OrbisCoreOrb: React.FC<OrbisCoreOrbProps> = ({
  mode = 'idle',
  neuralActive = false,
  size = 'md',
  primaryColor,
  secondaryColor,
  coreBg,
}) => {
  const dims =
    size === 'sm'
      ? { box: 'w-10 h-10', logo: 'w-5 h-5' }
      : size === 'lg'
      ? { box: 'w-20 h-20 sm:w-24 sm:h-24', logo: 'w-8 h-8 sm:w-9 sm:h-9' }
      : { box: 'w-12 h-12 sm:w-[60px] sm:h-[60px]', logo: 'w-6 h-6 sm:w-7 sm:h-7' };

  const primaryStroke =
    mode === 'listening'
      ? '#fb7185' // warm coral-rose pulse when mic is live
      : mode === 'speaking'
      ? '#38bdf8' // sky-cyan pulse when speaking
      : neuralActive
      ? '#22d3ee'
      : primaryColor || '#10b981';

  const secondaryStroke =
    mode === 'listening'
      ? '#f59e0b'
      : mode === 'speaking'
      ? '#818cf8'
      : secondaryColor || '#22d3ee';

  const auraBg =
    mode === 'listening'
      ? 'from-rose-500/45 via-amber-400/35 to-rose-500/40'
      : mode === 'speaking'
      ? 'from-sky-400/45 via-cyan-400/40 to-indigo-500/45'
      : neuralActive
      ? 'from-cyan-400/45 via-emerald-400/35 to-indigo-500/45'
      : 'from-emerald-400/40 via-cyan-400/30 to-emerald-500/35';

  const outerAnim =
    mode === 'thinking'
      ? 'orbis-ring-thinking'
      : mode === 'listening' || mode === 'speaking'
      ? 'orbis-ring-fast'
      : mode === 'active'
      ? 'orbis-ring-active'
      : 'orbis-ring-slow';

  const innerAnim =
    mode === 'thinking'
      ? 'orbis-ring-reverse-fast'
      : 'orbis-ring-reverse';

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${dims.box}`}>
      {/* Breathing outer energy aura */}
      <span
        aria-hidden="true"
        className={`absolute inset-1 rounded-full blur-[12px] bg-gradient-to-tr ${auraBg} ${
          mode === 'idle' ? 'opacity-45' : 'orbis-aura-active opacity-90'
        }`}
      />

      {/* Expanding acoustic ripple rings while listening or speaking */}
      {(mode === 'listening' || mode === 'speaking') && (
        <>
          <span
            aria-hidden="true"
            className="orbis-ripple absolute inset-0 rounded-full border pointer-events-none"
            style={{ borderColor: primaryStroke }}
          />
          <span
            aria-hidden="true"
            className="orbis-ripple orbis-ripple-delay absolute inset-0 rounded-full border pointer-events-none"
            style={{ borderColor: secondaryStroke }}
          />
        </>
      )}

      {/* Outer segmented orbital arc ring */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full ${outerAnim}`}
      >
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke={primaryStroke}
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke={primaryStroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="58 46 24 46 42 74"
        />
      </svg>

      {/* Inner counter-rotating precision reticle ring */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className={`absolute inset-[13%] w-[74%] h-[74%] ${innerAnim}`}
      >
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          stroke={secondaryStroke}
          strokeOpacity="0.65"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="16 14 40 20 12 18"
        />
        {/* 4 cardinal micro ticks */}
        <line x1="50" y1="2" x2="50" y2="10" stroke={primaryStroke} strokeWidth="2.2" />
        <line x1="50" y1="90" x2="50" y2="98" stroke={primaryStroke} strokeWidth="2.2" />
        <line x1="2" y1="50" x2="10" y2="50" stroke={primaryStroke} strokeWidth="2.2" />
        <line x1="90" y1="50" x2="98" y2="50" stroke={primaryStroke} strokeWidth="2.2" />
      </svg>

      {/* Core glowing Orbit badge */}
      <span
        className={`relative z-10 w-[56%] h-[56%] rounded-full ring-1 ring-white/30 flex items-center justify-center shadow-lg ${
          mode !== 'idle' ? 'orbis-core-pulse' : ''
        }`}
        style={{ backgroundColor: coreBg || 'rgba(11, 15, 20, 0.94)' }}
      >
        <img src="./icon.svg" alt="" className={`${dims.logo} rounded-md`} />
      </span>
    </span>
  );
};
