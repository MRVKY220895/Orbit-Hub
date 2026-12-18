import React, { useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  Grid2X2,
  Minus,
  Square,
  X,
  CheckCircle2,
  AlertCircle,
  Sun,
  Moon,
  DownloadCloud,
  Search,
  Eye,
  EyeOff,
  Settings,
  Hourglass,
} from 'lucide-react';
import { MICRO_APPS } from '../core/registry';
import { getPomodoroState, subscribePomodoro, type PomodoroState } from '../core/pomodoroEngine';
import {
  applyItemOrder,
  DEFAULT_DOCK_ORDER,
  loadTabOrderPreferences,
  TAB_ORDER_EVENT,
} from '../core/tabOrder';
import type { SyncState, TabOrderPreferences, ThemeMode, UserProfile } from '../core/types';
import { renderMicroAppIcon } from './HubHome';

interface AppShellProps {
  activeAppId: string;
  activeProfile: UserProfile | null;
  syncState: SyncState;
  theme: ThemeMode;
  privacyBlur: boolean;
  onToggleTheme: () => void;
  onTogglePrivacyBlur: () => void;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
  onSelectApp: (appId: string) => void;
  onOpenSync: () => void;
  onOpenUpdates: () => void;
  onOpenProfiles: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeAppId,
  activeProfile,
  syncState,
  theme,
  privacyBlur,
  onToggleTheme,
  onTogglePrivacyBlur,
  onOpenCommandPalette,
  onOpenSettings,
  onSelectApp,
  onOpenSync,
  onOpenUpdates,
  onOpenProfiles,
  children,
}) => {
  const isElectron = Boolean(window.orbitDesktop?.isElectron);
  const [dockOrder, setDockOrder] = useState<string[]>(DEFAULT_DOCK_ORDER);
  const [pomo, setPomo] = useState<PomodoroState>(() => getPomodoroState());

  useEffect(() => {
    const unsubPomo = subscribePomodoro(setPomo);
    loadTabOrderPreferences().then((p) => setDockOrder(p.dockApps));
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.dockApps) setDockOrder(detail.dockApps);
    };
    window.addEventListener(TAB_ORDER_EVENT, onOrderChange);
    return () => {
      unsubPomo();
      window.removeEventListener(TAB_ORDER_EVENT, onOrderChange);
    };
  }, []);

  const orderedApps = applyItemOrder(MICRO_APPS, dockOrder);
  const currentApp = orderedApps.find((a) => a.id === activeAppId);

  const syncPill = (() => {
    switch (syncState) {
      case 'syncing':
        return {
          icon: <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />,
          label: 'Syncing...',
          cls: 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10',
        };
      case 'synced':
        return {
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
          label: 'Synced',
          cls: 'border-emerald-500/25 text-emerald-300 bg-emerald-500/10',
        };
      case 'error':
        return {
          icon: <AlertCircle className="w-3.5 h-3.5 text-rose-400" />,
          label: 'Sync Issue',
          cls: 'border-rose-500/30 text-rose-300 bg-rose-500/10',
        };
      case 'offline':
        return {
          icon: <CloudOff className="w-3.5 h-3.5 text-amber-400" />,
          label: 'Offline',
          cls: 'border-amber-500/30 text-amber-300 bg-amber-500/10',
        };
      default:
        return {
          icon: <Cloud className="w-3.5 h-3.5 text-slate-400" />,
          label: 'Setup Sync',
          cls: 'border-white/10 text-slate-300 bg-white/[0.03] hover:border-emerald-500/40',
        };
    }
  })();

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0D12] text-slate-100 overflow-hidden">
      {/* Top Bar (Frameless Windows Desktop Titlebar + Mobile Header) */}
      <header className="h-12 shrink-0 bg-[#0E1118] border-b border-white/6 flex items-center justify-between px-3 sm:px-4 app-drag select-none">
        <div className="flex items-center gap-2.5 app-no-drag">
          <button
            onClick={() => onSelectApp('hub')}
            className="flex items-center gap-2 hover:opacity-90 transition"
          >
            <img src="./icon.svg" alt="Orbit" className="w-6 h-6 rounded-md" />
            <span className="text-sm font-extrabold tracking-tight text-white">ORBIT</span>
          </button>
          {currentApp && (
            <>
              <span className="text-slate-600 text-xs">/</span>
              <span className="text-xs font-semibold text-slate-300">{currentApp.name}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 app-no-drag relative">
          {pomo.running && (
            <button
              onClick={() => onSelectApp('tasks')}
              title="Pomodoro running in background — click to return to Life Desk"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-500/40 bg-amber-500/15 text-amber-300 text-[11px] font-mono-num font-bold hover:bg-amber-500/25 transition"
            >
              <Hourglass className="w-3 h-3 animate-pulse" />
              {String(Math.floor(pomo.secondsLeft / 60)).padStart(2, '0')}:
              {String(pomo.secondsLeft % 60).padStart(2, '0')}
            </button>
          )}
          <button
            onClick={onOpenCommandPalette}
            title="Quick Search & Jump (Ctrl+K)"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-emerald-500/40 text-[11px] transition"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
            <kbd className="px-1 py-0.2 rounded bg-white/8 text-[9px] font-mono-num">Ctrl K</kbd>
          </button>

          <button
            onClick={onTogglePrivacyBlur}
            title={privacyBlur ? 'Disable Privacy Blur (Ctrl+Shift+L)' : 'Enable Privacy Blur — Hide Numbers (Ctrl+Shift+L)'}
            className={`p-1.5 rounded-lg border transition ${
              privacyBlur
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-amber-500/40'
            }`}
            aria-label="Toggle Privacy Blur"
          >
            {privacyBlur ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={onOpenSettings}
            title="App Settings & Appearance"
            className="p-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-emerald-500/40 transition"
            aria-label="App Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onOpenUpdates}
            title="Check for App Updates"
            className="p-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-indigo-500/40 transition"
            aria-label="Check for Updates"
          >
            <DownloadCloud className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-amber-500/40 transition"
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
          </button>

          <button
            onClick={onOpenSync}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition ${syncPill.cls}`}
          >
            {syncPill.icon}
            <span className="hidden xs:inline">{syncPill.label}</span>
          </button>

          {/* Global Profile Switcher Avatar Pill */}
          {activeProfile && (
            <button
              onClick={onOpenProfiles}
              title={`Active Profile: ${activeProfile.name} (Click to switch or create profile)`}
              className="flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full border border-white/10 bg-white/[0.04] hover:border-emerald-500/40 transition"
            >
              {activeProfile.avatarDataUrl ? (
                <img
                  src={activeProfile.avatarDataUrl}
                  alt={activeProfile.name}
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              ) : (
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-950 shrink-0"
                  style={{ backgroundColor: activeProfile.avatarColor }}
                >
                  {activeProfile.name
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)}
                </span>
              )}
              <span className="text-[11px] font-semibold text-slate-200 max-w-[84px] truncate hidden sm:inline">
                {activeProfile.name}
              </span>
            </button>
          )}

          {isElectron && (
            <div className="flex items-center ml-2 border-l border-white/8 pl-2">
              <button
                onClick={() => window.orbitDesktop?.minimize()}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/8 transition"
                aria-label="Minimize"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => window.orbitDesktop?.maximize()}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/8 transition"
                aria-label="Maximize"
              >
                <Square className="w-3 h-3" />
              </button>
              <button
                onClick={() => window.orbitDesktop?.close()}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-rose-500/80 transition"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Micro-App Dock Rail */}
        <aside className="hidden sm:flex w-16 shrink-0 flex-col items-center py-3 gap-2 bg-[#0E1118] border-r border-white/6">
          <button
            onClick={() => onSelectApp('hub')}
            title="Orbit Hub (All Micro-Apps)"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              activeAppId === 'hub'
                ? 'bg-white/12 text-white shadow-inner'
                : 'text-slate-400 hover:text-white hover:bg-white/6'
            }`}
          >
            <Grid2X2 className="w-5 h-5" />
          </button>

          <div className="w-7 h-px bg-white/8 my-1" />

          {orderedApps.map((app) => {
            const active = activeAppId === app.id;
            const disabled = app.status !== 'active';
            return (
              <button
                key={app.id}
                disabled={disabled}
                onClick={() => !disabled && onSelectApp(app.id)}
                title={`${app.name}${disabled ? ' (Coming Soon)' : ''}`}
                className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition ${
                  active
                    ? 'bg-emerald-500/18 text-emerald-400 border border-emerald-500/35'
                    : disabled
                    ? 'text-slate-600 opacity-50 cursor-default'
                    : 'text-slate-400 hover:text-white hover:bg-white/6'
                }`}
              >
                {renderMicroAppIcon(app.iconName, 'w-5 h-5')}
                {active && (
                  <span className="absolute -left-3 w-1 h-5 rounded-r-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </aside>

        {/* Active Micro-App Viewport */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {children}
        </main>
      </div>

      {/* Android / Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0E1118]/95 backdrop-blur-lg border-t border-white/8 px-3 py-1.5 pb-safe flex items-center justify-around">
        <button
          onClick={() => onSelectApp('hub')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium transition ${
            activeAppId === 'hub' ? 'text-white' : 'text-slate-500'
          }`}
        >
          <Grid2X2 className="w-5 h-5" />
          <span>Hub</span>
        </button>

        {orderedApps.filter((a) => a.status === 'active').map((app) => {
          const active = activeAppId === app.id;
          return (
            <button
              key={app.id}
              onClick={() => onSelectApp(app.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium transition ${
                active ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {renderMicroAppIcon(app.iconName, 'w-5 h-5')}
              <span>{app.name}</span>
            </button>
          );
        })}

        <button
          onClick={onOpenSync}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium transition ${
            syncState === 'synced' ? 'text-emerald-400' : 'text-slate-500'
          }`}
        >
          <Cloud className="w-5 h-5" />
          <span>Sync</span>
        </button>
      </nav>
    </div>
  );
};
