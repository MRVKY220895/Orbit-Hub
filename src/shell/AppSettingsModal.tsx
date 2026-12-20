import React, { useEffect, useState } from 'react';
import { X, Camera, Sun, Moon, Type, Volume2, Upload, Trash2, Home, ArrowUp, ArrowDown, RotateCcw, Layers, Info, Coffee, ExternalLink, ShieldCheck, Sparkles, Cpu } from 'lucide-react';
import { OrbisSettingsTab } from './OrbisSettingsTab';
import { APP_VERSION } from '../core/version';
import { loadSetting, saveSetting } from '../core/db';
import { playReminderTone, REMINDER_TONES } from '../core/reminderNotifier';
import {
  DEFAULT_DOCK_ORDER,
  DEFAULT_FINANCE_TAB_ORDER,
  DEFAULT_TASKS_TAB_ORDER,
  DOCK_LABELS,
  FINANCE_TAB_LABELS,
  TASKS_TAB_LABELS,
  loadTabOrderPreferences,
  saveTabOrderPreferences,
} from '../core/tabOrder';
import type {
  FontStyleMode,
  ReminderToneId,
  TabOrderPreferences,
  TextSizeMode,
  ThemeMode,
  UserProfile,
} from '../core/types';

interface AppSettingsModalProps {
  isOpen: boolean;
  profile: UserProfile | null;
  theme: ThemeMode;
  fontStyle: FontStyleMode;
  textSize: TextSizeMode;
  onClose: () => void;
  onToggleTheme: () => void;
  onSetTheme?: (mode: ThemeMode) => void;
  onChangeFontStyle: (mode: FontStyleMode) => void;
  onChangeTextSize: (size: TextSizeMode) => void;
  onUpdateProfilePhoto: (dataUrl: string | undefined) => Promise<void>;
  onStartWalkthrough?: () => void;
  initialSection?: 'general' | 'orbis';
  orbisWakeEnabled?: boolean;
  onToggleOrbisWake?: (next: boolean) => void;
}

