import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, Check, Cloud, UserPlus, FolderOpen, RefreshCw, ShieldCheck, ArrowUpRight, Settings, Compass, LogOut, LogIn } from 'lucide-react';
import { orbitConfirm } from './ConfirmDialog';
import {
  getCloudSyncStatus,
  pushEncryptedSnapshotToCloud,
  signOutCloud,
  subscribeCloudSyncStatus,
  type CloudSyncStatus,
} from '../core/firebaseSync';
import {
  ROLE_META,
  getProfileEffectiveRole,
  isConfiguredAdminProfile,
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
  const [lastSignInMethod, setLastSignInMethod] = useState<'cloud' | 'local' | null>(() => {
    try {
      const v = localStorage.getItem('orbitLastSignInMethod');
      return v === 'cloud' || v === 'local' ? v : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (cloud.user) {
      try {
        localStorage.setItem('orbitLastSignInMethod', 'cloud');
      } catch {
        // ignore storage errors
      }
      setLastSignInMethod('cloud');
    }
  }, [cloud.user]);

  useEffect(() => {
    return subscribeCloudSyncStatus(setCloud);
  }, []);

  useEffect(() => {
    resolveOrbitUserRole(cloud.user, activeProfile)
      .then(setUserRole)
      .catch(() => setUserRole('local'));
  }, [cloud.user?.email, cloud.user?.emailVerified, activeProfile?.id, activeProfile?.role, activeProfile?.name]);

  // Strict RBAC gate: ONLY show role selector when signed in as Primary Cloud Admin AND actively using an Admin profile!
  const canManageProfileRoles = isPrimaryCloudAdmin(cloud.user) && isConfiguredAdminProfile(activeProfile);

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 orbit-sheet-fade">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden pb-safe orbit-enter-soft">
        {/* Mobile bottom-sheet grab handle */}
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        {/* Clean Uncluttered Header (2-row on mobile so nothing wraps into 4 lines) */}
        <div className="px-4 sm:px-5 pt-3 sm:pt-4 pb-3 border-b border-white/8 space-y-2.5">
          {isOnboarding && (
            <div className="relative h-24 rounded-xl overflow-hidden border border-white/10 -mt-0.5 mb-2">
              <img
                src={
                  typeof document !== 'undefined' && document.documentElement.classList.contains('light')
                    ? './themes/pine.webp'
                    : './themes/obsidian.webp'
                }
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              <div className="absolute bottom-2.5 left-3 flex items-center gap-2">
                <img src="./icon.svg" alt="Orbit" className="w-7 h-7 rounded-lg shadow-md shrink-0" />
                <span className="text-xs font-semibold text-white/95 tracking-tight">
                  Local-first · Private by default
                </span>
              </div>
            </div>
          )}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {!isOnboarding && <img src="./icon.svg" alt="Orbit" className="w-8 h-8 rounded-xl shrink-0" />}
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-white leading-tight">
                  {isOnboarding ? 'Welcome to Orbit Hub' : 'Orbit Profiles'}
                </h2>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  {isOnboarding
                    ? 'Local-first workspace · Optional encrypted Cloud Sync'
                    : 'Isolated workspaces with separate currency & backups'}
                </p>
              </div>
            </div>
            {!isOnboarding && (
              <button
                type="button"
                aria-label="Close Profiles"
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {!isOnboarding && (onStartWalkthrough || onOpenSettings) && (
            <div className="grid grid-cols-2 gap-2">
              {onStartWalkthrough && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartWalkthrough();
                  }}
                  className="orbit-tap inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 whitespace-nowrap transition cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>App Tour</span>
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="orbit-tap inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 whitespace-nowrap transition cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>App Settings</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Unified Account & Sign In / Sign Out Card */}
          {!isOnboarding && (
            <div className="p-3.5 rounded-2xl bg-orbit-bg border border-emerald-500/25 space-y-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5 min-w-0">
                    {cloud.user && cloud.unlocked ? (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Synced to Orbit Cloud</span>
                      </>
                    ) : cloud.user ? (
                      <>
                        <Cloud className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Signed In · Sync Locked</span>
                      </>
                    ) : (
                      <>
                        <Cloud className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>Local Workspace</span>
                      </>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase shrink-0 ${ROLE_META[userRole].badgeCls}`}
                    title={ROLE_META[userRole].description}
                  >
                    {ROLE_META[userRole].label}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed break-all">
                  {cloud.user
                    ? `${cloud.user.email}${
                        cloud.lastSyncedAt
                          ? ` · Synced ${new Date(cloud.lastSyncedAt).toLocaleTimeString()}`
                          : ''
                      }`
                    : 'Sign in once to sync across Web, Windows & macOS.'}
                </p>
              </div>

              {cloud.user && cloud.unlocked ? (
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={syncingNow || cloud.syncing}
                    onClick={handlePushLocalToGlobal}
                    className="orbit-tap col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingNow || cloud.syncing ? 'animate-spin' : ''}`} />
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSyncForActive();
                    }}
                    className="orbit-tap px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer transition"
                  >
                    Cloud Settings
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOutCloud();
                      setSyncNotice('Signed out of Orbit Cloud. Local data remains safe.');
                    }}
                    className="orbit-tap inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-bold text-rose-300 cursor-pointer transition sm:ml-auto"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              ) : cloud.user ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSyncForActive();
                    }}
                    className="orbit-tap inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer transition"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" /> Unlock Sync
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOutCloud();
                      setSyncNotice('Signed out of Orbit Cloud.');
                    }}
                    className="orbit-tap inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-bold text-rose-300 cursor-pointer transition"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.setItem('orbitLastSignInMethod', 'cloud');
                    } catch {
                      // ignore storage errors
                    }
                    onClose();
                    onOpenSyncForActive();
                  }}
                  className="orbit-tap w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer transition"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In &amp; Sync to Cloud</span>
                  {lastSignInMethod === 'cloud' && (
                    <span className="ml-1 px-1.5 py-0.5 rounded-md bg-slate-950/20 text-[9.5px] font-bold uppercase tracking-wide">
                      Last used
                    </span>
                  )}
                </button>
              )}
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
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl border transition cursor-pointer ${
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
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-white truncate flex items-center gap-2">
                            <span className="truncate">{p.name}</span>
                            {isActive && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {p.email || `Currency · ${p.currency}`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center flex-wrap gap-1.5 sm:shrink-0 pl-12 sm:pl-0" onClick={(e) => e.stopPropagation()}>
                        {(() => {
                          const pRole = getProfileEffectiveRole(p, cloud.user);
                          return canManageProfileRoles && onUpdateProfileRole ? (
                            <select
                              aria-label={`Role for ${p.name}`}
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
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              cloud.user && cloud.unlocked
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : 'bg-white/5 text-slate-400 border border-white/10'
                            }`}
                          >
                            <Cloud className="w-3 h-3" />
                            {cloud.user && cloud.unlocked ? 'Cloud' : 'Offline'}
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
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition ml-auto sm:ml-0"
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
                  className="w-full px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-base sm:text-sm text-white focus:border-emerald-500 focus:outline-none"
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
                className="orbit-tap w-full min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition cursor-pointer"
              >
                <Check className="w-4 h-4" /> Create Clean Workspace
              </button>
            </form>
          )}
          <div className="pt-1 flex items-center justify-center gap-3 text-[11px] text-slate-400">
            <a href="./privacy.html" target="_blank" rel="noreferrer" className="hover:text-white underline underline-offset-2">
              Privacy Policy
            </a>
            <span aria-hidden="true">·</span>
            <span>No ads · No tracking</span>
          </div>
        </div>
      </div>
    </div>
  );
};
