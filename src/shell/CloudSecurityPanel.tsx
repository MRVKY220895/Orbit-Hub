import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Unlock,
  Cloud,
  KeyRound,
  RefreshCw,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Download,
  Upload,
  Wifi,
  WifiOff,
  Mail,
  Settings2,
  Info,
} from 'lucide-react';
import { APP_VERSION } from '../core/version';
import { orbitConfirm } from './ConfirmDialog';
import {
  clearCustomFirebaseConfig,
  getActiveFirebaseConfig,
  getEnvFirebaseConfig,
  saveCustomFirebaseConfig,
  type FirebaseClientConfig,
} from '../core/firebaseConfig';
import {
  generateRecoveryKey,
  getCloudSyncStatus,
  initCloudAuthListener,
  lockCloudSyncKey,
  pullEncryptedSnapshotFromCloud,
  pushEncryptedSnapshotToCloud,
  refreshAuthUser,
  requestPasswordReset,
  resendVerificationEmail,
  resetCloudVault,
  signInWithEmail,
  signInWithGoogleCloud,
  signOutCloud,
  signUpWithEmail,
  subscribeCloudSyncStatus,
  unlockAndStartRealtimeSync,
  type CloudSyncStatus,
} from '../core/firebaseSync';
import {
  disableAppLock,
  enableAppLock,
  getAppLockConfig,
  updateAppLockIdleMinutes,
} from '../core/appLock';
import {
  exportCompleteOrbitSnapshot,
  restoreCompleteOrbitSnapshot,
} from '../core/db';
import {
  decryptVaultPayload,
  encryptVaultPayload,
  type EncryptedVaultBlob,
} from '../core/vaultCrypto';

interface CloudSecurityPanelProps {
  mode: 'orbit-cloud' | 'security';
  onLockNow?: () => void;
  onBackupImported: () => void;
}

