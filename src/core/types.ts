import type { ComponentType } from 'react';

export type SyncState = 'disconnected' | 'idle' | 'syncing' | 'synced' | 'error' | 'offline';
export type ThemeMode = 'dark' | 'light' | 'jarvis';
export type ThemePaletteId =
  | 'pine'
  | 'teal'
  | 'espresso'
  | 'olive'
  | 'indigo'
  | 'navy'
  | 'stone'
  | 'nordic'
  | 'obsidian'
  | 'jarvis';
export type FontStyleMode =
  | 'jakarta'
  | 'inter'
  | 'outfit'
  | 'dm-sans'
  | 'manrope'
  | 'space'
  | 'editorial'
  | 'mono';
export type TextSizeMode = 'compact' | 'default' | 'large';
export type AccentThemeMode = 'emerald' | 'indigo' | 'cyan' | 'amber' | 'rose';
export type ReminderToneId = 'chime' | 'bell' | 'pulse' | 'alarm' | 'harp' | 'custom';

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  /** Per-profile RBAC role — newly created profiles always default to 'member' unless granted by Admin */
  role?: 'admin' | 'moderator' | 'member';
  avatarColor: string;
  /** Optional profile photo data URL */
  avatarDataUrl?: string;
  currency: string;
  createdAt: string;
}

export interface UpdateStatusPayload {
  state:
    | 'idle'
    | 'checking'
    | 'available'
    | 'up-to-date'
    | 'downloading'
    | 'downloaded'
    | 'cancelled'
    | 'error';
  version?: string;
  remoteVersion?: string;
  commitsBehind?: number;
  latestCommitMessage?: string;
  repoPath?: string;
  platform?: string;
  percent?: number;
  message?: string;
  logLine?: string;
  releaseNotes?: string;
  installerPath?: string;
}

export interface TabOrderPreferences {
  dockApps?: string[];
  financeTabs?: string[];
  tasksTabs?: string[];
  hiddenDockApps?: string[];
  hiddenFinanceTabs?: string[];
  hiddenTasksTabs?: string[];
}

export interface DriveSyncConfig {
  clientId: string;
  autoSync: boolean;
  /** Personal Google Drive API folder path e.g. "Orbit Hub" or "My Apps/Orbit" (empty = Drive root) */
  folderPath: string;
  fileName: string;
  folderId?: string;
  fileId?: string;
  lastSyncedAt?: string;
  userEmail?: string;
  /** Offline Local / Google Drive for Desktop / OneDrive / Syncthing folder path on disk */
  localFolderPath?: string;
  localLastSyncedAt?: string;
}

export interface MicroAppProps {
  profile: UserProfile;
  onDataMutated: () => void;
  syncVersion: number;
  theme: ThemeMode;
  fontStyle: FontStyleMode;
  textSize: TextSizeMode;
  onToggleTheme: () => void;
  onChangeFontStyle: (mode: FontStyleMode) => void;
  onChangeTextSize: (size: TextSizeMode) => void;
  onNavigate?: (appId: string) => void;
}

export interface MicroAppDefinition {
  id: string;
  name: string;
  tagline: string;
  description: string;
  iconName:
    | 'wallet'
    | 'check-square'
    | 'flame'
    | 'file-text'
    | 'heart-pulse'
    | 'sparkles'
    | 'compass'
    | 'gamepad'
    | 'dumbbell'
    | 'message-square';
  accent: string;
  status: 'active' | 'coming-soon';
  version: string;
  component?: ComponentType<MicroAppProps>;
}

declare global {
  interface Window {
    orbitDesktop?: {
      isElectron: boolean;
      platform: string;
      minimize: () => void;
      maximize: () => void;
      close: () => void;
      isMaximized: () => Promise<boolean>;
      getVersion: () => Promise<string>;
      googleOAuth: (clientId: string, scope: string) => Promise<{ accessToken: string; expiresIn: number }>;
      checkForUpdates: (feedUrl?: string) => Promise<UpdateStatusPayload>;
      checkGitUpdates?: (opts: { repoUrl?: string; branch?: string; repoPath?: string }) => Promise<UpdateStatusPayload>;
      pullAndReinstallGit?: (opts: { repoUrl?: string; branch?: string; repoPath?: string; reinstall?: boolean }) => Promise<UpdateStatusPayload>;
      cancelGitUpdate?: () => Promise<{ ok: boolean }>;
      pickGitRepoFolder?: (defaultPath?: string) => Promise<{ canceled: boolean; folderPath?: string }>;
      downloadUpdate: () => Promise<boolean>;
      installUpdate: () => void;
      installLocalUpdate: () => Promise<{ canceled: boolean; path?: string }>;
      pickSyncFolder: (defaultPath?: string) => Promise<{ canceled: boolean; folderPath?: string }>;
      detectCloudFolders: () => Promise<Array<{ label: string; path: string }>>;
      readSyncFile: (
        folderPath: string,
        fileName: string
      ) => Promise<{ exists: boolean; fullPath?: string; content?: string; mtimeMs?: number; error?: string }>;
      writeSyncFile: (
        folderPath: string,
        fileName: string,
        content: string
      ) => Promise<{ ok: boolean; fullPath?: string; error?: string }>;
      openSyncFolder: (folderPath: string) => Promise<boolean>;
      runFullBackup: (payload: {
        folderPath: string;
        snapshotJson: string;
      }) => Promise<{
        ok: boolean;
        dataPath?: string;
        appCopied?: boolean;
        appSkippedSameVersion?: boolean;
        appBackupMode?: string;
        version?: string;
        error?: string;
      }>;
      readFullBackup: (
        folderPath: string
      ) => Promise<{ exists: boolean; content?: string; fullPath?: string; error?: string }>;
      exportHtmlToPdf?: (
        html: string,
        defaultFileName: string
      ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      wigglerStart?: (opts: {
        intervalSec: number;
        nudgeMouse: boolean;
        durationMin: number;
      }) => Promise<{ active: boolean; nudges: number }>;
      wigglerStop?: () => Promise<{ active: boolean; nudges: number }>;
      wigglerStatus?: () => Promise<{ active: boolean; nudges: number }>;
      onBeforeCloseBackup: (cb: () => void) => () => void;
      notifyCloseBackupDone: () => void;
      onUpdateStatus: (cb: (payload: UpdateStatusPayload) => void) => () => void;
    };
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; expires_in?: number; error?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
          };
        };
      };
    };
  }
}
