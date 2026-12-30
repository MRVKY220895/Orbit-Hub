import { fetchWithTimeout } from '../http';

/**
 * Real Google Gemini Native Text-to-Speech (TTS) Engine with live Web Audio AnalyserNode FFT levels.
 * Supports WAV and raw PCM16 (24kHz) responses from Gemini 3.8 TTS models.
 * Audio energy drives the real-time JARVIS / Gemini Canvas visualizer.
 */

export const GEMINI_TTS_MODELS = [
  { id: 'gemini-3.8-flash-lite-tts', label: 'Gemini 3.8 Flash-Lite TTS', note: 'Fastest · Recommended' },
  { id: 'gemini-3.8-flash-tts', label: 'Gemini 3.8 Flash TTS', note: 'Highest fidelity' },
] as const;

export const GEMINI_VOICES = [
  { id: 'Charon', label: 'Charon', note: 'Deep, calm · JARVIS' },
  { id: 'Puck', label: 'Puck', note: 'Warm, upbeat & natural' },
  { id: 'Kore', label: 'Kore', note: 'Clear, balanced & poised' },
  { id: 'Aoede', label: 'Aoede', note: 'Expressive & conversational' },
  { id: 'Zephyr', label: 'Zephyr', note: 'Bright, crisp & friendly' },
  { id: 'Fenrir', label: 'Fenrir', note: 'Bold & resonant' },
] as const;

export const DEFAULT_GEMINI_TTS_MODEL = GEMINI_TTS_MODELS[0].id;
export const DEFAULT_GEMINI_VOICE = 'Charon';

let audioCtx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let progressTimer: number | null = null;
let freqData: Uint8Array<ArrayBuffer> | null = null;
let simulatedSpeaking = false;
let simPhase = 0;

function ensureAudioGraph(): { ctx: AudioContext; node: AnalyserNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx && analyser ? { ctx: audioCtx, node: analyser } : null;
}

export function setSimulatedSpeakingEnergy(active: boolean): void {
  simulatedSpeaking = active;
}

/**
 * Sample live normalized voice energy (0..1) and radial frequency bands for 60fps Canvas animations.
 * Uses real AnalyserNode FFT when Gemini native audio is playing, and organic cadence during OS TTS / listening.
 */
export function sampleOrbisAudio(bandsOut: Float32Array, isListening = false): number {
  const n = bandsOut.length;
  if (activeSource && analyser && freqData) {
    analyser.getByteFrequencyData(freqData);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const bin = Math.min(freqData.length - 1, Math.floor((i / n) * (freqData.length * 0.7)));
      const v = freqData[bin] / 255;
      bandsOut[i] = v;
      sum += v;
    }
    return Math.min(1, (sum / n) * 1.45);
  }

  simPhase += simulatedSpeaking ? 0.16 : isListening ? 0.09 : 0.025;
  if (simulatedSpeaking) {
    let sum = 0;
    const envelope = 0.45 + 0.35 * Math.sin(simPhase * 1.9) * Math.sin(simPhase * 0.7 + 1.2);
    for (let i = 0; i < n; i++) {
      const wave =
        0.5 +
        0.5 * Math.sin(simPhase * 2.2 + i * 0.45) * Math.cos(simPhase * 0.9 - i * 0.2);
      const val = Math.max(0.06, Math.min(1, wave * envelope + 0.08));
      bandsOut[i] = val;
      sum += val;
    }
    return sum / n;
  }

  if (isListening) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const v = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(simPhase * 2.4 + i * 0.5));
      bandsOut[i] = v;
      sum += v;
    }
    return sum / n;
  }

  for (let i = 0; i < n; i++) {
    bandsOut[i] = 0.04 + 0.03 * Math.sin(simPhase + i * 0.35);
  }
  return 0.05;
}

