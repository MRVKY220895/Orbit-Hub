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
  Hourglass,
  Wifi,
  WifiOff,
  Pin,
  PinOff,
  PanelLeftOpen,
  PanelLeftClose,
} from 'lucide-react';
import { MICRO_APPS } from '../core/registry';
import { getPomodoroState, subscribePomodoro, type PomodoroState } from '../core/pomodoroEngine';
import {
  getCloudSyncStatus,
  subscribeCloudSyncStatus,
  type CloudSyncStatus,
} from '../core/firebaseSync';
import { ROLE_META, resolveOrbitUserRole, type OrbitUserRole } from '../core/rbac';
import {
  applyItemOrder,
  DEFAULT_DOCK_ORDER,
  loadTabOrderPreferences,
  TAB_ORDER_EVENT,
} from '../core/tabOrder';
import { APP_VERSION } from '../core/version';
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
  onOpenDownloads: () => void;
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
  onOpenDownloads,
  onOpenProfiles,
  children,
}) => {
  const isElectron = Boolean(window.orbitDesktop?.isElectron);
  const [dockOrder, setDockOrder] = useState<string[]>(DEFAULT_DOCK_ORDER);
  const [pomo, setPomo] = useState<PomodoroState>(() => getPomodoroState());
  const [cloud, setCloud] = useState<CloudSyncStatus>(() => getCloudSyncStatus());
  const [userRole, setUserRole] = useState<OrbitUserRole>('local');
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [appVersion, setAppVersion] = useState<string>(APP_VERSION);
  const [railPinned, setRailPinned] = useState<boolean>(
    () => localStorage.getItem('orbitSidebarPinned') === '1'
  );
  const [railExpanded, setRailExpanded] = useState<boolean>(
    () => localStorage.getItem('orbitSidebarPinned') === '1'
  );

  const isSidebarOpen = railPinned || railExpanded;

  const togglePinRail = () => {
    setRailPinned((prev) => {
      const next = !prev;
      localStorage.setItem('orbitSidebarPinned', next ? '1' : '0');
      setRailExpanded(next);
      return next;
    });
  };

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    if (window.orbitDesktop?.getVersion) {
      window.orbitDesktop.getVersion().then((v) => v && setAppVersion(v)).catch(() => {});
    }
    const unsubPomo = subscribePomodoro(setPomo);
    const unsubCloud = subscribeCloudSyncStatus(setCloud);
    loadTabOrderPreferences().then((p) => setDockOrder(p.dockApps));
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.dockApps) setDockOrder(detail.dockApps);
    };
    window.addEventListener(TAB_ORDER_EVENT, onOrderChange);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubPomo();
      unsubCloud();
      window.removeEventListener(TAB_ORDER_EVENT, onOrderChange);
    };
  }, []);

  // Re-evaluate per-profile RBAC role whenever cloud user OR active profile changes
  useEffect(() => {
    resolveOrbitUserRole(cloud.user, activeProfile)
      .then(setUserRole)
      .catch(() => setUserRole('local'));
  }, [cloud.user?.email, cloud.user?.emailVerified, activeProfile?.id, activeProfile?.role, activeProfile?.name, activeProfile?.email]);

  const orderedApps = applyItemOrder(MICRO_APPS, dockOrder);
  const currentApp = orderedApps.find((a) => a.id === activeAppId);

  const syncPill = (() => {
    if (cloud.syncing || syncState === 'syncing') {
      return {
        icon: <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />,
        label: 'Syncing...',
        cls: 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10',
      };
    }
    if (cloud.user && cloud.unlocked && cloud.lastError) {
      return {
        icon: <AlertCircle className="w-3.5 h-3.5 text-rose-400" />,
        label: `Sync Issue (${cloud.lastError})`,
        cls: 'border-rose-500/35 text-rose-300 bg-rose-500/10',
      };
    }
    if (cloud.user && cloud.unlocked) {
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
        label: 'Cloud Synced',
        cls: 'border-emerald-500/25 text-emerald-300 bg-emerald-500/10',
      };
    }
    if (cloud.user && !cloud.unlocked) {
      return {
        icon: <Cloud className="w-3.5 h-3.5 text-amber-400" />,
        label: 'Unlock Sync',
        cls: 'border-amber-500/35 text-amber-300 bg-amber-500/10',
      };
    }
    if (syncState === 'synced') {
      return {
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
        label: 'Synced',
        cls: 'border-emerald-500/25 text-emerald-300 bg-emerald-500/10',
      };
    }
    if (syncState === 'error') {
      return {
        icon: <AlertCircle className="w-3.5 h-3.5 text-rose-400" />,
        label: 'Sync Issue',
        cls: 'border-rose-500/30 text-rose-300 bg-rose-500/10',
      };
    }
    if (syncState === 'offline') {
      return {
        icon: <CloudOff className="w-3.5 h-3.5 text-amber-400" />,
        label: 'Offline',
        cls: 'border-amber-500/30 text-amber-300 bg-amber-500/10',
      };
    }
    return {
      icon: <Cloud className="w-3.5 h-3.5 text-emerald-400" />,
      label: 'Sign In / Sync',
      cls: 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20',
    };
  })();

  return (
    <div className="h-screen w-screen flex flex-col bg-orbit-bg text-slate-100 overflow-hidden">
      {/* Top Bar (Frameless Windows Desktop Titlebar + Mobile Header) */}
      <header className="h-12 shrink-0 bg-orbit-sidebar border-b border-white/6 flex items-center justify-between px-3 sm:px-4 app-drag select-none">
        <div className="flex items-center gap-2.5 app-no-drag">
          <button
            onClick={() => onSelectApp('hub')}
            className="flex items-center gap-2 hover:opacity-90 transition cursor-pointer"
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
          <button
            data-tour="search"
            onClick={onOpenCommandPalette}
            title="Quick Search & Jump (Ctrl+K)"
            className="hidden sm:inline-flex items-center gap-1.5 ml-1 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-emerald-500/40 text-[11px] transition cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
            <kbd className="px-1 py-0.2 rounded bg-white/8 text-[9px] font-mono-num">Ctrl K</kbd>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 app-no-drag relative">
          {/* Live Internet Connected / Offline Icon Only */}
          <span
            title={isOnline ? 'Online — Internet Connected' : 'Offline — No Internet Connection'}
            className={`p-1.5 rounded-lg border inline-flex items-center justify-center ${
              isOnline
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-500/35 bg-amber-500/15 text-amber-300'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          </span>

          {pomo.running && (
            <button
              onClick={() => onSelectApp('tasks')}
              title="Pomodoro running in background — click to return to Life Desk"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-500/40 bg-amber-500/15 text-amber-300 text-[11px] font-mono-num font-bold hover:bg-amber-500/25 transition cursor-pointer"
            >
              <Hourglass className="w-3 h-3 animate-pulse" />
              {String(Math.floor(pomo.secondsLeft / 60)).padStart(2, '0')}:
              {String(pomo.secondsLeft % 60).padStart(2, '0')}
            </button>
          )}

          <button
            onClick={onTogglePrivacyBlur}
            title={privacyBlur ? 'Disable Privacy Blur (Ctrl+Shift+L)' : 'Enable Privacy Blur — Hide Numbers (Ctrl+Shift+L)'}
            className={`p-1.5 rounded-lg border transition cursor-pointer ${
              privacyBlur
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-amber-500/40'
            }`}
            aria-label="Toggle Privacy Blur"
          >
            {privacyBlur ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-amber-500/40 transition cursor-pointer"
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
          </button>

          {/* Cloud Sync — Compact Green Cloud Icon Only */}
          <button
            data-tour="sync"
            onClick={onOpenSync}
            title={`Orbit Cloud Sync: ${syncPill.label}`}
            aria-label={`Orbit Cloud Sync: ${syncPill.label}`}
            className={`p-1.5 rounded-lg border inline-flex items-center justify-center transition cursor-pointer ${syncPill.cls}`}
          >
            {cloud.syncing || syncState === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            ) : (
              <Cloud
                className={`w-3.5 h-3.5 ${
                  cloud.user && !cloud.unlocked
                    ? 'text-amber-400'
                    : syncState === 'error' || Boolean(cloud.user && cloud.unlocked && cloud.lastError)
                    ? 'text-rose-400'
                    : 'text-emerald-400'
                }`}
              />
            )}
          </button>

          {/* Global Profile Switcher Avatar Pill */}
          {activeProfile && (
            <button
              data-tour="profile"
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
              <span
                className={`hidden md:inline-flex px-1.5 py-0.2 rounded-full border text-[9px] font-bold uppercase ${ROLE_META[userRole].badgeCls}`}
                title={`Role: ${ROLE_META[userRole].label} — ${ROLE_META[userRole].description}`}
              >
                {ROLE_META[userRole].shortLabel}
              </span>
              {cloud.user && cloud.unlocked && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                  title={`Synced globally as ${cloud.user.email}`}
                />
              )}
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
        {/* Desktop Expandable & Pinnable Micro-App Dock Rail */}
        <aside
          onMouseEnter={() => {
            if (!railPinned) setRailExpanded(true);
          }}
          onMouseLeave={() => {
            if (!railPinned) setRailExpanded(false);
          }}
          className={`hidden sm:flex shrink-0 flex-col py-3 bg-orbit-sidebar border-r border-white/6 transition-all duration-200 ${
            isSidebarOpen ? 'w-52 px-2.5' : 'w-16 items-center'
          }`}
        >
          {/* Expand / Pin Controls */}
          <div className={`flex items-center mb-2 ${isSidebarOpen ? 'justify-between px-1' : 'justify-center'}`}>
            {isSidebarOpen && (
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Navigation
              </span>
            )}
            <div className="flex items-center gap-1">
              {isSidebarOpen && (
                <button
                  type="button"
                  onClick={togglePinRail}
                  title={railPinned ? 'Unpin sidebar' : 'Pin sidebar open'}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    railPinned
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'text-slate-500 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {railPinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (railPinned) {
                    togglePinRail();
                  } else {
                    setRailExpanded((e) => !e);
                  }
                }}
                title={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 transition cursor-pointer"
              >
                {isSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 flex-1">
            <button
              onClick={() => onSelectApp('hub')}
              title="Orbit Hub (All Micro-Apps)"
              className={`rounded-xl flex items-center transition cursor-pointer ${
                isSidebarOpen ? 'w-full px-3 py-2.5 gap-2.5 justify-start' : 'w-10 h-10 justify-center mx-auto'
              } ${
                activeAppId === 'hub'
                  ? 'bg-white/12 text-white shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-white/6'
              }`}
            >
              <Grid2X2 className="w-5 h-5 shrink-0" />
              {isSidebarOpen && <span className="text-xs font-semibold truncate">Orbit Hub</span>}
            </button>

            <div className={`h-px bg-white/8 my-1 ${isSidebarOpen ? 'w-full' : 'w-7 mx-auto'}`} />

            {orderedApps.map((app) => {
              const active = activeAppId === app.id;
              const disabled = app.status !== 'active';
              return (
                <button
                  key={app.id}
                  data-tour={`dock-${app.id}`}
                  disabled={disabled}
                  onClick={() => !disabled && onSelectApp(app.id)}
                  title={`${app.name}${disabled ? ' (Coming Soon)' : ''}`}
                  className={`relative rounded-xl flex items-center transition cursor-pointer ${
                    isSidebarOpen ? 'w-full px-3 py-2.5 gap-2.5 justify-start' : 'w-10 h-10 justify-center mx-auto'
                  } ${
                    active
                      ? 'bg-emerald-500/18 text-emerald-400 border border-emerald-500/35'
                      : disabled
                      ? 'text-slate-600 opacity-50 cursor-default'
                      : 'text-slate-400 hover:text-white hover:bg-white/6'
                  }`}
                >
                  {renderMicroAppIcon(app.iconName, 'w-5 h-5 shrink-0')}
                  {isSidebarOpen && <span className="text-xs font-semibold truncate">{app.name}</span>}
                  {active && !isSidebarOpen && (
                    <span className="absolute -left-3 w-1 h-5 rounded-r-full bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Get Desktop App / Updates + Version Pinned at Left Bottom */}
          <div className="mt-auto pt-2.5 border-t border-white/6 space-y-1.5 w-full">
            <button
              type="button"
              data-tour="downloads"
              onClick={isElectron ? onOpenUpdates : onOpenDownloads}
              title={isElectron ? 'Check for App Updates' : 'Get Desktop App (Windows & macOS)'}
              className={`rounded-xl flex items-center border border-indigo-500/30 bg-indigo-500/12 text-indigo-300 hover:bg-indigo-500/22 transition cursor-pointer ${
                isSidebarOpen ? 'w-full px-2.5 py-2 gap-2 justify-start text-[11px] font-semibold' : 'w-10 h-9 justify-center mx-auto'
              }`}
            >
              <DownloadCloud className="w-4 h-4 shrink-0" />
              {isSidebarOpen && (
                <span className="truncate">{isElectron ? 'Check Updates' : 'Get Desktop App'}</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenUpdates}
              title={`Orbit Hub v${appVersion} — Click to check for updates`}
              className={`pt-1 flex items-center text-[10px] font-mono text-slate-500 hover:text-emerald-400 transition cursor-pointer ${
                isSidebarOpen ? 'justify-between px-2 w-full' : 'justify-center w-full'
              }`}
            >
              <span>v{appVersion}</span>
              {isSidebarOpen && <span className="text-[9px] text-slate-600">{isElectron ? 'Desktop' : 'Web'}</span>}
            </button>
          </div>
        </aside>

        {/* Active Micro-App Viewport */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {children}
        </main>
      </div>

      {/* Android / Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-orbit-sidebar/95 backdrop-blur-lg border-t border-white/8 px-2 py-1.5 pb-safe flex items-center justify-start gap-1 overflow-x-auto no-scrollbar">
        <button
          onClick={() => onSelectApp('hub')}
          className={`shrink-0 flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium transition ${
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
              className={`shrink-0 flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium transition ${
                active ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {renderMicroAppIcon(app.iconName, 'w-5 h-5')}
              <span className="whitespace-nowrap">{app.name}</span>
            </button>
          );
        })}

        <button
          onClick={onOpenSync}
          className={`shrink-0 flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium transition ${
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
