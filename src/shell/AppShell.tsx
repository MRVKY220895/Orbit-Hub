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
  MoreHorizontal,
  Settings,
  Cpu,
  LogIn,
  LogOut,
} from 'lucide-react';
import { MobileSheet } from './MobileSheet';
import { GeminiUsageRing } from './GeminiUsageRing';
import { NotificationBell } from './NotificationBell';
import { MICRO_APPS } from '../core/registry';
import { getPomodoroState, subscribePomodoro, type PomodoroState } from '../core/pomodoroEngine';
import {
  getCloudSyncStatus,
  signOutCloud,
  subscribeCloudSyncStatus,
  type CloudSyncStatus,
} from '../core/firebaseSync';
import { ROLE_META, resolveOrbitUserRole, type OrbitUserRole } from '../core/rbac';
import {
  applyItemOrder,
  DEFAULT_DOCK_ORDER,
  filterVisibleItems,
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
  onOpenAiSettings?: () => void;
  onSelectApp: (appId: string) => void;
  onOpenSync: () => void;
  onRefreshSync: () => void;
  refreshing: boolean;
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
  onOpenAiSettings,
  onSelectApp,
  onOpenSync,
  onRefreshSync,
  refreshing,
  onOpenUpdates,
  onOpenDownloads,
  onOpenProfiles,
  children,
}) => {
  const isElectron = Boolean(window.orbitDesktop?.isElectron);
  const [dockOrder, setDockOrder] = useState<string[]>(DEFAULT_DOCK_ORDER);
  const [hiddenDockApps, setHiddenDockApps] = useState<string[]>([]);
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
  const [moreOpen, setMoreOpen] = useState(false);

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
    loadTabOrderPreferences().then((p) => {
      setDockOrder(p.dockApps);
      setHiddenDockApps(p.hiddenDockApps);
    });
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.dockApps) setDockOrder(detail.dockApps);
      if (detail?.hiddenDockApps) setHiddenDockApps(detail.hiddenDockApps);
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

  const orderedApps = filterVisibleItems(
    applyItemOrder(MICRO_APPS, dockOrder),
    hiddenDockApps
  );
  const activeOrderedApps = orderedApps.filter((a) => a.status === 'active');
  const currentApp = MICRO_APPS.find((a) => a.id === activeAppId);
  const mobileShortLabel = (app: (typeof MICRO_APPS)[number]) => {
    if (app.id === 'habits') return 'Habits';
    return app.name;
  };
  const mobileShortTitle = (() => {
    if (activeAppId === 'hub' || !currentApp) return 'Home';
    return mobileShortLabel(currentApp);
  })();
  const primaryMobileApps = activeOrderedApps.slice(0, 3);
  const secondaryMobileApps = activeOrderedApps.slice(3);
  const isMoreRouteActive = secondaryMobileApps.some((a) => a.id === activeAppId);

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
    <div className="h-dvh w-full max-w-full flex flex-col bg-orbit-bg text-slate-100 overflow-hidden">
      {/* Top Bar (Frameless Windows Desktop Titlebar + Clean Mobile Header with safe-area) */}
      <header className="orbit-topbar-themed pt-safe shrink-0 bg-orbit-sidebar border-b border-white/6 app-drag select-none">
        <div className="h-[52px] sm:h-12 flex items-center justify-between sm:grid sm:grid-cols-[1fr_auto_1fr] px-3 sm:px-3.5 gap-2">
        <div className="flex items-center gap-2 min-w-0 app-no-drag">
          <button
            type="button"
            onClick={() => onSelectApp('hub')}
            title="Go to Orbit Hub Home"
            className="orbit-tap flex items-center gap-2 hover:opacity-90 cursor-pointer shrink-0"
          >
            <img src="./icon.svg" alt="Orbit" className="w-6 h-6 rounded-md" />
            <span className="hidden sm:inline text-sm font-extrabold tracking-tight text-white">ORBIT</span>
          </button>
          <span className="sm:hidden text-[15px] font-extrabold tracking-tight text-white truncate">
            {mobileShortTitle}
          </span>
          {currentApp && (
            <>
              <span className="hidden sm:inline text-slate-500 text-xs">/</span>
              <span className="hidden sm:inline text-xs font-semibold text-slate-300 truncate">{currentApp.name}</span>
            </>
          )}
        </div>

        {/* True-Centered Desktop Quick Search */}
        <div className="hidden sm:flex items-center justify-center app-no-drag">
          <button
            type="button"
            data-tour="search"
            onClick={onOpenCommandPalette}
            title="Quick Search & Jump (Ctrl+K)"
            className="orbit-topbar-pill inline-flex items-center justify-between gap-3 h-8 w-56 md:w-72 px-3 rounded-full border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white hover:border-emerald-500/40 text-xs transition cursor-pointer shrink-0"
          >
            <span className="inline-flex items-center gap-2 min-w-0 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Search Orbit...</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/8 border border-white/10 text-[9.5px] font-mono-num shrink-0">Ctrl K</kbd>
          </button>
        </div>

        <div className="flex items-center justify-end gap-1.5 sm:gap-2 app-no-drag relative shrink-0">
          {/* Mobile Search */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Search Orbit"
            className="orbit-tap orbit-topbar-pill sm:hidden w-9 h-9 rounded-full border border-white/10 bg-white/[0.04] text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Show Offline pill only when disconnected (Online state is reflected cleanly by the Cloud dot) */}
          {!isOnline && (
            <span
              title="Offline — No Internet Connection"
              className="hidden sm:inline-flex items-center gap-1 h-7 px-2 rounded-full border border-amber-500/35 bg-amber-500/15 text-amber-300 text-[10.5px] font-semibold"
            >
              <WifiOff className="w-3 h-3" />
              <span className="hidden lg:inline">Offline</span>
            </span>
          )}

          {pomo.running && (
            <button
              onClick={() => onSelectApp('tasks')}
              title="Pomodoro running in background — click to return to Life Desk"
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-amber-500/40 bg-amber-500/15 text-amber-300 text-[11px] font-mono-num font-bold hover:bg-amber-500/25 transition cursor-pointer"
            >
              <Hourglass className="w-3 h-3 animate-pulse" />
              {String(Math.floor(pomo.secondsLeft / 60)).padStart(2, '0')}:
              {String(pomo.secondsLeft % 60).padStart(2, '0')}
            </button>
          )}

          {/* Unified sleek top-right utility capsule */}
          <div className="orbit-topbar-pill flex items-center gap-0.5 p-0.5 rounded-full border border-white/8 bg-white/[0.03]">
            <button
              type="button"
              onClick={onTogglePrivacyBlur}
              title={privacyBlur ? 'Disable Privacy Blur (Ctrl+Shift+L)' : 'Enable Privacy Blur — Hide Numbers (Ctrl+Shift+L)'}
              className={`orbit-tap hidden sm:inline-flex w-7 h-7 rounded-full items-center justify-center transition cursor-pointer ${
                privacyBlur
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.08]'
              }`}
              aria-label="Toggle Privacy Blur"
            >
              {privacyBlur ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={
                theme === 'dark'
                  ? 'Switch to Light Mode'
                  : theme === 'light'
                  ? 'Switch to JARVIS HUD Theme'
                  : 'Switch to Dark Mode'
              }
              className="orbit-tap hidden sm:inline-flex w-7 h-7 rounded-full items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : theme === 'light' ? (
                <Cpu className="w-3.5 h-3.5 text-cyan-500" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-cyan-300" />
              )}
            </button>

            <NotificationBell />
            <GeminiUsageRing onOpenAiSettings={onOpenAiSettings || onOpenSettings} />

            <button
              type="button"
              data-tour="sync"
              onClick={onOpenSync}
              title={`Orbit Cloud Sync: ${syncPill.label}${isOnline ? ' · Online' : ' · Offline'}`}
              aria-label={`Orbit Cloud Sync: ${syncPill.label}`}
              className={`orbit-tap relative h-8 sm:h-7 rounded-full inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                !cloud.user
                  ? 'px-2 lg:px-2.5 text-emerald-400 hover:bg-emerald-500/12'
                  : 'w-8 sm:w-7 hover:bg-white/[0.08]'
              }`}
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
                      : cloud.user && cloud.unlocked
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                  }`}
                />
              )}
              {!cloud.user && (
                <span className="hidden lg:inline text-[11px] font-semibold">Sign In</span>
              )}
              <span
                className={`absolute top-1.5 right-1.5 sm:top-1 sm:right-1 w-1.5 h-1.5 rounded-full ring-1 ring-orbit-sidebar ${
                  !isOnline || (cloud.user && !cloud.unlocked)
                    ? 'bg-amber-400'
                    : syncState === 'error' || Boolean(cloud.user && cloud.unlocked && cloud.lastError)
                    ? 'bg-rose-400'
                    : cloud.user && cloud.unlocked
                    ? cloud.liveConnected
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                    : 'bg-emerald-400/70'
                }`}
              />
            </button>
          </div>

          {/* Sleek Profile Switcher Avatar Pill (role & sync details live in tooltip + Profile modal) */}
          {activeProfile && (
            <button
              type="button"
              data-tour="profile"
              onClick={onOpenProfiles}
              title={`Active Profile: ${activeProfile.name} (${ROLE_META[userRole].label})${cloud.user ? ` · ${cloud.user.email}` : ''}`}
              className="orbit-tap h-8 flex items-center gap-1.5 p-0.5 md:pr-2.5 rounded-full border border-white/10 bg-white/[0.04] hover:border-emerald-500/40 transition cursor-pointer shrink-0"
            >
              {activeProfile.avatarDataUrl ? (
                <img
                  src={activeProfile.avatarDataUrl}
                  alt={activeProfile.name}
                  className="w-7 h-7 sm:w-6 sm:h-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <span
                  className="w-7 h-7 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-950 shrink-0"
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
              <span className="text-[11px] font-semibold text-slate-200 max-w-[78px] truncate hidden md:inline">
                {activeProfile.name}
              </span>
            </button>
          )}

          {isElectron && (
            <div className="flex items-center ml-0.5 border-l border-white/8 pl-1.5">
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
        </div>
      </header>

      {/* Slim persistent notice when signed in but locked (prevents silent stale data on mobile) */}
      {cloud.user && !cloud.unlocked && (
        <div
          role="status"
          className="shrink-0 px-3.5 sm:px-5 py-1.5 bg-amber-500/12 border-b border-amber-500/30 flex items-center justify-between gap-2 text-[11px]"
        >
          <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium truncate min-w-0">
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Cloud Sync paused — unlock to sync latest updates
            </span>
          </span>
          <button
            type="button"
            onClick={onOpenSync}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[10.5px] cursor-pointer"
          >
            Unlock
          </button>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
        {/* Desktop Expandable & Pinnable Micro-App Dock Rail */}
        <aside
          onMouseEnter={() => {
            if (!railPinned) setRailExpanded(true);
          }}
          onMouseLeave={() => {
            if (!railPinned) setRailExpanded(false);
          }}
          className={`orbit-side-themed hidden sm:flex shrink-0 flex-col py-3 bg-orbit-sidebar border-r border-white/6 transition-[width] duration-200 ${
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
              data-active={activeAppId === 'hub' ? 'true' : undefined}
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
                  data-active={active ? 'true' : undefined}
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

          {/* Refresh / Sync Now + Get Desktop App / Updates + Version Pinned at Left Bottom */}
          <div className="mt-auto pt-2.5 border-t border-white/6 space-y-1.5 w-full">
            <button
              type="button"
              data-tour="refresh-sync"
              disabled={refreshing || cloud.syncing || syncState === 'syncing'}
              onClick={cloud.user && !cloud.unlocked ? onOpenSync : onRefreshSync}
              title={
                cloud.user && !cloud.unlocked
                  ? 'Unlock Orbit Cloud Sync (enter Sync Passphrase to sync across Web & Desktop)'
                  : cloud.user && cloud.unlocked
                  ? `Refresh & Sync Now from Orbit Cloud${cloud.lastSyncedAt ? ` (Last: ${new Date(cloud.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}`
                  : 'Refresh & Sync Now'
              }
              aria-label="Refresh and sync now"
              className={`rounded-xl flex items-center border transition cursor-pointer disabled:opacity-60 ${
                cloud.user && !cloud.unlocked
                  ? 'border-amber-500/45 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : cloud.user && cloud.unlocked && cloud.lastError
                  ? 'border-rose-500/40 bg-rose-500/12 text-rose-300 hover:bg-rose-500/20'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              } ${
                isSidebarOpen ? 'w-full px-2.5 py-2 gap-2 justify-start text-[11px] font-semibold' : 'w-10 h-9 justify-center mx-auto'
              }`}
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${
                  refreshing || cloud.syncing || syncState === 'syncing' ? 'animate-spin' : ''
                }`}
              />
              {isSidebarOpen && (
                <span className="truncate flex-1 text-left">
                  {cloud.user && !cloud.unlocked
                    ? 'Unlock Sync'
                    : refreshing || cloud.syncing || syncState === 'syncing'
                    ? 'Refreshing...'
                    : 'Refresh & Sync'}
                </span>
              )}
              {isSidebarOpen && cloud.user && cloud.unlocked && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    cloud.liveConnected && !cloud.lastError ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  title={cloud.liveConnected ? 'Live sync connected' : 'Reconnecting live sync'}
                />
              )}
            </button>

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
              className={`pt-1 flex items-center text-[10px] font-mono-num text-slate-500 hover:text-emerald-400 transition cursor-pointer ${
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

      {/* Mobile Floating Glass Island Dock (adapts dynamically to enabled apps & order) */}
      <div className="orbit-mobile-dock-scrim sm:hidden fixed bottom-0 inset-x-0 z-30 px-3 pt-4 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] pointer-events-none">
        {(() => {
          const mobileItems = [
            { id: 'hub', label: 'Home', icon: <Grid2X2 className="w-[19px] h-[19px]" />, active: activeAppId === 'hub', onClick: () => onSelectApp('hub') },
            ...primaryMobileApps.map((app) => ({
              id: app.id,
              label: mobileShortLabel(app),
              icon: renderMicroAppIcon(app.iconName, 'w-[19px] h-[19px]'),
              active: activeAppId === app.id,
              onClick: () => onSelectApp(app.id),
            })),
            { id: 'more', label: 'More', icon: <MoreHorizontal className="w-[20px] h-[20px]" />, active: isMoreRouteActive || moreOpen, onClick: () => setMoreOpen(true) },
          ];
          const activeDockIdx = Math.max(0, mobileItems.findIndex((x) => x.active));
          const slotCount = mobileItems.length;
          return (
            <nav
              aria-label="Primary Mobile Navigation"
              className="orbit-mobile-dock pointer-events-auto relative h-[62px] rounded-[28px] bg-orbit-sidebar/92 backdrop-blur-2xl border border-white/14 shadow-[0_14px_38px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.1)] p-[5px]"
            >
              <div
                aria-hidden="true"
                className="orbit-dock-slider pointer-events-none absolute top-[5px] bottom-[5px] left-[5px] rounded-[22px] bg-emerald-500/18 border border-emerald-500/25"
                style={{
                  width: `calc((100% - 10px) / ${slotCount})`,
                  transform: `translateX(${activeDockIdx * 100}%)`,
                }}
              />
              <div
                className="relative z-10 h-full grid items-center"
                style={{ gridTemplateColumns: `repeat(${slotCount}, minmax(0, 1fr))` }}
              >
                {mobileItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    aria-current={item.active ? 'page' : undefined}
                    className={`orbit-tap flex flex-col items-center justify-center gap-1 h-full min-h-[48px] rounded-[22px] cursor-pointer transition-colors duration-150 ${
                      item.active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className={`inline-flex items-center justify-center transition-transform duration-200 ${item.active ? '-translate-y-[0.5px] scale-[1.06]' : ''}`}>
                      {item.icon}
                    </span>
                    <span className={`text-[10px] leading-none whitespace-nowrap tracking-[0.01em] ${item.active ? 'font-bold' : 'font-medium'}`}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </nav>
          );
        })()}
      </div>

      {/* Mobile "More" Bottom Sheet (Planner, Arcade, Community, Quick Toggles, Settings) */}
      <MobileSheet
        isOpen={moreOpen}
        title="More & Controls"
        subtitle={`Orbit Hub v${appVersion} · ${isOnline ? 'Online' : 'Offline'}`}
        onClose={() => setMoreOpen(false)}
      >
        <div className="space-y-4">
          {/* Prominent 1-tap Account Sign In / Sign Out Card on Mobile */}
          <div className="p-3 rounded-2xl bg-orbit-bg border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {activeProfile?.name || 'Orbit Account'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {cloud.user ? cloud.user.email : 'Local workspace · Not signed in'}
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase shrink-0 ${ROLE_META[userRole].badgeCls}`}>
                {ROLE_META[userRole].label}
              </span>
            </div>
            {cloud.user ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenSync();
                  }}
                  className="orbit-tap min-h-[40px] px-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Cloud Sync
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await signOutCloud();
                    setMoreOpen(false);
                  }}
                  className="orbit-tap min-h-[40px] px-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs font-bold text-rose-300 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenSync();
                }}
                className="orbit-tap w-full min-h-[42px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4" /> Sign In to Orbit Cloud
              </button>
            )}
          </div>

          {secondaryMobileApps.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 px-1">
                More Micro-Apps
              </div>
              <div className="grid grid-cols-3 gap-2">
                {secondaryMobileApps.map((app) => {
                  const active = activeAppId === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        onSelectApp(app.id);
                      }}
                      className={`orbit-tap min-h-[72px] p-2 rounded-2xl border flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-orbit-bg border-white/8 text-slate-200'
                      }`}
                    >
                      <span style={{ color: app.accent }}>{renderMicroAppIcon(app.iconName, 'w-5 h-5')}</span>
                      <span className="text-[11px] font-bold truncate max-w-full">{app.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 px-1">
              Quick Controls
            </div>
            <div className="space-y-2">
              <button
                type="button"
                disabled={refreshing || cloud.syncing || syncState === 'syncing'}
                onClick={() => {
                  setMoreOpen(false);
                  if (cloud.user && !cloud.unlocked) onOpenSync();
                  else onRefreshSync();
                }}
                className={`orbit-tap w-full min-h-[48px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                  cloud.user && !cloud.unlocked
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <RefreshCw
                    className={`w-4 h-4 ${
                      refreshing || cloud.syncing || syncState === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  {cloud.user && !cloud.unlocked ? 'Unlock Cloud Sync' : 'Refresh & Sync Now'}
                </span>
                <span className="text-[10.5px] font-bold">
                  {cloud.user && !cloud.unlocked
                    ? 'Paused'
                    : cloud.user && cloud.unlocked
                    ? cloud.liveConnected
                      ? 'Live'
                      : 'Pull'
                    : 'Reload'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                className="orbit-tap w-full min-h-[48px] px-3.5 rounded-2xl bg-orbit-bg border border-white/8 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : theme === 'light' ? (
                    <Cpu className="w-4 h-4 text-cyan-500" />
                  ) : (
                    <Moon className="w-4 h-4 text-cyan-300" />
                  )}
                  Appearance
                </span>
                <span className="text-emerald-400 font-bold">
                  {theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'JARVIS HUD'}
                </span>
              </button>

              <button
                type="button"
                onClick={onTogglePrivacyBlur}
                className="orbit-tap w-full min-h-[48px] px-3.5 rounded-2xl bg-orbit-bg border border-white/8 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  {privacyBlur ? <EyeOff className="w-4 h-4 text-amber-400" /> : <Eye className="w-4 h-4 text-slate-400" />}
                  Privacy Blur (Hide Numbers)
                </span>
                <span className={privacyBlur ? 'text-amber-300 font-bold' : 'text-slate-400 font-bold'}>
                  {privacyBlur ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenSettings();
                }}
                className="orbit-tap w-full min-h-[48px] px-3.5 rounded-2xl bg-orbit-bg border border-white/8 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-slate-400" />
                  App Settings
                </span>
                <span className="text-slate-500">→</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  if (isElectron) onOpenUpdates();
                  else onOpenDownloads();
                }}
                className="orbit-tap w-full min-h-[48px] px-3.5 rounded-2xl bg-indigo-500/12 border border-indigo-500/30 flex items-center justify-between text-xs font-semibold text-indigo-300 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <DownloadCloud className="w-4 h-4" />
                  {isElectron ? 'Check for Updates' : 'Get Desktop App (Win / Mac)'}
                </span>
                <span className="text-[11px] font-mono-num">v{appVersion}</span>
              </button>
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-2xl bg-orbit-bg/60 border border-white/6 flex items-center justify-between text-[11px]">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${isOnline ? 'text-emerald-400' : 'text-amber-300'}`}>
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? 'Online' : 'Offline Mode'}
            </span>
            <span className="text-slate-400">{syncPill.label}</span>
          </div>
        </div>
      </MobileSheet>
    </div>
  );
};
