import React from 'react';

interface OrbisIconButtonProps {
  isOpen: boolean;
  isThinking?: boolean;
  neuralActive?: boolean;
  onClick: () => void;
}

/**
 * Header Orbit brand icon wired to activate ORBIS (100% local AI).
 * Shows an unmistakable concentric rotating halo + glowing pulse when open or thinking.
 */
export const OrbisIconButton: React.FC<OrbisIconButtonProps> = ({
  isOpen,
  isThinking = false,
  neuralActive = false,
  onClick,
}) => {
  const active = isOpen || isThinking;
  const ringClass = isThinking
    ? 'orbis-ring-thinking'
    : active
    ? 'orbis-ring-active'
    : '';

  return (
    <button
      type="button"
      data-tour="orbis"
      data-orbis-active={active ? 'true' : 'false'}
      onClick={onClick}
      aria-label="Toggle ORBIS Local AI"
      aria-pressed={isOpen}
      title={
        isThinking
          ? 'ORBIS is thinking locally...'
          : isOpen
          ? 'Close ORBIS Local AI'
          : 'Activate ORBIS — 100% Local AI Assistant'
      }
      className={`orbit-tap relative w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${
        active ? 'scale-105' : ''
      }`}
    >
      {/* Breathing outer energy aura when active */}
      {active && (
        <span
          aria-hidden="true"
          className={`orbis-aura-active absolute -inset-1 rounded-full blur-[6px] pointer-events-none ${
            neuralActive
              ? 'bg-gradient-to-tr from-cyan-400/55 via-emerald-400/45 to-indigo-500/55'
              : 'bg-gradient-to-tr from-emerald-400/55 via-cyan-400/45 to-emerald-500/45'
          }`}
        />
      )}

      {/* Concentric rotating orbital ring */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full pointer-events-none transition-opacity duration-200 ${ringClass} ${
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-70'
        }`}
        style={{
          background: active
            ? neuralActive
              ? 'conic-gradient(from 0deg, #22d3ee, #10b981, #818cf8, transparent 70%, #22d3ee)'
              : 'conic-gradient(from 0deg, #10b981, #22d3ee, transparent 62%, #10b981)'
            : 'conic-gradient(from 0deg, rgba(16,185,129,0.7), transparent 60%, rgba(34,211,238,0.6))',
          padding: '2px',
          WebkitMask:
            'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* Counter-rotating faint inner ring while thinking */}
      {isThinking && (
        <span
          aria-hidden="true"
          className="orbis-ring-reverse absolute inset-[3px] rounded-full border border-dashed border-cyan-300/70 pointer-events-none"
        />
      )}

      {/* Core Orbit brand badge */}
      <span
        className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 ${
          active
            ? 'orbis-core-pulse bg-orbit-bg ring-1 ring-white/25'
            : 'bg-transparent group-hover:bg-white/6'
        }`}
      >
        <img
          src="./icon.svg"
          alt="ORBIS"
          className={`w-6 h-6 rounded-md transition-transform duration-200 ${
            active ? 'scale-95' : 'group-hover:scale-105'
          }`}
        />
      </span>

      {/* Live active status dot */}
      <span
        aria-hidden="true"
        className={`absolute bottom-0.5 right-0.5 z-20 w-2 h-2 rounded-full ring-2 ring-orbit-sidebar transition-colors ${
          isThinking
            ? 'bg-cyan-300 animate-ping'
            : active && neuralActive
            ? 'bg-cyan-400'
            : active
            ? 'bg-emerald-400'
            : 'bg-emerald-500/80 group-hover:bg-cyan-300'
        }`}
      />
    </button>
  );
};
