import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  createProfile,
  deleteProfile,
  exportCompleteOrbitSnapshot,
  getActiveProfileId,
  loadProfiles,
  loadSetting,
  loadSyncConfig,
  saveSetting,
  saveSyncConfig,
  setActiveProfileId,
  updateProfileMeta,
} from './core/db';
import { hasValidDriveToken, syncWithGoogleDrive, syncWithLocalFolder } from './core/driveSync';
import { MICRO_APPS } from './core/registry';
import type { FontStyleMode, SyncState, TextSizeMode, ThemeMode, UserProfile } from './core/types';
import { AppShell } from './shell/AppShell';
import { HubHome } from './shell/HubHome';
import { ProfileModal } from './shell/ProfileModal';
import { SyncModal } from './shell/SyncModal';
import { UpdateModal } from './shell/UpdateModal';

export default function App() {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveId] = useState<string | null>(null);
  const [profilesLoaded, setProfilesLoaded] = useState(false);

  const [activeAppId, setActiveAppId] = useState<string>('finance');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [fontStyle, setFontStyle] = useState<FontStyleMode>('jakarta');
  const [textSize, setTextSize] = useState<TextSizeMode>('default');
  const [syncState, setSyncState] = useState<SyncState>(navigator.onLine ? 'disconnected' : 'offline');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);
  const autoSyncTimer = useRef<number | null>(null);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || null;

  // Load profiles + UI preferences
  useEffect(() => {
    Promise.all([
      loadProfiles(),
      getActiveProfileId(),
      loadSetting<ThemeMode>('themeMode', 'dark'),
      loadSetting<FontStyleMode>('fontStyle', 'jakarta'),
      loadSetting<TextSizeMode>('textSize', 'default'),
    ]).then(([profs, activeId, savedTheme, savedFont, savedSize]) => {
      setProfiles(profs);
      setActiveId(
        activeId && profs.some((p) => p.id === activeId) ? activeId : profs[0]?.id || null
      );
      setTheme(savedTheme);
      setFontStyle(savedFont);
      setTextSize(savedSize);
      setProfilesLoaded(true);
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    root.setAttribute('data-font', fontStyle);
    root.setAttribute('data-text-size', textSize);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0D12' : '#F4F6FA');
  }, [theme, fontStyle, textSize]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    saveSetting('themeMode', next);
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

  const activeApp = MICRO_APPS.find((a) => a.id === activeAppId);
  const ActiveComponent = activeApp?.component;
  const needsOnboarding = profilesLoaded && profiles.length === 0;

  return (
    <>
      <AppShell
        activeAppId={activeAppId}
        activeProfile={activeProfile}
        syncState={syncState}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSelectApp={setActiveAppId}
        onOpenSync={() => setSyncModalOpen(true)}
        onOpenUpdates={() => setUpdateModalOpen(true)}
        onOpenProfiles={() => setProfileModalOpen(true)}
      >
        {!activeProfile ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
            {profilesLoaded ? 'Create a profile to get started...' : 'Loading Orbit Hub...'}
          </div>
        ) : activeAppId === 'hub' || !ActiveComponent ? (
          <HubHome
            onSelectApp={setActiveAppId}
            onOpenSync={() => setSyncModalOpen(true)}
          />
        ) : (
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
          />
        )}
      </AppShell>

      <ProfileModal
        isOpen={profileModalOpen}
        isOnboarding={needsOnboarding}
        profiles={profiles}
        activeProfile={activeProfile}
        onClose={() => setProfileModalOpen(false)}
        onSelectProfile={handleSelectProfile}
        onCreateProfile={handleCreateProfile}
        onDeleteProfile={handleDeleteProfile}
        onOpenSyncForActive={() => setSyncModalOpen(true)}
      />

      <SyncModal
        isOpen={syncModalOpen}
        profile={activeProfile}
        syncState={syncState}
        syncError={syncError}
        onClose={() => setSyncModalOpen(false)}
        onTriggerSync={runSync}
        onTriggerLocalSync={runLocalFolderSync}
        onBackupImported={() => setSyncVersion((v) => v + 1)}
      />

      <UpdateModal isOpen={updateModalOpen} onClose={() => setUpdateModalOpen(false)} />
    </>
  );
}
