import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

export const SwUpdateBanner: React.FC = () => {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onReady = (ev: Event) => {
      const detail = (ev as CustomEvent<{ worker?: ServiceWorker }>).detail;
      if (detail?.worker) {
        setWaitingWorker(detail.worker);
        setDismissed(false);
      }
    };
    window.addEventListener('orbit:sw-update-ready', onReady);
    return () => window.removeEventListener('orbit:sw-update-ready', onReady);
  }, []);

  if (!waitingWorker || dismissed) return null;

  const handleReload = () => {
    let reloaded = false;
    navigator.serviceWorker?.addEventListener('controllerchange', () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  return (
    <div
      role="status"
      className="fixed bottom-20 sm:bottom-5 left-4 z-[94] flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-orbit-card border border-emerald-500/40 shadow-2xl text-xs"
    >
      <RefreshCw className="w-4 h-4 text-emerald-400 shrink-0" />
      <span className="text-slate-100 font-semibold">A new version of Orbit Hub is ready.</span>
      <button
        type="button"
        onClick={handleReload}
        className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold transition cursor-pointer"
      >
        Reload
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="text-slate-400 hover:text-white cursor-pointer"
        aria-label="Dismiss update banner"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
