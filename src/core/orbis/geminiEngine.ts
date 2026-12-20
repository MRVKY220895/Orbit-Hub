import type { OrbisAiConfig } from './types';

export const AI_CONFIG_KEY = 'orbisAiConfig_v1';

export const GEMINI_MODELS: Array<{
  id: OrbisAiConfig['geminiModel'];
  label: string;
  note: string;
}> = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', note: 'Fastest · Recommended free-tier balance' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', note: 'Lightweight & widely available' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', note: 'Deepest reasoning & planning' },
];

const DEFAULT_AI_CONFIG: OrbisAiConfig = {
  provider: 'core',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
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
    const validModel =
      parsed.geminiModel === 'gemini-2.5-flash' ||
      parsed.geminiModel === 'gemini-2.0-flash' ||
      parsed.geminiModel === 'gemini-2.5-pro'
        ? parsed.geminiModel
        : 'gemini-2.5-flash';
    return {
      provider: validProvider,
      geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey.trim() : '',
      geminiModel: validModel,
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
      parts?: Array<{ text?: string }>;
    };
  }>;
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

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig: {
        temperature: 0.55,
        maxOutputTokens: 320,
      },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as GeminiResponsePayload;
  if (!res.ok) {
    const errMsg = data.error?.message || `Gemini API returned HTTP ${res.status}`;
    throw new Error(errMsg.slice(0, 180));
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();
  if (!text) {
    throw new Error('Gemini returned an empty response. Try asking again.');
  }
  return text;
}

export async function testGeminiConnection(config: OrbisAiConfig): Promise<{ ok: boolean; message: string }> {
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
    return { ok: true, message: `Connected: ${reply.slice(0, 90)}` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Connection failed.',
    };
  }
}
