import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Cpu,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  ArrowRight,
  Download,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Radio,
  Sun,
} from 'lucide-react';
import { parseOrbisInput, todayIso } from '../core/orbis/parser';
import {
  answerOrbisQuery,
  buildGroundedPromptContext,
  clearOrbisAliases,
  executeOrbisAction,
  learnOrbisAlias,
  loadOrbisContext,
  undoOrbisAction,
  type OrbisContextData,
} from '../core/orbis/store';
import {
  askNeuralOrbis,
  getNeuralStatus,
  isNeuralReady,
  loadNeuralModel,
  NEURAL_MODELS,
  subscribeNeuralStatus,
  unloadNeuralModel,
} from '../core/orbis/neuralEngine';
import {
  isVoiceInputSupported,
  isVoiceOutputSupported,
  speakOrbisText,
  startVoiceCapture,
  stopOrbisSpeech,
  type VoiceCaptureHandle,
} from '../core/orbis/voiceEngine';
import { playOrbisCue } from '../core/orbis/audioCue';
import { formatMoney } from '../core/currency';
import { computeAccountBalances } from '../micro-apps/finance/store';
import type {
  NeuralStatus,
  OrbisAction,
  OrbisChatMessage,
  OrbisTransactionAction,
} from '../core/orbis/types';
import type { UserProfile } from '../core/types';
import type { TransactionType } from '../micro-apps/finance/types';
import { OrbisCoreOrb, type OrbisOrbMode } from './OrbisCoreOrb';

interface OrbisAssistantProps {
  isOpen: boolean;
  profile: UserProfile | null;
  syncVersion: number;
  autoListenNonce?: number;
  pendingVoiceCommand?: string | null;
  wakeEnabled: boolean;
  onToggleWake: (next: boolean) => void;
  onConsumePendingCommand?: () => void;
  onClose: () => void;
  onDataMutated: () => void;
  onSelectApp: (appId: string) => void;
  onThinkingChange?: (thinking: boolean) => void;
  onNeuralActiveChange?: (active: boolean) => void;
}

const STARTER_PROMPTS = [
  '50rs for Snack',
  'Balance',
  'Need to buy',
  'Due today',
  'Ran 5km in 28m',
];

const PREF_TTS_KEY = 'orbisSpeakReplies';
const PREF_FX_KEY = 'orbisSoundCues';
const chatKey = (profileId: string) => `orbisChatHistory::${profileId}`;

function makeMsgId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return fallback;
    return v === '1';
  } catch {
    return fallback;
  }
}

function buildBriefSummary(ctx: OrbisContextData): string {
  const today = todayIso();
  const money = (n: number) => formatMoney(n, ctx.currency);
  const dueTasks = (ctx.tasks?.tasks || []).filter(
    (t) => !t.deletedAt && t.status !== 'done' && t.dueDate && t.dueDate <= today
  );
  const rems = (ctx.tasks?.reminders || []).filter((r) => !r.done && r.date === today);
  const needBuy = (ctx.tasks?.groceryItems || []).filter((g) => g.stockStatus === 'out_of_stock');
  const habits = ctx.habits?.habits || [];
  const habitsDone = habits.filter((h) => h.completedDates.includes(today)).length;
  const balances = ctx.fin ? computeAccountBalances(ctx.fin) : [];
  const totalBal = balances.reduce((s, a) => s + a.balance, 0);

  const hour = new Date().getHours();
  const part = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
  const lines: string[] = [
    `${part} Brief — here is your live workspace snapshot:`,
    ctx.fin && ctx.fin.accounts.length > 0
      ? `• Net Balance: ${money(totalBal)} across ${balances.length} accounts.`
      : '• Finances: no accounts configured yet.',
    `• Tasks & Reminders: ${dueTasks.length} due today, ${rems.length} reminders.`,
    `• Pantry: ${needBuy.length} items marked Need to Buy.`,
    habits.length > 0
      ? `• Habits: ${habitsDone}/${habits.length} completed today.`
      : '• Habits: none added yet.',
  ];
  return lines.join('\n');
}

