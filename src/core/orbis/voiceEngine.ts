/**
 * Browser Speech Recognition (voice input + optional "Hey Orbis" wake listener)
 * and OS-native Speech Synthesis (local TTS with selectable voices, rate & pitch).
 */
import { setSimulatedSpeakingEnergy, stopGeminiAudio } from './geminiTts';

interface SpeechRecognitionAlt {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlt;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export interface OrbisVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

export interface OrbisVoicePrefs {
  voiceURI: string; // '' = auto-select best English voice
  rate: number; // 0.75 .. 1.35
  pitch: number; // 0.75 .. 1.25
  speakReplies: boolean;
  speakSummaryOnOpen: boolean;
  soundCues: boolean;
}

export const VOICE_PREFS_KEY = 'orbisVoicePrefs_v1';

const DEFAULT_VOICE_PREFS: OrbisVoicePrefs = {
  voiceURI: '',
  rate: 1.0,
  pitch: 0.98,
  speakReplies: false,
  speakSummaryOnOpen: false,
  soundCues: true,
};

export function loadOrbisVoicePrefs(): OrbisVoicePrefs {
  try {
    const raw = localStorage.getItem(VOICE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<OrbisVoicePrefs>;
      return {
        voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '',
        rate:
          typeof parsed.rate === 'number' && Number.isFinite(parsed.rate)
            ? Math.min(1.35, Math.max(0.75, parsed.rate))
            : DEFAULT_VOICE_PREFS.rate,
        pitch:
          typeof parsed.pitch === 'number' && Number.isFinite(parsed.pitch)
            ? Math.min(1.25, Math.max(0.75, parsed.pitch))
            : DEFAULT_VOICE_PREFS.pitch,
        speakReplies: Boolean(parsed.speakReplies),
        speakSummaryOnOpen: Boolean(parsed.speakSummaryOnOpen),
        soundCues: parsed.soundCues !== undefined ? Boolean(parsed.soundCues) : true,
      };
    }
    // Migrate legacy flags if present
    const legacyTts = localStorage.getItem('orbisSpeakReplies');
    const legacyFx = localStorage.getItem('orbisSoundCues');
    return {
      ...DEFAULT_VOICE_PREFS,
      speakReplies: legacyTts === '1',
      soundCues: legacyFx === null ? true : legacyFx === '1',
    };
  } catch {
    return { ...DEFAULT_VOICE_PREFS };
  }
}

export function saveOrbisVoicePrefs(prefs: OrbisVoicePrefs): void {
  try {
    localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceInputSupported(): boolean {
  return Boolean(getSpeechCtor());
}

export function isVoiceOutputSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Return sorted list of available OS/browser TTS voices (English prioritized) */
export function listOrbisVoices(): OrbisVoiceOption[] {
  if (!isVoiceOutputSupported()) return [];
  try {
    const raw = window.speechSynthesis.getVoices();
    const mapped: OrbisVoiceOption[] = raw.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: Boolean(v.localService),
    }));
    return mapped.sort((a, b) => {
      const aEn = /^en/i.test(a.lang) ? 0 : 1;
      const bEn = /^en/i.test(b.lang) ? 0 : 1;
      if (aEn !== bEn) return aEn - bEn;
      const aIn = /en-IN/i.test(a.lang) ? 0 : 1;
      const bIn = /en-IN/i.test(b.lang) ? 0 : 1;
      if (aIn !== bIn) return aIn - bIn;
      return a.name.localeCompare(b.name);
    });
  } catch {
    return [];
  }
}

/** Subscribe to asynchronous voice list updates (`voiceschanged`) */
export function subscribeOrbisVoices(cb: (voices: OrbisVoiceOption[]) => void): () => void {
  if (!isVoiceOutputSupported()) {
    cb([]);
    return () => {};
  }
  const emit = () => cb(listOrbisVoices());
  emit();
  window.speechSynthesis.addEventListener('voiceschanged', emit);
  return () => {
    window.speechSynthesis.removeEventListener('voiceschanged', emit);
  };
}

export interface VoiceCaptureHandle {
  stop: () => void;
  abort: () => void;
}

