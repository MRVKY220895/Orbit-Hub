import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, Check, Cloud, UserPlus, FolderOpen, RefreshCw, ShieldCheck, ArrowUpRight, Settings, Compass } from 'lucide-react';
import { orbitConfirm } from './ConfirmDialog';
import {
  getCloudSyncStatus,
  pushEncryptedSnapshotToCloud,
  subscribeCloudSyncStatus,
  type CloudSyncStatus,
} from '../core/firebaseSync';
import {
  ROLE_META,
  getProfileEffectiveRole,
  isPrimaryCloudAdmin,
  resolveOrbitUserRole,
  type OrbitUserRole,
} from '../core/rbac';
import type { UserProfile } from '../core/types';

interface ProfileModalProps {
  isOpen: boolean;
  isOnboarding: boolean;
  profiles: UserProfile[];
  activeProfile: UserProfile | null;
  onClose: () => void;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string, currency: string, driveFolder: string) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onUpdateProfileRole?: (profileId: string, role: 'admin' | 'moderator' | 'member') => Promise<void>;
  onOpenSyncForActive: () => void;
  onOpenSettings?: () => void;
  onStartWalkthrough?: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  isOnboarding,
  profiles,
  activeProfile,
  onClose,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onUpdateProfileRole,
  onOpenSyncForActive,
  onOpenSettings,
  onStartWalkthrough,
}) => {
  const [creating, setCreating] = useState(isOnboarding);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [driveFolder, setDriveFolder] = useState('Orbit Hub');
  const [cloud, setCloud] = useState<CloudSyncStatus>(() => getCloudSyncStatus());
  const [userRole, setUserRole] = useState<OrbitUserRole>('local');
  const [syncingNow, setSyncingNow] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    return subscribeCloudSyncStatus(setCloud);
  }, []);

  useEffect(() => {
    resolveOrbitUserRole(cloud.user, activeProfile)
      .then(setUserRole)
      .catch(() => setUserRole('local'));
  }, [cloud.user?.email, cloud.user?.emailVerified, activeProfile?.id, activeProfile?.role, activeProfile?.name]);

  const canManageProfileRoles = isPrimaryCloudAdmin(cloud.user);

  if (!isOpen && !isOnboarding) return null;

  const handlePushLocalToGlobal = async () => {
    setSyncingNow(true);
    setSyncNotice(null);
    const ok = await pushEncryptedSnapshotToCloud();
    setSyncingNow(false);
    setSyncNotice(
      ok
        ? 'Local profile & all app data synced globally to Orbit Cloud!'
        : 'Could not sync — open Cloud Login & Sync to unlock your passphrase.'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreateProfile(name.trim(), currency, driveFolder.trim() || 'Orbit Hub');
    setName('');
    setDriveFolder('Orbit Hub');
    setCreating(false);
    if (!isOnboarding) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="Orbit" className="w-7 h-7 rounded-lg" />
            <div>
              <h2 className="text-sm font-bold text-white">
                {isOnboarding ? 'Welcome to Orbit Hub' : 'Orbit Profiles'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isOnboarding
                  ? 'Local-first workspace · Optional Zero-Knowledge Cloud Sync & offline backups'
                  : 'Each profile stays isolated with its own role, currency & backup settings'}
              </p>
            </div>
          </div>
          {!isOnboarding && (
            <div className="flex items-center gap-1.5">
              {onStartWalkthrough && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartWalkthrough();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-semibold text-slate-200 transition cursor-pointer"
                  title="Replay App Walkthrough"
                >
                  <Compass className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Tour</span>
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-semibold text-slate-200 transition cursor-pointer"
                  title="App Settings, Appearance, Tab Order & About"
                >
                  <Settings className="w-3.5 h-3.5 text-emerald-400" />
                  <span>App Settings</span>
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Unified Local -> Global Cloud Account Banner */}
          {!isOnboarding && (
            <div className="p-3.5 rounded-2xl bg-orbit-bg border border-emerald-500/25 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex flex-wrap items-center gap-1.5">
                    {cloud.user && cloud.unlocked ? (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Synced Globally to Orbit Cloud</span>
                      </>
                    ) : cloud.user ? (
                      <>
                        <Cloud className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Signed In — Unlock Sync Passphrase</span>
                      </>
                    ) : (
                      <>
                        <Cloud className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>Local Workspace Only (Not Synced Globally)</span>
                      </>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${ROLE_META[userRole].badgeCls}`}
                      title={ROLE_META[userRole].description}
                    >
                      {ROLE_META[userRole].label}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {cloud.user
                      ? `${cloud.user.email}${
                          cloud.lastSyncedAt
                            ? ` · Last synced ${new Date(cloud.lastSyncedAt).toLocaleTimeString()}`
                            : ''
                        }`
                      : 'Sign in once to sync your local profile & data across Web, Windows, and macOS.'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {cloud.user && cloud.unlocked ? (
                    <>
                      <button
                        type="button"
                        disabled={syncingNow || cloud.syncing}
                        onClick={handlePushLocalToGlobal}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-[11px] cursor-pointer transition"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingNow || cloud.syncing ? 'animate-spin' : ''}`} />
                        Sync Local → Cloud
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSyncForActive();
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer transition"
                      >
                        Manage
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSyncForActive();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] cursor-pointer transition"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      {cloud.user ? 'Complete Cloud Sync' : 'Sign In & Sync to Cloud'}
                    </button>
                  )}
                </div>
              </div>
              {syncNotice && (
                <div className="text-[11px] text-emerald-400 font-medium">{syncNotice}</div>
              )}
            </div>
          )}

          {/* Existing Profiles List (when not onboarding) */}
          {!isOnboarding && profiles.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Switch Profile ({profiles.length})
                </span>
                <button
                  type="button"
                  onClick={() => setCreating((v) => !v)}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> {creating ? 'Cancel' : 'New Clean Profile'}
                </button>
              </div>

              <div className="space-y-2">
                {profiles.map((p) => {
                  const isActive = activeProfile?.id === p.id;
                  const initials = p.name
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2);

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (!isActive) {
                          onSelectProfile(p.id);
                          onClose();
                        }
                      }}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition cursor-pointer ${
                        isActive
                          ? 'bg-emerald-500/10 border-emerald-500/40'
                          : 'bg-orbit-bg border-white/8 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
                          style={{ backgroundColor: p.avatarColor }}
                        >
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate flex items-center gap-2">
                            <span>{p.name}</span>
                            {isActive && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {p.email || `Local Workspace · ${p.currency}`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {(() => {
                          const pRole = getProfileEffectiveRole(p, cloud.user);
                          return canManageProfileRoles && onUpdateProfileRole ? (
                            <select
                              value={pRole === 'local' ? 'member' : pRole}
                              onChange={(ev) =>
                                onUpdateProfileRole(p.id, ev.target.value as 'admin' | 'moderator' | 'member')
                              }
                              title="Admin-only: Assign role for this profile"
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase cursor-pointer bg-transparent ${ROLE_META[pRole].badgeCls}`}
                            >
                              <option value="member" className="bg-orbit-card text-white">Member</option>
                              <option value="moderator" className="bg-orbit-card text-white">Moderator</option>
                              <option value="admin" className="bg-orbit-card text-white">Admin</option>
                            </select>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${ROLE_META[pRole].badgeCls}`}
                              title={ROLE_META[pRole].description}
                            >
                              {ROLE_META[pRole].label}
                            </span>
                          );
                        })()}
                        {isActive && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold ${
                              cloud.user && cloud.unlocked
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : 'bg-white/5 text-slate-400 border border-white/10'
                            }`}
                          >
                            <Cloud className="w-3 h-3" />
                            {cloud.user && cloud.unlocked ? 'Global' : 'Local'}
                          </span>
                        )}
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                await orbitConfirm({
                                  title: 'Remove Local Profile',
                                  message: `Remove profile "${p.name}" from this device? (Any data synced to Cloud or Drive remains safe.)`,
                                  confirmLabel: 'Remove',
                                })
                              ) {
                                onDeleteProfile(p.id);
                              }
                            }}
                            title="Delete local profile"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Create Clean Profile Form */}
          {(creating || isOnboarding) && (
            <form
              onSubmit={handleSubmit}
              className="rounded-xl bg-orbit-bg border border-emerald-500/30 p-4 space-y-3.5"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>{isOnboarding ? 'Set Up Your Profile' : 'Create Blank Profile'}</span>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Alex, Priya, Sam..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-sm text-white focus:outline-none"
                  >
                    <option value="INR" className="bg-orbit-card">INR (₹)</option>
                    <option value="USD" className="bg-orbit-card">USD ($)</option>
                    <option value="EUR" className="bg-orbit-card">EUR (€)</option>
                    <option value="GBP" className="bg-orbit-card">GBP (£)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                    <FolderOpen className="w-3 h-3 text-emerald-400" /> Backup Folder (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Orbit Hub"
                    value={driveFolder}
                    onChange={(e) => setDriveFolder(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Starts 100% empty on your device with zero tracking. Afterward, click the Cloud icon to enable encrypted real-time sync (Web, Windows &amp; macOS) or restore an existing backup file (<code className="text-emerald-400">{driveFolder || 'Orbit Hub'}/orbit-hub-database.json</code>).
              </p>

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
              >
                <Check className="w-4 h-4" /> Create Clean Workspace
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
