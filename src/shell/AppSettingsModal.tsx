import React, { useEffect, useState } from 'react';
import {
  ALargeSmall,
  Download,
  Camera,
  ChevronDown,
  ChevronRight,
  Coffee,
  Cpu,
  ExternalLink,
  Home,
  Info,
  Layers,
  MapPin,
  Moon,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { OrbisSettingsTab } from './OrbisSettingsTab';
import { TabOrderEditor } from './TabOrderEditor';
import { SocialShareBar } from './SocialShareBar';
import { WeatherLocationEditor } from './WeatherPill';
import { buildOrbitDeepLink } from '../core/socialShare';
import { loadSavedWeatherLocation, loadSavedWeatherUnit, formatTemp, loadCachedWeather } from '../core/weather';
import { APP_VERSION } from '../core/version';
import { exportCompleteOrbitSnapshot, loadSetting, saveSetting } from '../core/db';
import { orbitAlert, orbitConfirm } from './ConfirmDialog';
import { playReminderTone, REMINDER_TONES } from '../core/reminderNotifier';
import {
  countVisibleItems,
  createDefaultTabPrefs,
  DEFAULT_DOCK_ORDER,
  DEFAULT_FINANCE_TAB_ORDER,
  DEFAULT_TASKS_TAB_ORDER,
  loadTabOrderPreferences,
  saveTabOrderPreferences,
} from '../core/tabOrder';
import { ORBIT_THEMES } from '../core/themes';
import type {
  FontStyleMode,
  ReminderToneId,
  TabOrderPreferences,
  TextSizeMode,
  ThemeMode,
  ThemePaletteId,
  UserProfile,
} from '../core/types';

interface AppSettingsModalProps {
  isOpen: boolean;
  profile: UserProfile | null;
  theme: ThemeMode;
  themePalette?: ThemePaletteId;
  fontStyle: FontStyleMode;
  textSize: TextSizeMode;
  onClose: () => void;
  onToggleTheme: () => void;
  onSetTheme?: (mode: ThemeMode) => void;
  onSelectPalette?: (palette: ThemePaletteId) => void;
  onChangeFontStyle: (mode: FontStyleMode) => void;
  onChangeTextSize: (size: TextSizeMode) => void;
  onUpdateProfilePhoto: (dataUrl: string | undefined) => Promise<void>;
  onStartWalkthrough?: () => void;
  initialSection?: 'general' | 'orbis';
  focusWeather?: boolean;
  orbisWakeEnabled?: boolean;
  onToggleOrbisWake?: (next: boolean) => void;
}

const FONT_OPTIONS: Array<{ id: FontStyleMode; label: string }> = [
  { id: 'jakarta', label: 'Plus Jakarta Sans — Balanced' },
  { id: 'inter', label: 'Inter — Crisp UI' },
  { id: 'outfit', label: 'Outfit — Geometric' },
  { id: 'dm-sans', label: 'DM Sans — Clean Minimal' },
  { id: 'manrope', label: 'Manrope — Soft Modern' },
  { id: 'space', label: 'Space Grotesk — Tech' },
  { id: 'editorial', label: 'Newsreader — Editorial Serif' },
  { id: 'mono', label: 'JetBrains Mono — Developer' },
];

const TEXT_SIZE_ORDER: TextSizeMode[] = ['compact', 'default', 'large'];
const TEXT_SIZE_BADGE: Record<TextSizeMode, string> = {
  compact: 'S',
  default: 'M',
  large: 'L',
};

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
  themePalette,
  fontStyle,
  textSize,
  onClose,
  onToggleTheme,
  onSetTheme,
  onSelectPalette,
  onChangeFontStyle,
  onChangeTextSize,
  onUpdateProfilePhoto,
  onStartWalkthrough,
  initialSection = 'general',
  focusWeather = false,
  orbisWakeEnabled = false,
  onToggleOrbisWake,
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'orbis'>(initialSection);
  const [defaultTone, setDefaultTone] = useState<ReminderToneId>('chime');
  const [customToneName, setCustomToneName] = useState('');
  const [customToneUrl, setCustomToneUrl] = useState('');
  const [startupPage, setStartupPage] = useState('hub');
  const [tabOrder, setTabOrder] = useState<Required<TabOrderPreferences>>(createDefaultTabPrefs);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [weatherLabel, setWeatherLabel] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const syncWeatherLabel = () => {
    const loc = loadSavedWeatherLocation();
    const cached = loadCachedWeather();
    const unit = loadSavedWeatherUnit();
    if (loc && cached && cached.location.name === loc.name) {
      setWeatherLabel(`${loc.name} · ${formatTemp(cached.tempC, unit)}`);
    } else if (loc) {
      setWeatherLabel(loc.name);
    } else {
      setWeatherLabel('Not set');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialSection);
    setReorderOpen(false);
    setWeatherOpen(Boolean(focusWeather));
    syncWeatherLabel();
    setAdvancedOpen(false);
    setAboutOpen(false);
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
  }, [isOpen, initialSection, focusWeather]);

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

  const handleCycleTextSize = () => {
    const idx = TEXT_SIZE_ORDER.indexOf(textSize);
    const next = TEXT_SIZE_ORDER[(idx + 1) % TEXT_SIZE_ORDER.length];
    onChangeTextSize(next);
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

  const handleUpdateTabPrefs = async (next: Required<TabOrderPreferences>) => {
    setTabOrder(next);
    const saved = await saveTabOrderPreferences(next);
    setTabOrder(saved);
    if (startupPage !== 'hub' && saved.hiddenDockApps.includes(startupPage)) {
      setStartupPage('hub');
      await saveSetting('startupAppId', 'hub');
    }
  };

  const visibleAppsCount = countVisibleItems(DEFAULT_DOCK_ORDER, tabOrder.hiddenDockApps);
  const hiddenTotalCount =
    tabOrder.hiddenDockApps.length +
    tabOrder.hiddenFinanceTabs.length +
    tabOrder.hiddenTasksTabs.length;
  const visibleFinCount = countVisibleItems(DEFAULT_FINANCE_TAB_ORDER, tabOrder.hiddenFinanceTabs);
  const visibleTaskCount = countVisibleItems(DEFAULT_TASKS_TAB_ORDER, tabOrder.hiddenTasksTabs);
  const startupChoices = [
    { id: 'hub', label: 'Today Command Center (Fastest)' },
    { id: 'finance', label: 'Finances' },
    { id: 'tasks', label: 'Life Desk' },
    { id: 'habits', label: 'Habits & Fitness' },
    { id: 'travel', label: 'Planner (Trips & Events)' },
    { id: 'arcade', label: 'Arcade' },
    { id: 'community', label: 'Community' },
  ].filter((item) => item.id === 'hub' || !tabOrder.hiddenDockApps.includes(item.id));

  const pickTheme = (mode: ThemeMode) => {
    if (onSetTheme) onSetTheme(mode);
    else if (theme !== mode) onToggleTheme();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="App Settings"
        className="w-full sm:max-w-[440px] rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden max-h-[92dvh] sm:max-h-[86vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Header */}
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-[15px] font-semibold text-white">App Settings</h2>
            <p className="text-[11px] text-slate-400">Applies globally across Orbit Hub</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 2-tab underline switcher */}
        <div className="px-5 border-b border-white/8 flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`relative py-2.5 text-xs font-semibold cursor-pointer transition ${
              activeTab === 'general' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            General
            {activeTab === 'general' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-emerald-400 rounded-t-full" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orbis')}
            className={`relative py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === 'orbis' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            ORBIS AI
            {activeTab === 'orbis' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-cyan-400 rounded-t-full" />
            )}
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {activeTab === 'orbis' ? (
            <OrbisSettingsTab
              profile={profile}
              wakeEnabled={orbisWakeEnabled}
              onToggleWake={(next) => onToggleOrbisWake?.(next)}
            />
          ) : (
            <>
              {/* Clickable Profile Avatar (click photo directly to change) */}
              {profile && (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <label
                      title="Click to change profile photo"
                      className="relative group cursor-pointer shrink-0 block"
                    >
                      {profile.avatarDataUrl ? (
                        <img loading="lazy" decoding="async"
                          src={profile.avatarDataUrl}
                          alt={profile.name}
                          className="w-12 h-12 rounded-full object-cover border border-white/15"
                        />
                      ) : (
                        <div
                          className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold text-slate-950"
                          style={{ backgroundColor: profile.avatarColor }}
                        >
                          {profile.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-orbit-card border border-white/15 flex items-center justify-center text-slate-200 group-hover:text-emerald-400 transition">
                        <Camera className="w-2.5 h-2.5" />
                      </span>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{profile.name}</div>
                      <div className="text-[11px] text-slate-400">Tap photo to change</div>
                    </div>
                  </div>
                  {profile.avatarDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateProfilePhoto(undefined)}
                      title="Remove photo"
                      aria-label="Remove profile photo"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Merged Unified Theme Picker (10 Presets incl. Light, Dark & JARVIS HUD) */}
              {onSelectPalette ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-400">
                    <span>Theme</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-semibold text-white">
                        {ORBIT_THEMES.find((p) => p.id === themePalette)?.name || 'Midnight Emerald'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white/8 text-[9.5px] font-semibold uppercase tracking-wide text-slate-300">
                        {theme === 'jarvis' ? 'HUD' : theme}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ORBIT_THEMES.map((preset) => {
                      const active = themePalette === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onSelectPalette(preset.id)}
                          title={`${preset.name} (${preset.baseMode === 'jarvis' ? 'HUD' : preset.baseMode})`}
                          aria-label={`Apply ${preset.name} theme`}
                          className={`orbit-tap p-1.5 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition ${
                            active
                              ? 'border-emerald-500 bg-emerald-500/12 ring-1 ring-emerald-500/40'
                              : 'border-white/8 bg-orbit-bg hover:border-white/20'
                          }`}
                        >
                          <span className="w-full h-4 rounded-md overflow-hidden grid grid-cols-3 border border-white/10">
                            <span style={{ backgroundColor: preset.swatchSidebar }} />
                            <span style={{ backgroundColor: preset.swatchCanvas }} />
                            <span style={{ backgroundColor: preset.swatchAccent }} />
                          </span>
                          <span className={`text-[9.5px] leading-tight truncate max-w-full ${active ? 'font-bold text-white' : 'font-medium text-slate-400'}`}>
                            {preset.shortName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">Theme</div>
                  <div className="grid grid-cols-3 p-1 gap-1 rounded-xl bg-orbit-bg border border-white/8">
                    {(
                      [
                        { id: 'dark', label: 'Dark', Icon: Moon },
                        { id: 'light', label: 'Light', Icon: Sun },
                        { id: 'jarvis', label: 'JARVIS', Icon: Cpu },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const active = theme === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => pickTheme(id)}
                          className={`h-8 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            active
                              ? id === 'jarvis'
                                ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                                : 'bg-emerald-500/15 text-emerald-400 font-semibold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Font Style Dropdown + 1-Icon Cycling Text Size Button */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <Type className="w-3 h-3" /> Font Style &amp; Text Size
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Font style"
                    value={fontStyle}
                    onChange={(e) => onChangeFontStyle(e.target.value as FontStyleMode)}
                    className="media-select flex-1 min-w-0 h-9 px-3 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id} className="bg-orbit-card">
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCycleTextSize}
                    title={`Text size: ${textSize} (tap to cycle S → M → L)`}
                    aria-label={`Text size ${textSize}, click to change`}
                    className="h-9 px-3 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/45 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.96] transition"
                  >
                    <ALargeSmall className="w-4 h-4 text-emerald-400" />
                    <span className="font-mono-num w-3 text-center">{TEXT_SIZE_BADGE[textSize]}</span>
                  </button>
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-orbit-bg/70 border border-white/6 text-[10.5px] text-slate-400">
                  <span>Baseline number check</span>
                  <span className="font-mono-num font-bold text-white">₹1,98,420.50 · 67%</span>
                </div>
              </div>

              {/* Default Startup Page */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <Home className="w-3 h-3" /> Default Startup Page (Faster Launch)
                </div>
                <select
                  aria-label="Default startup page"
                  value={startupPage}
                  onChange={(e) => handleStartupChange(e.target.value)}
                  className="media-select w-full h-9 px-3 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                >
                  {startupChoices.map((item) => (
                    <option key={item.id} value={item.id} className="bg-orbit-card">
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Default Reminder Alert Tone */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <Volume2 className="w-3 h-3" /> Default Reminder Alert Tone
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Default reminder alert tone"
                    value={defaultTone}
                    onChange={(e) => handleToneChange(e.target.value as ReminderToneId)}
                    className="media-select flex-1 min-w-0 h-9 px-3 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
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
                    aria-label="Test reminder tone"
                    title="Preview tone"
                    className="w-9 h-9 rounded-xl bg-amber-500/12 hover:bg-amber-500/22 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <label
                    title="Upload custom MP3/WAV"
                    aria-label="Upload custom tone"
                    className="w-9 h-9 rounded-xl bg-orbit-bg hover:bg-white/[0.06] border border-white/10 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <input type="file" accept="audio/*" onChange={handleCustomAudioUpload} className="hidden" />
                  </label>
                </div>
                {customToneName && (
                  <div className="text-[10.5px] text-emerald-400 truncate">Custom: {customToneName}</div>
                )}
              </div>

              {/* Weather Location (opened directly from Weather symbol's corner Edit button) */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  aria-expanded={weatherOpen}
                  onClick={() => setWeatherOpen((v) => !v)}
                  className="w-full h-9 px-3 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
                >
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                    <MapPin className="w-3.5 h-3.5 text-sky-400" />
                    Weather Location
                  </span>
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-semibold text-white truncate max-w-[140px]">
                      {weatherLabel || 'Not set'}
                    </span>
                    {weatherOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </span>
                </button>
                {weatherOpen && (
                  <div className="orbit-enter-card">
                    <WeatherLocationEditor
                      autoFocusInput={Boolean(focusWeather)}
                      onUpdated={() => syncWeatherLabel()}
                      onClose={() => setWeatherOpen(false)}
                    />
                  </div>
                )}
              </div>

              {/* Advanced Settings — Tabs & Apps + clickable "i About" */}
              <div className="pt-2 border-t border-white/8">
                <button
                  type="button"
                  aria-expanded={advancedOpen}
                  onClick={() => {
                    setAdvancedOpen((v) => {
                      if (v) {
                        setAboutOpen(false);
                        setReorderOpen(false);
                      }
                      return !v;
                    });
                  }}
                  className="w-full py-1.5 flex items-center justify-between text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span>Advanced Settings</span>
                    {hiddenTotalCount > 0 && !advancedOpen && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-mono-num font-semibold shrink-0">
                        {hiddenTotalCount} hidden
                      </span>
                    )}
                  </span>
                  {advancedOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>

                {advancedOpen && (
                  <div className="pt-2 space-y-2.5 orbit-stage-next">
                    {/* Tabs & Apps (Show / Hide & Reorder) */}
                    <div className="rounded-xl bg-orbit-bg border border-white/8 p-2.5 space-y-2">
                      <button
                        type="button"
                        aria-expanded={reorderOpen}
                        onClick={() => setReorderOpen((v) => !v)}
                        className="w-full py-0.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">Tabs &amp; Apps</span>
                          {hiddenTotalCount > 0 && (
                            <span
                              title={`${visibleAppsCount} apps · ${visibleFinCount} finance · ${visibleTaskCount} life desk visible`}
                              className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-mono-num font-semibold shrink-0"
                            >
                              {hiddenTotalCount} hidden
                            </span>
                          )}
                        </span>
                        {reorderOpen ? (
                          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                      </button>

                      {reorderOpen && (
                        <div className="pt-1 orbit-enter-card">
                          <TabOrderEditor prefs={tabOrder} onChange={handleUpdateTabPrefs} />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setAboutOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:underline cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                      About Orbit Hub · v{APP_VERSION}
                    </button>

                    {aboutOpen && (
                      <div className="p-3.5 rounded-xl bg-orbit-bg border border-white/8 space-y-3 text-xs orbit-enter-card">
                        <p className="text-slate-300 leading-relaxed">
                          <strong className="text-white">Orbit Hub</strong> is a privacy-first personal OS for Finances, Life Desk, Habits, Planner, Arcade, and Community — running locally or syncing with Zero-Knowledge AES-256-GCM encryption across Web, Windows &amp; macOS.
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/6">
                          <div>
                            <div className="font-semibold text-white inline-flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                              Vignesh R
                            </div>
                            <div className="text-[11px] text-slate-400">vickykalam34@gmail.com</div>
                          </div>
                          <a
                            href="https://buymeacoffee.com/vickykalamg"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[11px]"
                          >
                            <Coffee className="w-3 h-3" /> Support
                          </a>
                        </div>
                        <div className="pt-2 border-t border-white/6">
                          <SocialShareBar
                            title="Orbit Hub — Your Private Personal OS"
                            text="I use Orbit Hub for Finances, Meals, Books, Movies, Trips & Habits — 100% private & free!"
                            url={buildOrbitDeepLink({ ref: 'about-share' })}
                            hashtags={['orbithub', 'productivity', 'personalfinance']}
                            label="Share Orbit Hub"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                          <a href="./privacy.html" target="_blank" rel="noreferrer" className="hover:text-white inline-flex items-center gap-1">
                            Privacy Policy <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                          <a href="https://orbit-hub-66a1c.web.app" target="_blank" rel="noreferrer" className="hover:text-white inline-flex items-center gap-1">
                            Web App <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                          <a href="https://github.com/MRVKY220895/Orbit-Hub/releases/latest" target="_blank" rel="noreferrer" className="hover:text-white inline-flex items-center gap-1">
                            Releases <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                          {onStartWalkthrough && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onStartWalkthrough();
                              }}
                              className="ml-auto text-emerald-400 hover:underline font-medium cursor-pointer"
                            >
                              Replay Walkthrough
                            </button>
                          )}
                        </div>
                        <div className="pt-2 border-t border-white/6 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const json = await exportCompleteOrbitSnapshot(APP_VERSION);
                                const blob = new Blob([json], { type: 'application/json' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `orbit-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
                                a.click();
                                URL.revokeObjectURL(url);
                                orbitAlert('Full JSON backup downloaded.', 'success');
                              } catch (err) {
                                orbitAlert(err instanceof Error ? err.message : 'Could not export backup.', 'warn');
                              }
                            }}
                            className="orbit-tap min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                            Export My Data (JSON)
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await orbitConfirm({
                                title: 'Delete All Local Data?',
                                message:
                                  'This permanently clears IndexedDB and saved preferences on this device. Export a backup first if you want to keep your records. Cloud backups are not deleted here.',
                                confirmLabel: 'Delete Local Data',
                                tone: 'danger',
                              });
                              if (!ok) return;
                              try {
                                localStorage.clear();
                                await new Promise<void>((resolve) => {
                                  const req = indexedDB.deleteDatabase('orbit_hub_db');
                                  req.onsuccess = () => resolve();
                                  req.onerror = () => resolve();
                                  req.onblocked = () => resolve();
                                });
                                window.location.reload();
                              } catch {
                                orbitAlert('Could not clear all storage. Clear site data in browser settings.', 'warn');
                              }
                            }}
                            className="orbit-tap min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/22 border border-rose-500/30 text-xs font-semibold text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete Local Data
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
