import React from 'react';
import { Volume2, Radio, Sparkles, Play } from 'lucide-react';
import {
  isVoiceInputSupported,
  isVoiceOutputSupported,
  speakOrbisText,
  type OrbisVoiceOption,
  type OrbisVoicePrefs,
} from '../core/orbis/voiceEngine';
import { playOrbisCue } from '../core/orbis/audioCue';

interface OrbisVoiceSettingsProps {
  prefs: OrbisVoicePrefs;
  voices: OrbisVoiceOption[];
  wakeEnabled: boolean;
  onToggleWake: (next: boolean) => void;
  onUpdatePrefs: (patch: Partial<OrbisVoicePrefs>) => void;
  onSpeakingChange?: (speaking: boolean) => void;
}

/**
 * Compact voice selection, speed/pitch tuning, preview, wake-word, and
 * "Speak Daily Summary on App Open" controls rendered inside the ORBIS Engine panel.
 */
export const OrbisVoiceSettings: React.FC<OrbisVoiceSettingsProps> = ({
  prefs,
  voices,
  wakeEnabled,
  onToggleWake,
  onUpdatePrefs,
  onSpeakingChange,
}) => {
  const voiceSupported = isVoiceInputSupported();
  const ttsSupported = isVoiceOutputSupported();

  return (
    <div className="space-y-2.5">
      {/* Row 1: Wake Word + Sound Chimes */}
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
            <Radio
              className={`w-4 h-4 shrink-0 ${
                wakeEnabled ? 'animate-pulse text-rose-300' : 'text-slate-400'
              }`}
            />
            <span className="min-w-0">
              <span className="block text-[11px] font-bold truncate">&ldquo;Hey Orbis&rdquo; Wake Word</span>
              <span className="block text-[10px] text-slate-400">
                {voiceSupported
                  ? wakeEnabled
                    ? 'Listening in tab'
                    : 'Off (click to enable)'
                  : 'Unsupported browser'}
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
            const next = !prefs.soundCues;
            onUpdatePrefs({ soundCues: next });
            if (next) playOrbisCue('wake', true);
          }}
          className={`orbit-tap p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
            prefs.soundCues
              ? 'border-emerald-400/45 bg-emerald-500/10 text-emerald-200'
              : 'border-white/10 bg-white/[0.03] text-slate-200'
          }`}
        >
          <span>
            <span className="block text-[11px] font-bold">HUD Sound Chimes</span>
            <span className="block text-[10px] text-slate-400">Subtle synthesized tones</span>
          </span>
          <span className={`text-[10px] font-bold ${prefs.soundCues ? 'text-emerald-300' : 'text-slate-500'}`}>
            {prefs.soundCues ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Row 2: Speak Daily Summary on App Open */}
      {ttsSupported && (
        <button
          type="button"
          onClick={() => onUpdatePrefs({ speakSummaryOnOpen: !prefs.speakSummaryOnOpen })}
          aria-pressed={prefs.speakSummaryOnOpen}
          className={`orbit-tap w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
            prefs.speakSummaryOnOpen
              ? 'border-sky-400/50 bg-sky-500/12 text-sky-100'
              : 'border-white/10 bg-white/[0.03] text-slate-200'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Sparkles
              className={`w-4 h-4 shrink-0 ${
                prefs.speakSummaryOnOpen ? 'text-sky-300' : 'text-slate-400'
              }`}
            />
            <span className="min-w-0">
              <span className="block text-[11px] font-bold truncate">
                Speak Daily Summary on App Open
              </span>
              <span className="block text-[10px] text-slate-400">
                Reads your day, balance &amp; habits aloud once when Orbit Hub launches
              </span>
            </span>
          </span>
          <span className={`text-[10px] font-bold shrink-0 ${prefs.speakSummaryOnOpen ? 'text-sky-300' : 'text-slate-500'}`}>
            {prefs.speakSummaryOnOpen ? 'ON' : 'OFF'}
          </span>
        </button>
      )}

      {/* Row 3: Voice Picker + Speed/Pitch + Preview */}
      {ttsSupported && (
        <div className="p-2.5 rounded-xl border border-white/10 bg-white/[0.025] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
              <Volume2 className="w-3.5 h-3.5 text-sky-300" />
              ORBIS Voice
            </span>
            <button
              type="button"
              onClick={() =>
                speakOrbisText(
                  'Hello! I am Orbis, your private local assistant inside Orbit Hub.',
                  onSpeakingChange,
                  prefs
                )
              }
              className="orbit-tap inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/35 text-[10px] font-bold text-sky-200 cursor-pointer"
            >
              <Play className="w-2.5 h-2.5" />
              Preview Voice
            </button>
          </div>

          <select
            aria-label="ORBIS voice selection"
            value={prefs.voiceURI}
            onChange={(e) => onUpdatePrefs({ voiceURI: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/12 text-[11px] text-white"
          >
            <option value="">Auto (Best English / Local Voice)</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang}){v.localService ? ' · Local' : ''}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3 pt-0.5">
            <label className="space-y-0.5">
              <span className="flex justify-between text-[10px] text-slate-400">
                <span>Speed</span>
                <span className="font-mono text-slate-300">{prefs.rate.toFixed(2)}×</span>
              </span>
              <input
                aria-label="Voice speed"
                type="range"
                min={0.8}
                max={1.3}
                step={0.05}
                value={prefs.rate}
                onChange={(e) => onUpdatePrefs({ rate: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </label>

            <label className="space-y-0.5">
              <span className="flex justify-between text-[10px] text-slate-400">
                <span>Pitch</span>
                <span className="font-mono text-slate-300">{prefs.pitch.toFixed(2)}</span>
              </span>
              <input
                aria-label="Voice pitch"
                type="range"
                min={0.8}
                max={1.2}
                step={0.05}
                value={prefs.pitch}
                onChange={(e) => onUpdatePrefs({ pitch: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
