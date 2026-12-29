import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Trash2,
  X,
  ArrowRight,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sun,
  MessageSquare,
  AudioWaveform,
  Layers,
} from 'lucide-react';
import { parseOrbisInput, todayIso } from '../core/orbis/parser';
import { parseBrainDump, looksLikeBrainDump } from '../core/orbis/brainDump';
import { OrbisBrainDumpPanel } from './OrbisBrainDumpPanel';
import {
  buildGroundedPromptContext,
  executeOrbisAction,
  executeOrbisBatchActions,
  learnOrbisAlias,
  loadOrbisContext,
  undoOrbisAction,
  type OrbisContextData,
} from '../core/orbis/store';
import {
  buildConversationalQueryReply,
  buildConversationalSummary,
  tryCoreConversation,
} from '../core/orbis/conversation';
import {
  askNeuralOrbis,
  getNeuralStatus,
  isNeuralReady,
  subscribeNeuralStatus,
} from '../core/orbis/neuralEngine';
import {
  askGeminiOrbis,
  loadOrbisAiConfig,
  subscribeOrbisAiConfig,
} from '../core/orbis/geminiEngine';
import { speakWithGeminiTts } from '../core/orbis/geminiTts';
import {
  ensureMicrophonePermission,
  isVoiceInputSupported,
  isVoiceOutputSupported,
  loadOrbisVoicePrefs,
  saveOrbisVoicePrefs,
  speakOrbisText,
  startVoiceCapture,
  stopOrbisSpeech,
  type OrbisVoicePrefs,
  type VoiceCaptureHandle,
} from '../core/orbis/voiceEngine';
import { playOrbisCue } from '../core/orbis/audioCue';
import { formatMoney } from '../core/currency';
import type {
  NeuralStatus,
  OrbisAction,
  OrbisAiConfig,
  OrbisChatMessage,
  OrbisTransactionAction,
} from '../core/orbis/types';
import type { UserProfile, ThemeMode } from '../core/types';
import type { TransactionType } from '../micro-apps/finance/types';
import { OrbisCoreOrb, type OrbisOrbMode } from './OrbisCoreOrb';
import { OrbisVoiceStage } from './OrbisVoiceStage';
import { OrbisFollowUpBar, OrbisPlanCard } from './OrbisPlanCard';
import {
  buildAgentPlan,
  commitAgentPlan,
  detectPlanIntent,
  formatPlanWalkthrough,
  type OrbisPlanDraft,
} from '../core/orbis/agentPlanner';
import { buildTripWhatsAppUrl, publishSharedTrip } from '../core/sharedTrip';

interface OrbisAssistantProps {
  isOpen: boolean;
  profile: UserProfile | null;
  theme?: ThemeMode;
  syncVersion: number;
  autoListenNonce?: number;
  pendingVoiceCommand?: string | null;
  onConsumePendingCommand?: () => void;
  onClose: () => void;
  onOpenSettings: () => void;
  onDataMutated: () => void;
  onSelectApp: (appId: string) => void;
  onThinkingChange?: (thinking: boolean) => void;
  onNeuralActiveChange?: (active: boolean) => void;
}

const STARTER_PROMPTS = [
  '50rs for Snack',
  'Plan a trip to Ooty',
  'Balance',
  'Need to buy',
  'Due today',
  'Ran 5km in 28m',
];

const chatKey = (profileId: string) => `orbisChatHistory::${profileId}`;
const makeMsgId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

/**
 * Focused, clutter-free ORBIS chat HUD.
 * All AI provider, Gemini API key, Local GPU model, Voice, Wake-word, Chimes,
 * and Daily Summary settings live cleanly inside App Settings → ORBIS AI.
 */