export const CloudSecurityPanel: React.FC<CloudSecurityPanelProps> = ({
  mode,
  onLockNow,
  onBackupImported,
}) => {
  const isElectron = Boolean(window.orbitDesktop?.isElectron);
  const [cloud, setCloud] = useState<CloudSyncStatus>(() => getCloudSyncStatus());
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [syncPassphrase, setSyncPassphrase] = useState('');
  const [rememberDevice, setRememberDevice] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Optional custom Firebase config editor (when not set via .env)
  const envConfigured = Boolean(getEnvFirebaseConfig());
  const [showConfigForm, setShowConfigForm] = useState(false);
  const [fbCfg, setFbCfg] = useState<FirebaseClientConfig>(() => {
    return (
      getActiveFirebaseConfig() || {
        apiKey: '',
        authDomain: '',
        projectId: '',
        storageBucket: '',
        messagingSenderId: '',
        appId: '',
      }
    );
  });

  // App Lock state
  const [lockCfg, setLockCfg] = useState(() => getAppLockConfig());
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [idleMins, setIdleMins] = useState<number>(() => getAppLockConfig()?.idleMinutes ?? 0);

  // Encrypted backup (.orbit.enc) state
  const [encBackupPass, setEncBackupPass] = useState('');
  const [encRestorePass, setEncRestorePass] = useState('');
  const encRestoreRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeCloudSyncStatus(setCloud);
    return unsub;
  }, []);

  const handleSaveFirebaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!fbCfg.apiKey.trim() || !fbCfg.projectId.trim() || !fbCfg.appId.trim()) {
      setErr('API Key, Project ID, and App ID are required.');
      return;
    }
    saveCustomFirebaseConfig(fbCfg);
    initCloudAuthListener();
    setCloud(getCloudSyncStatus());
    setShowConfigForm(false);
    setNotice('Firebase project connected! You can now sign in for real-time E2EE sync.');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setNotice(null);
    setBusy(true);
    try {
      if (authMode === 'signup') {
        await signUpWithEmail(email, password);
        setNotice('Account created! Please check your email inbox to verify your address, then click "I Verified My Email".');
      } else {
        await signInWithEmail(email, password);
        setNotice('Signed in! Enter your Zero-Knowledge Sync Passphrase below to start real-time sync.');
      }
      setPassword('');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErr(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithGoogleCloud();
      setNotice('Signed in with Google! Enter your Zero-Knowledge Sync Passphrase below.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Google Sign-In failed');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await unlockAndStartRealtimeSync(syncPassphrase, { rememberDevice });
      setSyncPassphrase('');
      setNotice(
        res.isNewCloudVault
          ? 'Zero-Knowledge Cloud Sync initialized & encrypted snapshot uploaded!'
          : 'Zero-Knowledge Cloud Sync unlocked! Real-time sync is now active across Web & Desktop.'
      );
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to unlock sync');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateKey = () => {
    const k = generateRecoveryKey();
    setRecoveryKey(k);
    setSyncPassphrase(k);
  };

  const handleCopyRecoveryKey = async () => {
    if (!recoveryKey) return;
    await navigator.clipboard.writeText(recoveryKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleEnableAppLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setNotice(null);
    if (newPin.trim().length < 4) {
      setErr('PIN / Passcode must be at least 4 characters.');
      return;
    }
    if (newPin !== confirmPin) {
      setErr('PIN / Passcode entries do not match.');
      return;
    }
    await enableAppLock(newPin, idleMins);
    setLockCfg(getAppLockConfig());
    setNewPin('');
    setConfirmPin('');
    setNotice('App Lock PIN enabled! Orbit Hub will require your PIN on launch.');
  };

  const handleExportEncryptedBackup = async () => {
    setErr(null);
    setNotice(null);
    if (encBackupPass.trim().length < 6) {
      setErr('Please enter a backup passphrase (at least 6 characters).');
      return;
    }
    setBusy(true);
    try {
      const snapshotJson = await exportCompleteOrbitSnapshot(APP_VERSION);
      const blob = await encryptVaultPayload({ snapshotJson }, encBackupPass.trim());
      const out = new Blob([JSON.stringify({ orbitEncryptedBackup: true, version: 1, blob }, null, 2)], {
        type: 'application/octet-stream',
      });
      const url = URL.createObjectURL(out);
      const a = document.createElement('a');
      a.href = url;
      a.download = `orbit-hub-encrypted-${new Date().toISOString().slice(0, 10)}.orbit.enc`;
      a.click();
      URL.revokeObjectURL(url);
      setEncBackupPass('');
      setNotice('Encrypted backup (.orbit.enc) downloaded! AES-256-GCM + PBKDF2 (310,000 iterations).');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Encrypted export failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreEncryptedBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    setNotice(null);
    if (!encRestorePass.trim()) {
      setErr('Enter the backup passphrase first, then choose the .orbit.enc file.');
      e.target.value = '';
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { orbitEncryptedBackup?: boolean; blob?: EncryptedVaultBlob };
      if (!parsed?.orbitEncryptedBackup || !parsed.blob) {
        throw new Error('Selected file is not a valid .orbit.enc encrypted backup.');
      }
      const decrypted = await decryptVaultPayload<{ snapshotJson: string }>(parsed.blob, encRestorePass.trim());
      await restoreCompleteOrbitSnapshot(decrypted.snapshotJson);
      setEncRestorePass('');
      setNotice('Encrypted backup decrypted and restored! Reloading workspace...');
      onBackupImported();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Decryption failed — wrong passphrase or invalid file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  if (mode === 'security') {
    return (
      <div className="space-y-4">
        {err && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{err}</span>
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Compact Security Header + Info (i) Toggle */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            Security &amp; App Lock
          </div>
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            title="Show security architecture details"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
              showInfo
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            Info
          </button>
        </div>

        {showInfo && (
          <div className="p-3.5 rounded-2xl bg-orbit-bg border border-emerald-500/25">
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="px-2.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300">
                <span className="text-emerald-400 font-semibold inline-flex items-center gap-1"><Check className="w-3 h-3 shrink-0" /> Zero-Knowledge E2EE</span>
                <p className="text-[10px] text-slate-500">AES-256-GCM + PBKDF2 310k</p>
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300">
                <span className="text-emerald-400 font-semibold inline-flex items-center gap-1"><Check className="w-3 h-3 shrink-0" /> DOMPurify XSS Guard</span>
                <p className="text-[10px] text-slate-500">Sanitizes rich notes &amp; CSP</p>
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300">
                <span className="text-emerald-400 font-semibold inline-flex items-center gap-1"><Check className="w-3 h-3 shrink-0" /> OS Sandbox &amp; Isolation</span>
                <p className="text-[10px] text-slate-500">Context isolation + path guard</p>
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300">
                <span className="text-emerald-400 font-semibold inline-flex items-center gap-1"><Check className="w-3 h-3 shrink-0" /> Local-First Storage</span>
                <p className="text-[10px] text-slate-500">Works 100% offline, zero tracking</p>
              </div>
            </div>
          </div>
        )}

        {/* App Lock PIN / Passcode */}
        <div className="p-4 rounded-2xl bg-orbit-bg border border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                App Lock PIN / Passcode
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Require a PIN when opening Orbit Hub on this device. Stored as a salted PBKDF2 hash.
              </p>
            </div>
            {lockCfg?.enabled && onLockNow && (
              <button
                type="button"
                onClick={onLockNow}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 cursor-pointer"
              >
                Lock Now
              </button>
            )}
          </div>

          {lockCfg?.enabled ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                <span className="text-xs text-emerald-300 font-semibold">App Lock is Active</span>
                <div className="flex items-center gap-2">
                  <select
                    value={idleMins}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setIdleMins(v);
                      updateAppLockIdleMinutes(v);
                      setLockCfg(getAppLockConfig());
                    }}
                    className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-slate-700 text-[11px] text-slate-200"
                  >
                    <option value={0}>Lock on launch / manual only</option>
                    <option value={5}>Auto-lock after 5m idle</option>
                    <option value={15}>Auto-lock after 15m idle</option>
                    <option value={30}>Auto-lock after 30m idle</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      disableAppLock();
                      setLockCfg(null);
                      setNotice('App Lock disabled.');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-semibold hover:bg-rose-500/25 cursor-pointer"
                  >
                    Disable
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEnableAppLock} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="New PIN / Passcode (4+ chars)"
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500"
                />
                <input
                  type="password"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Confirm PIN / Passcode"
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <select
                  value={idleMins}
                  onChange={(e) => setIdleMins(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-300"
                >
                  <option value={0}>Lock on launch / manual only</option>
                  <option value={5}>Auto-lock after 5m idle</option>
                  <option value={15}>Auto-lock after 15m idle</option>
                  <option value={30}>Auto-lock after 30m idle</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  Enable App Lock
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Encrypted Backup (.orbit.enc) */}
        <div className="p-4 rounded-2xl bg-orbit-bg border border-slate-800 space-y-3">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-400" />
              Encrypted Backup (.orbit.enc)
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Export or restore your entire Orbit Hub database encrypted with AES-256-GCM. Safe to store on USB, email, or any cloud drive.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <input
                type="password"
                value={encBackupPass}
                onChange={(e) => setEncBackupPass(e.target.value)}
                placeholder="Passphrase to encrypt (6+ chars)"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleExportEncryptedBackup}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Encrypted (.orbit.enc)
              </button>
            </div>
            <div className="space-y-1.5">
              <input
                type="password"
                value={encRestorePass}
                onChange={(e) => setEncRestorePass(e.target.value)}
                placeholder="Passphrase to decrypt"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => encRestoreRef.current?.click()}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore Encrypted (.orbit.enc)
              </button>
              <input
                ref={encRestoreRef}
                type="file"
                accept=".enc,.json"
                onChange={handleRestoreEncryptedBackup}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===== ORBIT CLOUD (REAL-TIME ZERO-KNOWLEDGE FIREBASE SYNC) =====
  return (
    <div className="space-y-4">
      {err && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}
      {cloud.lastError && !err && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{cloud.lastError}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Mode Banner */}
      <div className="p-4 rounded-2xl bg-orbit-bg border border-slate-800 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {cloud.liveConnected && cloud.unlocked ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <Wifi className="w-3 h-3" /> Cloud Sync Live
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                <WifiOff className="w-3 h-3" /> Local Mode
              </span>
            )}
          </div>
          {showInfo && (
            <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
              Real-time sync across Web, Windows &amp; macOS. Every byte is encrypted on your device with AES-256-GCM + PBKDF2 (310k iterations) using your Sync Passphrase before upload. Your passphrase never leaves your device.
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {cloud.user && (
            <button
              type="button"
              onClick={() => signOutCloud()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-[11px] font-bold text-rose-300 cursor-pointer transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className={`p-2 rounded-xl border cursor-pointer transition ${
              showInfo
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="How Zero-Knowledge Cloud Sync works"
          >
            <Info className="w-4 h-4" />
          </button>
          {!envConfigured && (
            <button
              type="button"
              onClick={() => setShowConfigForm((s) => !s)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Configure Firebase Project"
            >
              <Settings2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Firebase Project Config Form (when not baked into .env) */}
      {(!cloud.configured || showConfigForm) && (
        <form onSubmit={handleSaveFirebaseConfig} className="p-4 rounded-2xl bg-orbit-bg border border-indigo-500/30 space-y-2.5">
          <div className="text-xs font-bold text-indigo-300 flex items-center gap-2">
            <Cloud className="w-4 h-4" />
            Connect Your Firebase Project (Optional)
          </div>
          <p className="text-[11px] text-slate-400">
            Leave blank to stay 100% local/offline. To enable real-time Web ↔ Desktop sync, paste your Firebase Web App config (or set <code className="text-slate-200">VITE_FIREBASE_*</code> in <code className="text-slate-200">.env</code>).
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={fbCfg.apiKey}
              onChange={(e) => setFbCfg({ ...fbCfg, apiKey: e.target.value })}
              placeholder="apiKey"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <input
              value={fbCfg.projectId}
              onChange={(e) => setFbCfg({ ...fbCfg, projectId: e.target.value })}
              placeholder="projectId"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <input
              value={fbCfg.appId}
              onChange={(e) => setFbCfg({ ...fbCfg, appId: e.target.value })}
              placeholder="appId"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <input
              value={fbCfg.authDomain}
              onChange={(e) => setFbCfg({ ...fbCfg, authDomain: e.target.value })}
              placeholder="authDomain (auto if blank)"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <input
              value={fbCfg.storageBucket}
              onChange={(e) => setFbCfg({ ...fbCfg, storageBucket: e.target.value })}
              placeholder="storageBucket (auto if blank)"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <input
              value={fbCfg.messagingSenderId}
              onChange={(e) => setFbCfg({ ...fbCfg, messagingSenderId: e.target.value })}
              placeholder="messagingSenderId (optional)"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            {!envConfigured && cloud.configured && (
              <button
                type="button"
                onClick={() => {
                  clearCustomFirebaseConfig();
                  setCloud(getCloudSyncStatus());
                  setNotice('Disconnected custom Firebase project. Back to 100% Local Mode.');
                }}
                className="text-[11px] text-rose-400 hover:underline cursor-pointer"
              >
                Remove Config
              </button>
            )}
            <button
              type="submit"
              className="ml-auto px-4 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
            >
              Save Firebase Config
            </button>
          </div>
        </form>
      )}

      {/* Step 1: Sign In / Sign Up */}
      {cloud.configured && !cloud.user && (
        <div className="p-4 rounded-2xl bg-orbit-bg border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">
              {authMode === 'signin' ? 'Sign In to Orbit Cloud' : 'Create Private Orbit Cloud Account'}
            </span>
            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
              className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
            >
              {authMode === 'signin' ? 'Need an account? Sign Up' : 'Already have an account? Sign In'}
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-2.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Account password (6+ chars)"
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {busy ? 'Please wait...' : authMode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
              {!isElectron && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-white font-semibold cursor-pointer"
                >
                  Google Sign-In
                </button>
              )}
            </div>
            {authMode === 'signin' && email.includes('@') && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await requestPasswordReset(email);
                    setNotice('Password reset email sent!');
                  } catch (e2) {
                    setErr(e2 instanceof Error ? e2.message : 'Failed to send reset email');
                  }
                }}
                className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Forgot password? Send reset email
              </button>
            )}
          </form>
        </div>
      )}

      {/* Step 2: Email Verification Check */}
      {cloud.configured && cloud.user && !cloud.user.emailVerified && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
            <Mail className="w-4 h-4 shrink-0" />
            <span>Verify Your Email ({cloud.user.email})</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Check your Gmail <strong>Spam / Promotions</strong> folder for an email from{' '}
            <code className="font-mono text-[10px]">noreply@orbit-hub-66a1c.firebaseapp.com</code>, or click{' '}
            <strong>Verify Instantly with Google</strong> below (no email wait needed!).
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {!window.orbitDesktop?.isElectron && (
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Verify Instantly with Google
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                const ok = await refreshAuthUser();
                if (ok) setNotice('Email verified! Enter your Sync Passphrase below.');
                else setErr('Still unverified — check Gmail Spam/Promotions or click "Verify Instantly with Google".');
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              I Verified My Email
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail();
                setNotice('Verification email resent! Check Gmail Spam / All Mail.');
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={() => signOutCloud()}
              className="ml-auto text-xs text-rose-400 hover:underline cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Zero-Knowledge Sync Passphrase Unlock */}
      {cloud.configured && cloud.user && cloud.user.emailVerified && !cloud.unlocked && (
        <form onSubmit={handleUnlockSync} className="p-4 rounded-2xl bg-orbit-bg border border-emerald-500/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
              Sync Passphrase
            </div>
            <span className="text-[11px] text-slate-400 break-all">{cloud.user.email}</span>
          </div>
          {showInfo && (
            <p className="text-[11px] text-slate-400">
              Encrypts your Finance, Insurance, Vault &amp; Task data in RAM before upload. Use the same passphrase on Desktop &amp; Web.
            </p>
          )}

          <input
            type="password"
            required
            minLength={8}
            value={syncPassphrase}
            onChange={(e) => setSyncPassphrase(e.target.value)}
            placeholder="Enter Sync Passphrase (8+ chars) or Recovery Key"
            className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 font-mono"
          />

          <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-300 select-none">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(e) => setRememberDevice(e.target.checked)}
              className="mt-0.5 accent-emerald-500 rounded shrink-0"
            />
            <span className="leading-snug">
              Keep unlocked on this device{' '}
              <span className="text-slate-400">
                (recommended for your phone &amp; personal PC — encrypted in browser keystore, cleared on Lock or Sign Out)
              </span>
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateKey}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 font-semibold cursor-pointer"
            >
              Generate Strong Recovery Key
            </button>
            {recoveryKey && (
              <button
                type="button"
                onClick={handleCopyRecoveryKey}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-[11px] text-indigo-300 font-mono cursor-pointer"
              >
                {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {recoveryKey}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => signOutCloud()}
                className="text-xs text-rose-400 hover:underline cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (
                    !(await orbitConfirm({
                      title: 'Reset Cloud Vault?',
                      message:
                        'This deletes the old encrypted cloud snapshots & key canary so you can set a brand-new Sync Passphrase and re-upload your current local data. Your local data on this device is NOT deleted.',
                      confirmLabel: 'Reset Vault',
                      tone: 'danger',
                    }))
                  ) {
                    return;
                  }
                  setBusy(true);
                  setErr(null);
                  try {
                    await resetCloudVault();
                    setSyncPassphrase('');
                    setNotice('Cloud Vault reset! Enter a new Sync Passphrase above to encrypt & upload your local data.');
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : 'Failed to reset Cloud Vault.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="text-xs text-amber-400 hover:underline cursor-pointer"
              >
                Forgot Passphrase? Reset Cloud Vault
              </button>
            </div>
            <button
              type="submit"
              disabled={busy || syncPassphrase.trim().length < 8}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              {busy ? 'Unlocking & Syncing...' : 'Unlock & Start Real-Time Sync'}
            </button>
          </div>
        </form>
      )}

      {/* Step 4: Live Connected Controls */}
      {cloud.configured && cloud.user && cloud.unlocked && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5 break-all">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Signed in as {cloud.user.email}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {cloud.lastSyncedAt
                  ? `Last encrypted sync: ${new Date(cloud.lastSyncedAt).toLocaleTimeString()}`
                  : 'Real-time listener active'}
              </p>
              <p className="text-[10px] font-mono-num text-slate-400/90 mt-1">
                {cloud.liveConnected ? '● Live' : '○ Reconnecting'} · {cloud.transport} · {cloud.remoteDocCount} docs · dev {cloud.deviceId.slice(0, 6)}
                {cloud.lastPullSummary ? ` · ${cloud.lastPullSummary}` : ''}
              </p>
              {cloud.lastError && (
                <p className="text-[10.5px] text-rose-300 mt-1 font-medium">
                  Last error: {cloud.lastError}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={cloud.syncing}
                onClick={async () => {
                  const ok = await pushEncryptedSnapshotToCloud();
                  setNotice(ok ? 'Pushed this device’s local data to Orbit Cloud!' : 'Push failed — check connection.');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                title="Upload this device's data to Orbit Cloud"
              >
                <Upload className="w-3.5 h-3.5" />
                Push to Cloud
              </button>
              <button
                type="button"
                disabled={cloud.syncing}
                onClick={async () => {
                  const ok = await pullEncryptedSnapshotFromCloud(true);
                  setNotice(ok ? 'Pulled latest Orbit Cloud data onto this device!' : 'No newer cloud snapshot found.');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
                title="Download latest encrypted data from Orbit Cloud to this device"
              >
                <Download className="w-3.5 h-3.5" />
                Pull from Cloud
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1 border-t border-emerald-500/20">
            <button
              type="button"
              onClick={() => {
                lockCloudSyncKey();
                setNotice('Sync key wiped from RAM. Local data remains safe.');
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" /> Lock Sync Key
            </button>
            <button
              type="button"
              onClick={() => signOutCloud()}
              className="ml-auto px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 hover:bg-rose-500/25 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
