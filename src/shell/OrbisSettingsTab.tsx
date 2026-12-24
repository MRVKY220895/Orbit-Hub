import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  fetchAvailableGeminiModels,
  GEMINI_MODELS,
  loadOrbisAiConfig,
  saveOrbisAiConfig,
  testGeminiConnection,
} from '../core/orbis/geminiEngine';
import {
  DEFAULT_GEMINI_TTS_MODEL,
  DEFAULT_GEMINI_VOICE,
  GEMINI_TTS_MODELS,
  GEMINI_VOICES,
  speakWithGeminiTts,
} from '../core/orbis/geminiTts';
import {
  formatCompactTokens,
  getGeminiUsageState,
  subscribeGeminiUsage,
  type GeminiUsageState,
} from '../core/orbis/geminiUsage';
import {
  getNeuralStatus,
  loadNeuralModel,
  NEURAL_MODELS,
  subscribeNeuralStatus,
  unloadNeuralModel,
} from '../core/orbis/neuralEngine';
import {
  isVoiceInputSupported,
  isVoiceOutputSupported,
  loadOrbisVoicePrefs,
  saveOrbisVoicePrefs,
  speakOrbisText,
  subscribeOrbisVoices,
  type OrbisVoiceOption,
  type OrbisVoicePrefs,
} from '../core/orbis/voiceEngine';
import { clearOrbisAliases, loadOrbisAliases } from '../core/orbis/store';
import { playOrbisCue } from '../core/orbis/audioCue';
import type { NeuralStatus, OrbisAiConfig, OrbisAiProvider } from '../core/orbis/types';
import type { UserProfile } from '../core/types';

interface OrbisSettingsTabProps {
  profile: UserProfile | null;
  wakeEnabled: boolean;
  onToggleWake: (next: boolean) => void;
}

const BRAIN_META: Record<
  OrbisAiProvider,
  {
    label: string;
    sub: string;
    tagline: string;
    icon: React.FC<{ className?: string }>;
    orbCore: string;
    orbRing: string;
    accentBorder: string;
    accentText: string;
    accentSoft: string;
    advancedLabel: string;
  }
> = {
  core: {
    label: 'Core',
    sub: 'Offline',
    tagline: 'Instant rule engine · 0 tokens · 100% on-device',
    icon: Zap,
    orbCore: 'bg-emerald-400',
    orbRing: 'bg-emerald-400/50',
    accentBorder: 'border-emerald-500/35',
    accentText: 'text-emerald-400',
    accentSoft: 'bg-emerald-500/12',
    advancedLabel: 'Core & Voice Tuning',
  },
  neural: {
    label: 'Local GPU',
    sub: 'Private',
    tagline: 'On-device WebGPU neural model · Private offline chat',
    icon: Cpu,
    orbCore: 'bg-cyan-400',
    orbRing: 'bg-cyan-400/50',
    accentBorder: 'border-cyan-500/35',
    accentText: 'text-cyan-400',
    accentSoft: 'bg-cyan-500/12',
    advancedLabel: 'Local GPU Model & Voice Tuning',
  },
  gemini: {
    label: 'Gemini',
    sub: 'Cloud',
    tagline: 'Cloud reasoning, vision scans & meal calibration',
    icon: Sparkles,
    orbCore: 'bg-indigo-400',
    orbRing: 'bg-indigo-400/50',
    accentBorder: 'border-indigo-500/35',
    accentText: 'text-indigo-300',
    accentSoft: 'bg-indigo-500/12',
    advancedLabel: 'Gemini Key, Models & Voice Tuning',
  },
};

