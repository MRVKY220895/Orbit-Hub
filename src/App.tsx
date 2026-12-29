import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  createProfile,
  deleteProfile,
  exportCompleteOrbitSnapshot,
  getActiveProfileId,
  loadProfiles,
  loadSetting,
  loadSyncConfig,
  persistLocalPrefForSync,
  registerMicroAppMerger,
  saveSetting,
  saveSyncConfig,
  setActiveProfileId,
  subscribeLocalDataMutations,
  updateProfileMeta,
} from './core/db';
import { getAppLockConfig, isAppLockEnabled } from './core/appLock';
import { setActiveCurrency } from './core/currency';
import {
  flushPendingCloudPush,
  getCloudSyncStatus,
  initCloudAuthListener,
  refreshCloudSyncNow,
  registerRemoteCloudUpdateHandler,
  scheduleCloudPush,
} from './core/firebaseSync';
import { FINANCE_APP_ID, mergeFinanceDatabases } from './micro-apps/finance/store';
import type { FinanceDatabase } from './micro-apps/finance/types';
import { TASKS_APP_ID, mergeTasksDatabases } from './micro-apps/tasks/store';
import type { TasksDatabase } from './micro-apps/tasks/types';
import { isConfiguredAdminProfile, isPrimaryCloudAdmin } from './core/rbac';
import { pingPresence } from './core/presence';
import { syncAllAppsToCalendar } from './core/crossAppSync';
import { hasValidDriveToken, syncWithGoogleDrive, syncWithLocalFolder } from './core/driveSync';
import { MICRO_APPS } from './core/registry';
import { startReminderWatcher, snoozeNotificationAlert, type LiveAlertPayload } from './core/reminderNotifier';
import { ModuleSkeleton } from './shell/ModuleSkeleton';
import { loadTabOrderPreferences, syncTabPrefsFromLocalStorage, TAB_ORDER_EVENT } from './core/tabOrder';
import { defaultPaletteForMode, getThemePreset, isThemePaletteId } from './core/themes';
import type { FontStyleMode, SyncState, TabOrderPreferences, TextSizeMode, ThemeMode, ThemePaletteId, UserProfile } from './core/types';
import { AppShell } from './shell/AppShell';
import { AppLockOverlay } from './shell/AppLockOverlay';
import { AppSettingsModal } from './shell/AppSettingsModal';
import { CommandPalette } from './shell/CommandPalette';
import { ErrorBoundary } from './shell/ErrorBoundary';
import { HubHome } from './shell/HubHome';
import { ProfileModal } from './shell/ProfileModal';
import { SyncModal } from './shell/SyncModal';
import { UpdateModal } from './shell/UpdateModal';
import { DownloadAppsModal } from './shell/DownloadAppsModal';
import { OnboardingWalkthrough } from './shell/OnboardingWalkthrough';
import { OrbitDialogHost } from './shell/ConfirmDialog';
import { OrbisAssistant } from './shell/OrbisAssistant';
import { SwUpdateBanner } from './shell/SwUpdateBanner';
import { startWakeWordListener, loadOrbisVoicePrefs, speakOrbisText, isVoiceOutputSupported } from './core/orbis/voiceEngine';
import { loadOrbisContext } from './core/orbis/store';
import { buildConversationalSummary } from './core/orbis/conversation';

