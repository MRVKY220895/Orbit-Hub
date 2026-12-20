import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface MobileSheetProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Reusable mobile bottom-sheet drawer with pointer-capture drag-to-dismiss,
 * boundary damping, velocity flick detection (> 0.11 px/ms), backdrop dismiss,
 * Escape close, and safe-area bottom padding.
 */
export const MobileSheet: React.FC<MobileSheetProps> = ({
  isOpen,
  title,
  subtitle,
  onClose,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ active: boolean; startY: number; startTime: number; dy: number }>({
    active: false,
    startY: 0,
    startTime: 0,
    dy: 0,
  });

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const panel = panelRef.current;
    if (!panel) return;
    panel.style.transition = 'none';
    panel.style.transform = 'translateY(100%)';
    const raf = requestAnimationFrame(() => {
      panel.style.transition = 'transform 300ms cubic-bezier(0.32, 0.72, 0, 1)';
      panel.style.transform = 'translateY(0px)';
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  if (!isOpen) return null;

  const onHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current.active) return;
    const panel = panelRef.current;
    if (!panel) return;
    dragState.current = {
      active: true,
      startY: e.clientY,
      startTime: Date.now(),
      dy: 0,
    };
    panel.style.transition = 'none';
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    const panel = panelRef.current;
    if (!panel) return;
    const raw = e.clientY - dragState.current.startY;
    // Damping when dragging upward beyond top stop
    const dy = raw >= 0 ? raw : raw * 0.2;
    dragState.current.dy = dy;
    panel.style.transform = `translateY(${dy}px)`;
  };

  const endDrag = () => {
    if (!dragState.current.active) return;
    const panel = panelRef.current;
    const { dy, startTime } = dragState.current;
    dragState.current.active = false;
    if (!panel) return;
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = dy / elapsed;
    panel.style.transition = 'transform 260ms cubic-bezier(0.32, 0.72, 0, 1)';
    if (dy > 96 || velocity > 0.11) {
      panel.style.transform = 'translateY(100%)';
      window.setTimeout(onClose, 220);
    } else {
      panel.style.transform = 'translateY(0px)';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm orbit-sheet-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[86dvh] flex flex-col rounded-t-[28px] bg-orbit-card border-t border-x border-white/12 shadow-[0_-18px_50px_rgba(0,0,0,0.45)] pb-safe overflow-hidden"
        style={{ willChange: 'transform' }}
      >
        {/* Drag Handle */}
        <div
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="pt-2.5 pb-1.5 flex justify-center cursor-grab active:cursor-grabbing touch-none shrink-0"
          aria-hidden="true"
        >
          <span className="w-11 h-1 rounded-full bg-slate-400/45" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 pb-3 pt-1 border-b border-white/8 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-[15px] font-extrabold text-white tracking-tight truncate">{title}</h3>
            {subtitle && <p className="text-[11px] text-slate-400 truncate mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="orbit-tap w-9 h-9 rounded-xl bg-white/8 hover:bg-white/14 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3.5">{children}</div>
      </div>
    </div>
  );
};
