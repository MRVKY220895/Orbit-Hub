import React, { useEffect, useState } from 'react';
import { getCurrencySymbol } from '../core/currency';
import {
  DEFAULT_DOCK_ORDER,
  DEFAULT_FINANCE_TAB_ORDER,
  DEFAULT_TASKS_TAB_ORDER,
  DOCK_LABELS,
  loadTabOrderPreferences,
  saveTabOrderPreferences,
  TASKS_TAB_LABELS,
} from '../core/tabOrder';
import type { TabOrderPreferences } from '../core/types';
import {
  X,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Wallet,
  CheckSquare,
  Dumbbell,
  Cloud,
  DownloadCloud,
  Keyboard,
  ShieldCheck,
  CheckCircle2,
  SlidersHorizontal,
  Compass,
  Gamepad2,
  MessageSquareHeart,
  Check,
  Settings,
} from 'lucide-react';

export interface WalkthroughStep {
  id: string;
  targetSelector?: string;
  eyebrow: string;
  title: string;
  summary: string;
  bullets: string[];
  tip?: string;
  icon: React.ReactNode;
  accentCls: string;
  actionLabel?: string;
  actionKind?: 'finance' | 'tasks' | 'habits' | 'sync' | 'downloads';
  isPersonalize?: boolean;
}

const OPTIONAL_TASK_TABS = [
  'checklists',
  'shopping',
  'lifestyle',
  'goals',
  'notes',
  'focus',
  'vault',
] as const;

const APP_PRESETS: Array<{ id: string; label: string; desc: string; apps: string[] }> = [
  {
    id: 'all',
    label: 'All Apps',
    desc: 'Full Orbit OS',
    apps: DEFAULT_DOCK_ORDER,
  },
  {
    id: 'essentials',
    label: 'Essentials',
    desc: 'Finances & Life Desk',
    apps: ['finance', 'tasks'],
  },
  {
    id: 'personal',
    label: 'Personal',
    desc: 'Life Desk, Habits & Planner',
    apps: ['tasks', 'habits', 'travel'],
  },
];

function renderAppChipIcon(id: string) {
  switch (id) {
    case 'finance':
      return <Wallet className="w-3.5 h-3.5 shrink-0" />;
    case 'tasks':
      return <CheckSquare className="w-3.5 h-3.5 shrink-0" />;
    case 'habits':
      return <Dumbbell className="w-3.5 h-3.5 shrink-0" />;
    case 'travel':
      return <Compass className="w-3.5 h-3.5 shrink-0" />;
    case 'arcade':
      return <Gamepad2 className="w-3.5 h-3.5 shrink-0" />;
    case 'community':
      return <MessageSquareHeart className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <Sparkles className="w-3.5 h-3.5 shrink-0" />;
  }
}

