import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  CheckCircle2,
  AlertCircle,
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

const PROVIDER_CARDS: Array<{ id: OrbisAiProvider; label: string; sub: string }> = [
  { id: 'core', label: 'Core', sub: 'Instant · Offline' },
  { id: 'neural', label: 'Local GPU', sub: 'Qwen2.5 · Private' },
  { id: 'gemini', label: 'Gemini', sub: 'Cloud · Your Key' },
];

/**
 * Consolidated ORBIS AI settings panel inside App Settings.
 * Basic shows only 3 calm choices; technical model, API key, wake-word,
 * chime, speed/pitch & memory controls live cleanly under "Advanced Settings".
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
  const [selectedLocalModel, setSelectedLocalModel] = useState<string>(
    () => getNeuralStatus().modelId || NEURAL_MODELS[0].id
  );
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [testState, setTestState] = useState<{ kind: 'idle' | 'testing' | 'ok' | 'err'; msg: string }>({
    kind: 'idle',
    msg: '',
  });
  const [ttsPreviewMsg, setTtsPreviewMsg] = useState('');
  const [geminiModels, setGeminiModels] = useState(GEMINI_MODELS);
  const [aliasCount, setAliasCount] = useState(0);

  const ttsSupported = isVoiceOutputSupported();
  const voiceSupported = isVoiceInputSupported();

  useEffect(() => subscribeOrbisVoices(setVoices), []);
  useEffect(() => subscribeNeuralStatus(setNeural), []);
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
    // Auto-open Advanced when user picks Gemini with no key yet, or Local GPU not loaded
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
    const [res, live] = await Promise.all([
      testGeminiConnection(aiCfg),
      fetchAvailableGeminiModels(aiCfg.geminiApiKey).catch(() => GEMINI_MODELS),
    ]);
    setGeminiModels(live);
    if (res.activeModel && res.activeModel !== aiCfg.geminiModel) {
      setAiCfg((prev) => {
        const next = { ...prev, geminiModel: res.activeModel! };
        saveOrbisAiConfig(next);
        return next;
      });
    }
    setTestState({ kind: res.ok ? 'ok' : 'err', msg: res.message });
  };

  return (
    <div className="space-y-4">
      {/* BASIC 1: AI Brain (3 calm choices) */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          AI Brain
        </div>
        <div className="grid grid-cols-3 gap-2">
          {PROVIDER_CARDS.map((p) => {
            const active = aiCfg.provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => updateAi({ provider: p.id })}
                className={`orbit-tap py-2.5 px-2 rounded-xl border text-center cursor-pointer transition ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                    : 'bg-orbit-bg border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <span className="block text-xs font-extrabold">{p.label}</span>
                <span className="block text-[10px] text-slate-400 mt-0.5">{p.sub}</span>
              </button>
            );
          })}
        </div>
        {aiCfg.provider === 'gemini' && !aiCfg.geminiApiKey.trim() && (
          <p className="text-[11px] text-amber-300">
            Add your free Google Gemini API key below under Advanced Settings.
          </p>
        )}
        {aiCfg.provider === 'gemini' && Boolean(aiCfg.geminiApiKey.trim()) && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-300/90">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Gemini active · <span className="font-mono">{aiCfg.geminiModel}</span>
            </span>
            {!aiCfg.useGeminiVoice && (
              <button
                type="button"
                onClick={() => updateAi({ useGeminiVoice: true })}
                className="text-[10.5px] font-bold text-indigo-300 hover:underline cursor-pointer"
              >
                Enable Real Gemini Voice →
              </button>
            )}
          </div>
        )}
        {aiCfg.provider === 'neural' && (
          <div className="text-[11px]">
            {neural.phase === 'ready' || neural.phase === 'generating' ? (
              <span className="text-cyan-300 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                Local GPU ready ({neural.modelId?.split('-Instruct')[0] || 'Qwen2.5'})
              </span>
            ) : !neural.webGpuAvailable ? (
              <span className="text-amber-300">
                WebGPU is unavailable in this browser/device — ORBIS stays on Core offline.
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setAdvancedOpen(true)}
                className="text-cyan-300 hover:underline cursor-pointer"
              >
                Model not downloaded yet — open Advanced Settings and click Download Local Model →
              </button>
            )}
          </div>
        )}
      </div>

      {/* BASIC 2: Voice Replies + Compact Voice Picker */}
      {ttsSupported && (
        <div className="p-3 rounded-xl bg-orbit-bg border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-white">
              <Volume2 className="w-4 h-4 text-sky-400" />
              Voice Replies
            </span>
            <button
              type="button"
              aria-pressed={voicePrefs.speakReplies}
              onClick={() => updateVoice({ speakReplies: !voicePrefs.speakReplies })}
              className={`orbit-tap px-3 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                voicePrefs.speakReplies
                  ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                  : 'border-white/10 bg-white/5 text-slate-400'
              }`}
            >
              {voicePrefs.speakReplies ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="ORBIS voice selection"
              value={voicePrefs.voiceURI}
              onChange={(e) => updateVoice({ voiceURI: e.target.value })}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
            >
              <option value="">Auto (Best English Voice)</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                speakOrbisText(
                  'Hello! I am Orbis, your assistant inside Orbit Hub.',
                  undefined,
                  voicePrefs
                )
              }
              className="orbit-tap px-2.5 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Play className="w-3 h-3" /> Test
            </button>
          </div>
        </div>
      )}

      {/* BASIC 3: Speak Daily Summary on App Open */}
      {ttsSupported && (
        <button
          type="button"
          aria-pressed={voicePrefs.speakSummaryOnOpen}
          onClick={() => updateVoice({ speakSummaryOnOpen: !voicePrefs.speakSummaryOnOpen })}
          className={`orbit-tap w-full p-3 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer ${
            voicePrefs.speakSummaryOnOpen
              ? 'border-sky-400/45 bg-sky-500/10'
              : 'border-white/10 bg-orbit-bg'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="min-w-0">
              <span className="block text-xs font-bold text-white">
                Speak Daily Summary on App Open
              </span>
              <span className="block text-[10.5px] text-slate-400">
                Reads a short conversational recap when Orbit Hub opens
              </span>
            </span>
          </span>
          <span
            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
              voicePrefs.speakSummaryOnOpen
                ? 'border-sky-400/45 bg-sky-500/15 text-sky-300'
                : 'border-white/10 bg-white/5 text-slate-400'
            }`}
          >
            {voicePrefs.speakSummaryOnOpen ? 'ON' : 'OFF'}
          </span>
        </button>
      )}

      {/* COLLAPSED ADVANCED SETTINGS ACCORDION */}
      <div className="rounded-xl border border-white/10 bg-orbit-bg overflow-hidden">
        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-200 hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            Advanced Settings
            <span className="text-[10px] font-normal text-slate-400">
              Gemini key · Local GPU · Wake word · Tuning
            </span>
          </span>
          {advancedOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        {advancedOpen && (
          <div className="px-3.5 pb-4 pt-2 border-t border-white/8 space-y-4 text-xs">
            {/* Gemini API Integration */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                  Google Gemini (Bring Your Own Key)
                </span>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] text-indigo-300 hover:underline inline-flex items-center gap-1"
                >
                  Get Free Key <ExternalLink className="w-2.5 h-2.5" />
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
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-xs font-mono text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="p-2 rounded-lg bg-orbit-card border border-white/12 text-slate-300 cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Gemini model"
                  value={aiCfg.geminiModel}
                  onChange={(e) =>
                    updateAi({ geminiModel: e.target.value })
                  }
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-[11px] text-white"
                >
                  {(geminiModels.some((m) => m.id === aiCfg.geminiModel)
                    ? geminiModels
                    : [{ id: aiCfg.geminiModel, label: aiCfg.geminiModel, note: 'Selected' }, ...geminiModels]
                  ).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} — {m.note}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={testState.kind === 'testing'}
                  onClick={handleTestGemini}
                  className="orbit-tap px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {testState.kind === 'testing' ? 'Testing...' : 'Test Key'}
                </button>
                {aiCfg.geminiApiKey && (
                  <button
                    type="button"
                    onClick={() => updateAi({ geminiApiKey: '', provider: aiCfg.provider === 'gemini' ? 'core' : aiCfg.provider })}
                    className="px-2 py-1.5 rounded-lg border border-white/10 text-[11px] text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              {testState.kind !== 'idle' && (
                <p
                  className={`text-[10.5px] flex items-center gap-1 ${
                    testState.kind === 'ok'
                      ? 'text-emerald-400'
                      : testState.kind === 'err'
                      ? 'text-rose-300'
                      : 'text-slate-400'
                  }`}
                >
                  {testState.kind === 'ok' ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                  ) : testState.kind === 'err' ? (
                    <AlertCircle className="w-3 h-3 shrink-0" />
                  ) : null}
                  {testState.msg}
                </p>
              )}
              <p className="text-[10px] text-slate-400 flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                Stored only on this device. When Gemini mode is active, prompts and a non-Vault summary are sent to Google Gemini. Personal Vault is never included.
              </p>

              {/* Real Gemini Native Neural Voice (TTS) */}
              <div className="p-2.5 rounded-lg border border-indigo-400/25 bg-indigo-500/6 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-indigo-200">
                    Use Real Gemini Voice (Neural TTS)
                  </span>
                  <button
                    type="button"
                    aria-pressed={Boolean(aiCfg.useGeminiVoice)}
                    onClick={() => updateAi({ useGeminiVoice: !aiCfg.useGeminiVoice })}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                      aiCfg.useGeminiVoice
                        ? 'border-indigo-400/60 bg-indigo-500/25 text-indigo-200'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {aiCfg.useGeminiVoice ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <select
                    aria-label="Gemini voice"
                    value={aiCfg.geminiVoiceName || DEFAULT_GEMINI_VOICE}
                    onChange={(e) => updateAi({ geminiVoiceName: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-[11px] text-white"
                  >
                    {GEMINI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {v.note}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Gemini TTS model"
                    value={aiCfg.geminiTtsModel || DEFAULT_GEMINI_TTS_MODEL}
                    onChange={(e) => updateAi({ geminiTtsModel: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-[11px] text-white"
                  >
                    {GEMINI_TTS_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">
                    {aiCfg.useGeminiVoice
                      ? 'Active — replies speak with real Google Gemini neural audio.'
                      : 'Turn ON to replace OS voice with real Google Gemini neural audio.'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!aiCfg.geminiApiKey.trim()) {
                        setTtsPreviewMsg('Add your Gemini API key above first.');
                        return;
                      }
                      setTtsPreviewMsg('Generating voice sample...');
                      try {
                        await speakWithGeminiTts({
                          text: 'All systems online. I am Orbis, ready whenever you need me.',
                          apiKey: aiCfg.geminiApiKey,
                          voiceName: aiCfg.geminiVoiceName,
                          ttsModel: aiCfg.geminiTtsModel,
                        });
                        setTtsPreviewMsg('Playing real Gemini voice!');
                      } catch (err) {
                        setTtsPreviewMsg(err instanceof Error ? err.message : 'TTS preview failed.');
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 text-[10px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Play className="w-2.5 h-2.5" /> Hear Sample
                  </button>
                </div>
                {ttsPreviewMsg && (
                  <p className="text-[10px] text-slate-300">{ttsPreviewMsg}</p>
                )}
              </div>
            </div>

            <div className="h-px bg-white/8" />

            {/* Local GPU Model (WebGPU) */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                On-Device Local GPU Model (WebGPU)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {NEURAL_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedLocalModel(m.id)}
                    className={`text-left p-2 rounded-lg border cursor-pointer ${
                      selectedLocalModel === m.id
                        ? 'border-cyan-400/50 bg-cyan-500/12'
                        : 'border-white/10 bg-orbit-card'
                    }`}
                  >
                    <div className="font-bold text-white text-[11px]">{m.label}</div>
                    <div className="text-[10px] text-slate-400">{m.sizeLabel} · {m.vramLabel}</div>
                  </button>
                ))}
              </div>
              {neural.phase === 'downloading' && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-cyan-400 font-mono">
                    <span className="truncate pr-2">{neural.message}</span>
                    <span>{Math.round(neural.progress * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                      style={{ width: `${Math.max(3, Math.round(neural.progress * 100))}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                {neural.phase === 'ready' || neural.phase === 'generating' ? (
                  <button
                    type="button"
                    onClick={() => unloadNeuralModel()}
                    className="px-3 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/12 text-amber-300 text-[11px] font-semibold cursor-pointer"
                  >
                    Unload GPU Model
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!neural.webGpuAvailable || neural.phase === 'downloading'}
                    onClick={() => loadNeuralModel(selectedLocalModel)}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {neural.webGpuAvailable ? 'Download Local Model' : 'WebGPU Unavailable'}
                  </button>
                )}
              </div>
              {neural.phase === 'error' && (
                <p className="text-[10.5px] text-rose-300">{neural.message}</p>
              )}
            </div>

            <div className="h-px bg-white/8" />

            {/* Voice Tuning, Wake Word & Chimes */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Voice & Audio Tuning
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-0.5">
                  <span className="flex justify-between text-[10px] text-slate-400">
                    <span>Speed</span>
                    <span className="font-mono text-slate-300">{voicePrefs.rate.toFixed(2)}×</span>
                  </span>
                  <input
                    aria-label="Voice speed"
                    type="range"
                    min={0.8}
                    max={1.3}
                    step={0.05}
                    value={voicePrefs.rate}
                    onChange={(e) => updateVoice({ rate: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="flex justify-between text-[10px] text-slate-400">
                    <span>Pitch</span>
                    <span className="font-mono text-slate-300">{voicePrefs.pitch.toFixed(2)}</span>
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
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!voiceSupported}
                  onClick={() => onToggleWake(!wakeEnabled)}
                  className={`p-2 rounded-lg border text-left flex items-center justify-between cursor-pointer disabled:opacity-45 ${
                    wakeEnabled ? 'border-rose-400/50 bg-rose-500/12 text-rose-300' : 'border-white/10 bg-orbit-card text-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                    <Radio className="w-3.5 h-3.5" /> &ldquo;Hey Orbis&rdquo;
                  </span>
                  <span className="text-[10px] font-bold">{wakeEnabled ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !voicePrefs.soundCues;
                    updateVoice({ soundCues: next });
                    if (next) playOrbisCue('wake', true);
                  }}
                  className={`p-2 rounded-lg border text-left flex items-center justify-between cursor-pointer ${
                    voicePrefs.soundCues ? 'border-emerald-400/45 bg-emerald-500/10 text-emerald-300' : 'border-white/10 bg-orbit-card text-slate-300'
                  }`}
                >
                  <span className="text-[11px] font-semibold">Sound Chimes</span>
                  <span className="text-[10px] font-bold">{voicePrefs.soundCues ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            </div>

            {aliasCount > 0 && profile && (
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    await clearOrbisAliases(profile.id);
                    setAliasCount(0);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Reset Learned Rules ({aliasCount})
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
