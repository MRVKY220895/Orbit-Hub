import React, { useState } from 'react';
import { X, Plus, Trash2, Check, Cloud, UserPlus, FolderOpen } from 'lucide-react';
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
  onOpenSyncForActive: () => void;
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
  onOpenSyncForActive,
}) => {
  const [creating, setCreating] = useState(isOnboarding);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [driveFolder, setDriveFolder] = useState('Orbit Hub');

  if (!isOpen && !isOnboarding) return null;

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
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#12151E] border border-white/10 shadow-2xl overflow-hidden">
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
                  ? 'Create a clean personal workspace backed by your own Google Drive'
                  : 'Each profile has its own isolated apps & personal Google Drive path'}
              </p>
            </div>
          </div>
          {!isOnboarding && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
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
                          : 'bg-[#0B0D12] border-white/8 hover:border-white/20'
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
                        {isActive && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenSyncForActive();
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-200 transition"
                          >
                            <Cloud className="w-3.5 h-3.5 text-emerald-400" /> Drive Path
                          </button>
                        )}
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove profile "${p.name}" from this device? (Any data synced to their Google Drive remains safe in Drive.)`
                                )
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
              className="rounded-xl bg-[#0B0D12] border border-emerald-500/30 p-4 space-y-3.5"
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
                  className="w-full px-3 py-2.5 rounded-xl bg-[#12151E] border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#12151E] border border-white/10 text-sm text-white focus:outline-none"
                  >
                    <option value="INR" className="bg-[#12151E]">INR (₹)</option>
                    <option value="USD" className="bg-[#12151E]">USD ($)</option>
                    <option value="EUR" className="bg-[#12151E]">EUR (€)</option>
                    <option value="GBP" className="bg-[#12151E]">GBP (£)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                    <FolderOpen className="w-3 h-3 text-emerald-400" /> Google Drive Folder Path
                  </label>
                  <input
                    type="text"
                    placeholder="Orbit Hub"
                    value={driveFolder}
                    onChange={(e) => setDriveFolder(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Starts 100% empty with zero pre-loaded data. You can connect your personal Google Drive next to sync or restore your existing database from <code className="text-emerald-400">{driveFolder || 'Drive Root'}/orbit-hub-database.json</code>.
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
