import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Cloud,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Download,
  Upload,
  LogOut,
  FolderOpen,
  HardDrive,
  ExternalLink,
  Sparkles,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { CloudSecurityPanel } from './CloudSecurityPanel';
import {
  exportCompleteOrbitSnapshot,
  loadSetting,
  loadSyncConfig,
  restoreCompleteOrbitSnapshot,
  saveSetting,
  saveSyncConfig,
} from '../core/db';
import {
  clearDriveSession,
  exportFullBackupJson,
  hasValidDriveToken,
  importFullBackupJson,
} from '../core/driveSync';
import type { DriveSyncConfig, SyncState, UserProfile } from '../core/types';

interface SyncModalProps {
  isOpen: boolean;
  profile: UserProfile | null;
  syncState: SyncState;
  syncError: string | null;
  onClose: () => void;
  onTriggerSync: (interactive: boolean) => Promise<void>;
  onTriggerLocalSync: (overrideFolderPath?: string) => Promise<void>;
  onBackupImported: () => void;
  onLockNow?: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  profile,
  syncState,
  syncError,
  onClose,
  onTriggerSync,
  onTriggerLocalSync,
  onBackupImported,
  onLockNow,
}) => {
  const isElectron = Boolean(window.orbitDesktop?.isElectron);
  const [syncTab, setSyncTab] = useState<'orbit-cloud' | 'security' | 'offline'>('orbit-cloud');
  const [offlineMode, setOfflineMode] = useState<'local' | 'cloud'>(isElectron ? 'local' : 'cloud');
  const [config, setConfig] = useState<DriveSyncConfig>({
    clientId: '',
    autoSync: true,
    folderPath: 'Orbit Hub',
    fileName: 'orbit-hub-database.json',
  });
  const [detectedFolders, setDetectedFolders] = useState<Array<{ label: string; path: string }>>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [backupFolder, setBackupFolder] = useState('');
  const [autoBackupOnClose, setAutoBackupOnClose] = useState(true);
  const [lastBackupAt, setLastBackupAt] = useState('');
  const [backingUp, setBackingUp] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const fullRestoreRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && profile) {
      loadSyncConfig(profile.id).then(setConfig);
      loadSetting<string>('fullBackupFolder', '').then(setBackupFolder);
      loadSetting<boolean>('autoBackupOnClose', true).then(setAutoBackupOnClose);
      loadSetting<string>('lastFullBackupAt', '').then(setLastBackupAt);
      setSavedNotice(null);
      if (window.orbitDesktop?.detectCloudFolders) {
        window.orbitDesktop.detectCloudFolders().then(setDetectedFolders).catch(() => {});
      }
    }
  }, [isOpen, profile]);

  if (!isOpen || !profile) return null;

  const connectedCloud = hasValidDriveToken(profile.id);
  const connectedLocal = Boolean(config.localFolderPath?.trim());

  const handlePickLocalFolder = async () => {
    if (!window.orbitDesktop?.pickSyncFolder) return;
    const res = await window.orbitDesktop.pickSyncFolder(config.localFolderPath);
    if (res.canceled || !res.folderPath) return;
    const next = { ...config, localFolderPath: res.folderPath };
    setConfig(next);
    await saveSyncConfig(profile.id, next);
    await onTriggerLocalSync(res.folderPath);
    const refreshed = await loadSyncConfig(profile.id);
    setConfig(refreshed);
    setSavedNotice(`Offline sync folder set & synced to ${res.folderPath}`);
  };

  const handleSelectSuggestedFolder = async (folderPath: string) => {
    const target = folderPath.endsWith('Orbit Hub') ? folderPath : `${folderPath}\\Orbit Hub`;
    const next = { ...config, localFolderPath: target };
    setConfig(next);
    await saveSyncConfig(profile.id, next);
    await onTriggerLocalSync(target);
    const refreshed = await loadSyncConfig(profile.id);
    setConfig(refreshed);
    setSavedNotice(`Synced offline database to ${target}`);
  };

  const handleSyncLocalNow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.localFolderPath?.trim()) return;
    await saveSyncConfig(profile.id, config);
    await onTriggerLocalSync(config.localFolderPath.trim());
    const refreshed = await loadSyncConfig(profile.id);
    setConfig(refreshed);
    setSavedNotice('Offline folder synced & merged!');
  };

  const handleDisconnectLocal = async () => {
    const next: DriveSyncConfig = { ...config, localFolderPath: undefined, localLastSyncedAt: undefined };
    setConfig(next);
    await saveSyncConfig(profile.id, next);
    setSavedNotice('Disconnected Offline Folder Sync.');
  };

  const handleSaveAndConnectCloud = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSyncConfig(profile.id, config);
    await onTriggerSync(true);
    const refreshed = await loadSyncConfig(profile.id);
    setConfig(refreshed);
  };

  const handleToggleAutoSync = async () => {
    const next = { ...config, autoSync: !config.autoSync };
    setConfig(next);
    await saveSyncConfig(profile.id, next);
  };

  const handleDisconnectCloud = async () => {
    clearDriveSession(profile.id);
    const next: DriveSyncConfig = { ...config, userEmail: undefined, fileId: undefined, folderId: undefined };
    setConfig(next);
    await saveSyncConfig(profile.id, next);
    setSavedNotice('Disconnected from Google Drive API.');
  };

  const handleExportJson = async () => {
    const json = await exportFullBackupJson(profile.id);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbit-${profile.name.toLowerCase().replace(/\s+/g, '-')}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedNotice('Exported full Orbit backup JSON.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importFullBackupJson(profile.id, text);
      onBackupImported();
      setSavedNotice('Backup imported & merged successfully!');
    } catch (err) {
      setSavedNotice(err instanceof Error ? err.message : 'Failed to import backup.');
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/8 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              {syncTab === 'offline' ? <HardDrive className="w-4 h-4" /> : <Cloud className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">Sync &amp; Database — {profile.name}</h2>
              <p className="text-[11px] text-slate-400 truncate">
                Login, Cloud Sync &amp; Local Backups
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Sync Modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 sm:p-5 space-y-4 max-h-[84dvh] overflow-y-auto">
          {/* Streamlined 3-Tab Switcher (Compact labels on mobile so nothing wraps!) */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-orbit-bg border border-white/8">
            <button
              type="button"
              onClick={() => setSyncTab('orbit-cloud')}
              className={`flex items-center justify-center gap-1.5 py-2 px-1.5 sm:px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                syncTab === 'orbit-cloud'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wifi className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Cloud</span>
              <span className="hidden sm:inline">Cloud Login &amp; Sync</span>
            </button>
            <button
              type="button"
              onClick={() => setSyncTab('security')}
              className={`flex items-center justify-center gap-1.5 py-2 px-1.5 sm:px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                syncTab === 'security'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Security</span>
              <span className="hidden sm:inline">Security &amp; Lock</span>
            </button>
            <button
              type="button"
              onClick={() => setSyncTab('offline')}
              className={`flex items-center justify-center gap-1.5 py-2 px-1.5 sm:px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                syncTab === 'offline'
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Offline</span>
              <span className="hidden sm:inline">Offline &amp; Drive</span>
              {(connectedLocal || connectedCloud) && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              )}
            </button>
          </div>

          {syncTab === 'orbit-cloud' && (
            <CloudSecurityPanel
              mode="orbit-cloud"
              onBackupImported={onBackupImported}
            />
          )}

          {syncTab === 'security' && (
            <CloudSecurityPanel
              mode="security"
              onLockNow={() => {
                onClose();
                onLockNow?.();
              }}
              onBackupImported={onBackupImported}
            />
          )}

          {syncError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}

          {savedNotice && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {/* Offline & Drive Sub-Selector */}
          {syncTab === 'offline' && (
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-orbit-bg border border-white/8 w-fit">
              <button
                type="button"
                onClick={() => setOfflineMode('local')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                  offlineMode === 'local'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Local Folder Sync
              </button>
              <button
                type="button"
                onClick={() => setOfflineMode('cloud')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                  offlineMode === 'cloud'
                    ? 'bg-indigo-500/20 text-indigo-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Google Drive API
              </button>
            </div>
          )}

          {/* =================================================================
              TAB 1: OFFLINE FOLDER SYNC (Local, Google Drive for Desktop, OneDrive, Syncthing)
             ================================================================= */}
          {syncTab === 'offline' && offlineMode === 'local' && (
            <div className="space-y-4">
              {!isElectron ? (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-300">
                  Direct Offline Folder Sync requires the <strong>Orbit Hub Windows Desktop</strong> app. On mobile/web, use the <strong>Google Drive API</strong> tab or Export/Import JSON below.
                </div>
              ) : (
                <>
                  {/* Status Banner */}
                  <div className="rounded-xl bg-orbit-bg border border-white/8 p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {connectedLocal ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <FolderOpen className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {connectedLocal ? 'Offline Folder Sync Active' : 'No Sync Folder Chosen Yet'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {config.localLastSyncedAt
                            ? `Last synced: ${new Date(config.localLastSyncedAt).toLocaleString()}`
                            : 'Works 100% offline — choose Google Drive (G:\\My Drive), OneDrive, Syncthing, or any local folder'}
                        </div>
                      </div>
                    </div>

                    {connectedLocal && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => window.orbitDesktop?.openSyncFolder(config.localFolderPath!)}
                          title="Open folder in Windows Explorer"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDisconnectLocal}
                          title="Stop syncing to this folder"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Quick-Pick Detected Folders (Google Drive for Desktop / OneDrive / Documents) */}
                  {detectedFolders.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-emerald-400" /> Quick-Select Detected Places
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {detectedFolders.map((f) => (
                          <button
                            key={f.path}
                            type="button"
                            onClick={() => handleSelectSuggestedFolder(f.path)}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 hover:border-emerald-500/45 text-[11px] font-medium text-slate-200 hover:text-emerald-400 transition"
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Folder Path + File Name Form */}
                  <form onSubmit={handleSyncLocalNow} className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                        Sync Folder Path (Local or Google Drive Desktop)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="e.g. G:\My Drive\Orbit Hub  or  D:\Backups\Orbit"
                          value={config.localFolderPath || ''}
                          onChange={(e) => setConfig({ ...config, localFolderPath: e.target.value })}
                          className="flex-1 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handlePickLocalFolder}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-white shrink-0 transition"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-emerald-400" /> Browse
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                        Database File Name
                      </label>
                      <input
                        type="text"
                        placeholder="orbit-hub-database.json"
                        value={config.fileName}
                        onChange={(e) => setConfig({ ...config, fileName: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between py-1">
                      <div>
                        <div className="text-xs font-medium text-slate-200">Auto-Sync on every edit & startup</div>
                        <div className="text-[11px] text-slate-500">
                          Reads & merges conflicts first, then writes atomically to your chosen folder
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleAutoSync}
                        className={`w-10 h-5 rounded-full transition relative ${
                          config.autoSync ? 'bg-emerald-500' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all ${
                            config.autoSync ? 'left-5.5' : 'left-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={syncState === 'syncing' || !config.localFolderPath?.trim()}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
                      {syncState === 'syncing' ? 'Syncing...' : 'Sync Folder Now'}
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 2: GOOGLE DRIVE API (Direct Cloud OAuth for Mobile/Web/Desktop)
             ================================================================= */}
          {syncTab === 'offline' && offlineMode === 'cloud' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-orbit-bg border border-white/8 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {connectedCloud ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Cloud className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {config.userEmail ? `Connected as ${config.userEmail}` : 'Not connected to Google Drive API'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {config.lastSyncedAt
                        ? `Last synced: ${new Date(config.lastSyncedAt).toLocaleString()}`
                        : 'Optional direct OAuth cloud sync for Android PWA / browsers'}
                    </div>
                  </div>
                </div>

                {connectedCloud && (
                  <button
                    onClick={handleDisconnectCloud}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Disconnect
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveAndConnectCloud} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                      Personal Drive Folder Path
                    </label>
                    <input
                      type="text"
                      placeholder="Orbit Hub (or My Apps/Orbit)"
                      value={config.folderPath}
                      onChange={(e) => setConfig({ ...config, folderPath: e.target.value, folderId: undefined, fileId: undefined })}
                      className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                      Database File Name
                    </label>
                    <input
                      type="text"
                      placeholder="orbit-hub-database.json"
                      value={config.fileName}
                      onChange={(e) => setConfig({ ...config, fileName: e.target.value, fileId: undefined })}
                      className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                    Google OAuth 2.0 Client ID
                  </label>
                  <input
                    type="text"
                    placeholder="1234567890-abcdefg.apps.googleusercontent.com"
                    value={config.clientId}
                    onChange={(e) => setConfig({ ...config, clientId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={syncState === 'syncing' || !config.clientId.trim()}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white font-semibold text-xs transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
                  {syncState === 'syncing'
                    ? 'Syncing with Google Drive...'
                    : connectedCloud
                    ? 'Sync Now with Google Drive'
                    : 'Connect & Sync Google Drive'}
                </button>
              </form>
            </div>
          )}

          {/* Automatic Full System Backup (Shown under Offline & Drive so Cloud Login stays clean) */}
          {isElectron && syncTab === 'offline' && (
            <div className="rounded-xl bg-orbit-bg border border-emerald-500/25 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                    Full System Backup (App + All Data)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Overwrites complete backup on every close · Skips copying App if version is unchanged
                  </p>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoBackupOnClose}
                    onChange={(e) => {
                      setAutoBackupOnClose(e.target.checked);
                      saveSetting('autoBackupOnClose', e.target.checked);
                    }}
                    className="accent-emerald-500"
                  />
                  Auto-backup on close
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-400 truncate flex-1 font-mono-num">
                  Folder: <strong className="text-slate-200">{backupFolder || config.localFolderPath || 'Not selected yet'}</strong>
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.orbitDesktop?.pickSyncFolder) return;
                    const res = await window.orbitDesktop.pickSyncFolder(backupFolder || config.localFolderPath);
                    if (!res.canceled && res.folderPath) {
                      setBackupFolder(res.folderPath);
                      await saveSetting('fullBackupFolder', res.folderPath);
                      setSavedNotice(`Full backup folder set to ${res.folderPath}`);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 font-medium"
                >
                  Choose Folder
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-slate-500 font-mono-num">
                  {lastBackupAt ? `Last full backup: ${new Date(lastBackupAt).toLocaleString('en-IN')}` : 'Not backed up yet'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={backingUp || !(backupFolder || config.localFolderPath)}
                    onClick={async () => {
                      const target = backupFolder || config.localFolderPath || '';
                      if (!target || !window.orbitDesktop?.runFullBackup) return;
                      setBackingUp(true);
                      try {
                        const ver = (await window.orbitDesktop.getVersion?.()) || '3.1.0';
                        const snapshotJson = await exportCompleteOrbitSnapshot(ver);
                        const res = await window.orbitDesktop.runFullBackup({ folderPath: target, snapshotJson });
                        if (res.ok) {
                          const now = new Date().toISOString();
                          setLastBackupAt(now);
                          await saveSetting('lastFullBackupAt', now);
                          setSavedNotice(
                            res.appSkippedSameVersion
                              ? `Data overwritten! App v${res.version} skipped (already backed up).`
                              : res.appCopied
                              ? `Full backup complete! Overwrote data + copied App v${res.version}.`
                              : `Complete data backup overwritten to ${target}.`
                          );
                        } else {
                          setSavedNotice(`Backup failed: ${res.error}`);
                        }
                      } finally {
                        setBackingUp(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs transition"
                  >
                    {backingUp ? 'Backing up...' : 'Backup Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => fullRestoreRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 font-semibold text-xs transition"
                  >
                    Restore Full Backup
                  </button>
                  <input
                    ref={fullRestoreRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try {
                          if (typeof reader.result === 'string') {
                            const info = await restoreCompleteOrbitSnapshot(reader.result);
                            setSavedNotice(
                              `Restored ${info.profileCount} profile(s) & ${info.microAppCount} database(s)! Reloading...`
                            );
                            setTimeout(() => window.location.reload(), 1000);
                          }
                        } catch (err) {
                          setSavedNotice(err instanceof Error ? err.message : 'Restore failed');
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Manual Offline JSON Export / Import */}
          <div className="pt-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Manual Full Backup:</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 transition"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" /> Export JSON
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 transition"
              >
                <Upload className="w-3.5 h-3.5 text-indigo-400" /> Import JSON
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
