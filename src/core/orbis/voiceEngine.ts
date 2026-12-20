/**
 * Browser Speech Recognition (voice input + optional "Hey Orbis" wake listener)
 * and OS-native Speech Synthesis (local TTS replies).
 * Note: SpeechRecognition uses the browser/OS speech service; SpeechSynthesis runs locally on OS voices.
 */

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

export interface VoiceCaptureHandle {
  stop: () => void;
  abort: () => void;
}

/** Single-shot push-to-talk capture returning live interim & final transcripts */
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

/**
 * Strips wake phrase from a continuous transcript.
 * Returns null if the phrase did not address ORBIS; returns '' if wake word only.
 */
export function extractWakeCommand(transcript: string): string | null {
  const m = transcript.trim().match(WAKE_PATTERN);
  if (!m) return null;
  return (m[1] || '').trim();
}

/**
 * Opt-in continuous wake-word listener ("Hey Orbis, balance").
 * Automatically restarts on natural silence until stopped.
 */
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

/** Speak a concise reply using local OS/browser SpeechSynthesis voices */
export function speakOrbisText(text: string, onStateChange?: (speaking: boolean) => void): void {
  if (!isVoiceOutputSupported()) return;
  try {
    const clean = text
      .replace(/[•₹]/g, (ch) => (ch === '₹' ? ' rupees ' : ', '))
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);
    if (!clean) return;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 1.04;
    utter.pitch = 0.96;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /en-IN/i.test(v.lang)) ||
      voices.find((v) => /en-GB|en-US/i.test(v.lang) && /natural|neural|samantha|daniel|google/i.test(v.name)) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    utter.onstart = () => onStateChange?.(true);
    utter.onend = () => onStateChange?.(false);
    utter.onerror = () => onStateChange?.(false);
    window.speechSynthesis.speak(utter);
  } catch {
    onStateChange?.(false);
  }
}

export function stopOrbisSpeech(): void {
  if (!isVoiceOutputSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