export const OrbisAssistant: React.FC<OrbisAssistantProps> = ({
  isOpen,
  profile,
  syncVersion,
  autoListenNonce = 0,
  pendingVoiceCommand = null,
  wakeEnabled,
  onToggleWake,
  onConsumePendingCommand,
  onClose,
  onDataMutated,
  onSelectApp,
  onThinkingChange,
  onNeuralActiveChange,
}) => {
  const [ctx, setCtx] = useState<OrbisContextData | null>(null);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<OrbisChatMessage[]>([]);
  const [drafts, setDrafts] = useState<Record<string, OrbisAction>>({});
  const [originals, setOriginals] = useState<Record<string, OrbisAction>>({});
  const [busy, setBusy] = useState(false);
  const [enginePanelOpen, setEnginePanelOpen] = useState(false);
  const [neural, setNeural] = useState<NeuralStatus>(() => getNeuralStatus());
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => getNeuralStatus().modelId || NEURAL_MODELS[0].id
  );
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [speakReplies, setSpeakReplies] = useState<boolean>(() => readBoolPref(PREF_TTS_KEY, false));
  const [soundCues, setSoundCues] = useState<boolean>(() => readBoolPref(PREF_FX_KEY, true));

  const voiceSupported = isVoiceInputSupported();
  const ttsSupported = isVoiceOutputSupported();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const voiceRef = useRef<VoiceCaptureHandle | null>(null);
  const handledListenNonce = useRef<number>(0);

  // Load persisted recent chat history per profile
  useEffect(() => {
    if (!profile) {
      setMessages([]);
      return;
    }
    try {
      const raw = localStorage.getItem(chatKey(profile.id));
      if (raw) {
        const parsed = JSON.parse(raw) as OrbisChatMessage[];
        if (Array.isArray(parsed)) {
          setMessages(parsed.slice(-20));
          return;
        }
      }
    } catch {
      // ignore corrupted history
    }
    setMessages([]);
  }, [profile?.id]);

  // Persist last 20 messages (strip unconfirmed drafts cleanly on reload)
  useEffect(() => {
    if (!profile) return;
    try {
      const slim = messages.slice(-20).map((m) => ({
        ...m,
        actions: m.actions && m.executedIds && m.executedIds.length === m.actions.length ? undefined : m.actions,
      }));
      localStorage.setItem(chatKey(profile.id), JSON.stringify(slim));
    } catch {
      // ignore quota errors
    }
  }, [messages, profile?.id]);

  useEffect(() => {
    const unsub = subscribeNeuralStatus((s) => {
      setNeural(s);
      onNeuralActiveChange?.(s.phase === 'ready' || s.phase === 'generating');
    });
    return unsub;
  }, [onNeuralActiveChange]);

  useEffect(() => {
    onThinkingChange?.(busy || neural.phase === 'downloading' || neural.phase === 'generating');
  }, [busy, neural.phase, onThinkingChange]);

  const refreshContext = useCallback(async () => {
    if (!profile) return null;
    const loaded = await loadOrbisContext(profile.id, profile.name, profile.currency || 'INR');
    setCtx(loaded);
    return loaded;
  }, [profile]);

  const stopListening = useCallback(() => {
    voiceRef.current?.stop();
    voiceRef.current = null;
    setListening(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    if (!isOpen || !profile) {
      stopListening();
      stopOrbisSpeech();
      setSpeaking(false);
      return;
    }
    refreshContext().catch(() => {});
    playOrbisCue('wake', soundCues);
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, profile?.id, syncVersion]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopListening();
        stopOrbisSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, stopListening]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy, interimText]);

  const maybeSpeak = useCallback(
    (text: string) => {
      if (!speakReplies || !ttsSupported) return;
      speakOrbisText(text, setSpeaking);
    },
    [speakReplies, ttsSupported]
  );

  const handleSend = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? input).trim();
      if (!text || !profile || busy) return;
      setInput('');
      setVoiceNotice(null);
      setBusy(true);

      const userMsg: OrbisChatMessage = {
        id: makeMsgId('usr'),
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);

      try {
        const activeCtx = (await refreshContext()) || ctx;
        if (!activeCtx) {
          setMessages((prev) => [
            ...prev,
            {
              id: makeMsgId('orb'),
              role: 'orbis',
              text: 'Workspace is still loading. Try again in a moment.',
              engine: 'core',
              createdAt: new Date().toISOString(),
            },
          ]);
          return;
        }

        // Daily / Morning Brief shortcut
        if (/\b(morning brief|daily brief|briefing|status report|summary)\b/i.test(text)) {
          const brief = buildBriefSummary(activeCtx);
          setMessages((prev) => [
            ...prev,
            {
              id: makeMsgId('orb'),
              role: 'orbis',
              text: brief,
              engine: 'core',
              createdAt: new Date().toISOString(),
            },
          ]);
          playOrbisCue('reply', soundCues);
          maybeSpeak(brief);
          return;
        }

        const parsed = parseOrbisInput(text, activeCtx.history, activeCtx.aliases);

        if (parsed.intent === 'action' && parsed.actions.length > 0) {
          setDrafts((prev) => {
            const next = { ...prev };
            for (const a of parsed.actions) next[a.id] = { ...a };
            return next;
          });
          setOriginals((prev) => {
            const next = { ...prev };
            for (const a of parsed.actions) next[a.id] = { ...a };
            return next;
          });
          const label =
            parsed.actions.length === 1
              ? 'Review & edit before I save it locally:'
              : `I prepared ${parsed.actions.length} local actions — review & confirm:`;
          setMessages((prev) => [
            ...prev,
            {
              id: makeMsgId('orb'),
              role: 'orbis',
              text: label,
              engine: 'core',
              actions: parsed.actions,
              executedIds: [],
              createdAt: new Date().toISOString(),
            },
          ]);
          playOrbisCue('reply', soundCues);
          maybeSpeak('Ready for your confirmation.');
          return;
        }

        if (parsed.intent === 'query') {
          const answer = answerOrbisQuery(parsed, activeCtx);
          setMessages((prev) => [
            ...prev,
            {
              id: makeMsgId('orb'),
              role: 'orbis',
              text: answer,
              engine: 'core',
              createdAt: new Date().toISOString(),
            },
          ]);
          playOrbisCue('reply', soundCues);
          maybeSpeak(answer);
          return;
        }

        if (isNeuralReady()) {
          const snapshot = buildGroundedPromptContext(activeCtx);
          const recentTurns = messages.slice(-4).map((m) => ({
            role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
            content: m.text,
          }));
          const reply = await askNeuralOrbis(text, snapshot, recentTurns);
          setMessages((prev) => [
            ...prev,
            {
              id: makeMsgId('orb'),
              role: 'orbis',
              text: reply,
              engine: 'neural',
              createdAt: new Date().toISOString(),
            },
          ]);
          playOrbisCue('reply', soundCues);
          maybeSpeak(reply);
          return;
        }

        const fallback =
          'Running in instant Core mode. Try "50rs for Snack", "buy 2kg rice", "Morning Brief", or "balance".\nOpen Engine settings above to enable the on-device WebGPU Qwen2.5 model for natural conversation.';
        setMessages((prev) => [
          ...prev,
          {
            id: makeMsgId('orb'),
            role: 'orbis',
            text: fallback,
            engine: 'core',
            createdAt: new Date().toISOString(),
          },
        ]);
      } catch (err) {
        playOrbisCue('error', soundCues);
        setMessages((prev) => [
          ...prev,
          {
            id: makeMsgId('orb'),
            role: 'orbis',
            text: `Local error: ${err instanceof Error ? err.message : 'Something went wrong.'}`,
            engine: 'core',
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [busy, ctx, input, maybeSpeak, messages, profile, refreshContext, soundCues]
  );

  const toggleVoiceListen = useCallback(() => {
    if (listening) {
      stopListening();
      return;
    }
    setVoiceNotice(null);
    stopOrbisSpeech();
    if (!voiceSupported) {
      setVoiceNotice('Voice input is not supported in this browser. Type your command anytime.');
      playOrbisCue('error', soundCues);
      return;
    }
    playOrbisCue('listen', soundCues);
    setListening(true);
    setInterimText('Listening...');
    voiceRef.current = startVoiceCapture({
      lang: 'en-IN',
      onInterim: (t) => setInterimText(t),
      onFinal: (finalText) => {
        setListening(false);
        setInterimText('');
        voiceRef.current = null;
        handleSend(finalText);
      },
      onError: (reason) => {
        setListening(false);
        setInterimText('');
        voiceRef.current = null;
        setVoiceNotice(reason);
        playOrbisCue('error', soundCues);
      },
      onEnd: () => {
        setListening(false);
        setInterimText('');
        voiceRef.current = null;
      },
    });
  }, [handleSend, listening, soundCues, stopListening, voiceSupported]);

  // Trigger auto-listen when opened via Hub Mic button
  useEffect(() => {
    if (!isOpen || !autoListenNonce || handledListenNonce.current === autoListenNonce) return;
    handledListenNonce.current = autoListenNonce;
    const t = window.setTimeout(() => toggleVoiceListen(), 120);
    return () => window.clearTimeout(t);
  }, [isOpen, autoListenNonce, toggleVoiceListen]);

  // Auto-submit wake-phrase command when "Hey Orbis, <cmd>" fires
  useEffect(() => {
    if (!isOpen || !pendingVoiceCommand) return;
    const cmd = pendingVoiceCommand;
    onConsumePendingCommand?.();
    const t = window.setTimeout(() => handleSend(cmd), 100);
    return () => window.clearTimeout(t);
  }, [isOpen, pendingVoiceCommand, onConsumePendingCommand, handleSend]);

  if (!isOpen) return null;

  const updateDraft = (actionId: string, patch: Partial<OrbisAction>) => {
    setDrafts((prev) => {
      const curr = prev[actionId];
      if (!curr) return prev;
      return { ...prev, [actionId]: { ...curr, ...patch } as OrbisAction };
    });
  };

  const handleConfirmAction = async (msgId: string, actionId: string) => {
    if (!profile) return;
    const action = drafts[actionId];
    const original = originals[actionId];
    if (!action) return;

    setBusy(true);
    try {
      const res = await executeOrbisAction(
        profile.id,
        profile.name,
        profile.currency || 'INR',
        action
      );

      let learnedNote = '';
      if (action.kind === 'add_transaction' && original?.kind === 'add_transaction') {
        const changed =
          action.category !== original.category ||
          (action.subCategory || '') !== (original.subCategory || '') ||
          action.account !== original.account ||
          action.txType !== original.txType;
        const token = action.sourceToken || action.notes.split(/\s+/)[0];
        if (changed && token && token.trim().length >= 2) {
          const updatedAliases = await learnOrbisAlias(profile.id, token, {
            category: action.category,
            subCategory: action.subCategory,
            account: action.account,
            txType: action.txType,
          });
          setCtx((prev) => (prev ? { ...prev, aliases: updatedAliases } : prev));
          learnedNote = ` Learned "${token.toLowerCase()}" → ${action.category}${
            action.subCategory ? ` › ${action.subCategory}` : ''
          }.`;
        }
      }

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msgId
            ? { ...m, executedIds: [...(m.executedIds || []), actionId] }
            : m
        ),
        {
          id: makeMsgId('orb'),
          role: 'orbis',
          text: `${res.message}${learnedNote}`,
          engine: 'core',
          undo: res.undo,
          createdAt: new Date().toISOString(),
        },
      ]);

      playOrbisCue('confirm', soundCues);
      maybeSpeak(res.message);
      onDataMutated();
      if (res.navigateTo) {
        onSelectApp(res.navigateTo);
        onClose();
      } else {
        await refreshContext();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAll = async (msg: OrbisChatMessage) => {
    const remaining = (msg.actions || []).filter((a) => !(msg.executedIds || []).includes(a.id));
    for (const a of remaining) {
      await handleConfirmAction(msg.id, a.id);
    }
  };

  const handleUndo = async (msg: OrbisChatMessage) => {
    if (!profile || !msg.undo) return;
    setBusy(true);
    try {
      const text = await undoOrbisAction(
        profile.id,
        profile.name,
        profile.currency || 'INR',
        msg.undo
      );
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msg.id ? { ...m, undo: undefined } : m)),
        {
          id: makeMsgId('orb'),
          role: 'orbis',
          text,
          engine: 'core',
          createdAt: new Date().toISOString(),
        },
      ]);
      onDataMutated();
      await refreshContext();
    } finally {
      setBusy(false);
    }
  };

  const orbMode: OrbisOrbMode =
    busy || neural.phase === 'downloading' || neural.phase === 'generating'
      ? 'thinking'
      : listening
      ? 'listening'
      : speaking
      ? 'speaking'
      : 'active';

  const engineBadge = (() => {
    if (listening) {
      return { label: 'Listening', cls: 'bg-rose-500/18 text-rose-300 border-rose-400/45' };
    }
    if (speaking) {
      return { label: 'Speaking', cls: 'bg-sky-500/18 text-sky-300 border-sky-400/45' };
    }
    if (neural.phase === 'downloading') {
      return {
        label: `Loading ${Math.round(neural.progress * 100)}%`,
        cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
      };
    }
    if (neural.phase === 'generating') {
      return { label: 'Neural Thinking', cls: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45' };
    }
    if (neural.phase === 'ready') {
      return { label: 'Neural Active', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35' };
    }
    return { label: 'Core Ready', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' };
  })();

  const liveStatsLine = (() => {
    if (!ctx) return '';
    const today = todayIso();
    const due = (ctx.tasks?.tasks || []).filter(
      (t) => !t.deletedAt && t.status !== 'done' && t.dueDate && t.dueDate <= today
    ).length;
    const buy = (ctx.tasks?.groceryItems || []).filter((g) => g.stockStatus === 'out_of_stock').length;
    const habits = ctx.habits?.habits || [];
    const done = habits.filter((h) => h.completedDates.includes(today)).length;
    return `${due} due · ${buy} to buy · ${done}/${habits.length} habits`;
  })();

  const categories = ctx?.history.categories || ['Food', 'Grocery', 'Bills', 'Transport', 'Others'];
  const accounts = ctx?.history.accounts?.length ? ctx.history.accounts : ['Cash'];
  const neuralActive = neural.phase === 'ready' || neural.phase === 'generating';

  return (
    <div
      className="orbit-sheet-fade fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/68 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ORBIS Local AI Assistant"
        className="orbit-enter-soft w-full sm:max-w-xl max-h-[88dvh] sm:max-h-[84dvh] flex flex-col rounded-t-[26px] sm:rounded-[26px] bg-orbit-card border border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.58)] overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <OrbisCoreOrb size="sm" mode={orbMode} neuralActive={neuralActive} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold tracking-[0.06em] text-white">ORBIS</h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${engineBadge.cls}`}>
                  {engineBadge.label}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                100% Local AI · Zero Tokens
                <span className="hidden sm:inline"> · Vault Excluded</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {ttsSupported && (
              <button
                type="button"
                onClick={() => {
                  const next = !speakReplies;
                  setSpeakReplies(next);
                  try {
                    localStorage.setItem(PREF_TTS_KEY, next ? '1' : '0');
                  } catch {
                    // ignore
                  }
                  if (!next) stopOrbisSpeech();
                }}
                aria-label={speakReplies ? 'Mute ORBIS voice replies' : 'Enable ORBIS voice replies'}
                aria-pressed={speakReplies}
                title={speakReplies ? 'Voice replies ON (OS TTS)' : 'Voice replies OFF'}
                className={`orbit-tap w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
                  speakReplies
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                    : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                }`}
              >
                {speakReplies ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  if (profile) {
                    try {
                      localStorage.removeItem(chatKey(profile.id));
                    } catch {
                      // ignore
                    }
                  }
                }}
                aria-label="Clear ORBIS chat"
                title="Clear recent chat"
                className="orbit-tap w-8 h-8 rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setEnginePanelOpen((v) => !v)}
              aria-expanded={enginePanelOpen}
              title="Local AI Engine, Voice & Memory"
              className={`orbit-tap px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                enginePanelOpen
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Engine</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close ORBIS"
              className="orbit-tap w-8 h-8 rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Local AI Engine / Voice / Wake-Word Manager */}
        {enginePanelOpen && (
          <div className="shrink-0 px-4 py-3.5 border-b border-white/8 bg-orbit-bg/75 space-y-3 text-xs max-h-[45dvh] overflow-y-auto">
            <div className="flex items-start gap-2 text-[11px] text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong>Privacy honesty:</strong> Core parsing, Neural Qwen2.5 LLM (WebGPU), and OS voice replies run 100% locally.
                Browser mic recognition uses your browser/OS speech engine — opt-in only.
              </p>
            </div>

            {/* Voice & Wake Word Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!voiceSupported}
                onClick={() => onToggleWake(!wakeEnabled)}
                className={`orbit-tap p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  wakeEnabled
                    ? 'border-rose-400/50 bg-rose-500/12 text-rose-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Radio className={`w-4 h-4 shrink-0 ${wakeEnabled ? 'animate-pulse text-rose-300' : 'text-slate-400'}`} />
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold truncate">&ldquo;Hey Orbis&rdquo; Wake Word</span>
                    <span className="block text-[10px] text-slate-400">
                      {voiceSupported ? (wakeEnabled ? 'Listening in tab' : 'Off (click to enable)') : 'Unsupported browser'}
                    </span>
                  </span>
                </span>
                <span className={`text-[10px] font-bold ${wakeEnabled ? 'text-rose-300' : 'text-slate-500'}`}>
                  {wakeEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !soundCues;
                  setSoundCues(next);
                  try {
                    localStorage.setItem(PREF_FX_KEY, next ? '1' : '0');
                  } catch {
                    // ignore
                  }
                  if (next) playOrbisCue('wake', true);
                }}
                className={`orbit-tap p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                  soundCues
                    ? 'border-emerald-400/45 bg-emerald-500/10 text-emerald-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-200'
                }`}
              >
                <span>
                  <span className="block text-[11px] font-bold">HUD Sound Chimes</span>
                  <span className="block text-[10px] text-slate-400">Subtle synthesized tones</span>
                </span>
                <span className={`text-[10px] font-bold ${soundCues ? 'text-emerald-300' : 'text-slate-500'}`}>
                  {soundCues ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {NEURAL_MODELS.map((m) => {
                const picked = selectedModelId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedModelId(m.id)}
                    className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                      picked
                        ? 'border-cyan-400/50 bg-cyan-500/12'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-[11px]">{m.label}</span>
                      <span className="text-[10px] font-mono text-slate-400">{m.sizeLabel}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5">{m.vramLabel} · {m.note}</p>
                  </button>
                );
              })}
            </div>

            {neural.phase === 'downloading' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-cyan-300 font-mono">
                  <span className="truncate pr-2">{neural.message}</span>
                  <span>{Math.round(neural.progress * 100)}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-200"
                    style={{ width: `${Math.max(3, Math.round(neural.progress * 100))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {neural.phase === 'ready' || neural.phase === 'generating' ? (
                <button
                  type="button"
                  onClick={() => unloadNeuralModel()}
                  className="orbit-tap px-3 py-1.5 rounded-xl border border-amber-500/35 bg-amber-500/12 text-amber-200 text-[11px] font-semibold cursor-pointer"
                >
                  Unload GPU Model
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!neural.webGpuAvailable || neural.phase === 'downloading'}
                  onClick={() => loadNeuralModel(selectedModelId)}
                  className="orbit-tap px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5" />
                  {neural.webGpuAvailable ? 'Enable Local Neural AI' : 'WebGPU Not Available'}
                </button>
              )}

              {ctx && ctx.aliases.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!profile) return;
                    await clearOrbisAliases(profile.id);
                    await refreshContext();
                  }}
                  className="orbit-tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-white/10 text-[11px] text-slate-300 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear Learned ({ctx.aliases.length})
                </button>
              )}
            </div>

            {neural.phase === 'error' && (
              <p className="text-[11px] text-rose-300">{neural.message}</p>
            )}
          </div>
        )}

        {/* Chat Stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 min-h-[240px]">
          {messages.length === 0 && (
            <div className="py-5 text-center space-y-4">
              <div className="flex justify-center">
                <OrbisCoreOrb size="lg" mode={orbMode} neuralActive={neuralActive} />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-[11px] font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  {liveStatsLine || 'ORBIS Core online locally'}
                </div>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Speak or type to log expenses, transfers, groceries, tasks, reminders, or runs — or ask about your workspace.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => handleSend('Morning Brief')}
                  className="orbit-tap inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/12 hover:bg-cyan-500/20 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                >
                  <Sun className="w-3 h-3" />
                  Daily Brief
                </button>
                {STARTER_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSend(chip)}
                    className="orbit-tap px-3 py-1.5 rounded-full border border-white/12 bg-white/[0.04] hover:bg-emerald-500/15 hover:border-emerald-500/40 text-[11px] font-medium text-slate-200 cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] px-3.5 py-2 rounded-2xl rounded-br-md bg-emerald-500/20 border border-emerald-500/35 text-xs text-white font-medium">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const unconfirmed = (msg.actions || []).filter(
              (a) => !(msg.executedIds || []).includes(a.id)
            );

            return (
              <div key={msg.id} className="space-y-2 max-w-[95%]">
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-md bg-white/[0.04] border border-white/10 text-xs text-slate-100 whitespace-pre-line leading-relaxed">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      ORBIS · {msg.engine === 'neural' ? 'Neural GPU' : 'Core'}
                    </span>
                    {msg.undo && (
                      <button
                        type="button"
                        onClick={() => handleUndo(msg)}
                        className="orbit-tap inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/14 text-[10px] font-semibold text-amber-300 cursor-pointer"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        Undo
                      </button>
                    )}
                  </div>
                  {msg.text}
                </div>

                {(msg.actions || []).map((orig) => {
                  const done = (msg.executedIds || []).includes(orig.id);
                  const draft = drafts[orig.id] || orig;
                  return (
                    <div
                      key={orig.id}
                      className={`p-3 rounded-2xl border space-y-2.5 text-xs ${
                        done
                          ? 'border-emerald-500/30 bg-emerald-500/8 opacity-75'
                          : 'border-cyan-400/30 bg-orbit-bg/85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                          {draft.kind.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate">
                          {Math.round(draft.confidence * 100)}% · {draft.reason}
                        </span>
                      </div>

                      {draft.kind === 'add_transaction' && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <select
                            aria-label="Transaction Type"
                            disabled={done}
                            value={draft.txType}
                            onChange={(e) =>
                              updateDraft(orig.id, { txType: e.target.value as TransactionType })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          >
                            <option value="expense">Expense</option>
                            <option value="income">Income</option>
                            <option value="transfer">Transfer</option>
                          </select>

                          <input
                            aria-label="Amount"
                            type="number"
                            step="any"
                            min="0"
                            disabled={done}
                            value={draft.amount}
                            onChange={(e) =>
                              updateDraft(orig.id, { amount: Number(e.target.value) || 0 })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs font-mono text-white"
                          />

                          {draft.txType !== 'transfer' ? (
                            <select
                              aria-label="Category"
                              disabled={done}
                              value={draft.category}
                              onChange={(e) => updateDraft(orig.id, { category: e.target.value })}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                            >
                              {Array.from(new Set([...categories, draft.category])).map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <select
                              aria-label="To Account"
                              disabled={done}
                              value={(draft as OrbisTransactionAction).toAccount || ''}
                              onChange={(e) => updateDraft(orig.id, { toAccount: e.target.value })}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                            >
                              {Array.from(new Set([...accounts, draft.toAccount || 'Savings'])).map(
                                (a) => (
                                  <option key={a} value={a}>
                                    → {a}
                                  </option>
                                )
                              )}
                            </select>
                          )}

                          <select
                            aria-label="Account"
                            disabled={done}
                            value={draft.account}
                            onChange={(e) => updateDraft(orig.id, { account: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          >
                            {Array.from(new Set([...accounts, draft.account])).map((a) => (
                              <option key={a} value={a}>
                                {a}
                              </option>
                            ))}
                          </select>

                          <input
                            aria-label="Notes"
                            disabled={done}
                            value={draft.notes}
                            placeholder="Note"
                            onChange={(e) => updateDraft(orig.id, { notes: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />

                          <input
                            aria-label="Date"
                            type="date"
                            disabled={done}
                            value={draft.date}
                            onChange={(e) => updateDraft(orig.id, { date: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />

                          {draft.txType !== 'transfer' && (
                            <input
                              aria-label="Sub-category"
                              disabled={done}
                              value={draft.subCategory || ''}
                              placeholder="Sub-category (optional)"
                              onChange={(e) => updateDraft(orig.id, { subCategory: e.target.value })}
                              className="col-span-2 sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
                            />
                          )}
                        </div>
                      )}

                      {draft.kind === 'add_grocery' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input
                            aria-label="Item name"
                            disabled={done}
                            value={draft.name}
                            onChange={(e) => updateDraft(orig.id, { name: e.target.value })}
                            className="col-span-2 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                          <input
                            aria-label="Quantity"
                            disabled={done}
                            value={draft.qty}
                            placeholder="Qty (e.g. 2 kg)"
                            onChange={(e) => updateDraft(orig.id, { qty: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                          <select
                            aria-label="Stock status"
                            disabled={done}
                            value={draft.stockStatus}
                            onChange={(e) =>
                              updateDraft(orig.id, {
                                stockStatus: e.target.value as 'out_of_stock' | 'running_low',
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          >
                            <option value="out_of_stock">Need to Buy</option>
                            <option value="running_low">Running Low</option>
                          </select>
                        </div>
                      )}

                      {draft.kind === 'add_task' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input
                            aria-label="Task title"
                            disabled={done}
                            value={draft.title}
                            onChange={(e) => updateDraft(orig.id, { title: e.target.value })}
                            className="col-span-2 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                          <input
                            aria-label="Due date"
                            type="date"
                            disabled={done}
                            value={draft.dueDate || ''}
                            onChange={(e) => updateDraft(orig.id, { dueDate: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                          <select
                            aria-label="Priority"
                            disabled={done}
                            value={draft.priority}
                            onChange={(e) =>
                              updateDraft(orig.id, {
                                priority: e.target.value as 'low' | 'medium' | 'high' | 'urgent',
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                        </div>
                      )}

                      {draft.kind === 'add_reminder' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input
                            aria-label="Reminder title"
                            disabled={done}
                            value={draft.title}
                            onChange={(e) => updateDraft(orig.id, { title: e.target.value })}
                            className="col-span-2 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                          <input
                            aria-label="Reminder date"
                            type="date"
                            disabled={done}
                            value={draft.date}
                            onChange={(e) => updateDraft(orig.id, { date: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                          <input
                            aria-label="Reminder time"
                            type="time"
                            disabled={done}
                            value={draft.time || ''}
                            onChange={(e) => updateDraft(orig.id, { time: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                        </div>
                      )}

                      {draft.kind === 'log_run' && (
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            aria-label="Distance km"
                            type="number"
                            step="0.1"
                            disabled={done}
                            value={draft.distanceKm}
                            onChange={(e) =>
                              updateDraft(orig.id, { distanceKm: Number(e.target.value) || 0 })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs font-mono text-white"
                          />
                          <input
                            aria-label="Duration minutes"
                            type="number"
                            disabled={done}
                            value={draft.durationMin}
                            onChange={(e) =>
                              updateDraft(orig.id, { durationMin: Number(e.target.value) || 0 })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs font-mono text-white"
                          />
                          <input
                            aria-label="Run date"
                            type="date"
                            disabled={done}
                            value={draft.date}
                            onChange={(e) => updateDraft(orig.id, { date: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white"
                          />
                        </div>
                      )}

                      {draft.kind === 'toggle_habit' && (
                        <div className="text-xs text-slate-200">
                          Toggle <strong>{draft.habitName}</strong> for {draft.date}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-[11px] text-slate-400 font-mono">
                          {draft.kind === 'add_transaction'
                            ? `${formatMoney(draft.amount, ctx?.currency || profile?.currency || 'INR')} → ${
                                draft.txType === 'transfer' ? draft.toAccount : draft.category
                              }`
                            : draft.kind === 'log_run' && draft.distanceKm > 0
                            ? `${(draft.durationMin / draft.distanceKm).toFixed(2)} min/km`
                            : ''}
                        </span>
                        {done ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            Saved
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleConfirmAction(msg.id, orig.id)}
                            className="orbit-tap px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {draft.kind === 'navigate' ? (
                              <>
                                Open <ArrowRight className="w-3 h-3" />
                              </>
                            ) : (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Confirm
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {unconfirmed.length > 1 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleConfirmAll(msg)}
                    className="orbit-tap w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Confirm All ({unconfirmed.length})
                  </button>
                )}
              </div>
            );
          })}

          {listening && (
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-200">
              <span className="inline-flex items-center gap-[3px] h-4 shrink-0" aria-hidden="true">
                <span className="orbis-eq-bar w-0.5 h-2 rounded-full bg-rose-300" style={{ animationDelay: '0ms' }} />
                <span className="orbis-eq-bar w-0.5 h-4 rounded-full bg-rose-300" style={{ animationDelay: '120ms' }} />
                <span className="orbis-eq-bar w-0.5 h-3 rounded-full bg-amber-300" style={{ animationDelay: '240ms' }} />
                <span className="orbis-eq-bar w-0.5 h-4 rounded-full bg-rose-300" style={{ animationDelay: '360ms' }} />
                <span className="orbis-eq-bar w-0.5 h-2 rounded-full bg-amber-300" style={{ animationDelay: '480ms' }} />
              </span>
              <span className="truncate">{interimText || 'Listening...'}</span>
            </div>
          )}

          {busy && (
            <div className="flex items-center gap-2 text-xs text-cyan-300 px-1">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
              ORBIS is processing locally...
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="shrink-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] border-t border-white/8 bg-orbit-sidebar/70"
        >
          {voiceNotice && (
            <p className="text-[10.5px] text-amber-300 px-1 pb-1.5">{voiceNotice}</p>
          )}
          <div className="flex items-center gap-2 rounded-2xl bg-orbit-bg border border-white/12 px-2.5 py-1.5 focus-within:border-cyan-400/55 transition">
            <button
              type="button"
              onClick={toggleVoiceListen}
              aria-label={listening ? 'Stop voice listening' : 'Start voice command'}
              aria-pressed={listening}
              title={voiceSupported ? 'Push-to-talk voice command' : 'Voice input unavailable in this browser'}
              className={`orbit-tap w-8 h-8 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                listening
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-white/[0.06] text-cyan-300 hover:bg-cyan-500/20'
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Try "50rs for Snack" or "balance"...'
              className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none py-1.5"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy}
              aria-label="Send to ORBIS"
              className="orbit-tap w-8 h-8 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 flex items-center justify-center shrink-0 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between px-1 pt-1.5 text-[10px] text-slate-500">
            <span className="hidden sm:inline">Alt+O anywhere · Esc to close</span>
            <span className="sm:hidden">On-device AI · Zero tokens</span>
            <span>{ctx ? `${ctx.aliases.length} learned rules` : 'Loading local index...'}</span>
          </div>
        </form>
      </div>
    </div>
  );
};