function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer shrink-0 disabled:opacity-40 ${
        checked ? 'bg-emerald-500' : 'bg-slate-500/45'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow orbit-toggle-thumb ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

/**
 * Dynamic, brain-contextual ORBIS AI settings.
 * Live status orb shifts per active brain, voice preview animates a mini waveform,
 * and Advanced Settings ONLY displays controls relevant to the selected AI brain.
 */
export const OrbisSettingsTab: React.FC<OrbisSettingsTabProps> = ({
  profile,
  wakeEnabled,
  onToggleWake,
}) => {
  const [aiCfg, setAiCfg] = useState<OrbisAiConfig>(() => loadOrbisAiConfig());
  const [voicePrefs, setVoicePrefs] = useState<OrbisVoicePrefs>(() => loadOrbisVoicePrefs());
  const [voices, setVoices] = useState<OrbisVoiceOption[]>([]);
  const [neural, setNeural] = useState<NeuralStatus>(() => getNeuralStatus());
  const [usage, setUsage] = useState<GeminiUsageState>(() => getGeminiUsageState());
  const [selectedLocalModel, setSelectedLocalModel] = useState<string>(
    () => getNeuralStatus().modelId || NEURAL_MODELS[0].id
  );
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [testState, setTestState] = useState<{ kind: 'idle' | 'testing' | 'ok' | 'err'; msg: string }>({
    kind: 'idle',
    msg: '',
  });
  const [ttsPreviewMsg, setTtsPreviewMsg] = useState('');
  const [geminiModels, setGeminiModels] = useState(GEMINI_MODELS);
  const [aliasCount, setAliasCount] = useState(0);

  const ttsSupported = isVoiceOutputSupported();
  const voiceSupported = isVoiceInputSupported();
  const hasGeminiKey = Boolean(aiCfg.geminiApiKey.trim());
  const useGeminiTts = Boolean(aiCfg.useGeminiVoice && hasGeminiKey);
  const brain = BRAIN_META[aiCfg.provider];
  const BrainIcon = brain.icon;

  useEffect(() => subscribeOrbisVoices(setVoices), []);
  useEffect(() => subscribeNeuralStatus(setNeural), []);
  useEffect(() => subscribeGeminiUsage(setUsage), []);
  useEffect(() => {
    if (!profile) {
      setAliasCount(0);
      return;
    }
    loadOrbisAliases(profile.id)
      .then((a) => setAliasCount(a.length))
      .catch(() => setAliasCount(0));
  }, [profile]);

  const updateAi = (patch: Partial<OrbisAiConfig>) => {
    setAiCfg((prev) => {
      const next = { ...prev, ...patch };
      saveOrbisAiConfig(next);
      return next;
    });
    if (patch.geminiApiKey !== undefined || patch.geminiModel !== undefined) {
      setTestState({ kind: 'idle', msg: '' });
    }
    if (patch.provider === 'gemini' && !aiCfg.geminiApiKey.trim()) setAdvancedOpen(true);
    if (patch.provider === 'neural' && neural.phase === 'idle') setAdvancedOpen(true);
  };

  const updateVoice = (patch: Partial<OrbisVoicePrefs>) => {
    setVoicePrefs((prev) => {
      const next = { ...prev, ...patch };
      saveOrbisVoicePrefs(next);
      return next;
    });
  };

  const handleTestGemini = async () => {
    setTestState({ kind: 'testing', msg: 'Checking connection...' });
    const started = performance.now();
    const [res, live] = await Promise.all([
      testGeminiConnection(aiCfg),
      fetchAvailableGeminiModels(aiCfg.geminiApiKey).catch(() => GEMINI_MODELS),
    ]);
    const ms = Math.round(performance.now() - started);
    setGeminiModels(live);
    if (res.activeModel && res.activeModel !== aiCfg.geminiModel) {
      updateAi({ geminiModel: res.activeModel });
    }
    setTestState({
      kind: res.ok ? 'ok' : 'err',
      msg: res.ok ? `${res.message} (${ms} ms)` : res.message,
    });
  };

  const handlePreviewVoice = async () => {
    setPreviewPlaying(true);
    if (useGeminiTts) {
      setTtsPreviewMsg('Generating voice sample...');
      try {
        await speakWithGeminiTts({
          text: 'All systems online. I am Orbis, ready whenever you need me.',
          apiKey: aiCfg.geminiApiKey,
          voiceName: aiCfg.geminiVoiceName,
          ttsModel: aiCfg.geminiTtsModel,
        });
        setTtsPreviewMsg('');
      } catch (err) {
        setTtsPreviewMsg(err instanceof Error ? err.message : 'Preview failed.');
      } finally {
        setPreviewPlaying(false);
      }
      return;
    }
    speakOrbisText('Hello! I am Orbis, your assistant inside Orbit Hub.', undefined, voicePrefs);
    window.setTimeout(() => setPreviewPlaying(false), 2400);
  };

  const usagePct = Math.min(100, Math.round((usage.todayTotalTokens / Math.max(1, usage.dailyBudgetTokens)) * 100));

  const renderBrainStatusBadge = () => {
    if (aiCfg.provider === 'core') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[10.5px] font-semibold">
          <CheckCircle2 className="w-3 h-3" /> Active · Offline
        </span>
      );
    }
    if (aiCfg.provider === 'neural') {
      if (neural.phase === 'ready' || neural.phase === 'generating') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/35 text-cyan-400 text-[10.5px] font-semibold">
            <CheckCircle2 className="w-3 h-3" /> Ready · {neural.modelId?.split('-Instruct')[0] || 'Qwen2.5'}
          </span>
        );
      }
      if (neural.phase === 'downloading') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/35 text-cyan-400 text-[10.5px] font-mono-num font-semibold">
            <Loader2 className="w-3 h-3 animate-spin" /> {Math.round(neural.progress * 100)}%
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[10.5px] font-semibold">
          {neural.webGpuAvailable ? 'Model not loaded' : 'WebGPU unavailable'}
        </span>
      );
    }
    return hasGeminiKey ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[10.5px] font-semibold">
        <CheckCircle2 className="w-3 h-3" /> Key Saved
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[10.5px] font-semibold">
        Key Needed
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Dynamic Live Brain Hero Card */}
      <div
        key={aiCfg.provider}
        className={`orbit-stage-next rounded-2xl bg-orbit-bg border ${brain.accentBorder} p-3.5 space-y-3`}
      >
        <div className="flex items-center gap-3">
          {/* Animated Pulse Orb */}
          <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
            <span className={`orbit-orb-pulse absolute inset-0 rounded-full ${brain.orbRing}`} />
            <div className={`relative w-8 h-8 rounded-full ${brain.accentSoft} border ${brain.accentBorder} flex items-center justify-center`}>
              <span className={`w-2.5 h-2.5 rounded-full ${brain.orbCore}`} />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-white">{brain.label} Brain</span>
              {renderBrainStatusBadge()}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">{brain.tagline}</p>
          </div>
        </div>

        {/* Contextual live telemetry strip */}
        {aiCfg.provider === 'core' && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/8 text-center">
            <div>
              <div className="font-mono-num text-xs font-bold text-emerald-400">0</div>
              <div className="text-[10px] text-slate-400">API Tokens</div>
            </div>
            <div>
              <div className="font-mono-num text-xs font-bold text-white">&lt;5 ms</div>
              <div className="text-[10px] text-slate-400">Response</div>
            </div>
            <div>
              <div className="font-mono-num text-xs font-bold text-white">{aliasCount}</div>
              <div className="text-[10px] text-slate-400">Learned Rules</div>
            </div>
          </div>
        )}

        {aiCfg.provider === 'neural' && (
          <div className="pt-2 border-t border-white/8 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Hardware Engine</span>
              <span className={`font-semibold ${neural.webGpuAvailable ? 'text-cyan-400' : 'text-amber-400'}`}>
                {neural.webGpuAvailable ? 'WebGPU Detected' : 'No WebGPU — Core Fallback'}
              </span>
            </div>
            {neural.phase === 'downloading' && (
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-cyan-400 orbit-bar-fill"
                  style={{ width: `${Math.max(4, Math.round(neural.progress * 100))}%` }}
                />
              </div>
            )}
          </div>
        )}

        {aiCfg.provider === 'gemini' && (
          <div className="pt-2 border-t border-white/8 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 truncate">Model: <span className="text-white font-mono-num">{aiCfg.geminiModel}</span></span>
              <span className="font-mono-num text-indigo-300 shrink-0">
                {formatCompactTokens(usage.todayTotalTokens)} / {formatCompactTokens(usage.dailyBudgetTokens)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-400 orbit-bar-fill"
                style={{ width: `${Math.max(hasGeminiKey ? 2 : 0, usagePct)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Brain Selector Segmented Picker */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-slate-400">Switch AI Brain</div>
        <div className="grid grid-cols-3 p-1 gap-1 rounded-xl bg-orbit-bg border border-white/8">
          {(['core', 'neural', 'gemini'] as const).map((id) => {
            const p = BRAIN_META[id];
            const Icon = p.icon;
            const active = aiCfg.provider === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => updateAi({ provider: id })}
                className={`orbit-tap py-2 px-2 rounded-lg text-center cursor-pointer transition-colors ${
                  active
                    ? `${p.accentSoft} ${p.accentText} font-semibold border ${p.accentBorder}`
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                <span className="inline-flex items-center justify-center gap-1 text-xs">
                  <Icon className="w-3 h-3 shrink-0" />
                  {p.label}
                </span>
                <span className="block text-[10px] opacity-75 mt-0.5">{p.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Unified Voice Card */}
      {(ttsSupported || hasGeminiKey) && (
        <div className="rounded-xl bg-orbit-bg border border-white/8 divide-y divide-white/6">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-white">Voice Replies</div>
              <div className="text-[10.5px] text-slate-400">Speak answers aloud</div>
            </div>
            <Switch
              checked={voicePrefs.speakReplies}
              onChange={() => updateVoice({ speakReplies: !voicePrefs.speakReplies })}
              label="Toggle voice replies"
            />
          </div>

          {voicePrefs.speakReplies && (
            <div className="px-3.5 py-2.5 space-y-2">
              {hasGeminiKey && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Voice Engine</span>
                  <div className="inline-flex p-0.5 rounded-lg bg-orbit-card border border-white/8">
                    <button
                      type="button"
                      onClick={() => updateAi({ useGeminiVoice: false })}
                      className={`px-2 py-0.5 rounded text-[10.5px] cursor-pointer ${
                        !aiCfg.useGeminiVoice ? 'bg-white/12 text-white font-semibold' : 'text-slate-400'
                      }`}
                    >
                      Device
                    </button>
                    <button
                      type="button"
                      onClick={() => updateAi({ useGeminiVoice: true })}
                      className={`px-2 py-0.5 rounded text-[10.5px] cursor-pointer ${
                        aiCfg.useGeminiVoice ? 'bg-cyan-500/20 text-cyan-300 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      Gemini
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                {useGeminiTts ? (
                  <select
                    aria-label="Gemini voice"
                    value={aiCfg.geminiVoiceName || DEFAULT_GEMINI_VOICE}
                    onChange={(e) => updateAi({ geminiVoiceName: e.target.value })}
                    className="media-select flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                  >
                    {GEMINI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {v.note}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    aria-label="ORBIS voice selection"
                    value={voicePrefs.voiceURI}
                    onChange={(e) => updateVoice({ voiceURI: e.target.value })}
                    className="media-select flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                  >
                    <option value="">Auto (Best Device Voice)</option>
                    {voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  aria-label="Preview voice"
                  className="orbit-tap w-9 h-9 rounded-lg bg-orbit-card border border-white/10 hover:border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {previewPlaying ? (
                    <span className="inline-flex items-end gap-[2px] h-3.5" aria-hidden="true">
                      <span className="orbit-eq-bar w-[2.5px] h-full rounded-full bg-emerald-400" />
                      <span className="orbit-eq-bar w-[2.5px] h-full rounded-full bg-emerald-400" style={{ animationDelay: '150ms' }} />
                      <span className="orbit-eq-bar w-[2.5px] h-full rounded-full bg-emerald-400" style={{ animationDelay: '300ms' }} />
                    </span>
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              {ttsPreviewMsg && <p className="text-[10.5px] text-slate-400">{ttsPreviewMsg}</p>}
            </div>
          )}

          {ttsSupported && (
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-white">Daily Summary on Open</div>
                <div className="text-[10.5px] text-slate-400">Reads a brief recap on launch</div>
              </div>
              <Switch
                checked={voicePrefs.speakSummaryOnOpen}
                onChange={() => updateVoice({ speakSummaryOnOpen: !voicePrefs.speakSummaryOnOpen })}
                label="Speak daily summary on app open"
              />
            </div>
          )}
        </div>
      )}

      {/* 4. Brain-Contextual Advanced Settings */}
      <div className="pt-1 border-t border-white/6">
        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((v) => !v)}
          className="w-full py-1.5 flex items-center justify-between text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <BrainIcon className={`w-3.5 h-3.5 ${brain.accentText}`} />
            <span>Advanced Settings</span>
            <span className="text-[10.5px] text-slate-500">· {brain.label}</span>
          </span>
          {advancedOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        {advancedOpen && (
          <div key={`adv_${aiCfg.provider}`} className="orbit-stage-next pt-2.5 space-y-4 text-xs">
            {/* CORE-ONLY Section */}
            {aiCfg.provider === 'core' && (
              <div className="rounded-xl bg-orbit-bg border border-emerald-500/25 p-3 space-y-2">
                <div className="flex items-start gap-2 text-[11px] text-slate-300 leading-relaxed">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Core runs strictly inside your browser using deterministic rules. No API keys, cloud calls, or GPU downloads are needed.
                  </span>
                </div>
                {aliasCount > 0 && profile && (
                  <button
                    type="button"
                    onClick={async () => {
                      await clearOrbisAliases(profile.id);
                      setAliasCount(0);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Reset Learned Rules ({aliasCount})
                  </button>
                )}
              </div>
            )}

            {/* GEMINI-ONLY Section */}
            {aiCfg.provider === 'gemini' && (
              <div className="space-y-2.5 rounded-xl bg-orbit-bg border border-indigo-500/25 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-white">Gemini API Key</span>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10.5px] text-emerald-400 hover:underline inline-flex items-center gap-1"
                  >
                    Get key <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    aria-label="Gemini API key"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    value={aiCfg.geminiApiKey}
                    onChange={(e) => updateAi({ geminiApiKey: e.target.value })}
                    placeholder="AIza..."
                    className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    className="w-9 h-9 rounded-lg bg-orbit-card border border-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Gemini model"
                    value={aiCfg.geminiModel}
                    onChange={(e) => updateAi({ geminiModel: e.target.value })}
                    className="media-select flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white"
                  >
                    {(geminiModels.some((m) => m.id === aiCfg.geminiModel)
                      ? geminiModels
                      : [{ id: aiCfg.geminiModel, label: aiCfg.geminiModel, note: 'Custom' }, ...geminiModels]
                    ).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={testState.kind === 'testing'}
                    onClick={handleTestGemini}
                    className="h-9 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {testState.kind === 'testing' ? '...' : 'Test'}
                  </button>
                  {hasGeminiKey && (
                    <button
                      type="button"
                      onClick={() =>
                        updateAi({ geminiApiKey: '', useGeminiVoice: false, provider: 'core' })
                      }
                      className="h-9 px-2.5 rounded-lg border border-white/10 text-[11px] text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {useGeminiTts && (
                  <select
                    aria-label="Gemini TTS model"
                    value={aiCfg.geminiTtsModel || DEFAULT_GEMINI_TTS_MODEL}
                    onChange={(e) => updateAi({ geminiTtsModel: e.target.value })}
                    className="media-select w-full h-8.5 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-300"
                  >
                    {GEMINI_TTS_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        TTS: {m.label}
                      </option>
                    ))}
                  </select>
                )}
                {testState.kind !== 'idle' && (
                  <p className={`text-[10.5px] inline-flex items-center gap-1 ${testState.kind === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {testState.kind === 'ok' ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                    {testState.msg}
                  </p>
                )}
                <p className="text-[10.5px] text-slate-400 flex items-start gap-1.5">
                  <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                  Stored locally on this device. Vault secrets are never sent to Gemini.
                </p>
              </div>
            )}

            {/* LOCAL GPU-ONLY Section */}
            {aiCfg.provider === 'neural' && (
              <div className="space-y-2.5 rounded-xl bg-orbit-bg border border-cyan-500/25 p-3">
                <div className="text-[11px] font-semibold text-white">Local GPU Model (WebGPU)</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {NEURAL_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedLocalModel(m.id)}
                      className={`text-left p-2.5 rounded-lg border cursor-pointer transition-colors ${
                        selectedLocalModel === m.id
                          ? 'border-cyan-400/50 bg-cyan-500/12'
                          : 'border-white/8 bg-orbit-card'
                      }`}
                    >
                      <div className="font-semibold text-white text-[11px] truncate">{m.label}</div>
                      <div className="text-[10px] text-slate-400">{m.sizeLabel}</div>
                    </button>
                  ))}
                </div>
                {neural.phase === 'downloading' && (
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-cyan-400 orbit-bar-fill"
                      style={{ width: `${Math.max(4, Math.round(neural.progress * 100))}%` }}
                    />
                  </div>
                )}
                {neural.phase === 'ready' || neural.phase === 'generating' ? (
                  <button
                    type="button"
                    onClick={() => unloadNeuralModel()}
                    className="px-3 py-1.5 rounded-lg border border-amber-500/35 text-amber-300 text-[11px] font-semibold cursor-pointer"
                  >
                    Unload Model
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!neural.webGpuAvailable || neural.phase === 'downloading'}
                    onClick={() => loadNeuralModel(selectedLocalModel)}
                    className="px-3 py-2 rounded-lg bg-cyan-500 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {neural.webGpuAvailable ? 'Download Model' : 'WebGPU Unavailable'}
                  </button>
                )}
              </div>
            )}

            {/* Shared Voice Tuning & Audio */}
            <div className="pt-2 border-t border-white/6 space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="flex justify-between text-[11px] text-slate-400">
                    <span>Speed</span>
                    <span className="font-mono-num">{voicePrefs.rate.toFixed(2)}×</span>
                  </span>
                  <input
                    aria-label="Voice speed"
                    type="range"
                    min={0.8}
                    max={1.3}
                    step={0.05}
                    value={voicePrefs.rate}
                    onChange={(e) => updateVoice({ rate: Number(e.target.value) })}
                    className="w-full accent-emerald-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="flex justify-between text-[11px] text-slate-400">
                    <span>Pitch</span>
                    <span className="font-mono-num">{voicePrefs.pitch.toFixed(2)}</span>
                  </span>
                  <input
                    aria-label="Voice pitch"
                    type="range"
                    min={0.8}
                    max={1.2}
                    step={0.05}
                    value={voicePrefs.pitch}
                    onChange={(e) => updateVoice({ pitch: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between py-0.5">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-300">
                  <Radio className="w-3.5 h-3.5" /> “Hey Orbis” Wake Word
                </span>
                <Switch
                  checked={wakeEnabled}
                  disabled={!voiceSupported}
                  onChange={() => onToggleWake(!wakeEnabled)}
                  label="Toggle wake word"
                />
              </div>
              <div className="flex items-center justify-between py-0.5">
                <span className="text-[11.5px] text-slate-300">Sound Chimes</span>
                <Switch
                  checked={voicePrefs.soundCues}
                  onChange={() => {
                    const next = !voicePrefs.soundCues;
                    updateVoice({ soundCues: next });
                    if (next) playOrbisCue('wake', true);
                  }}
                  label="Toggle sound chimes"
                />
              </div>
              {aliasCount > 0 && profile && aiCfg.provider !== 'core' && (
                <button
                  type="button"
                  onClick={async () => {
                    await clearOrbisAliases(profile.id);
                    setAliasCount(0);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Reset Learned Rules ({aliasCount})
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