export default function App() {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveId] = useState<string | null>(null);
  const [profilesLoaded, setProfilesLoaded] = useState(false);

  const [activeAppId, setActiveAppId] = useState<string>('hub');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [themePalette, setThemePalette] = useState<ThemePaletteId>('obsidian');
  const [lastLightPalette, setLastLightPalette] = useState<ThemePaletteId>('pine');
  const [fontStyle, setFontStyle] = useState<FontStyleMode>('jakarta');
  const [textSize, setTextSize] = useState<TextSizeMode>('default');
  const [syncState, setSyncState] = useState<SyncState>(navigator.onLine ? 'disconnected' : 'offline');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [downloadsModalOpen, setDownloadsModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<'general' | 'orbis'>('general');
  const [settingsFocusWeather, setSettingsFocusWeather] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [orbisOpen, setOrbisOpen] = useState(false);
  const [orbisThinking, setOrbisThinking] = useState(false);
  const [orbisNeuralActive, setOrbisNeuralActive] = useState(false);
  const [orbisAutoListenNonce, setOrbisAutoListenNonce] = useState(0);
  const [orbisPendingVoiceCmd, setOrbisPendingVoiceCmd] = useState<string | null>(null);
  const [orbisWakeEnabled, setOrbisWakeEnabled] = useState(false);
  const autoBriefSpokenRef = useRef<string | null>(null);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [walkthroughChecked, setWalkthroughChecked] = useState(false);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [appLocked, setAppLocked] = useState<boolean>(() => isAppLockEnabled());
  const [liveReminderBanner, setLiveReminderBanner] = useState<LiveAlertPayload | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [refreshToast, setRefreshToast] = useState<string | null>(null);
  const refreshToastTimer = useRef<number | null>(null);
  const autoSyncTimer = useRef<number | null>(null);

  const showRefreshToast = useCallback((msg: string) => {
    setRefreshToast(msg);
    if (refreshToastTimer.current) window.clearTimeout(refreshToastTimer.current);
    refreshToastTimer.current = window.setTimeout(() => setRefreshToast(null), 2800);
  }, []);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || null;
  useEffect(() => {
    setActiveCurrency(activeProfile?.currency || 'INR');
  }, [activeProfile?.currency]);
  const needsOnboarding = profilesLoaded && profiles.length === 0;

  // Auto-open interactive walkthrough once on first login / first workspace entry
  useEffect(() => {
    if (!profilesLoaded || !activeProfile || needsOnboarding || appLocked || walkthroughChecked) return;
    setWalkthroughChecked(true);
    loadSetting<boolean>('walkthroughCompleted_v1', false)
      .then((seen) => {
        if (!seen) setWalkthroughOpen(true);
      })
      .catch(() => {});
  }, [profilesLoaded, activeProfile, needsOnboarding, appLocked, walkthroughChecked]);

  const handleCompleteWalkthrough = useCallback(() => {
    setWalkthroughOpen(false);
    saveSetting('walkthroughCompleted_v1', true).catch(() => {});
  }, []);

  // Load profiles + UI preferences
  useEffect(() => {
    Promise.all([
      loadProfiles(),
      getActiveProfileId(),
      loadSetting<ThemeMode>('themeMode', 'dark'),
      loadSetting<ThemePaletteId | null>('themePalette', null),
      loadSetting<FontStyleMode>('fontStyle', 'jakarta'),
      loadSetting<TextSizeMode>('textSize', 'default'),
      loadSetting<string>('startupAppId', 'hub'),
      loadTabOrderPreferences(),
    ]).then(([profs, activeId, savedTheme, savedPalette, savedFont, savedSize, savedStartup, tabPrefs]) => {
      setProfiles(profs);
      setActiveId(
        activeId && profs.some((p) => p.id === activeId) ? activeId : profs[0]?.id || null
      );
      setTheme(savedTheme);
      const validPalette = isThemePaletteId(savedPalette)
        ? savedPalette
        : defaultPaletteForMode(savedTheme, 'pine');
      setThemePalette(validPalette);
      if (getThemePreset(validPalette).baseMode === 'light') {
        setLastLightPalette(validPalette);
      }
      setFontStyle(savedFont);
      setTextSize(savedSize);
      const hiddenApps = tabPrefs.hiddenDockApps || [];
      const urlApp =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('app')
          : null;
      const validUrlApp =
        urlApp && MICRO_APPS.some((a) => a.id === urlApp && a.status === 'active') && !hiddenApps.includes(urlApp)
          ? urlApp
          : null;
      if (validUrlApp) {
        setActiveAppId(validUrlApp);
      } else if (savedStartup && (savedStartup === 'hub' || !hiddenApps.includes(savedStartup))) {
        setActiveAppId(savedStartup);
      }
      setProfilesLoaded(true);
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light', 'jarvis');
    root.classList.add(theme);
    root.classList.toggle('privacy-blur', privacyBlur);
    root.setAttribute('data-palette', themePalette);
    root.setAttribute('data-font', fontStyle);
    root.setAttribute('data-text-size', textSize);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', getThemePreset(themePalette).themeColor);
    }
  }, [theme, themePalette, fontStyle, textSize, privacyBlur]);

  // Initialize optional Orbit Cloud (Firebase) real-time E2EE listener + CRDT finance merge + auto-push flush
  useEffect(() => {
    registerMicroAppMerger(FINANCE_APP_ID, (localPayload, remotePayload) =>
      mergeFinanceDatabases(localPayload as FinanceDatabase, remotePayload as FinanceDatabase)
    );
    registerMicroAppMerger(TASKS_APP_ID, (localPayload, remotePayload) =>
      mergeTasksDatabases(localPayload as TasksDatabase, remotePayload as TasksDatabase)
    );
    initCloudAuthListener();
    registerRemoteCloudUpdateHandler(() => {
      Promise.all([
        loadProfiles(),
        getActiveProfileId(),
        loadSetting<ThemeMode>('themeMode', 'dark'),
        loadSetting<ThemePaletteId | null>('themePalette', null),
        loadSetting<FontStyleMode>('fontStyle', 'jakarta'),
        loadSetting<TextSizeMode>('textSize', 'default'),
        loadTabOrderPreferences(),
      ])
        .then(([profs, restoredActiveId, savedTheme, savedPalette, savedFont, savedSize, tabPrefs]) => {
          setProfiles(profs);
          if (restoredActiveId && profs.some((p) => p.id === restoredActiveId)) {
            setActiveId(restoredActiveId);
          } else if (profs.length > 0) {
            setActiveId(profs[0].id);
          }
          setTheme(savedTheme);
          if (isThemePaletteId(savedPalette)) {
            setThemePalette(savedPalette);
            if (getThemePreset(savedPalette).baseMode === 'light') {
              setLastLightPalette(savedPalette);
            }
          } else {
            setThemePalette(defaultPaletteForMode(savedTheme, 'pine'));
          }
          setFontStyle(savedFont);
          setTextSize(savedSize);
          window.dispatchEvent(new CustomEvent(TAB_ORDER_EVENT, { detail: tabPrefs }));
          setSyncVersion((v) => v + 1);
        })
        .catch(() => {
          setSyncVersion((v) => v + 1);
        });
    });
    const unsubMutations = subscribeLocalDataMutations((changedKey) => {
      scheduleCloudPush(900, changedKey);
    });
    const onHideOrUnload = () => {
      if (document.visibilityState === 'hidden') flushPendingCloudPush();
      else if (document.visibilityState === 'visible') {
        void refreshCloudSyncNow({ force: false, minIntervalMs: 3000 }).then((r) => {
          if (r.changed) setSyncVersion((v) => v + 1);
        });
      }
    };
    const onWindowFocus = () => {
      void refreshCloudSyncNow({ force: false, minIntervalMs: 3000 }).then((r) => {
        if (r.changed) setSyncVersion((v) => v + 1);
      });
    };
    const onBackOnline = () => {
      flushPendingCloudPush();
      void refreshCloudSyncNow({ force: true }).then((r) => {
        if (r.changed) setSyncVersion((v) => v + 1);
      });
    };
    const onPageHide = () => flushPendingCloudPush();
    const onPageShow = () => {
      void refreshCloudSyncNow({ force: false, minIntervalMs: 2500 }).then((r) => {
        if (r.changed) setSyncVersion((v) => v + 1);
      });
    };
    const onPrefUpdated = (e: Event) => {
      const key = (e as CustomEvent<{ key?: string }>).detail?.key;
      if (key) void persistLocalPrefForSync(key);
    };
    const onPrefsSynced = () => {
      void syncTabPrefsFromLocalStorage();
    };
    const onTabOrderChanged = (e: Event) => {
      const hidden = (e as CustomEvent<Required<TabOrderPreferences>>).detail?.hiddenDockApps || [];
      setActiveAppId((cur) => (cur !== 'hub' && hidden.includes(cur) ? 'hub' : cur));
    };
    document.addEventListener('visibilitychange', onHideOrUnload);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('online', onBackOnline);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    window.addEventListener('orbit-pref-updated', onPrefUpdated);
    window.addEventListener('orbit-prefs-synced', onPrefsSynced);
    window.addEventListener(TAB_ORDER_EVENT, onTabOrderChanged);
    return () => {
      unsubMutations();
      document.removeEventListener('visibilitychange', onHideOrUnload);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('online', onBackOnline);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      window.removeEventListener('orbit-pref-updated', onPrefUpdated);
      window.removeEventListener('orbit-prefs-synced', onPrefsSynced);
      window.removeEventListener(TAB_ORDER_EVENT, onTabOrderChanged);
    };
  }, []);

  // Lightweight Admin-visible presence heartbeat (verified Cloud users only; every 2 min while visible)
  useEffect(() => {
    const sendPing = (force = false) => {
      if (document.visibilityState !== 'visible') return;
      const st = getCloudSyncStatus();
      if (!st.user || !st.user.emailVerified) return;
      void pingPresence(st.user, activeProfile?.name || '', activeAppId, force);
    };
    sendPing(true);
    const id = window.setInterval(() => sendPing(true), 120_000);
    return () => window.clearInterval(id);
  }, [activeAppId, activeProfile?.name]);

  // Optional App Lock idle auto-lock timer
  useEffect(() => {
    if (appLocked) return;
    let idleTimer: number | null = null;
    const resetIdle = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      const cfg = getAppLockConfig();
      if (!cfg?.enabled || !cfg.idleMinutes || cfg.idleMinutes <= 0) return;
      idleTimer = window.setTimeout(() => {
        setAppLocked(true);
      }, cfg.idleMinutes * 60_000);
    };
    resetIdle();
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }));
    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
    };
  }, [appLocked]);

  // Global keyboard shortcuts: Ctrl+K (Command Palette), Ctrl+Shift+L (Privacy Blur), Alt+O (ORBIS)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setPrivacyBlur((v) => !v);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setOrbisOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Opt-in: speak conversational daily summary once when Orbit Hub opens
  useEffect(() => {
    if (!profilesLoaded || !activeProfile || needsOnboarding || appLocked) return;
    if (autoBriefSpokenRef.current === activeProfile.id) return;
    const prefs = loadOrbisVoicePrefs();
    if (!prefs.speakSummaryOnOpen || !isVoiceOutputSupported()) return;
    autoBriefSpokenRef.current = activeProfile.id;

    let cancelled = false;
    let cleanupGesture: (() => void) | null = null;
    loadOrbisContext(activeProfile.id, activeProfile.name, activeProfile.currency || 'INR')
      .then((loaded) => {
        if (cancelled) return;
        const summary = buildConversationalSummary(loaded, activeProfile.name);
        if (window.orbitDesktop?.isElectron) {
          window.setTimeout(() => {
            if (!cancelled) speakOrbisText(summary);
          }, 900);
        } else {
          // On browsers that gate autoplay audio, speak smoothly on first user interaction
          const fireOnce = () => {
            cleanupGesture?.();
            cleanupGesture = null;
            if (!cancelled) speakOrbisText(summary);
          };
          window.addEventListener('pointerdown', fireOnce, { once: true, passive: true });
          window.addEventListener('keydown', fireOnce, { once: true });
          cleanupGesture = () => {
            window.removeEventListener('pointerdown', fireOnce);
            window.removeEventListener('keydown', fireOnce);
          };
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      cleanupGesture?.();
    };
  }, [profilesLoaded, activeProfile, needsOnboarding, appLocked]);

  // Opt-in hands-free "Hey Orbis" wake-phrase listener (OFF by default)
  useEffect(() => {
    if (!orbisWakeEnabled || appLocked || orbisOpen) return;
    const handle = startWakeWordListener({
      lang: 'en-IN',
      onWake: (cmd) => {
        setOrbisOpen(true);
        if (cmd) setOrbisPendingVoiceCmd(cmd);
        else setOrbisAutoListenNonce((n) => n + 1);
      },
      onError: () => {
        setOrbisWakeEnabled(false);
      },
    });
    return () => {
      handle?.stop();
    };
  }, [orbisWakeEnabled, appLocked, orbisOpen]);

  // Live Desktop Notifications watcher for Calendar Reminders
  useEffect(() => {
    if (!activeProfileId) return;
    return startReminderWatcher(activeProfileId, (alert) => {
      setLiveReminderBanner(alert);
      setTimeout(() => setLiveReminderBanner(null), 12000);
    });
  }, [activeProfileId, syncVersion]);

  const handleSelectPalette = (nextPalette: ThemePaletteId) => {
    const preset = getThemePreset(nextPalette);
    setThemePalette(preset.id);
    setTheme(preset.baseMode);
    if (preset.baseMode === 'light') setLastLightPalette(preset.id);
    setFontStyle(preset.recommendedFont);
    saveSetting('themePalette', preset.id);
    saveSetting('themeMode', preset.baseMode);
    saveSetting('fontStyle', preset.recommendedFont);
  };

  const handleToggleTheme = () => {
    const next: ThemeMode =
      theme === 'dark' ? 'light' : theme === 'light' ? 'jarvis' : 'dark';
    const nextPalette = defaultPaletteForMode(next, lastLightPalette);
    setTheme(next);
    setThemePalette(nextPalette);
    saveSetting('themeMode', next);
    saveSetting('themePalette', nextPalette);
  };

  const handleSetTheme = (next: ThemeMode) => {
    const nextPalette = defaultPaletteForMode(next, lastLightPalette);
    setTheme(next);
    setThemePalette(nextPalette);
    saveSetting('themeMode', next);
    saveSetting('themePalette', nextPalette);
  };

  const handleChangeFontStyle = (next: FontStyleMode) => {
    setFontStyle(next);
    saveSetting('fontStyle', next);
  };

  const handleChangeTextSize = (next: TextSizeMode) => {
    setTextSize(next);
    saveSetting('textSize', next);
  };

  const runSync = useCallback(
    async (interactive: boolean) => {
      if (!activeProfileId) return;
      if (!navigator.onLine) {
        setSyncState('offline');
        return;
      }
      setSyncState('syncing');
      setSyncError(null);
      try {
        const result = await syncWithGoogleDrive(activeProfileId, interactive);
        setSyncState('synced');
        setSyncVersion((v) => v + 1);
        // Save email on profile metadata if discovered from Google OAuth
        if (result.config.userEmail && activeProfile && !activeProfile.email) {
          const updated = await updateProfileMeta({
            ...activeProfile,
            email: result.config.userEmail,
          });
          setProfiles(updated);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Drive sync failed';
        setSyncError(msg);
        setSyncState(interactive ? 'error' : 'disconnected');
      }
    },
    [activeProfileId, activeProfile]
  );

  const runLocalFolderSync = useCallback(
    async (overrideFolderPath?: string) => {
      if (!activeProfileId) return;
      setSyncState('syncing');
      setSyncError(null);
      try {
        await syncWithLocalFolder(activeProfileId, overrideFolderPath);
        setSyncState('synced');
        setSyncVersion((v) => v + 1);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Offline folder sync failed';
        setSyncError(msg);
        setSyncState('error');
      }
    },
    [activeProfileId]
  );

  // Check sync status & auto-sync whenever active profile switches (works 100% offline for Local Folder Sync!)
  useEffect(() => {
    if (!activeProfileId) return;
    setSyncError(null);
    loadSyncConfig(activeProfileId).then(async (cfg) => {
      if (cfg.localFolderPath && window.orbitDesktop?.readSyncFile) {
        await runLocalFolderSync(cfg.localFolderPath);
      } else if (!navigator.onLine) {
        setSyncState('offline');
      } else if (hasValidDriveToken(activeProfileId) && cfg.clientId) {
        runSync(false);
      } else {
        setSyncState('disconnected');
      }
    });
  }, [activeProfileId]);

  useEffect(() => {
    const onOnline = () => {
      void refreshCloudSyncNow({ force: true }).then((r) => {
        if (r.changed) setSyncVersion((v) => v + 1);
      });
      if (activeProfileId && hasValidDriveToken(activeProfileId)) runSync(false);
      else setSyncState('disconnected');
    };
    const onOffline = () => setSyncState('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Automatic Full Portable Backup (Data + App Version-Checked Copy) every time the Electron app closes
    let unsubCloseBackup: (() => void) | undefined;
    if (window.orbitDesktop?.onBeforeCloseBackup && window.orbitDesktop?.runFullBackup) {
      unsubCloseBackup = window.orbitDesktop.onBeforeCloseBackup(async () => {
        try {
          const autoBackup = await loadSetting<boolean>('autoBackupOnClose', true);
          if (autoBackup) {
            let folderPath = await loadSetting<string>('fullBackupFolder', '');
            if (!folderPath && activeProfileId) {
              const cfg = await loadSyncConfig(activeProfileId);
              folderPath = cfg.localFolderPath || '';
            }
            if (folderPath) {
              const ver = (await window.orbitDesktop?.getVersion?.()) || '3.1.0';
              const snapshotJson = await exportCompleteOrbitSnapshot(ver);
              const res = await window.orbitDesktop?.runFullBackup({ folderPath, snapshotJson });
              if (res?.ok) {
                await saveSetting('lastFullBackupAt', new Date().toISOString());
              }
            }
          }
        } catch {
          // Never block window close on backup errors
        } finally {
          window.orbitDesktop?.notifyCloseBackupDone?.();
        }
      });
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubCloseBackup?.();
    };
  }, [activeProfileId, runSync]);

  const handleDataMutated = useCallback(() => {
    if (!activeProfileId) return;
    if (autoSyncTimer.current) window.clearTimeout(autoSyncTimer.current);
    autoSyncTimer.current = window.setTimeout(async () => {
      const cfg = await loadSyncConfig(activeProfileId);
      if (!cfg.autoSync) return;
      if (cfg.localFolderPath && window.orbitDesktop?.writeSyncFile) {
        await runLocalFolderSync(cfg.localFolderPath);
      }
      if (cfg.clientId && hasValidDriveToken(activeProfileId) && navigator.onLine) {
        runSync(false);
      }
      // Keep cross-app Calendar reminders mirrored with Finances, Goals & Planner
      syncAllAppsToCalendar(activeProfileId).catch(() => {});
    }, 1500);
  }, [activeProfileId, runSync, runLocalFolderSync]);

  const handleSelectProfile = async (profileId: string) => {
    await setActiveProfileId(profileId);
    setActiveId(profileId);
    setSyncVersion((v) => v + 1);
  };

  const handleCreateProfile = async (name: string, currency: string, driveFolder: string) => {
    const created = await createProfile(name, currency);
    const cfg = await loadSyncConfig(created.id);
    await saveSyncConfig(created.id, { ...cfg, folderPath: driveFolder });
    const all = await loadProfiles();
    setProfiles(all);
    setActiveId(created.id);
    setSyncState('disconnected');
    setSyncVersion((v) => v + 1);
  };

  const handleDeleteProfile = async (profileId: string) => {
    const remaining = await deleteProfile(profileId);
    setProfiles(remaining);
    setActiveId(remaining[0]?.id || null);
    setSyncVersion((v) => v + 1);
  };

  const handleManualRefreshSync = useCallback(async () => {
    if (manualRefreshing) return;
    setManualRefreshing(true);
    try {
      const cloud = getCloudSyncStatus();
      if (cloud.user && cloud.unlocked) {
        const res = await refreshCloudSyncNow({ force: true });
        if (res.status === 'synced') {
          showRefreshToast(
            res.changed ? 'Synced latest updates from Orbit Cloud!' : 'Already up to date with Orbit Cloud.'
          );
        } else if (res.status === 'offline') {
          showRefreshToast('Offline — refreshed local workspace.');
        } else {
          showRefreshToast('Sync issue — open Cloud Sync to check status.');
        }
      } else if (activeProfileId) {
        const cfg = await loadSyncConfig(activeProfileId);
        if (cfg.localFolderPath && window.orbitDesktop?.readSyncFile) {
          await runLocalFolderSync(cfg.localFolderPath);
          showRefreshToast('Synced from local folder!');
        } else if (cfg.clientId && hasValidDriveToken(activeProfileId) && navigator.onLine) {
          await runSync(false);
          showRefreshToast('Synced with Google Drive!');
        } else if (cloud.user && !cloud.unlocked) {
          showRefreshToast('Unlock Orbit Cloud Sync to pull remote updates.');
        } else {
          showRefreshToast('Refreshed local workspace.');
        }
      }
      setSyncVersion((v) => v + 1);
    } catch {
      showRefreshToast('Refresh failed — check connection.');
    } finally {
      setManualRefreshing(false);
    }
  }, [manualRefreshing, activeProfileId, runLocalFolderSync, runSync, showRefreshToast]);

  const activeApp = MICRO_APPS.find((a) => a.id === activeAppId);
  const ActiveComponent = activeApp?.component;
  const isElectronApp = Boolean(window.orbitDesktop?.isElectron);

  return (
    <>
      {appLocked && <AppLockOverlay onUnlocked={() => setAppLocked(false)} />}
      <AppShell
        activeAppId={activeAppId}
        activeProfile={activeProfile}
        syncState={syncState}
        theme={theme}
        privacyBlur={privacyBlur}
        onToggleTheme={handleToggleTheme}
        onTogglePrivacyBlur={() => setPrivacyBlur((v) => !v)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenSettings={() => {
          setSettingsFocusWeather(false);
          setSettingsSection('general');
          setSettingsModalOpen(true);
        }}
        onOpenAiSettings={() => {
          setSettingsFocusWeather(false);
          setSettingsSection('orbis');
          setSettingsModalOpen(true);
        }}
        onSelectApp={setActiveAppId}
        onOpenSync={() => setSyncModalOpen(true)}
        onRefreshSync={() => void handleManualRefreshSync()}
        refreshing={manualRefreshing}
        onOpenUpdates={() => setUpdateModalOpen(true)}
        onOpenDownloads={() => setDownloadsModalOpen(true)}
        onOpenProfiles={() => setProfileModalOpen(true)}
      >
        {!activeProfile ? (
          <ModuleSkeleton label={profilesLoaded ? 'Create a profile to get started' : 'Loading Orbit Hub'} />
        ) : activeAppId === 'hub' || !ActiveComponent ? (
          <HubHome
            profile={activeProfile}
            themePalette={themePalette}
            syncVersion={syncVersion}
            orbisOpen={orbisOpen}
            orbisThinking={orbisThinking}
            orbisNeuralActive={orbisNeuralActive}
            wakeListening={orbisWakeEnabled && !orbisOpen}
            onSelectApp={setActiveAppId}
            onOpenSync={() => setSyncModalOpen(true)}
            onOpenSearch={() => setCommandPaletteOpen(true)}
            onOpenWeatherSettings={() => {
              setSettingsSection('general');
              setSettingsFocusWeather(true);
              setSettingsModalOpen(true);
            }}
            onOpenOrbis={(opts) => {
              setOrbisOpen(true);
              if (opts?.autoListen) setOrbisAutoListenNonce((n) => n + 1);
              if (opts?.initialPrompt) setOrbisPendingVoiceCmd(opts.initialPrompt);
            }}
          />
        ) : (
          <ErrorBoundary appName={activeApp?.name}>
            <div key={activeAppId} className="flex-1 flex flex-col min-h-0 overflow-hidden orbit-view-enter">
              <Suspense
                fallback={<ModuleSkeleton label={`Loading ${activeApp?.name || 'module'}`} />}
              >
                <ActiveComponent
                  key={activeProfile.id}
                  profile={activeProfile}
                  onDataMutated={handleDataMutated}
                  syncVersion={syncVersion}
                  theme={theme}
                  fontStyle={fontStyle}
                  textSize={textSize}
                  onToggleTheme={handleToggleTheme}
                  onChangeFontStyle={handleChangeFontStyle}
                  onChangeTextSize={handleChangeTextSize}
                  onNavigate={setActiveAppId}
                />
              </Suspense>
            </div>
          </ErrorBoundary>
        )}
      </AppShell>

      <CommandPalette
        isOpen={commandPaletteOpen}
        profileId={activeProfileId}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectApp={setActiveAppId}
      />

      <OrbisAssistant
        isOpen={orbisOpen}
        profile={activeProfile}
        theme={theme}
        syncVersion={syncVersion}
        autoListenNonce={orbisAutoListenNonce}
        pendingVoiceCommand={orbisPendingVoiceCmd}
        onConsumePendingCommand={() => setOrbisPendingVoiceCmd(null)}
        onClose={() => setOrbisOpen(false)}
        onOpenSettings={() => {
          setSettingsFocusWeather(false);
          setSettingsSection('orbis');
          setSettingsModalOpen(true);
        }}
        onDataMutated={() => {
          setSyncVersion((v) => v + 1);
          handleDataMutated();
        }}
        onSelectApp={setActiveAppId}
        onThinkingChange={setOrbisThinking}
        onNeuralActiveChange={setOrbisNeuralActive}
      />

      {liveReminderBanner && (
        <div
          role="alert"
          className="orbit-sheet-in fixed top-14 right-3 sm:right-4 left-3 sm:left-auto z-50 sm:max-w-sm rounded-2xl bg-orbit-card border border-emerald-500/50 shadow-[0_20px_50px_rgba(0,0,0,0.45)] p-3.5 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-emerald-400">Reminder Alert</div>
              <div className="text-xs font-bold text-white mt-0.5 truncate">{liveReminderBanner.title}</div>
              <div className="text-[11px] text-slate-300 mt-0.5">{liveReminderBanner.body}</div>
            </div>
            <button
              type="button"
              onClick={() => setLiveReminderBanner(null)}
              aria-label="Dismiss reminder"
              className="orbit-tap px-2 py-0.5 rounded-lg text-sm text-slate-400 hover:text-white cursor-pointer"
            >
              ×
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                snoozeNotificationAlert(liveReminderBanner, 15);
                setLiveReminderBanner(null);
              }}
              className="orbit-tap px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50 cursor-pointer"
            >
              Snooze 15m
            </button>
            {liveReminderBanner.whatsappUrl && (
              <a
                href={liveReminderBanner.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="orbit-tap px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-bold"
              >
                Send on WhatsApp →
              </a>
            )}
            <button
              type="button"
              onClick={() => setLiveReminderBanner(null)}
              className="orbit-tap ml-auto px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <AppSettingsModal
        isOpen={settingsModalOpen}
        initialSection={settingsSection}
        focusWeather={settingsFocusWeather}
        orbisWakeEnabled={orbisWakeEnabled}
        onToggleOrbisWake={setOrbisWakeEnabled}
        profile={activeProfile}
        theme={theme}
        themePalette={themePalette}
        fontStyle={fontStyle}
        textSize={textSize}
        onClose={() => {
          setSettingsFocusWeather(false);
          setSettingsModalOpen(false);
        }}
        onToggleTheme={handleToggleTheme}
        onSetTheme={handleSetTheme}
        onSelectPalette={handleSelectPalette}
        onChangeFontStyle={handleChangeFontStyle}
        onChangeTextSize={handleChangeTextSize}
        onUpdateProfilePhoto={async (dataUrl) => {
          if (!activeProfile) return;
          const updated = await updateProfileMeta({ ...activeProfile, avatarDataUrl: dataUrl });
          setProfiles(updated);
          handleDataMutated();
        }}
        onStartWalkthrough={() => setWalkthroughOpen(true)}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        isOnboarding={needsOnboarding}
        profiles={profiles}
        activeProfile={activeProfile}
        onClose={() => setProfileModalOpen(false)}
        onSelectProfile={handleSelectProfile}
        onCreateProfile={handleCreateProfile}
        onDeleteProfile={handleDeleteProfile}
        onUpdateProfileRole={async (profileId, role) => {
          // Strict double-gate: ONLY Primary Cloud Admin actively using an Admin profile may edit profile roles
          if (!isPrimaryCloudAdmin(getCloudSyncStatus().user) || !isConfiguredAdminProfile(activeProfile)) {
            return;
          }
          const target = profiles.find((p) => p.id === profileId);
          if (!target) return;
          const updated = await updateProfileMeta({ ...target, role });
          setProfiles(updated);
          handleDataMutated();
        }}
        onOpenSyncForActive={() => setSyncModalOpen(true)}
        onOpenSettings={() => {
          setSettingsSection('general');
          setSettingsModalOpen(true);
        }}
        onStartWalkthrough={() => setWalkthroughOpen(true)}
      />

      <SyncModal
        isOpen={syncModalOpen}
        profile={activeProfile}
        syncState={syncState}
        syncError={syncError}
        onClose={() => setSyncModalOpen(false)}
        onTriggerSync={runSync}
        onTriggerLocalSync={runLocalFolderSync}
        onBackupImported={() => {
          Promise.all([loadProfiles(), getActiveProfileId()])
            .then(([profs, restoredActiveId]) => {
              setProfiles(profs);
              if (restoredActiveId && profs.some((p) => p.id === restoredActiveId)) {
                setActiveId(restoredActiveId);
              } else if (profs.length > 0) {
                setActiveId(profs[0].id);
              }
              setSyncVersion((v) => v + 1);
              scheduleCloudPush(500);
            })
            .catch(() => setSyncVersion((v) => v + 1));
        }}
        onLockNow={() => setAppLocked(true)}
      />

      <UpdateModal isOpen={updateModalOpen} onClose={() => setUpdateModalOpen(false)} />
      <DownloadAppsModal isOpen={downloadsModalOpen} onClose={() => setDownloadsModalOpen(false)} />
      <OnboardingWalkthrough
        isOpen={walkthroughOpen}
        profileName={activeProfile?.name}
        onComplete={handleCompleteWalkthrough}
        onJumpAction={(kind) => {
          if (kind === 'sync') setSyncModalOpen(true);
          else if (kind === 'downloads') {
            if (isElectronApp) setUpdateModalOpen(true);
            else setDownloadsModalOpen(true);
          } else {
            setActiveAppId(kind);
          }
        }}
      />
      {refreshToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 text-xs font-extrabold shadow-xl"
        >
          {refreshToast}
        </div>
      )}
      <OrbitDialogHost />
      <SwUpdateBanner />
    </>
  );
}
