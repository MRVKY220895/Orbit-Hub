import { fetchWithTimeout } from '../http';
import type { OrbisAiConfig } from './types';
import { DEFAULT_GEMINI_TTS_MODEL, DEFAULT_GEMINI_VOICE } from './geminiTts';
import { recordGeminiUsage, type GeminiUsageMetaPayload } from './geminiUsage';

export const AI_CONFIG_KEY = 'orbisAiConfig_v1';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_MODELS: Array<{
  id: string;
  label: string;
  note: string;
}> = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', note: 'Fastest · Recommended' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', note: 'Legacy Pro (if enabled on key)' },
];

const DEPRECATED_MODELS = new Set(['gemini-2.5-flash', 'gemini-2.0-flash']);

const DEFAULT_AI_CONFIG: OrbisAiConfig = {
  provider: 'core',
  geminiApiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  useGeminiVoice: false,
  geminiVoiceName: DEFAULT_GEMINI_VOICE,
  geminiTtsModel: DEFAULT_GEMINI_TTS_MODEL,
};

const listeners = new Set<(cfg: OrbisAiConfig) => void>();

export function loadOrbisAiConfig(): OrbisAiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_AI_CONFIG };
    const parsed = JSON.parse(raw) as Partial<OrbisAiConfig>;
    const validProvider =
      parsed.provider === 'core' || parsed.provider === 'neural' || parsed.provider === 'gemini'
        ? parsed.provider
        : 'core';
    const rawModel = typeof parsed.geminiModel === 'string' ? parsed.geminiModel.trim() : '';
    const geminiModel =
      !rawModel || DEPRECATED_MODELS.has(rawModel) ? DEFAULT_GEMINI_MODEL : rawModel;
    return {
      provider: validProvider,
      geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey.trim() : '',
      geminiModel,
      useGeminiVoice: Boolean(parsed.useGeminiVoice),
      geminiVoiceName:
        typeof parsed.geminiVoiceName === 'string' && parsed.geminiVoiceName.trim()
          ? parsed.geminiVoiceName.trim()
          : DEFAULT_GEMINI_VOICE,
      geminiTtsModel:
        typeof parsed.geminiTtsModel === 'string' && parsed.geminiTtsModel.trim()
          ? parsed.geminiTtsModel.trim()
          : DEFAULT_GEMINI_TTS_MODEL,
    };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveOrbisAiConfig(next: OrbisAiConfig): void {
  const clean: OrbisAiConfig = {
    provider: next.provider,
    geminiApiKey: next.geminiApiKey.trim(),
    geminiModel: next.geminiModel,
    useGeminiVoice: Boolean(next.useGeminiVoice),
    geminiVoiceName: next.geminiVoiceName || DEFAULT_GEMINI_VOICE,
    geminiTtsModel: next.geminiTtsModel || DEFAULT_GEMINI_TTS_MODEL,
  };
  try {
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((fn) => {
    try {
      fn(clean);
    } catch {
      // ignore subscriber error
    }
  });
}

export function subscribeOrbisAiConfig(cb: (cfg: OrbisAiConfig) => void): () => void {
  listeners.add(cb);
  cb(loadOrbisAiConfig());
  return () => {
    listeners.delete(cb);
  };
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
  usageMetadata?: GeminiUsageMetaPayload;
  error?: { message?: string };
}

/**
 * Ask Google Gemini directly using the user's own API key (BYO key stored locally on device).
 * Sends ONLY the Vault-free grounded Orbit Hub snapshot & recent conversation turns.
 */
export async function askGeminiOrbis(
  userText: string,
  contextSnapshot: string,
  recentTurns: Array<{ role: 'user' | 'assistant'; content: string }>,
  config: OrbisAiConfig,
  profileName?: string
): Promise<string> {
  const apiKey = config.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('No Gemini API key configured. Add your key in Settings → ORBIS AI → Advanced.');
  }

  const firstName = profileName?.trim() ? profileName.trim().split(' ')[0] : '';
  const systemText = [
    `You are ORBIS, a warm, sharp, JARVIS-like personal assistant inside Orbit Hub${
      firstName ? ` helping ${firstName}` : ''
    }.`,
    'Speak naturally in fluent conversational sentences as if talking aloud — avoid robotic bullet lists, markdown tables, or walls of text.',
    'Use ONLY the Orbit Hub snapshot below for workspace facts (balances, tasks, groceries, habits, trips). Never invent transactions or ask for passwords.',
    'Keep replies concise (2-4 sentences unless the user asks for depth). When helpful, suggest quick log phrases like "50rs for Snack".',
    '',
    '--- ORBIT HUB WORKSPACE SNAPSHOT (VAULT EXCLUDED) ---',
    contextSnapshot,
  ].join('\n');

  const contents = [
    ...recentTurns.slice(-6).map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.content }],
    })),
    { role: 'user', parts: [{ text: userText }] },
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel
  )}:generateContent`;

  const isGemini3 = /^gemini-3/i.test(config.geminiModel);
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: 320,
  };
  // Gemini 3 series rejects/ignores custom temperature parameters
  if (!isGemini3) {
    generationConfig.temperature = 0.55;
  }

  const res = await fetchWithTimeout(endpoint, {
    method: 'POST',
    timeoutMs: 25_000,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as GeminiResponsePayload;
  if (!res.ok) {
    const errMsg = data.error?.message || `Gemini API returned HTTP ${res.status}`;
    throw new Error(errMsg.slice(0, 180));
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.filter((p) => !p.thought)
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (!text) {
    throw new Error('Gemini returned an empty response. Try asking again.');
  }
  recordGeminiUsage({
    feature: 'orbis_chat',
    model: config.geminiModel,
    usageMetadata: data.usageMetadata,
    fallbackInputChars: systemText.length + userText.length,
    fallbackOutputChars: text.length,
  });
  return text;
}

export async function fetchAvailableGeminiModels(
  apiKey: string
): Promise<Array<{ id: string; label: string; note: string }>> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return GEMINI_MODELS;
  const res = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models', {
    timeoutMs: 10_000,
    retries: 1,
    headers: { 'x-goog-api-key': cleanKey },
  });
  if (!res.ok) return GEMINI_MODELS;
  const data = (await res.json().catch(() => ({}))) as {
    models?: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }>;
  };
  const live = (data.models || [])
    .filter(
      (m) =>
        m.name &&
        /^models\/gemini-/i.test(m.name) &&
        !/(embedding|tts|imagen|veo|audio|live|aqa|robotics|computer-use)/i.test(m.name) &&
        (m.supportedGenerationMethods || []).includes('generateContent')
    )
    .map((m) => {
      const id = String(m.name).replace(/^models\//, '');
      return { id, label: m.displayName || id, note: 'Available on your key' };
    })
    .slice(0, 12);
  return live.length > 0 ? live : GEMINI_MODELS;
}

export async function testGeminiConnection(
  config: OrbisAiConfig
): Promise<{ ok: boolean; message: string; activeModel?: string }> {
  if (!config.geminiApiKey.trim()) {
    return { ok: false, message: 'Paste your Gemini API key first.' };
  }
  try {
    const reply = await askGeminiOrbis(
      'Say "ORBIS Gemini connection ready." in one short sentence.',
      'Connection health check.',
      [],
      config
    );
    return { ok: true, activeModel: config.geminiModel, message: `Connected (${config.geminiModel}): ${reply.slice(0, 80)}` };
  } catch (err) {
    const firstMsg = err instanceof Error ? err.message : 'Connection failed.';
    // Auto-recover if the saved model ID is unavailable or deprecated on this user's API key
    if (/not found|not available|no longer available|not supported|deprecated|404/i.test(firstMsg)) {
      const live = await fetchAvailableGeminiModels(config.geminiApiKey).catch(() => []);
      const preferred =
        live.find((m) => /flash-lite/i.test(m.id)) ||
        live.find((m) => /flash/i.test(m.id)) ||
        live[0];
      if (preferred && preferred.id !== config.geminiModel) {
        try {
          const retryReply = await askGeminiOrbis(
            'Say "ORBIS Gemini connection ready." in one short sentence.',
            'Connection health check.',
            [],
            { ...config, geminiModel: preferred.id }
          );
          return {
            ok: true,
            activeModel: preferred.id,
            message: `Auto-switched to ${preferred.id}: ${retryReply.slice(0, 80)}`,
          };
        } catch {
          // fall through to original error
        }
      }
    }
    return { ok: false, message: firstMsg };
  }
}
