import { APP_VERSION } from '../core/version';
import React, { useEffect, useState } from 'react';
import {
  X,
  RefreshCw,
  Download,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RotateCcw,
  GitBranch,
  FolderOpen,
  Laptop,
  Square,
} from 'lucide-react';
import { loadSetting, saveSetting } from '../core/db';
import type { UpdateStatusPayload } from '../core/types';

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DEFAULT_GIT_REPO = 'https://github.com/MRVKY220895/Orbit-Hub.git';

export const UpdateModal: React.FC<UpdateModalProps> = ({ isOpen, onClose }) => {
  const [appVersion, setAppVersion] = useState(APP_VERSION);
  const [gitRepoUrl, setGitRepoUrl] = useState(DEFAULT_GIT_REPO);
  const [gitBranch, setGitBranch] = useState('main');
  const [gitRepoPath, setGitRepoPath] = useState('');
  const [status, setStatus] = useState<UpdateStatusPayload>({ state: 'idle' });
  const isElectron = Boolean(window.orbitDesktop?.isElectron);
  const platform = window.orbitDesktop?.platform || 'web';
  const isMac = platform === 'darwin';

  useEffect(() => {
    if (!isOpen) return;
    Promise.all([
      loadSetting<string>('gitUpdateRepoUrl', DEFAULT_GIT_REPO),
      loadSetting<string>('gitUpdateBranch', 'main'),
      loadSetting<string>('gitUpdateRepoPath', ''),
    ]).then(([url, br, rp]) => {
      setGitRepoUrl(url || DEFAULT_GIT_REPO);
      setGitBranch(br || 'main');
      setGitRepoPath(rp || '');
    });

    if (window.orbitDesktop?.getVersion) {
      window.orbitDesktop.getVersion().then(setAppVersion).catch(() => {});
    }
    if (window.orbitDesktop?.onUpdateStatus) {
      const unsub = window.orbitDesktop.onUpdateStatus((payload) => {
        setStatus(payload);
        if (payload.repoPath) {
          setGitRepoPath((prev) => prev || payload.repoPath || '');
        }
      });
      return unsub;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const persistGitSettings = async () => {
    await Promise.all([
      saveSetting('gitUpdateRepoUrl', gitRepoUrl.trim() || DEFAULT_GIT_REPO),
      saveSetting('gitUpdateBranch', gitBranch.trim() || 'main'),
      saveSetting('gitUpdateRepoPath', gitRepoPath.trim()),
    ]);
  };

  const handlePickRepo = async () => {
    if (!window.orbitDesktop?.pickGitRepoFolder) return;
    const res = await window.orbitDesktop.pickGitRepoFolder(gitRepoPath || undefined);
    if (!res.canceled && res.folderPath) {
      setGitRepoPath(res.folderPath);
      await saveSetting('gitUpdateRepoPath', res.folderPath);
    }
  };

  const handleCheckGit = async () => {
    await persistGitSettings();
    if (isElectron && window.orbitDesktop?.checkGitUpdates) {
      setStatus({ state: 'checking', message: `Checking Git (${gitBranch}) for updates...` });
      const res = await window.orbitDesktop.checkGitUpdates({
        repoUrl: gitRepoUrl.trim(),
        branch: gitBranch.trim() || 'main',
        repoPath: gitRepoPath.trim() || undefined,
      });
      if (res) {
        setStatus(res);
        if (res.repoPath) {
          setGitRepoPath(res.repoPath);
          await saveSetting('gitUpdateRepoPath', res.repoPath);
        }
      }
      return;
    }

    // Web / PWA fallback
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

  const handlePullAndReinstall = async (reinstall: boolean) => {
    await persistGitSettings();
    if (!isElectron || !window.orbitDesktop?.pullAndReinstallGit) return;
    setStatus({
      state: 'downloading',
      percent: 10,
      message: reinstall
        ? `Pulling from Git & building ${isMac ? 'macOS .dmg' : 'Windows .exe'} installer...`
        : 'Pulling from Git & rebuilding bundle...',
    });
    const res = await window.orbitDesktop.pullAndReinstallGit({
      repoUrl: gitRepoUrl.trim(),
      branch: gitBranch.trim() || 'main',
      repoPath: gitRepoPath.trim() || undefined,
      reinstall,
    });
    if (res) setStatus(res);
  };

  const handleStopUpdate = async () => {
    if (window.orbitDesktop?.cancelGitUpdate) {
      await window.orbitDesktop.cancelGitUpdate();
    }
    setStatus({
      state: 'cancelled',
      percent: 0,
      message: 'Update stopped. Click Retry to run again.',
    });
  };

  const isBusy = status.state === 'checking' || status.state === 'downloading';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                Git Auto-Update & Reinstall
                <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-white/8 text-slate-300 inline-flex items-center gap-1">
                  <Laptop className="w-3 h-3" />
                  {isMac ? 'macOS' : isElectron ? 'Windows' : 'Web'}
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Installed: <span className="font-mono-num text-emerald-400">v{appVersion}</span> · Pulls latest from Git & reinstalls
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
          <div className="rounded-xl bg-orbit-bg border border-white/8 p-4 space-y-2">
            <div className="flex items-start gap-2.5">
              {isBusy ? (
                <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin shrink-0 mt-0.5" />
              ) : status.state === 'up-to-date' || status.state === 'downloaded' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : status.state === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <GitBranch className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-medium text-slate-200 leading-relaxed">
                  {status.message ||
                    'Check GitHub for the latest Orbit Hub commit, then pull, rebuild, and reinstall automatically.'}
                </div>
                {status.latestCommitMessage && (
                  <div className="text-[11px] text-slate-400 font-mono-num truncate">
                    Latest commit: {status.latestCommitMessage}
                  </div>
                )}
              </div>
            </div>

            {status.state === 'downloading' && (
              <div className="space-y-1.5 mt-2">
                <div className="flex items-center justify-between text-[11px] font-mono-num">
                  <span className="text-emerald-400 font-semibold">
                    Progress: {status.percent ?? 5}%
                  </span>
                  <span className="text-slate-500">Live build stream</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-[width] duration-300"
                    style={{ width: `${status.percent || 5}%` }}
                  />
                </div>
                {status.logLine && (
                  <div className="text-[10px] font-mono-num text-slate-400 bg-white/[0.03] px-2.5 py-1 rounded-lg border border-white/6 truncate" title={status.logLine}>
                    › {status.logLine}
                  </div>
                )}
              </div>
            )}
          </div>

          {isElectron && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Git Repository URL
                  </label>
                  <input
                    type="text"
                    value={gitRepoUrl}
                    onChange={(e) => setGitRepoUrl(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Branch
                  </label>
                  <input
                    type="text"
                    value={gitBranch}
                    onChange={(e) => setGitBranch(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Local Git Folder (Auto-detected or Browse)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Auto-detecting local Orbit-Hub clone..."
                    value={gitRepoPath}
                    onChange={(e) => setGitRepoPath(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handlePickRepo}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1 shrink-0"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Browse
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {isElectron ? (
              <button
                type="button"
                onClick={() => window.orbitDesktop?.installLocalUpdate()}
                disabled={isBusy}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-medium text-slate-300 transition"
              >
                Install Local {isMac ? '.dmg' : '.exe'}
              </button>
            ) : (
              <div />
            )}

            <div className="flex flex-wrap items-center gap-2">
              {status.state === 'downloaded' ? (
                <button
                  onClick={() => window.location.reload()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reload App
                </button>
              ) : isBusy ? (
                <button
                  type="button"
                  onClick={handleStopUpdate}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-xs font-semibold text-rose-300 transition"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> Stop Update
                </button>
              ) : status.state === 'cancelled' || status.state === 'error' ? (
                <>
                  <button
                    onClick={handleCheckGit}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-white transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Check Git
                  </button>
                  {isElectron && (
                    <button
                      onClick={() => handlePullAndReinstall(true)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Retry Pull & Reinstall
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    onClick={handleCheckGit}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-white transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Check Git
                  </button>
                  {isElectron && (
                    <button
                      onClick={() => handlePullAndReinstall(true)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Pull & Reinstall ({isMac ? 'Mac' : 'Win'})
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