export const OrbisAssistant: React.FC<OrbisAssistantProps> = ({
  isOpen,
  profile,
  theme = 'dark',
  syncVersion,
  autoListenNonce = 0,
  pendingVoiceCommand = null,
  onConsumePendingCommand,
  onClose,
  onOpenSettings,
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
  const [neural, setNeural] = useState<NeuralStatus>(() => getNeuralStatus());
  const [aiCfg, setAiCfg] = useState<OrbisAiConfig>(() => loadOrbisAiConfig());
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [voicePrefs, setVoicePrefs] = useState<OrbisVoicePrefs>(() => loadOrbisVoicePrefs());
  const [displayMode, setDisplayMode] = useState<'chat' | 'orb' | 'dump'>(() =>
    theme === 'jarvis' ? 'orb' : 'chat'
  );
  const [dumpSeedText, setDumpSeedText] = useState('');
  const [lastCaption, setLastCaption] = useState('');
  const [captionProgress, setCaptionProgress] = useState(0);

  const voiceSupported = isVoiceInputSupported();
  const ttsSupported = isVoiceOutputSupported();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const voiceRef = useRef<VoiceCaptureHandle | null>(null);
  const handledListenNonce = useRef(0);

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

  useEffect(() => {
    if (!profile) return;
    try {
      const slim = messages.slice(-20).map((m) => ({
        ...m,
        actions:
          m.actions && m.executedIds && m.executedIds.length === m.actions.length
            ? undefined
            : m.actions,
        planDraft: m.planSaved ? undefined : m.planDraft,
      }));
      localStorage.setItem(chatKey(profile.id), JSON.stringify(slim));
    } catch {
      // ignore storage quota errors
    }
  }, [messages, profile?.id]);

  useEffect(() => subscribeOrbisAiConfig(setAiCfg), []);

  useEffect(() => {
    return subscribeNeuralStatus((s) => {
      setNeural(s);
      onNeuralActiveChange?.(s.phase === 'ready' || s.phase === 'generating');
    });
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
    const freshVoice = loadOrbisVoicePrefs();
    setVoicePrefs(freshVoice);
    setAiCfg(loadOrbisAiConfig());
    if (theme === 'jarvis') setDisplayMode('orb');
    refreshContext().catch(() => {});
    playOrbisCue('wake', freshVoice.soundCues);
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
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy, interimText]);

  const maybeSpeak = useCallback(
    (text: string) => {
      setLastCaption(text);
      setCaptionProgress(0);
      if (!voicePrefs.speakReplies) return;
      const handleProgress = (ratio: number, spokenText: string) => {
        setLastCaption(spokenText);
        setCaptionProgress(ratio);
      };
      if (aiCfg.useGeminiVoice && aiCfg.geminiApiKey.trim()) {
        speakWithGeminiTts({
          text,
          apiKey: aiCfg.geminiApiKey,
          voiceName: aiCfg.geminiVoiceName,
          ttsModel: aiCfg.geminiTtsModel,
          onStateChange: setSpeaking,
          onProgress: handleProgress,
        }).catch(() => {
          if (ttsSupported) speakOrbisText(text, setSpeaking, voicePrefs, handleProgress);
        });
        return;
      }
      if (ttsSupported) speakOrbisText(text, setSpeaking, voicePrefs, handleProgress);
    },
    [aiCfg, ttsSupported, voicePrefs]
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

      const pushReply = (reply: string, engine: OrbisChatMessage['engine'] = 'core') => {
        setMessages((prev) => [
          ...prev,
          { id: makeMsgId('orb'), role: 'orbis', text: reply, engine, createdAt: new Date().toISOString() },
        ]);
        playOrbisCue('reply', voicePrefs.soundCues);
        maybeSpeak(reply);
      };

      try {
        const activeCtx = (await refreshContext()) || ctx;
        if (!activeCtx) {
          pushReply('Your workspace is still loading — give me a second and try again.');
          return;
        }

        if (/\b(morning brief|daily brief|briefing|status report|summary)\b/i.test(text)) {
          pushReply(buildConversationalSummary(activeCtx, profile.name));
          return;
        }

        const planMatch = detectPlanIntent(text);
        if (planMatch) {
          if (planMatch.missingPrompt) {
            setMessages((prev) => [
              ...prev,
              {
                id: makeMsgId('orb'),
                role: 'orbis',
                text: planMatch.missingPrompt!,
                engine: 'core',
                quickReplies: planMatch.quickReplies,
                createdAt: new Date().toISOString(),
              },
            ]);
            setDisplayMode('chat');
            playOrbisCue('reply', voicePrefs.soundCues);
            maybeSpeak(planMatch.missingPrompt!);
            return;
          }
          const plan = await buildAgentPlan(planMatch, aiCfg, activeCtx.history.hubAccount);
          const intro = `I built a structured ${plan.title} for ${plan.targetAppLabel}. Review the preview below and save it when you are ready.`;
          setMessages((prev) => [
            ...prev,
            {
              id: makeMsgId('orb'),
              role: 'orbis',
              text: intro,
              engine: plan.sourceEngine === 'gemini' ? 'gemini' : 'core',
              planDraft: plan,
              createdAt: new Date().toISOString(),
            },
          ]);
          setDisplayMode('chat');
          playOrbisCue('reply', voicePrefs.soundCues);
          maybeSpeak(intro);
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
              ? 'Got it — take a quick look below and confirm when you are ready.'
              : `Got it — I lined up ${parsed.actions.length} updates below. Review them and hit Confirm whenever you are ready.`;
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
          // Show editable preview cards automatically even when in Voice Stage mode
          setDisplayMode('chat');
          playOrbisCue('reply', voicePrefs.soundCues);
          maybeSpeak('Ready for your confirmation.');
          return;
        }

        // In Gemini mode, let Gemini handle open-ended queries too when user has a key; Core handles instant structured queries!
        if (parsed.intent === 'query') {
          pushReply(buildConversationalQueryReply(parsed, activeCtx, profile.name));
          return;
        }

        const recentTurns = messages.slice(-6).map((m) => ({
          role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.text,
        }));
        const snapshot = buildGroundedPromptContext(activeCtx);

        // 1. Gemini BYO-Key (if selected & key configured)
        if (aiCfg.provider === 'gemini') {
          if (aiCfg.geminiApiKey.trim()) {
            try {
              const reply = await askGeminiOrbis(text, snapshot, recentTurns, aiCfg, profile.name);
              pushReply(reply, 'gemini');
              return;
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Gemini request failed.';
              const fallbackChat = tryCoreConversation(text, activeCtx, profile.name);
              pushReply(
                fallbackChat
                  ? `${fallbackChat}\n(Gemini note: ${msg})`
                  : `Could not reach Gemini right now (${msg}). You can check your key in Settings → ORBIS AI.`
              );
              return;
            }
          }
          pushReply(
            'Gemini is selected, but no API key is saved yet. Tap the gear icon above and add your key under Advanced Settings.'
          );
          return;
        }

        // 2. Local GPU WebLLM (if loaded)
        if (isNeuralReady()) {
          const reply = await askNeuralOrbis(text, snapshot, recentTurns);
          pushReply(reply, 'neural');
          return;
        }

        // 3. Built-in conversational Core fallback
        const chatReply = tryCoreConversation(text, activeCtx, profile.name);
        if (chatReply) {
          pushReply(chatReply);
          return;
        }

        pushReply(
          'I am right here locally! You can ask about your day, balance, or pantry, or log entries like "50rs for Snack". For deeper open chat, pick Local GPU or Gemini inside Settings.'
        );
      } catch (err) {
        playOrbisCue('error', voicePrefs.soundCues);
        setMessages((prev) => [
          ...prev,
          {
            id: makeMsgId('orb'),
            role: 'orbis',
            text: `Something tripped locally: ${err instanceof Error ? err.message : 'Unknown error.'}`,
            engine: 'core',
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [aiCfg, busy, ctx, input, maybeSpeak, messages, profile, refreshContext, voicePrefs.soundCues]
  );

  const toggleVoiceListen = useCallback(async () => {
    if (listening) {
      stopListening();
      return;
    }
    setVoiceNotice(null);
    stopOrbisSpeech();
    setSpeaking(false);
    setCaptionProgress(0);
    if (!voiceSupported) {
      setVoiceNotice('Voice input is unavailable in this browser. Type your command anytime.');
      playOrbisCue('error', voicePrefs.soundCues);
      return;
    }
    // Proactively trigger the real browser/Electron microphone permission prompt before SpeechRecognition starts!
    const perm = await ensureMicrophonePermission();
    if (!perm.ok) {
      setVoiceNotice(perm.message || 'Microphone permission denied.');
      playOrbisCue('error', voicePrefs.soundCues);
      return;
    }
    playOrbisCue('listen', voicePrefs.soundCues);
    setDisplayMode('orb');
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
        playOrbisCue('error', voicePrefs.soundCues);
      },
      onEnd: () => {
        setListening(false);
        setInterimText('');
        voiceRef.current = null;
      },
    });
  }, [handleSend, listening, stopListening, voicePrefs.soundCues, voiceSupported]);

  useEffect(() => {
    if (!isOpen || !autoListenNonce || handledListenNonce.current === autoListenNonce) return;
    handledListenNonce.current = autoListenNonce;
    const t = window.setTimeout(() => toggleVoiceListen(), 120);
    return () => window.clearTimeout(t);
  }, [isOpen, autoListenNonce, toggleVoiceListen]);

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
      return curr ? { ...prev, [actionId]: { ...curr, ...patch } as OrbisAction } : prev;
    });
  };

  const handleConfirmAction = async (msgId: string, actionId: string) => {
    if (!profile) return;
    const action = drafts[actionId];
    const original = originals[actionId];
    if (!action) return;

    setBusy(true);
    try {
      const res = await executeOrbisAction(profile.id, profile.name, profile.currency || 'INR', action);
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
          learnedNote = ` I will remember "${token.toLowerCase()}" as ${action.category}${
            action.subCategory ? ` › ${action.subCategory}` : ''
          }.`;
        }
      }

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msgId ? { ...m, executedIds: [...(m.executedIds || []), actionId] } : m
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
      playOrbisCue('confirm', voicePrefs.soundCues);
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
    for (const a of remaining) await handleConfirmAction(msg.id, a.id);
  };

  const handleSavePlan = async (msgId: string, plan: OrbisPlanDraft) => {
    if (!profile) return;
    setBusy(true);
    try {
      const followUp = await commitAgentPlan(profile.id, profile.name, profile.currency || 'INR', plan);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, planSaved: true } : m)),
        {
          id: makeMsgId('orb'),
          role: 'orbis',
          text: followUp,
          engine: plan.sourceEngine === 'gemini' ? 'gemini' : 'core',
          followUpPlan: {
            targetAppId: plan.targetAppId,
            targetAppLabel: plan.targetAppLabel,
            plan,
          },
          createdAt: new Date().toISOString(),
        },
      ]);
      playOrbisCue('confirm', voicePrefs.soundCues);
      maybeSpeak(followUp);
      onDataMutated();
      await refreshContext();
    } catch (err) {
      playOrbisCue('error', voicePrefs.soundCues);
      setMessages((prev) => [
        ...prev,
        {
          id: makeMsgId('orb'),
          role: 'orbis',
          text: `Could not save plan: ${err instanceof Error ? err.message : 'Unknown error.'}`,
          engine: 'core',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleShareTripPlan = async (plan: OrbisPlanDraft) => {
    if (!plan.trip) return;
    setBusy(true);
    try {
      const res = await publishSharedTrip(plan.trip);
      try {
        await navigator.clipboard.writeText(res.url);
      } catch {
        // clipboard may be blocked in background tabs
      }
      const wa = buildTripWhatsAppUrl(plan.trip, res.url);
      setMessages((prev) => [
        ...prev,
        {
          id: makeMsgId('orb'),
          role: 'orbis',
          text:
            res.mode === 'cloud'
              ? `Live shareable link created & copied! Friends can view routes, open/close hours, and tick packing items with zero login:\n${res.url}\n\nWhatsApp: ${wa}`
              : `Offline shareable link ready & copied:\n${res.url}`,
          engine: 'core',
          createdAt: new Date().toISOString(),
        },
      ]);
      playOrbisCue('confirm', voicePrefs.soundCues);
    } finally {
      setBusy(false);
    }
  };

  const handleWalkthrough = (plan: OrbisPlanDraft) => {
    const text = formatPlanWalkthrough(plan);
    setMessages((prev) => [
      ...prev,
      {
        id: makeMsgId('orb'),
        role: 'orbis',
        text,
        engine: 'core',
        createdAt: new Date().toISOString(),
      },
    ]);
    playOrbisCue('reply', voicePrefs.soundCues);
    maybeSpeak(text);
  };

  const handleCommitBrainDump = async (actions: OrbisAction[]) => {
    if (!profile || actions.length === 0) return;
    setBusy(true);
    try {
      const res = await executeOrbisBatchActions(
        profile.id,
        profile.name,
        profile.currency || 'INR',
        actions
      );
      setMessages((prev) => [
        ...prev,
        {
          id: makeMsgId('orb'),
          role: 'orbis',
          text: res.message,
          engine: 'core',
          undo: res.undo,
          createdAt: new Date().toISOString(),
        },
      ]);
      setDisplayMode('chat');
      setDumpSeedText('');
      setInput('');
      playOrbisCue('confirm', voicePrefs.soundCues);
      onDataMutated();
      await refreshContext();
    } finally {
      setBusy(false);
    }
  };

  const handleAiSortBrainDump = async (rawText: string): Promise<OrbisAction[] | null> => {
    if (!ctx || !geminiActive) return null;
    try {
      const prompt = `Split this personal brain dump into separate actionable items and reply ONLY with a JSON array of short normalized commands (each under 12 words, e.g. ["pay EB 2000 Friday", "buy milk", "call dentist tomorrow 4pm"]). Never add anything unrelated.\n\nText: ${rawText}`;
      const reply = await askGeminiOrbis(prompt, '', [], aiCfg, profile?.name);
      const match = reply.match(/\[[\s\S]*\]/);
      if (!match) return null;
      const arr = JSON.parse(match[0]);
      if (!Array.isArray(arr)) return null;
      const joined = arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 1).join('\n');
      return joined ? parseBrainDump(joined, ctx.history, ctx.aliases) : null;
    } catch {
      return null;
    }
  };

  const handleUndo = async (msg: OrbisChatMessage) => {
    if (!profile || !msg.undo) return;
    setBusy(true);
    try {
      const text = await undoOrbisAction(profile.id, profile.name, profile.currency || 'INR', msg.undo);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msg.id ? { ...m, undo: undefined } : m)),
        { id: makeMsgId('orb'), role: 'orbis', text, engine: 'core', createdAt: new Date().toISOString() },
      ]);
      onDataMutated();
      await refreshContext();
    } finally {
      setBusy(false);
    }
  };

  const geminiActive = aiCfg.provider === 'gemini' && Boolean(aiCfg.geminiApiKey.trim());
  const neuralActive = aiCfg.provider !== 'gemini' && (neural.phase === 'ready' || neural.phase === 'generating');
  const orbMode: OrbisOrbMode =
    busy || neural.phase === 'downloading' || neural.phase === 'generating'
      ? 'thinking'
      : listening
      ? 'listening'
      : speaking
      ? 'speaking'
      : 'active';

  const engineBadge = listening
    ? { label: 'Listening', cls: 'bg-rose-500/18 text-rose-300 border-rose-400/45' }
    : speaking
    ? { label: 'Speaking', cls: 'bg-sky-500/18 text-sky-300 border-sky-400/45' }
    : geminiActive
    ? { label: 'Gemini', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/40' }
    : neuralActive
    ? { label: 'Local GPU', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35' }
    : { label: 'Core Ready', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' };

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
        className="orbit-enter-soft w-full sm:max-w-xl max-h-[86dvh] sm:max-h-[80dvh] flex flex-col rounded-t-[26px] sm:rounded-[26px] bg-orbit-card border border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.58)] overflow-hidden"
      >
        {/* Clean Minimal Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <OrbisCoreOrb size="sm" mode={orbMode} neuralActive={neuralActive || geminiActive} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold tracking-[0.06em] text-white">ORBIS</h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${engineBadge.cls}`}>
                  {engineBadge.label}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {geminiActive
                  ? `${aiCfg.geminiModel} · Vault Excluded`
                  : aiCfg.provider === 'gemini'
                  ? 'Gemini key missing — tap gear'
                  : neuralActive
                  ? 'Local GPU Qwen2.5 · Offline'
                  : aiCfg.provider === 'neural'
                  ? 'Local GPU not loaded — tap gear'
                  : 'Private On-Device AI'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (displayMode === 'dump') {
                  setDisplayMode('chat');
                } else {
                  setDumpSeedText(input);
                  setDisplayMode('dump');
                }
              }}
              aria-label={displayMode === 'dump' ? 'Exit Brain Dump mode' : 'Open Brain Dump mode'}
              title="Multi-item Brain Dump (split messy note into Tasks, Groceries, Reminders & Expenses)"
              className={`orbit-tap px-2 h-8 rounded-xl border inline-flex items-center gap-1 text-[10.5px] font-bold cursor-pointer ${
                displayMode === 'dump'
                  ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-300'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-emerald-300'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Dump</span>
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode((m) => (m === 'orb' ? 'chat' : 'orb'))}
              aria-label={displayMode === 'orb' ? 'Switch to Chat View' : 'Switch to Voice Orb View'}
              title={displayMode === 'orb' ? 'Show text chat' : 'Show voice animation stage'}
              className={`orbit-tap px-2 h-8 rounded-xl border inline-flex items-center gap-1 text-[10.5px] font-bold cursor-pointer ${
                displayMode === 'orb'
                  ? 'border-cyan-400/50 bg-cyan-500/18 text-cyan-300'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-cyan-300'
              }`}
            >
              {displayMode === 'orb' ? <MessageSquare className="w-3.5 h-3.5" /> : <AudioWaveform className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{displayMode === 'orb' ? 'Chat' : 'Orb'}</span>
            </button>
            {ttsSupported && (
              <button
                type="button"
                onClick={() => {
                  const next = { ...voicePrefs, speakReplies: !voicePrefs.speakReplies };
                  setVoicePrefs(next);
                  saveOrbisVoicePrefs(next);
                  if (!next.speakReplies) stopOrbisSpeech();
                }}
                aria-label={voicePrefs.speakReplies ? 'Mute ORBIS voice replies' : 'Enable ORBIS voice replies'}
                aria-pressed={voicePrefs.speakReplies}
                className={`orbit-tap w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
                  voicePrefs.speakReplies
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                    : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                }`}
              >
                {voicePrefs.speakReplies ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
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
                className="orbit-tap w-8 h-8 rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open ORBIS Settings"
              title="ORBIS AI & Voice Settings"
              className="orbit-tap w-8 h-8 rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 hover:text-cyan-300 flex items-center justify-center cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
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

        {/* Main Body: Brain Dump Review, Audio-Reactive Voice Stage, OR Minimal Chat Stream */}
        {displayMode === 'dump' && ctx ? (
          <OrbisBrainDumpPanel
            history={ctx.history}
            aliases={ctx.aliases}
            currency={profile?.currency || 'INR'}
            busy={busy}
            geminiAvailable={geminiActive}
            initialText={dumpSeedText}
            onAiSort={handleAiSortBrainDump}
            onCommitSelected={handleCommitBrainDump}
            onCancel={() => setDisplayMode('chat')}
          />
        ) : displayMode === 'orb' ? (
          <OrbisVoiceStage
            theme={theme}
            mode={
              busy || neural.phase === 'downloading' || neural.phase === 'generating'
                ? 'thinking'
                : listening
                ? 'listening'
                : speaking
                ? 'speaking'
                : 'idle'
            }
            statusLabel={
              listening
                ? 'Listening...'
                : speaking
                ? aiCfg.useGeminiVoice && aiCfg.geminiApiKey.trim()
                  ? `Speaking · ${aiCfg.geminiVoiceName || 'Charon'}`
                  : 'Speaking'
                : busy
                ? 'Processing'
                : theme === 'jarvis'
                ? 'Awaiting Command'
                : 'Tap Orb to Speak'
            }
            caption={listening ? interimText : lastCaption}
            captionProgress={captionProgress}
            onOrbClick={() => {
              if (speaking) {
                stopOrbisSpeech();
                setSpeaking(false);
              } else {
                toggleVoiceListen();
              }
            }}
          />
        ) : (
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-5 space-y-3 min-h-[280px]">
          {messages.length === 0 && (
            <div className="py-6 text-center space-y-4">
              <div className="flex justify-center">
                <OrbisCoreOrb size="lg" mode={orbMode} neuralActive={neuralActive || geminiActive} />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-[11px] font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  {liveStatsLine || 'ORBIS online'}
                </div>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Talk or type naturally — log expenses, check your day, or just ask how things look.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => handleSend('Morning Brief')}
                  className="orbit-tap inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/12 hover:bg-cyan-500/20 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                >
                  <Sun className="w-3 h-3" /> Daily Brief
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
            const unconfirmed = (msg.actions || []).filter((a) => !(msg.executedIds || []).includes(a.id));
            return (
              <div key={msg.id} className="space-y-2 max-w-[95%]">
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-md bg-white/[0.04] border border-white/10 text-xs text-slate-100 whitespace-pre-line leading-relaxed">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      ORBIS · {msg.engine === 'gemini' ? 'Gemini' : msg.engine === 'neural' ? 'Local GPU' : 'Core'}
                    </span>
                    {msg.undo && (
                      <button
                        type="button"
                        onClick={() => handleUndo(msg)}
                        className="orbit-tap inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/14 text-[10px] font-semibold text-amber-300 cursor-pointer"
                      >
                        <RotateCcw className="w-2.5 h-2.5" /> Undo
                      </button>
                    )}
                  </div>
                  {msg.text}
                </div>

                {msg.quickReplies && msg.quickReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {msg.quickReplies.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={busy}
                        onClick={() => handleSend(chip)}
                        className="orbit-tap px-2.5 py-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-semibold text-cyan-200 cursor-pointer disabled:opacity-50"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {msg.planDraft && (
                  <OrbisPlanCard
                    plan={msg.planDraft}
                    saved={msg.planSaved}
                    busy={busy}
                    onSave={() => handleSavePlan(msg.id, msg.planDraft!)}
                  />
                )}

                {msg.followUpPlan && (
                  <OrbisFollowUpBar
                    targetAppLabel={msg.followUpPlan.targetAppLabel}
                    shareBusy={busy}
                    onOpen={() => {
                      onSelectApp(msg.followUpPlan!.targetAppId);
                      onClose();
                    }}
                    onWalkthrough={() => handleWalkthrough(msg.followUpPlan!.plan)}
                    onShareTrip={
                      msg.followUpPlan.plan.trip
                        ? () => handleShareTripPlan(msg.followUpPlan!.plan)
                        : undefined
                    }
                  />
                )}

                {(msg.actions || []).map((orig) => {
                  const done = (msg.executedIds || []).includes(orig.id);
                  const draft = drafts[orig.id] || orig;
                  return (
                    <div
                      key={orig.id}
                      className={`p-3 rounded-2xl border space-y-2.5 text-xs ${
                        done ? 'border-emerald-500/30 bg-emerald-500/8 opacity-75' : 'border-cyan-400/30 bg-orbit-bg/85'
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
                            onChange={(e) => updateDraft(orig.id, { txType: e.target.value as TransactionType })}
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
                            onChange={(e) => updateDraft(orig.id, { amount: Number(e.target.value) || 0 })}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs font-mono-num text-white"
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
                                <option key={c} value={c}>{c}</option>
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
                              {Array.from(new Set([...accounts, draft.toAccount || 'Savings'])).map((a) => (
                                <option key={a} value={a}>→ {a}</option>
                              ))}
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
                              <option key={a} value={a}>{a}</option>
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
                          <input aria-label="Item name" disabled={done} value={draft.name} onChange={(e) => updateDraft(orig.id, { name: e.target.value })} className="col-span-2 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                          <input aria-label="Quantity" disabled={done} value={draft.qty} placeholder="Qty" onChange={(e) => updateDraft(orig.id, { qty: e.target.value })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                          <select aria-label="Stock status" disabled={done} value={draft.stockStatus} onChange={(e) => updateDraft(orig.id, { stockStatus: e.target.value as 'out_of_stock' | 'running_low' })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white">
                            <option value="out_of_stock">Need to Buy</option>
                            <option value="running_low">Running Low</option>
                          </select>
                        </div>
                      )}

                      {draft.kind === 'add_task' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input aria-label="Task title" disabled={done} value={draft.title} onChange={(e) => updateDraft(orig.id, { title: e.target.value })} className="col-span-2 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                          <input aria-label="Due date" type="date" disabled={done} value={draft.dueDate || ''} onChange={(e) => updateDraft(orig.id, { dueDate: e.target.value })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                          <select aria-label="Priority" disabled={done} value={draft.priority} onChange={(e) => updateDraft(orig.id, { priority: e.target.value as 'low' | 'medium' | 'high' | 'urgent' })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white">
                            <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
                          </select>
                        </div>
                      )}

                      {draft.kind === 'add_reminder' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input aria-label="Reminder title" disabled={done} value={draft.title} onChange={(e) => updateDraft(orig.id, { title: e.target.value })} className="col-span-2 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                          <input aria-label="Reminder date" type="date" disabled={done} value={draft.date} onChange={(e) => updateDraft(orig.id, { date: e.target.value })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                          <input aria-label="Reminder time" type="time" disabled={done} value={draft.time || ''} onChange={(e) => updateDraft(orig.id, { time: e.target.value })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                        </div>
                      )}

                      {draft.kind === 'log_run' && (
                        <div className="grid grid-cols-3 gap-2">
                          <input aria-label="Distance km" type="number" step="0.1" disabled={done} value={draft.distanceKm} onChange={(e) => updateDraft(orig.id, { distanceKm: Number(e.target.value) || 0 })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs font-mono-num text-white" />
                          <input aria-label="Duration minutes" type="number" disabled={done} value={draft.durationMin} onChange={(e) => updateDraft(orig.id, { durationMin: Number(e.target.value) || 0 })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs font-mono-num text-white" />
                          <input aria-label="Run date" type="date" disabled={done} value={draft.date} onChange={(e) => updateDraft(orig.id, { date: e.target.value })} className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs text-white" />
                        </div>
                      )}

                      {draft.kind === 'toggle_habit' && (
                        <div className="text-xs text-slate-200">
                          Toggle <strong>{draft.habitName}</strong> for {draft.date}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-[11px] text-slate-400 font-mono-num">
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
                            <Check className="w-3.5 h-3.5" /> Saved
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleConfirmAction(msg.id, orig.id)}
                            className="orbit-tap px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {draft.kind === 'navigate' ? (
                              <>Open <ArrowRight className="w-3 h-3" /></>
                            ) : (
                              <><Check className="w-3.5 h-3.5" /> Confirm</>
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
              {geminiActive ? 'Asking Gemini...' : 'Thinking...'}
            </div>
          )}
        </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="shrink-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] border-t border-white/8 bg-orbit-sidebar/70"
        >
          {voiceNotice && <p className="text-[10.5px] text-amber-300 px-1 pb-1.5">{voiceNotice}</p>}
          {displayMode !== 'dump' && looksLikeBrainDump(input) && (
            <button
              type="button"
              onClick={() => {
                setDumpSeedText(input);
                setDisplayMode('dump');
              }}
              className="mb-1.5 w-full px-2.5 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 flex items-center justify-between cursor-pointer hover:bg-emerald-500/20 transition"
            >
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> Multiple items detected — split in Brain Dump?
              </span>
              <span>Review →</span>
            </button>
          )}
          <div className="flex items-center gap-2 rounded-2xl bg-orbit-bg border border-white/12 px-2.5 py-1.5 focus-within:border-cyan-400/55 transition">
            <button
              type="button"
              onClick={toggleVoiceListen}
              aria-label={listening ? 'Stop voice listening' : 'Start voice command'}
              aria-pressed={listening}
              className={`orbit-tap w-8 h-8 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                listening ? 'bg-rose-500 text-white animate-pulse' : 'bg-white/[0.06] text-cyan-300 hover:bg-cyan-500/20'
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
            <span className="sm:hidden">ORBIS · Vault Excluded</span>
            <span>{ctx ? `${ctx.aliases.length} learned rules` : 'Loading...'}</span>
          </div>
        </form>
      </div>
    </div>
  );
};
