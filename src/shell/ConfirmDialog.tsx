import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, CheckCircle2, X } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'info';
}

export interface PromptOptions {
  title?: string;
  message: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  inputType?: 'text' | 'number';
  readOnly?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (accepted: boolean) => void;
}

interface PendingPrompt extends PromptOptions {
  resolve: (value: string | null) => void;
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'warn' | 'success';
}

let confirmListener: ((item: PendingConfirm | null) => void) | null = null;
let promptListener: ((item: PendingPrompt | null) => void) | null = null;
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

/**
 * Non-blocking in-app replacement for window.prompt().
 * Resolves to the entered string on confirm, or null when cancelled/dismissed.
 */
export function orbitPrompt(options: PromptOptions | string): Promise<string | null> {
  const opts: PromptOptions = typeof options === 'string' ? { message: options } : options;
  if (!promptListener) return Promise.resolve(null);
  return new Promise<string | null>((resolve) => {
    promptListener?.({
      title: opts.title || 'Input Required',
      message: opts.message,
      defaultValue: opts.defaultValue ?? '',
      placeholder: opts.placeholder ?? '',
      confirmLabel: opts.confirmLabel || (opts.readOnly ? 'Done' : 'Confirm'),
      cancelLabel: opts.cancelLabel || 'Cancel',
      inputType: opts.inputType || 'text',
      readOnly: Boolean(opts.readOnly),
      resolve,
    });
  });
}

export const OrbitDialogHost: React.FC = () => {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<PendingPrompt | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    confirmListener = setPending;
    promptListener = (item) => {
      setPromptValue(item?.defaultValue ?? '');
      setPendingPrompt(item);
    };
    toastListener = setToasts;
    return () => {
      confirmListener = null;
      promptListener = null;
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

  useEffect(() => {
    if (!pendingPrompt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const fn = pendingPrompt.resolve;
        setPendingPrompt(null);
        fn(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingPrompt]);

  const closePending = (accepted: boolean) => {
    if (!pending) return;
    const fn = pending.resolve;
    setPending(null);
    fn(accepted);
  };

  const closePrompt = (value: string | null) => {
    if (!pendingPrompt) return;
    const fn = pendingPrompt.resolve;
    setPendingPrompt(null);
    fn(value);
  };

  return (
    <>
      {pending && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-[2px] p-0 sm:p-4 orbit-sheet-fade"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="orbit-confirm-title"
          aria-describedby="orbit-confirm-desc"
          onClick={() => closePending(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl p-5 pb-safe space-y-4 orbit-enter-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center -mt-2 mb-1">
              <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
            </div>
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
                className="orbit-tap min-h-[40px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                {pending.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => closePending(true)}
                className={`orbit-tap min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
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

      {pendingPrompt && (
        <div
          className="fixed inset-0 z-[92] flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-[2px] p-0 sm:p-4 orbit-sheet-fade"
          role="dialog"
          aria-modal="true"
          aria-labelledby="orbit-prompt-title"
          onClick={() => closePrompt(null)}
        >
          <form
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl p-5 pb-safe space-y-4 orbit-enter-soft"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              closePrompt(promptValue);
            }}
          >
            <div className="sm:hidden flex justify-center -mt-2 mb-1">
              <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
            </div>
            <div>
              <h3 id="orbit-prompt-title" className="text-sm font-extrabold text-white">
                {pendingPrompt.title}
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed whitespace-pre-line">
                {pendingPrompt.message}
              </p>
            </div>
            {pendingPrompt.readOnly ? (
              <textarea
                readOnly
                autoFocus
                rows={4}
                value={promptValue}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500/60"
              />
            ) : (
              <input
                type={pendingPrompt.inputType || 'text'}
                autoFocus
                value={promptValue}
                placeholder={pendingPrompt.placeholder}
                onChange={(e) => setPromptValue(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/12 text-base sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
              />
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/8">
              <button
                type="button"
                onClick={() => closePrompt(null)}
                className="orbit-tap min-h-[40px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                {pendingPrompt.cancelLabel}
              </button>
              <button
                type="submit"
                className="orbit-tap min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition cursor-pointer"
              >
                {pendingPrompt.confirmLabel}
              </button>
            </div>
          </form>
        </div>
      )}

      {toasts.length > 0 && (
        <div className="fixed bottom-20 sm:bottom-5 right-4 z-[95] flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-2xl text-xs font-semibold ${
                t.tone === 'warn'
                  ? 'bg-orbit-card border-amber-500/45 text-amber-300'
                  : t.tone === 'success'
                  ? 'bg-orbit-card border-emerald-500/45 text-emerald-300'
                  : 'bg-orbit-card border-indigo-500/45 text-indigo-300'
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