export function stopGeminiAudio(): void {
  if (progressTimer !== null) {
    window.clearInterval(progressTimer);
    progressTimer = null;
  }
  if (activeSource) {
    try {
      activeSource.stop();
      activeSource.disconnect();
    } catch {
      // already stopped
    }
    activeSource = null;
  }
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodePcm16ToBuffer(
  ctx: AudioContext,
  bytes: Uint8Array,
  sampleRate = 24000
): AudioBuffer {
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const buffer = ctx.createBuffer(1, Math.max(1, sampleCount), sampleRate);
  const ch = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    ch[i] = view.getInt16(i * 2, true) / 32768;
  }
  return buffer;
}

import { recordGeminiUsage, type GeminiUsageMetaPayload } from './geminiUsage';

interface GeminiTtsResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: { mimeType?: string; data?: string };
      }>;
    };
  }>;
  usageMetadata?: GeminiUsageMetaPayload;
  error?: { message?: string };
}

/**
 * Generates natural spoken audio with Gemini Native TTS and plays it through AnalyserNode.
 * Returns true on success; throws on API/auth errors so caller can fall back cleanly to OS voice.
 */
export async function speakWithGeminiTts(options: {
  text: string;
  apiKey: string;
  voiceName?: string;
  ttsModel?: string;
  onStateChange?: (speaking: boolean) => void;
  onProgress?: (ratio: number, spokenText: string) => void;
}): Promise<boolean> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) throw new Error('Gemini API key is missing.');

  const model = options.ttsModel?.trim() || DEFAULT_GEMINI_TTS_MODEL;
  const voiceName = options.voiceName?.trim() || DEFAULT_GEMINI_VOICE;
  const cleanText = options.text
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, '$1 rupees')
    .replace(/[•·]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 520);
  if (!cleanText) return false;

  stopGeminiAudio();

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const res = await fetchWithTimeout(endpoint, {
    method: 'POST',
    timeoutMs: 20_000,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: cleanText }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as GeminiTtsResponse;
  if (!res.ok) {
    throw new Error(payload.error?.message || `Gemini TTS HTTP ${res.status}`);
  }

  const inline = payload.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) {
    throw new Error('Gemini TTS returned no audio data.');
  }
  recordGeminiUsage({
    feature: 'gemini_tts',
    model,
    usageMetadata: payload.usageMetadata,
    fallbackInputChars: cleanText.length,
    fallbackOutputChars: Math.round(inline.data.length / 40),
  });

  const graph = ensureAudioGraph();
  if (!graph) {
    throw new Error('Web Audio API unavailable.');
  }

  const rawBytes = base64ToUint8(inline.data);
  const mime = (inline.mimeType || '').toLowerCase();
  let audioBuffer: AudioBuffer;

  if (mime.includes('wav') || (rawBytes[0] === 0x52 && rawBytes[1] === 0x49)) {
    const ab = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer;
    audioBuffer = await graph.ctx.decodeAudioData(ab);
  } else {
    const rateMatch = mime.match(/rate=(\d+)/);
    const rate = rateMatch ? Number(rateMatch[1]) : 24000;
    audioBuffer = decodePcm16ToBuffer(graph.ctx, rawBytes, rate);
  }

  stopGeminiAudio();
  const src = graph.ctx.createBufferSource();
  src.buffer = audioBuffer;
  src.connect(graph.node);
  activeSource = src;
  const startedAt = graph.ctx.currentTime;
  const totalDur = Math.max(0.3, audioBuffer.duration || 1);
  options.onStateChange?.(true);
  options.onProgress?.(0, cleanText);

  progressTimer = window.setInterval(() => {
    if (activeSource !== src) {
      if (progressTimer !== null) {
        window.clearInterval(progressTimer);
        progressTimer = null;
      }
      return;
    }
    const ratio = Math.min(1, Math.max(0, (graph.ctx.currentTime - startedAt) / totalDur));
    options.onProgress?.(ratio, cleanText);
  }, 65);

  src.onended = () => {
    if (progressTimer !== null) {
      window.clearInterval(progressTimer);
      progressTimer = null;
    }
    if (activeSource === src) activeSource = null;
    options.onProgress?.(1, cleanText);
    options.onStateChange?.(false);
  };
  src.start(0);
  return true;
}