/**
 * Proactively checks and requests microphone access so browsers/Electron show the real
 * permission prompt instead of SpeechRecognition failing silently with "not-allowed".
 */
export async function ensureMicrophonePermission(): Promise<{ ok: boolean; message?: string }> {
  if (typeof navigator === 'undefined') {
    return { ok: false, message: 'Microphone is unavailable in this environment.' };
  }
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .catch(() => null);
      if (status?.state === 'granted') {
        return { ok: true };
      }
      if (status?.state === 'denied') {
        return {
          ok: false,
          message:
            'Microphone is blocked for this site. Click the site info/lock icon in your address bar → Microphone → Allow, then retry.',
        };
      }
    }
  } catch {
    // Permissions API not supported everywhere — fall through to getUserMedia
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    return { ok: true };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((tr) => tr.stop());
    return { ok: true };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return { ok: false, message: 'No microphone detected on this device. Type your command anytime.' };
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return { ok: false, message: 'Microphone is busy in another app. Close it or type your command.' };
    }
    if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
      return {
        ok: false,
        message:
          'Microphone permission was denied or blocked by browser settings. Click the lock/site icon → Microphone → Allow, then try again.',
      };
    }
    return { ok: false, message: `Could not access microphone (${name || 'error'}).` };
  }
}

export function startVoiceCapture(callbacks: {
  lang?: string;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onError?: (reason: string) => void;
  onEnd?: () => void;
}): VoiceCaptureHandle | null {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    callbacks.onError?.('Voice input is not supported in this browser. Try Chrome or Edge.');
    return null;
  }

  let settled = false;
  let lastText = '';
  const rec = new Ctor();
  rec.lang = callbacks.lang || 'en-IN';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onresult = (ev) => {
    let interim = '';
    let finalText = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const res = ev.results[i];
      const chunk = res[0]?.transcript || '';
      if (res.isFinal) finalText += chunk;
      else interim += chunk;
    }
    if (interim.trim()) {
      lastText = interim.trim();
      callbacks.onInterim?.(lastText);
    }
    if (finalText.trim()) {
      settled = true;
      lastText = finalText.trim();
      callbacks.onFinal(lastText);
    }
  };

  rec.onerror = (ev) => {
    const code = ev.error || 'unknown';
    if (code === 'aborted' || code === 'no-speech') return;
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      callbacks.onError?.('Microphone permission denied. Allow mic access in browser settings.');
    } else if (code === 'network') {
      callbacks.onError?.('Browser speech recognition service unreachable (offline). Type your command anytime.');
    } else {
      callbacks.onError?.(`Voice capture error: ${code}`);
    }
  };

  rec.onend = () => {
    if (!settled && lastText) {
      settled = true;
      callbacks.onFinal(lastText);
    }
    callbacks.onEnd?.();
  };

  try {
    rec.start();
  } catch (err) {
    callbacks.onError?.(err instanceof Error ? err.message : 'Could not start microphone.');
    return null;
  }

  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        // already stopped
      }
    },
    abort: () => {
      try {
        rec.abort();
      } catch {
        // already aborted
      }
    },
  };
}

const WAKE_PATTERN = /\b(?:hey|ok|hi|yo)?\s*(?:orbis|orbits|orvis|orb)\b[\s,.:;!?-]*(.*)$/i;

export function extractWakeCommand(transcript: string): string | null {
  const m = transcript.trim().match(WAKE_PATTERN);
  if (!m) return null;
  return (m[1] || '').trim();
}

