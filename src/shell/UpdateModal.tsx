import React, { useEffect, useState } from 'react';
import { X, RefreshCw, Download, CheckCircle2, AlertCircle, Sparkles, RotateCcw } from 'lucide-react';
import { loadSetting, saveSetting } from '../core/db';
import type { UpdateStatusPayload } from '../core/types';

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ isOpen, onClose }) => {
  const [appVersion, setAppVersion] = useState('3.7.0');
  const [feedUrl, setFeedUrl] = useState('');
  const [status, setStatus] = useState<UpdateStatusPayload>({ state: 'idle' });
  const isElectron = Boolean(window.orbitDesktop?.isElectron);

  useEffect(() => {
    if (!isOpen) return;
    loadSetting<string>('updateFeedUrl', '').then(setFeedUrl);
    if (window.orbitDesktop?.getVersion) {
      window.orbitDesktop.getVersion().then(setAppVersion).catch(() => {});
    }
    if (window.orbitDesktop?.onUpdateStatus) {
      const unsub = window.orbitDesktop.onUpdateStatus((payload) => {
        setStatus(payload);
      });
      return unsub;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCheck = async () => {
    await saveSetting('updateFeedUrl', feedUrl.trim());

    if (isElectron && window.orbitDesktop?.checkForUpdates) {
      setStatus({ state: 'checking', message: 'Checking for updates...' });
      const res = await window.orbitDesktop.checkForUpdates(feedUrl.trim());
      if (res) setStatus(res);
      return;
    }

    // Android PWA / Web Service Worker update check
    setStatus({ state: 'checking', message: 'Checking PWA cache for a newer version...' });
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            setStatus({
              state: 'downloaded',
              message: 'A new PWA version is ready! Tap Reload to apply.',
            });
            return;
          }
        }
      }
      setStatus({
        state: 'up-to-date',
        message: `Orbit Web/PWA v${appVersion} is up to date.`,
      });
    } catch {
      setStatus({ state: 'error', message: 'Could not check for updates while offline.' });
    }
  };

  const handleDownload = async () => {
    if (window.orbitDesktop?.downloadUpdate) {
      setStatus({ state: 'downloading', percent: 0, message: 'Starting download...' });
      await window.orbitDesktop.downloadUpdate();
    }
  };

  const handleInstall = () => {
    if (isElectron && window.orbitDesktop?.installUpdate) {
      window.orbitDesktop.installUpdate();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#12151E] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">App Updates</h2>
              <p className="text-[11px] text-slate-400">
                Current version: <span className="font-mono-num text-emerald-400">v{appVersion}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Status Card */}
          <div className="rounded-xl bg-[#0B0D12] border border-white/8 p-4 space-y-2">
            <div className="flex items-center gap-2.5">
              {status.state === 'checking' || status.state === 'downloading' ? (
                <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
              ) : status.state === 'up-to-date' || status.state === 'downloaded' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : status.state === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Download className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span className="text-xs font-medium text-slate-200">
                {status.message || 'Click Check for Updates to verify you have the latest Orbit build.'}
              </span>
            </div>

            {status.state === 'downloading' && (
              <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-2">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${status.percent || 5}%` }}
                />
              </div>
            )}
          </div>

          {isElectron && (
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                Update Server / Release Feed URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://your-host.com/orbit-releases/"
                value={feedUrl}
                onChange={(e) => setFeedUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                Point this to any static folder containing <code className="text-slate-300">latest.yml</code> + the new{' '}
                <code className="text-slate-300">.exe</code> to update in-place without reinstalling.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {isElectron ? (
              <button
                type="button"
                onClick={() => window.orbitDesktop?.installLocalUpdate()}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300 transition"
              >
                Install Local .exe
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              {status.state === 'available' && isElectron && (
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition"
                >
                  <Download className="w-3.5 h-3.5" /> Download v{status.version}
                </button>
              )}

              {status.state === 'downloaded' ? (
                <button
                  onClick={handleInstall}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {isElectron ? 'Restart & Install' : 'Reload App'}
                </button>
              ) : (
                <button
                  onClick={handleCheck}
                  disabled={status.state === 'checking' || status.state === 'downloading'}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-semibold text-slate-950 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${status.state === 'checking' ? 'animate-spin' : ''}`} />
                  Check for Updates
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
