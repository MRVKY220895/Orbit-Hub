import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface MobileTabOption {
  id: string;
  label: string;
  shortLabel?: string;
  icon?: React.ReactNode;
}

interface MobileTabDropdownProps {
  options: MobileTabOption[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Enhanced mobile section switcher:
 * - Standard mode: prev/next chevrons + center pill (`1/N`) that opens a thumb-zone bottom sheet.
 * - Compact mode: inline dropdown popover for tight secondary toolbars.
 * Preserves aria-label, role="menu", and role="menuitem" semantics across all 6 micro-apps.
 */
export const MobileTabDropdown: React.FC<MobileTabDropdownProps> = ({
  options,
  activeId,
  onSelect,
  ariaLabel = 'Switch section',
  className = '',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const activeIdx = Math.max(0, options.findIndex((o) => o.id === activeId));
  const active = options[activeIdx] || options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (compact && wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, compact]);

  if (!active) return null;

  const useGrid = options.length >= 4;
  const canPrev = activeIdx > 0;
  const canNext = activeIdx < options.length - 1;

  if (compact) {
    return (
      <div ref={wrapRef} className={`relative sm:hidden ${className}`}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={`${ariaLabel}: ${active.label}`}
          aria-haspopup="menu"
          aria-expanded={open}
          className={`orbit-tap w-full flex items-center justify-between gap-2 rounded-xl bg-orbit-card border border-white/12 text-white font-semibold cursor-pointer transition px-2.5 h-9 text-xs ${
            open ? 'border-emerald-500/50 ring-1 ring-emerald-500/25' : 'hover:border-white/20'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            {active.icon && <span className="shrink-0 text-emerald-400">{active.icon}</span>}
            <span className="truncate">{active.shortLabel || active.label}</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
              open ? 'rotate-180 text-emerald-400' : ''
            }`}
          />
        </button>

        {open && (
          <div
            role="menu"
            aria-label={ariaLabel}
            className={`orbit-popover-in absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-orbit-card border border-white/14 shadow-[0_18px_50px_rgba(0,0,0,0.45)] p-1.5 max-h-[60vh] overflow-y-auto ${
              useGrid ? 'grid grid-cols-2 gap-1 min-w-[260px]' : 'space-y-0.5 min-w-[190px]'
            }`}
          >
            {options.map((opt) => {
              const isSelected = opt.id === activeId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitem"
                  aria-current={isSelected ? 'page' : undefined}
                  onClick={() => {
                    setOpen(false);
                    onSelect(opt.id);
                  }}
                  className={`orbit-tap w-full min-h-[42px] flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs font-semibold cursor-pointer transition ${
                    isSelected
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                      : 'text-slate-200 hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                    <span className="truncate">{opt.shortLabel || opt.label}</span>
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={`sm:hidden ${className}`}>
      <div className="grid grid-cols-[40px_minmax(0,1fr)_40px] gap-1.5 items-center">
        <button
          type="button"
          disabled={!canPrev}
          aria-label={`Previous in ${ariaLabel}`}
          onClick={() => canPrev && onSelect(options[activeIdx - 1].id)}
          className="orbit-tap h-10 w-10 rounded-xl bg-orbit-card border border-white/12 text-slate-300 hover:text-white hover:border-white/25 disabled:opacity-30 disabled:cursor-default flex items-center justify-center cursor-pointer transition"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={`${ariaLabel}: ${active.label}`}
          aria-haspopup="menu"
          aria-expanded={open}
          className={`orbit-tap h-10 w-full flex items-center justify-between gap-2 rounded-xl bg-orbit-card border text-white font-semibold cursor-pointer transition px-3 text-xs ${
            open ? 'border-emerald-500/50 ring-1 ring-emerald-500/25' : 'border-white/12 hover:border-white/25'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            {active.icon && <span className="shrink-0 text-emerald-400">{active.icon}</span>}
            <span className="truncate">{active.shortLabel || active.label}</span>
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-mono-num font-bold text-slate-400">
              {activeIdx + 1}/{options.length}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                open ? 'rotate-180 text-emerald-400' : ''
              }`}
            />
          </span>
        </button>

        <button
          type="button"
          disabled={!canNext}
          aria-label={`Next in ${ariaLabel}`}
          onClick={() => canNext && onSelect(options[activeIdx + 1].id)}
          className="orbit-tap h-10 w-10 rounded-xl bg-orbit-card border border-white/12 text-slate-300 hover:text-white hover:border-white/25 disabled:opacity-30 disabled:cursor-default flex items-center justify-center cursor-pointer transition"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="orbit-sheet-fade sm:hidden fixed inset-0 z-[70] flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          >
            <div
              role="menu"
              aria-label={ariaLabel}
              onClick={(e) => e.stopPropagation()}
              className="orbit-enter-soft w-full max-w-lg rounded-t-[26px] bg-orbit-card border-t border-x border-white/14 shadow-[0_-18px_50px_rgba(0,0,0,0.45)] px-4 pt-2.5 pb-[calc(1.1rem+env(safe-area-inset-bottom,0px))] space-y-3 max-h-[75dvh] overflow-y-auto"
            >
              <div className="flex justify-center" aria-hidden="true">
                <div className="w-9 h-1 rounded-full bg-white/20" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">{ariaLabel}</div>
                  <div className="text-[11px] font-mono-num text-slate-400">
                    {activeIdx + 1} of {options.length} active
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Close ${ariaLabel}`}
                  onClick={() => setOpen(false)}
                  className="orbit-tap min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className={useGrid ? 'grid grid-cols-2 gap-2' : 'space-y-1.5'}>
                {options.map((opt, idx) => {
                  const isSelected = opt.id === activeId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      aria-current={isSelected ? 'page' : undefined}
                      onClick={() => {
                        setOpen(false);
                        onSelect(opt.id);
                      }}
                      className={`orbit-tap w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-left text-xs font-semibold cursor-pointer transition border ${
                        isSelected
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : 'bg-orbit-bg/70 text-slate-200 border-white/8 hover:border-white/20'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {opt.icon && (
                          <span className={`shrink-0 ${isSelected ? 'text-emerald-400' : 'text-slate-400'}`}>
                            {opt.icon}
                          </span>
                        )}
                        <span className="truncate">{opt.shortLabel || opt.label}</span>
                      </span>
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <span aria-hidden="true" className="text-[10px] font-mono-num text-slate-500 shrink-0">{idx + 1}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
