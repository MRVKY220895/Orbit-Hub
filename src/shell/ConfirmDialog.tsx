import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, CheckCircle2, X } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'info';
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (accepted: boolean) => void;
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'warn' | 'success';
}

let confirmListener: ((item: PendingConfirm | null) => void) | null = null;
let toastListener: ((items: ToastItem[]) => void) | null = null;
let toastSeq = 1;
let activeToasts: ToastItem[] = [];

/**
 * Non-blocking in-app replacement for window.confirm().
 * Resolves to true when confirmed, false when cancelled or dismissed.
 */
export function orbitConfirm(options: ConfirmOptions | string): Promise<boolean> {
  const opts: ConfirmOptions =
    typeof options === 'string' ? { message: options } : options;
  if (!confirmListener) {
    // Headless / test fallback
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    confirmListener?.({
      title: opts.title || (opts.tone === 'info' ? 'Notice' : 'Confirm Action'),
      message: opts.message,
      confirmLabel: opts.confirmLabel || (opts.tone === 'danger' ? 'Delete' : 'Confirm'),
      cancelLabel: opts.cancelLabel || 'Cancel',
      tone: opts.tone || 'danger',
      resolve,
    });
  });
}

/**
 * Non-blocking in-app replacement for window.alert().
 */
export function orbitAlert(message: string, tone: ToastItem['tone'] = 'warn'): void {
  const id = toastSeq++;
  const item: ToastItem = { id, message, tone };
  activeToasts = [...activeToasts.slice(-3), item];
  toastListener?.(activeToasts);
  window.setTimeout(() => {
    activeToasts = activeToasts.filter((t) => t.id !== id);
    toastListener?.(activeToasts);
  }, 4500);
}

export const OrbitDialogHost: React.FC = () => {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    confirmListener = setPending;
    toastListener = setToasts;
    return () => {
      confirmListener = null;
      toastListener = null;
    };
  }, []);

  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        pending.resolve(false);
        setPending(null);
      } else if (e.key === 'Enter') {
        pending.resolve(true);
        setPending(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending]);

  const closePending = (accepted: boolean) => {
    if (!pending) return;
    const fn = pending.resolve;
    setPending(null);
    fn(accepted);
  };

  return (
    <>
      {pending && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/72 backdrop-blur-[2px] p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="orbit-confirm-title"
          aria-describedby="orbit-confirm-desc"
          onClick={() => closePending(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#12151E] border border-white/12 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  pending.tone === 'info'
                    ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400'
                    : pending.tone === 'primary'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                }`}
              >
                {pending.tone === 'info' ? (
                  <Info className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="orbit-confirm-title" className="text-sm font-extrabold text-white">
                  {pending.title}
                </h3>
                <p
                  id="orbit-confirm-desc"
                  className="text-xs text-slate-300 mt-1 leading-relaxed whitespace-pre-line"
                >
                  {pending.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/8">
              <button
                type="button"
                onClick={() => closePending(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/12 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                {pending.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => closePending(true)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  pending.tone === 'danger'
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {pending.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {toasts.length > 0 && (
        <div className="fixed bottom-20 sm:bottom-5 right-4 z-[95] flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-2xl text-xs font-semibold ${
                t.tone === 'warn'
                  ? 'bg-[#12151E] border-amber-500/45 text-amber-300'
                  : t.tone === 'success'
                  ? 'bg-[#12151E] border-emerald-500/45 text-emerald-300'
                  : 'bg-[#12151E] border-indigo-500/45 text-indigo-300'
              }`}
            >
              {t.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span className="flex-1">{t.message}</span>
              <button
                type="button"
                onClick={() => {
                  activeToasts = activeToasts.filter((x) => x.id !== t.id);
                  setToasts(activeToasts);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
};