export function startWakeWordListener(callbacks: {
  lang?: string;
  onWake: (command: string) => void;
  onError?: (reason: string) => void;
}): VoiceCaptureHandle | null {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    callbacks.onError?.('Hands-free wake word is not supported in this browser.');
    return null;
  }

  let active = true;
  let rec: SpeechRecognitionLike | null = null;
  let restartTimer: number | null = null;
  let lastTriggerAt = 0;

  const spinUp = () => {
    if (!active) return;
    const instance = new Ctor();
    instance.lang = callbacks.lang || 'en-IN';
    instance.continuous = true;
    instance.interimResults = false;
    instance.maxAlternatives = 1;

    instance.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (!res.isFinal) continue;
        const phrase = res[0]?.transcript || '';
        const cmd = extractWakeCommand(phrase);
        if (cmd !== null && Date.now() - lastTriggerAt > 1400) {
          lastTriggerAt = Date.now();
          callbacks.onWake(cmd);
        }
      }
    };

    instance.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        active = false;
        callbacks.onError?.('Microphone permission denied — Wake word paused.');
      } else if (ev.error === 'network') {
        active = false;
        callbacks.onError?.('Speech service offline — Wake word paused.');
      }
    };

    instance.onend = () => {
      if (!active) return;
      restartTimer = window.setTimeout(spinUp, 350);
    };

    rec = instance;
    try {
      instance.start();
    } catch {
      restartTimer = window.setTimeout(spinUp, 800);
    }
  };

  spinUp();

  const stop = () => {
    active = false;
    if (restartTimer !== null) window.clearTimeout(restartTimer);
    try {
      rec?.abort();
    } catch {
      // ignore abort on stopped recognizer
    }
    rec = null;
  };

  return { stop, abort: stop };
}

let ttsProgressTimer: number | null = null;

function clearTtsProgressTimer() {
  if (ttsProgressTimer !== null) {
    window.clearInterval(ttsProgressTimer);
    ttsProgressTimer = null;
  }
}

/** Speak text using the user's selected OS/browser voice, rate & pitch with live caption progress */
export function speakOrbisText(
  text: string,
  onStateChange?: (speaking: boolean) => void,
  overridePrefs?: Partial<OrbisVoicePrefs>,
  onProgress?: (ratio: number, spokenText: string) => void
): void {
  if (!isVoiceOutputSupported()) return;
  try {
    clearTtsProgressTimer();
    const prefs = { ...loadOrbisVoicePrefs(), ...(overridePrefs || {}) };
    const clean = text
      .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, '$1 rupees')
      .replace(/[•·]/g, ', ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 480);
    if (!clean) return;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = prefs.rate;
    utter.pitch = prefs.pitch;

    const voices = window.speechSynthesis.getVoices();
    const chosen = prefs.voiceURI
      ? voices.find((v) => v.voiceURI === prefs.voiceURI)
      : undefined;
    const preferred =
      chosen ||
      voices.find((v) => /en-IN/i.test(v.lang)) ||
      voices.find(
        (v) =>
          /en-GB|en-US/i.test(v.lang) && /natural|neural|samantha|daniel|google/i.test(v.name)
      ) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    let boundarySeen = false;
    let startedAtMs = 0;
    const estMs = Math.max(1200, clean.length * (68 / Math.max(0.75, prefs.rate)));

    utter.onstart = () => {
      startedAtMs = Date.now();
      setSimulatedSpeakingEnergy(true);
      onStateChange?.(true);
      onProgress?.(0, clean);
      if (onProgress) {
        ttsProgressTimer = window.setInterval(() => {
          if (boundarySeen) return;
          const ratio = Math.min(0.98, Math.max(0, (Date.now() - startedAtMs) / estMs));
          onProgress(ratio, clean);
        }, 90);
      }
    };
    utter.onboundary = (ev) => {
      if (!onProgress) return;
      if (ev.charIndex >= 0) {
        boundarySeen = true;
        const len = Math.max(1, clean.length);
        onProgress(Math.min(1, ev.charIndex / len), clean);
      }
    };
    utter.onend = () => {
      clearTtsProgressTimer();
      setSimulatedSpeakingEnergy(false);
      onProgress?.(1, clean);
      onStateChange?.(false);
    };
    utter.onerror = () => {
      clearTtsProgressTimer();
      setSimulatedSpeakingEnergy(false);
      onStateChange?.(false);
    };
    window.speechSynthesis.speak(utter);
  } catch {
    clearTtsProgressTimer();
    setSimulatedSpeakingEnergy(false);
    onStateChange?.(false);
  }
}

export function stopOrbisSpeech(): void {
  clearTtsProgressTimer();
  stopGeminiAudio();
  setSimulatedSpeakingEnergy(false);
  if (!isVoiceOutputSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