function resizeAvatar(file: File, maxDim = 220): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas error'));
        ctx.drawImage(img, sx, sy, size, size, 0, 0, maxDim, maxDim);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AppSettingsModal: React.FC<AppSettingsModalProps> = ({
  isOpen,
  profile,
  theme,
  fontStyle,
  textSize,
  onClose,
  onToggleTheme,
  onSetTheme,
  onChangeFontStyle,
  onChangeTextSize,
  onUpdateProfilePhoto,
  onStartWalkthrough,
  initialSection = 'general',
  orbisWakeEnabled = false,
  onToggleOrbisWake,
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'orbis'>(initialSection);
  const [defaultTone, setDefaultTone] = useState<ReminderToneId>('chime');
  const [customToneName, setCustomToneName] = useState('');
  const [customToneUrl, setCustomToneUrl] = useState('');
  const [startupPage, setStartupPage] = useState('hub');
  const [tabOrder, setTabOrder] = useState<Required<TabOrderPreferences>>({
    dockApps: DEFAULT_DOCK_ORDER,
    financeTabs: DEFAULT_FINANCE_TAB_ORDER,
    tasksTabs: DEFAULT_TASKS_TAB_ORDER,
  });
  const [orderSection, setOrderSection] = useState<'dockApps' | 'financeTabs' | 'tasksTabs'>('financeTabs');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialSection);
    Promise.all([
      loadSetting<ReminderToneId>('reminderTone', 'chime'),
      loadSetting<string>('customReminderToneName', ''),
      loadSetting<string>('customReminderToneDataUrl', ''),
      loadSetting<string>('startupAppId', 'hub'),
      loadTabOrderPreferences(),
    ]).then(([t, cn, cu, sp, ord]) => {
      setDefaultTone(t);
      setCustomToneName(cn);
      setCustomToneUrl(cu);
      setStartupPage(sp);
      setTabOrder(ord);
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeAvatar(file, 220);
      await onUpdateProfilePhoto(dataUrl);
    } catch {
      // ignore
    }
  };

  const handleToneChange = async (next: ReminderToneId) => {
    setDefaultTone(next);
    await saveSetting('reminderTone', next);
    playReminderTone(next, customToneUrl || undefined);
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const url = String(reader.result);
      setCustomToneUrl(url);
      setCustomToneName(file.name);
      setDefaultTone('custom');
      await saveSetting('customReminderToneDataUrl', url);
      await saveSetting('customReminderToneName', file.name);
      await saveSetting('reminderTone', 'custom');
      playReminderTone('custom', url);
    };
    reader.readAsDataURL(file);
  };

  const handleStartupChange = async (next: string) => {
    setStartupPage(next);
    await saveSetting('startupAppId', next);
  };

  const handleMoveTab = async (
    group: 'dockApps' | 'financeTabs' | 'tasksTabs',
    index: number,
    delta: -1 | 1
  ) => {
    const list = [...tabOrder[group]];
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    [list[index], list[targetIdx]] = [list[targetIdx], list[index]];
    const next = { ...tabOrder, [group]: list };
    setTabOrder(next);
    await saveTabOrderPreferences(next);
  };

  const handleResetTabOrder = async () => {
    const fresh: Required<TabOrderPreferences> = {
      dockApps: [...DEFAULT_DOCK_ORDER],
      financeTabs: [...DEFAULT_FINANCE_TAB_ORDER],
      tasksTabs: [...DEFAULT_TASKS_TAB_ORDER],
    };
    setTabOrder(fresh);
    await saveTabOrderPreferences(fresh);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl overflow-hidden max-h-[90dvh] sm:max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-white">App Settings</h2>
            <p className="text-[11px] text-slate-400">Applies globally across Orbit Hub</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Settings" className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 2-tab switch: General | ORBIS AI */}
        <div className="px-5 pt-3 pb-1 border-b border-white/6 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`pb-2 px-1 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'general'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            General
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orbis')}
            className={`pb-2 px-1 text-xs font-bold border-b-2 transition inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'orbis'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            ORBIS AI
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {activeTab === 'orbis' ? (
            <OrbisSettingsTab
              profile={profile}
              wakeEnabled={orbisWakeEnabled}
              onToggleWake={(next) => onToggleOrbisWake?.(next)}
            />
          ) : (
            <>
          {/* Profile Photo */}
          {profile && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Profile Photo ({profile.name})
              </div>
              <div className="flex items-center gap-4 p-3 rounded-xl bg-orbit-bg border border-white/8">
                {profile.avatarDataUrl ? (
                  <img
                    src={profile.avatarDataUrl}
                    alt={profile.name}
                    className="w-14 h-14 rounded-full object-cover border-2 border-emerald-500/50 shrink-0"
                  />
                ) : (
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center text-base font-extrabold text-slate-950 shrink-0"
                    style={{ backgroundColor: profile.avatarColor }}
                  >
                    {profile.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" /> Upload Photo
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  {profile.avatarDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateProfilePhoto(undefined)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-xs text-slate-300 hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Theme (Dark / Light / JARVIS HUD) */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Theme</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => (onSetTheme ? onSetTheme('dark') : theme !== 'dark' && onToggleTheme())}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-orbit-bg border-white/8 text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Dark
              </button>
              <button
                type="button"
                onClick={() => (onSetTheme ? onSetTheme('light') : theme !== 'light' && onToggleTheme())}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  theme === 'light'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-orbit-bg border-white/8 text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Light
              </button>
              <button
                type="button"
                onClick={() => (onSetTheme ? onSetTheme('jarvis') : theme !== 'jarvis' && onToggleTheme())}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  theme === 'jarvis'
                    ? 'bg-cyan-500/18 border-cyan-400/55 text-cyan-300'
                    : 'bg-orbit-bg border-white/8 text-slate-400'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" /> JARVIS
              </button>
            </div>
          </div>

          {/* Font Family & Text Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Type className="w-3.5 h-3.5" /> Font Style
              </div>
              <select
                value={fontStyle}
                onChange={(e) => onChangeFontStyle(e.target.value as FontStyleMode)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              >
                <option value="jakarta" className="bg-orbit-card">Plus Jakarta Sans</option>
                <option value="outfit" className="bg-orbit-card">Outfit Geometric</option>
                <option value="editorial" className="bg-orbit-card">Editorial Serif</option>
                <option value="mono" className="bg-orbit-card">JetBrains Mono</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Text Size</div>
              <div className="grid grid-cols-3 gap-1">
                {(['compact', 'default', 'large'] as TextSizeMode[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onChangeTextSize(sz)}
                    className={`py-2 rounded-xl border text-xs font-semibold capitalize transition ${
                      textSize === sz
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-orbit-bg border-white/8 text-slate-400'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Startup Page */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Home className="w-3.5 h-3.5" /> Default Startup Page (Faster Launch)
            </div>
            <select
              value={startupPage}
              onChange={(e) => handleStartupChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              <option value="hub" className="bg-orbit-card">Today Command Center (Fastest)</option>
              <option value="finance" className="bg-orbit-card">Finances</option>
              <option value="tasks" className="bg-orbit-card">Life Desk</option>
              <option value="habits" className="bg-orbit-card">Habits & Fitness</option>
              <option value="travel" className="bg-orbit-card">Planner (Trips & Events)</option>
            </select>
          </div>

          {/* Default Reminder Alert Tone + Custom Upload */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" /> Default Reminder Alert Tone
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={defaultTone}
                onChange={(e) => handleToneChange(e.target.value as ReminderToneId)}
                className="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              >
                {REMINDER_TONES.map((t) => (
                  <option key={t.id} value={t.id} className="bg-orbit-card">
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => playReminderTone(defaultTone, customToneUrl || undefined)}
                className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-300"
              >
                Test Tone
              </button>
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Custom MP3/WAV
                <input type="file" accept="audio/*" onChange={handleCustomAudioUpload} className="hidden" />
              </label>
            </div>
            {customToneName && (
              <div className="text-[10px] text-emerald-300">Custom tone loaded: {customToneName}</div>
            )}
          </div>

          {/* Customize Tab & App Order Across Orbit */}
          <div className="space-y-2.5 pt-2 border-t border-white/8">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-400" /> Reorder Tabs & Apps
              </div>
              <button
                type="button"
                onClick={handleResetTabOrder}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-semibold text-slate-300"
              >
                <RotateCcw className="w-3 h-3" /> Reset Order
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-orbit-bg border border-white/8">
              {(
                [
                  { id: 'financeTabs', short: 'Finances', label: 'Finances Tabs' },
                  { id: 'tasksTabs', short: 'Life Desk', label: 'Life Desk Tabs' },
                  { id: 'dockApps', short: 'Dock', label: 'Main Dock Apps' },
                ] as const
              ).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setOrderSection(sec.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                    orderSection === sec.id
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">{sec.short}</span>
                  <span className="hidden sm:inline">{sec.label}</span>
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {tabOrder[orderSection].map((id, idx, arr) => {
                const labelMap =
                  orderSection === 'dockApps'
                    ? DOCK_LABELS
                    : orderSection === 'financeTabs'
                      ? FINANCE_TAB_LABELS
                      : TASKS_TAB_LABELS;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-orbit-bg border border-white/6 text-xs"
                  >
                    <span className="flex items-center gap-2 text-slate-200 font-medium">
                      <span className="text-[10px] font-mono-num text-slate-500 w-4">{idx + 1}.</span>
                      {labelMap[id] || id}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveTab(orderSection, idx, -1)}
                        className="p-1 rounded-lg bg-white/5 hover:bg-white/12 disabled:opacity-25 text-slate-300"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => handleMoveTab(orderSection, idx, 1)}
                        className="p-1 rounded-lg bg-white/5 hover:bg-white/12 disabled:opacity-25 text-slate-300"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* About Orbit Hub Section */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-orbit-bg to-emerald-500/5 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <Info className="w-4 h-4" />
                About Orbit Hub
              </div>
              <span className="px-2 py-0.5 rounded-full bg-white/8 text-[10px] font-mono text-slate-300">
                v{APP_VERSION}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              <strong>Orbit Hub</strong> is a privacy-first, modular personal OS for Finances, Life Desk, Habits, Planner, Arcade, and Open Community — built to run 100% locally or sync in real time with Zero-Knowledge AES-256-GCM encryption across Web, Windows &amp; macOS.
            </p>
            <div className="p-3 rounded-xl bg-orbit-card border border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Creator &amp; Admin: Vignesh R
                </div>
                <div className="text-[11px] text-slate-400">vickykalam34@gmail.com</div>
              </div>
              <a
                href="https://buymeacoffee.com/vickykalamg"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] transition"
              >
                <Coffee className="w-3.5 h-3.5" />
                Buy Me a Coffee
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-indigo-300">
              <a href="https://orbit-hub-66a1c.web.app" target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                Web App <ExternalLink className="w-3 h-3" />
              </a>
              <a href="https://github.com/MRVKY220895/Orbit-Hub/releases/latest" target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                Latest Desktop Releases <ExternalLink className="w-3 h-3" />
              </a>
              {onStartWalkthrough && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartWalkthrough();
                  }}
                  className="ml-auto px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold text-[11px] cursor-pointer"
                >
                  Replay Walkthrough
                </button>
              )}
            </div>
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
