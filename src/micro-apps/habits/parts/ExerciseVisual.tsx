import React, { useEffect, useState } from 'react';
import { getCatalogImageUrl, getMotionKind } from '../exerciseCatalog';

interface ExerciseVisualProps {
  catalogId?: string;
  name: string;
  size?: number;
  animate?: boolean;
  /** Prefer remote dual-frame JPEG with smooth SVG motion fallback */
  showPhoto?: boolean;
  /** Controlled frame (0 or 1) when used in Guide sheet */
  frame?: 0 | 1;
}

const MotionSvg: React.FC<{ kind: ReturnType<typeof getMotionKind>; size: number }> = ({
  kind,
  size,
}) => {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      className="shrink-0 text-slate-300"
    >
      {kind === 'bench' && (
        <>
          <rect x="10" y="42" width="44" height="5" rx="2" fill="currentColor" opacity="0.28" />
          <circle cx="20" cy="36" r="5" fill="currentColor" />
          <line x1="24" y1="38" x2="48" y2="38" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <g className="orbit-ex-bench">
            <line x1="18" y1="16" x2="46" y2="16" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
            <rect x="14" y="11" width="4" height="10" rx="1" fill="#10B981" />
            <rect x="46" y="11" width="4" height="10" rx="1" fill="#10B981" />
            <line x1="26" y1="38" x2="22" y2="17" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="38" y1="38" x2="42" y2="17" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        </>
      )}
      {kind === 'squat' && (
        <>
          <line x1="10" y1="56" x2="54" y2="56" stroke="currentColor" opacity="0.28" strokeWidth="2" />
          <g className="orbit-ex-squat">
            <circle cx="32" cy="14" r="5" fill="currentColor" />
            <line x1="14" y1="20" x2="50" y2="20" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="32" y1="19" x2="32" y2="35" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <polyline points="32,35 22,45 26,56" fill="none" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="32,35 42,45 38,56" fill="none" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </>
      )}
      {kind === 'pull' && (
        <>
          <circle cx="32" cy="24" r="5" fill="currentColor" />
          <line x1="32" y1="29" x2="32" y2="48" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <g className="orbit-ex-pull">
            <line x1="14" y1="10" x2="50" y2="10" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
            <polyline points="18,10 24,22 32,29" fill="none" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
            <polyline points="46,10 40,22 32,29" fill="none" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
          </g>
        </>
      )}
      {kind === 'curl' && (
        <>
          <circle cx="30" cy="14" r="5" fill="currentColor" />
          <line x1="30" y1="19" x2="30" y2="42" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <line x1="28" y1="22" x2="28" y2="34" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
          <g className="orbit-ex-curl">
            <line x1="28" y1="34" x2="44" y2="34" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="46" cy="34" r="4" fill="#10B981" />
          </g>
          <line x1="24" y1="56" x2="30" y2="42" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="36" y1="56" x2="30" y2="42" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'legraise' && (
        <>
          <line x1="16" y1="8" x2="48" y2="8" stroke="currentColor" opacity="0.38" strokeWidth="3" />
          <circle cx="32" cy="18" r="5" fill="currentColor" />
          <line x1="32" y1="23" x2="32" y2="42" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <g className="orbit-ex-legraise">
            <line x1="32" y1="42" x2="32" y2="57" stroke="#10B981" strokeWidth="4" strokeLinecap="round" />
          </g>
        </>
      )}
      {kind === 'lateral' && (
        <>
          <circle cx="32" cy="14" r="5" fill="currentColor" />
          <line x1="32" y1="19" x2="32" y2="42" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <line x1="26" y1="56" x2="32" y2="42" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="38" y1="56" x2="32" y2="42" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
          <g className="orbit-ex-lat-l">
            <line x1="24" y1="26" x2="24" y2="40" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="24" cy="41" r="2.5" fill="#10B981" />
          </g>
          <g className="orbit-ex-lat-r">
            <line x1="40" y1="26" x2="40" y2="40" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="40" cy="41" r="2.5" fill="#10B981" />
          </g>
        </>
      )}
    </svg>
  );
};

export const ExerciseVisual: React.FC<ExerciseVisualProps> = ({
  catalogId,
  name,
  size = 44,
  animate = false,
  showPhoto = true,
  frame,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [autoFrame, setAutoFrame] = useState<0 | 1>(0);

  useEffect(() => {
    setImgFailed(false);
    setImgLoaded(false);
  }, [catalogId]);

  useEffect(() => {
    if (!animate || frame !== undefined || !catalogId || imgFailed) return;
    const id = window.setInterval(() => {
      setAutoFrame((f) => (f === 0 ? 1 : 0));
    }, 1150);
    return () => window.clearInterval(id);
  }, [animate, frame, catalogId, imgFailed]);

  const activeFrame = frame ?? autoFrame;
  const kind = getMotionKind({ id: catalogId || '', name });
  const canShowImg = Boolean(showPhoto && catalogId && !imgFailed);

  return (
    <div
      className="relative rounded-xl overflow-hidden border border-white/10 bg-orbit-bg flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <MotionSvg kind={kind} size={Math.max(26, size - 6)} />
      {canShowImg && (
        <img
          src={getCatalogImageUrl(catalogId!, activeFrame)}
          alt={name}
          loading="lazy"
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover absolute inset-0 z-10 transition-opacity duration-200 ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
