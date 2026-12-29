import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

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
 * Unified single-row mobile tab switcher with dropdown chevron listing all options.
 * Renders cleanly on < sm screens; desktop keeps its horizontal tab bar untouched.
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

  const active = options.find((o) => o.id === activeId) || options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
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
  }, [open]);

  if (!active) return null;

  const useGrid = options.length >= 5;

  return (
    <div ref={wrapRef} className={`relative sm:hidden ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`${ariaLabel}: ${active.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`orbit-tap w-full flex items-center justify-between gap-2 rounded-xl bg-orbit-card border border-white/12 text-white font-semibold cursor-pointer transition ${
          open ? 'border-emerald-500/50 ring-1 ring-emerald-500/25' : 'hover:border-white/20'
        } ${compact ? 'px-2.5 h-8 text-xs' : 'px-3 h-10 text-xs'}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {active.icon && <span className="shrink-0 text-emerald-400">{active.icon}</span>}
          <span className="truncate">{active.shortLabel || active.label}</span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {!compact && (
            <span className="px-1.5 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-mono-num text-slate-400">
              {options.length}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              open ? 'rotate-180 text-emerald-400' : ''
            }`}
          />
        </span>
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
                className={`orbit-tap w-full flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl text-left text-xs font-semibold cursor-pointer transition ${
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
};