const STEPS: WalkthroughStep[] = [
  {
    id: 'welcome',
    targetSelector: '[data-tour="search"]',
    eyebrow: 'Step 1 of 7 · Welcome',
    title: 'Your clean command bar',
    summary:
      'Orbit Hub runs 100% locally in your browser/desktop with zero tracking — and optionally syncs in real time with Zero-Knowledge encryption.',
    bullets: [
      'Top-left Search (Ctrl+K) jumps straight to any task, bill, movie, note, or app.',
      'Top-right icons: Online status, Privacy Blur (Ctrl+Shift+L), Theme, Cloud Sync & Profile.',
      'App Settings, Advanced Settings → Tabs & Apps visibility, and Profile live inside your Profile pill.',
    ],
    tip: 'Press Ctrl+Shift+L in public to instantly blur all financial numbers.',
    icon: <Sparkles className="w-5 h-5" />,
    accentCls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  {
    id: 'finance',
    targetSelector: '[data-tour="dock-finance"]',
    eyebrow: 'Step 2 of 7 · Finances',
    title: 'Set up Finances once, track monthly',
    summary:
      'Start with the 3-step setup order so every dashboard chart, net balance, and bill alert lights up cleanly.',
    bullets: [
      '1. Add Accounts first (bank, savings, wallet, loans) with opening balances.',
      `2. Set Payday Budget Buckets — use the Unused (${getCurrencySymbol()}0) filter to spot untouched budgets.`,
      '3. Add Home Staff, Subscriptions & Clients once, then simply switch the Month dropdown.',
    ],
    tip: 'Invoice Creator auto-saves your PAN, GSTIN, Bank/UPI & incrementing serial number.',
    icon: <Wallet className="w-5 h-5" />,
    accentCls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    actionLabel: 'Open Finances',
    actionKind: 'finance',
  },
  {
    id: 'tasks',
    targetSelector: '[data-tour="dock-tasks"]',
    eyebrow: 'Step 3 of 7 · Life Desk',
    title: 'Daily hub, checklists & focus',
    summary:
      'Life Desk combines your daily execution tools — and automatically pulls reminders from Bills, Subscriptions, and Trips into Calendar.',
    bullets: [
      'Tasks Board, Calendar & Reminders, and row-based Reusable Checklists (great for packing/exams).',
      'Home & Shop (grocery + pantry list mode) and Media & Journal (TMDB movies + PNG share card).',
      'Focus Sand Timer runs across tabs; Pop-Out Mini keeps Mac/Win browser screens awake.',
    ],
    tip: 'Personal Vault stays encrypted in AES-256-GCM; lock it manually anytime.',
    icon: <CheckSquare className="w-5 h-5" />,
    accentCls: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    actionLabel: 'Open Life Desk',
    actionKind: 'tasks',
  },
  {
    id: 'other-apps',
    targetSelector: '[data-tour="dock-habits"]',
    eyebrow: 'Step 4 of 7 · Habits, Planner & Community',
    title: 'Routine, trips & feedback loop',
    summary:
      'Switch between modules from the collapsible left rail (hover to expand, click the pin icon to lock it open).',
    bullets: [
      'Habits & Fitness: daily streaks, 12-week heatmap, gym split logs & running tracker.',
      'Planner: trip itineraries, Google Maps links, budgets, splits, and event guest RSVPs.',
      'Arcade & Community: offline mini-games, live bug/feature threads & release roadmap.',
    ],
    tip: 'New profiles always start as Member — only Primary Admin can grant Mod or Admin roles.',
    icon: <Dumbbell className="w-5 h-5" />,
    accentCls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    actionLabel: 'Open Habits & Fitness',
    actionKind: 'habits',
  },
  {
    id: 'sync',
    targetSelector: '[data-tour="sync"]',
    eyebrow: 'Step 5 of 7 · Sync & Safety',
    title: 'Two rules for worry-free sync',
    summary:
      'Click the green Cloud icon anytime to sign in to Orbit Cloud or manage your offline backups.',
    bullets: [
      'Use the exact same Sync Passphrase on Desktop & Web so encrypted snapshots decrypt seamlessly.',
      'On Desktop, set one backup folder under Offline & Drive for 3-day rolling JSON snapshots.',
      'An empty browser/device will never overwrite your populated cloud or local workspace.',
    ],
    tip: 'Green cloud = Live & Synced · Amber cloud = Signed in, enter passphrase to unlock.',
    icon: <Cloud className="w-5 h-5" />,
    accentCls: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    actionLabel: 'Open Cloud Sync',
    actionKind: 'sync',
  },
  {
    id: 'desktop',
    targetSelector: '[data-tour="downloads"]',
    eyebrow: 'Step 6 of 7 · Desktop & Tips',
    title: 'Desktop app & quick shortcuts',
    summary:
      'Grab the Windows or macOS Desktop app from the bottom-left sidebar whenever you want native OS features.',
    bullets: [
      'Desktop adds true background Keep-Awake + 1px cursor nudge, local folder sync & auto-backup on close.',
      'Use the bottom-left Refresh & Sync button anytime for an instant cloud pull.',
      'Want to replay this tour later? Open Profile → Tour or App Settings → Advanced → About.',
    ],
    icon: <DownloadCloud className="w-5 h-5" />,
    accentCls: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    actionLabel: 'View Desktop App',
    actionKind: 'downloads',
  },
  {
    id: 'personalize',
    eyebrow: 'Step 7 of 7 · Customize Workspace',
    title: 'What would you like to access?',
    summary:
      'Choose the apps and Life Desk tabs you want visible right now. Disabled modules stay completely intact — nothing is deleted.',
    bullets: [],
    icon: <SlidersHorizontal className="w-5 h-5" />,
    accentCls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    isPersonalize: true,
  },
];

interface OnboardingWalkthroughProps {
  isOpen: boolean;
  profileName?: string;
  onComplete: () => void;
  onJumpAction: (kind: NonNullable<WalkthroughStep['actionKind']>) => void;
}

interface SpotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const OnboardingWalkthrough: React.FC<OnboardingWalkthroughProps> = ({
  isOpen,
  profileName,
  onComplete,
  onJumpAction,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [spot, setSpot] = useState<SpotRect | null>(null);
  const [basePrefs, setBasePrefs] = useState<Required<TabOrderPreferences> | null>(null);
  const [selectedApps, setSelectedApps] = useState<string[]>([...DEFAULT_DOCK_ORDER]);
  const [selectedTaskTabs, setSelectedTaskTabs] = useState<string[]>([...DEFAULT_TASKS_TAB_ORDER]);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const step = STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;
  const progressPct = Math.round(((stepIdx + 1) / STEPS.length) * 100);

  useEffect(() => {
    if (!isOpen) return;
    setStepIdx(0);
    setSavingPrefs(false);
    loadTabOrderPreferences()
      .then((prefs) => {
        setBasePrefs(prefs);
        const hiddenApps = new Set(prefs.hiddenDockApps);
        const hiddenTasks = new Set(prefs.hiddenTasksTabs);
        setSelectedApps(DEFAULT_DOCK_ORDER.filter((id) => !hiddenApps.has(id)));
        setSelectedTaskTabs(DEFAULT_TASKS_TAB_ORDER.filter((id) => !hiddenTasks.has(id)));
      })
      .catch(() => {
        setSelectedApps([...DEFAULT_DOCK_ORDER]);
        setSelectedTaskTabs([...DEFAULT_TASKS_TAB_ORDER]);
      });
  }, [isOpen]);

  // Measure target element for optional glowing spotlight ring
  useEffect(() => {
    if (!isOpen) {
      setSpot(null);
      return;
    }
    const measure = () => {
      if (!step?.targetSelector) {
        setSpot(null);
        return;
      }
      const el = document.querySelector(step.targetSelector) as HTMLElement | null;
      if (!el) {
        setSpot(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setSpot(null);
        return;
      }
      setSpot({
        top: Math.max(4, r.top - 5),
        left: Math.max(4, r.left - 5),
        width: r.width + 10,
        height: r.height + 10,
      });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen, step?.targetSelector]);

  // Keyboard navigation: ArrowRight / ArrowLeft / Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      } else if (e.key === 'ArrowRight' && !isLast) {
        e.preventDefault();
        setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isLast, onComplete]);

  if (!isOpen) return null;

  const toggleApp = (id: string) => {
    setSelectedApps((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // Keep at least 1 app visible
        return prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
  };

  const toggleTaskTab = (id: string) => {
    setSelectedTaskTabs((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
  };

  const activePresetId = APP_PRESETS.find(
    (p) =>
      p.apps.length === selectedApps.length &&
      p.apps.every((id) => selectedApps.includes(id))
  )?.id;

  const handleSaveAndFinish = async () => {
    if (savingPrefs) return;
    setSavingPrefs(true);
    try {
      const hiddenDockApps = DEFAULT_DOCK_ORDER.filter((id) => !selectedApps.includes(id));
      const hiddenTasksTabs = DEFAULT_TASKS_TAB_ORDER.filter(
        (id) => !selectedTaskTabs.includes(id)
      );
      await saveTabOrderPreferences({
        dockApps: basePrefs?.dockApps || [...DEFAULT_DOCK_ORDER],
        financeTabs: basePrefs?.financeTabs || [...DEFAULT_FINANCE_TAB_ORDER],
        tasksTabs: basePrefs?.tasksTabs || [...DEFAULT_TASKS_TAB_ORDER],
        hiddenDockApps,
        hiddenFinanceTabs: basePrefs?.hiddenFinanceTabs || [],
        hiddenTasksTabs,
      });
    } catch {
      // ignore storage errors on finish
    } finally {
      setSavingPrefs(false);
      onComplete();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Orbit Hub App Walkthrough"
    >
      {/* Transparent subtle dim backdrop — live app stays sharp and visible */}
      <div
        className="absolute inset-0 bg-black/15 transition-opacity"
        onClick={onComplete}
      />

      {/* Live UI Spotlight Ring on the active control */}
      {spot && (
        <div
          className="fixed z-[71] pointer-events-none rounded-xl border-2 border-emerald-400 orbit-spot-ring transition-all duration-300"
          style={{
            top: `${spot.top}px`,
            left: `${spot.left}px`,
            width: `${spot.width}px`,
            height: `${spot.height}px`,
          }}
        />
      )}

      {/* Walkthrough Card — transparent frosted glass */}
      <div
        className="relative z-[72] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl orbit-walkthrough-glass overflow-hidden max-h-[90dvh] flex flex-col"
        style={{
          backdropFilter: 'blur(24px) saturate(160%)',
          WebkitBackdropFilter: 'blur(24px) saturate(160%)',
        }}
      >
        {/* Progress bar */}
        <div className="h-1 w-full bg-white/10 shrink-0">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${step.accentCls}`}>
                {step.icon}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  {step.eyebrow}
                  {isFirst && profileName ? ` · Hi ${profileName}` : ''}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-white mt-0.5 leading-snug">
                  {step.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onComplete}
              title="Close walkthrough (Esc)"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
              aria-label="Skip walkthrough"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Summary */}
          <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
            {step.summary}
          </p>

          {step.isPersonalize ? (
            <div className="space-y-3">
              {/* Quick Presets */}
              <div className="grid grid-cols-3 gap-1.5">
                {APP_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedApps([...preset.apps])}
                      className={`px-2 py-2 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                          : 'orbit-walkthrough-subglass border-white/10 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[11px] font-bold leading-tight">{preset.label}</div>
                      <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                        {preset.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Individual App Multi-Select */}
              <div className="rounded-2xl orbit-walkthrough-subglass p-3 space-y-2">
                <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-300">
                  <span>Select apps to show</span>
                  <span className="font-mono-num text-emerald-400">
                    {selectedApps.length}/{DEFAULT_DOCK_ORDER.length} enabled
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {DEFAULT_DOCK_ORDER.map((id) => {
                    const checked = selectedApps.includes(id);
                    const locked = checked && selectedApps.length <= 1;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={checked}
                        disabled={locked}
                        onClick={() => toggleApp(id)}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-1.5 transition ${
                          locked ? 'cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          checked
                            ? 'bg-emerald-500/18 border-emerald-400/55 text-white'
                            : 'bg-black/15 border-white/10 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className={checked ? 'text-emerald-400' : 'text-slate-500'}>
                            {renderAppChipIcon(id)}
                          </span>
                          <span className="truncate">{DOCK_LABELS[id]}</span>
                        </span>
                        {checked && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Life Desk tabs fine-tuning */}
              {selectedApps.includes('tasks') && (
                <div className="rounded-2xl orbit-walkthrough-subglass p-3 space-y-2">
                  <div className="text-[10.5px] font-semibold text-slate-300">
                    Optional Life Desk tabs <span className="text-slate-400 font-normal">(tap to toggle)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {OPTIONAL_TASK_TABS.map((id) => {
                      const checked = selectedTaskTabs.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleTaskTab(id)}
                          className={`px-2.5 py-1 rounded-full border text-[10.5px] font-medium transition cursor-pointer ${
                            checked
                              ? 'bg-indigo-500/20 border-indigo-400/50 text-white'
                              : 'bg-black/15 border-white/10 text-slate-400 line-through'
                          }`}
                        >
                          {TASKS_TAB_LABELS[id]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Explicit "Where to change later" guidance */}
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-cyan-500/12 border border-cyan-400/30 text-[11px] text-cyan-200 leading-relaxed">
                <Settings className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  You can enable, hide, or reorder any app or tab anytime in{' '}
                  <strong className="text-white">Profile → App Settings → Advanced Settings → Tabs &amp; Apps</strong>.
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* Practical bullet points */}
              <div className="space-y-2 rounded-2xl orbit-walkthrough-subglass p-3.5">
                {step.bullets.map((line, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs text-slate-200 leading-relaxed">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>

              {/* Compact Tip */}
              {step.tip && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-300">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{step.tip}</span>
                </div>
              )}

              {/* Optional direct jump button */}
              {step.actionLabel && step.actionKind && (
                <button
                  type="button"
                  onClick={() => {
                    onComplete();
                    onJumpAction(step.actionKind!);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-400 hover:text-indigo-300 hover:underline cursor-pointer"
                >
                  {step.actionLabel} →
                </button>
              )}
            </>
          )}

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/12">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onComplete}
                className="text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer"
              >
                Skip tour
              </button>
              <div className="flex items-center gap-1">
                {STEPS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to step ${idx + 1}`}
                    onClick={() => setStepIdx(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === stepIdx ? 'w-5 bg-emerald-400' : 'w-1.5 bg-white/25 hover:bg-white/45'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/16 text-xs font-semibold text-slate-100 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
              )}
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() =>
                  isLast
                    ? void handleSaveAndFinish()
                    : setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition cursor-pointer disabled:opacity-60"
              >
                {isLast ? 'Save & Start Orbit' : 'Next'}
                {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="hidden sm:flex items-center justify-end gap-1.5 text-[10px] text-slate-400 -mt-1">
            <Keyboard className="w-3 h-3" /> Use ← → arrow keys or Esc
          </div>
        </div>
      </div>
    </div>
  );
};
