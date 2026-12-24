import type { NeuralModelOption, NeuralStatus } from './types';

/**
 * Curated open-weights models that run 100% LOCALLY inside the browser/Electron via WebGPU.
 * Weights download once from Hugging Face and stay cached locally in IndexedDB/CacheStorage.
 * ZERO prompts, queries, or Orbit Hub records ever leave the device.
 */
export const NEURAL_MODELS: NeuralModelOption[] = [
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen2.5 0.5B (Fast)',
    sizeLabel: '~380 MB download',
    vramLabel: '~945 MB VRAM',
    note: 'Recommended — quick responses on laptops & desktops.',
  },
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen2.5 1.5B (Smarter)',
    sizeLabel: '~960 MB download',
    vramLabel: '~1.6 GB VRAM',
    note: 'Stronger reasoning & natural replies; needs a modern GPU.',
  },
];

export const DEFAULT_NEURAL_MODEL_ID = NEURAL_MODELS[0].id;
const SAVED_MODEL_KEY = 'orbisNeuralModelId';

export function detectWebGpuSupport(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

async function hasUsableGpuAdapter(): Promise<boolean> {
  if (!detectWebGpuSupport()) return false;
  try {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter?: () => Promise<unknown | null> } }).gpu;
    if (!gpu?.requestAdapter) return false;
    const adapter = await gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

type WebLlmModule = typeof import('@mlc-ai/web-llm');
type WebLlmEngine = import('@mlc-ai/web-llm').MLCEngineInterface;

let engineInstance: WebLlmEngine | null = null;
let loadedModelId: string | null = null;
let loadingPromise: Promise<WebLlmEngine> | null = null;

let currentStatus: NeuralStatus = {
  phase: detectWebGpuSupport() ? 'idle' : 'unsupported',
  modelId: (() => {
    try {
      return localStorage.getItem(SAVED_MODEL_KEY) || DEFAULT_NEURAL_MODEL_ID;
    } catch {
      return DEFAULT_NEURAL_MODEL_ID;
    }
  })(),
  progress: 0,
  message: detectWebGpuSupport()
    ? 'Ready to load local GPU model'
    : 'WebGPU unavailable — ORBIS Core stays active offline',
  webGpuAvailable: detectWebGpuSupport(),
};

const listeners = new Set<(status: NeuralStatus) => void>();

function emit(patch: Partial<NeuralStatus>) {
  currentStatus = { ...currentStatus, ...patch };
  listeners.forEach((fn) => {
    try {
      fn(currentStatus);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getNeuralStatus(): NeuralStatus {
  return currentStatus;
}

export function subscribeNeuralStatus(listener: (status: NeuralStatus) => void): () => void {
  listeners.add(listener);
  listener(currentStatus);
  return () => {
    listeners.delete(listener);
  };
}

export function isNeuralReady(): boolean {
  return Boolean(engineInstance && currentStatus.phase === 'ready');
}

export async function loadNeuralModel(modelId = currentStatus.modelId || DEFAULT_NEURAL_MODEL_ID): Promise<boolean> {
  if (!detectWebGpuSupport()) {
    emit({
      phase: 'unsupported',
      webGpuAvailable: false,
      message: 'This device or browser does not expose WebGPU. ORBIS Core handles everything locally.',
    });
    return false;
  }

  if (engineInstance && loadedModelId === modelId) {
    emit({ phase: 'ready', modelId, progress: 1, message: 'Neural AI active locally' });
    return true;
  }

  if (loadingPromise) {
    await loadingPromise.catch(() => {});
    return isNeuralReady();
  }

  try {
    try {
      localStorage.setItem(SAVED_MODEL_KEY, modelId);
    } catch {
      // ignore storage errors
    }

    if (engineInstance) {
      await engineInstance.unload().catch(() => {});
      engineInstance = null;
      loadedModelId = null;
    }

    emit({
      phase: 'downloading',
      modelId,
      progress: 0.02,
      message: 'Checking WebGPU adapter...',
    });

    const adapterOk = await hasUsableGpuAdapter();
    if (!adapterOk) {
      emit({
        phase: 'error',
        modelId,
        progress: 0,
        message: 'No WebGPU graphics adapter detected. Enable hardware acceleration in Chrome/Edge settings or use Core / Gemini.',
      });
      return false;
    }

    emit({
      phase: 'downloading',
      modelId,
      progress: 0.05,
      message: 'Preparing local WebGPU runtime...',
    });

    const webllm: WebLlmModule = await import('@mlc-ai/web-llm');
    loadingPromise = webllm.CreateMLCEngine(modelId, {
      initProgressCallback: (report) => {
        const pct = Number.isFinite(report.progress) ? Math.min(1, Math.max(0, report.progress)) : 0;
        emit({
          phase: 'downloading',
          modelId,
          progress: pct,
          message: report.text || `Loading model (${Math.round(pct * 100)}%)...`,
        });
      },
    });

    engineInstance = await loadingPromise;
    loadedModelId = modelId;
    loadingPromise = null;
    emit({
      phase: 'ready',
      modelId,
      progress: 1,
      message: 'Local Neural AI ready — 100% on-device',
    });
    return true;
  } catch (err) {
    loadingPromise = null;
    engineInstance = null;
    loadedModelId = null;
    const rawMsg = err instanceof Error ? err.message : 'Could not initialize WebGPU model.';
    const friendlyMsg = /content security policy|wasm/i.test(rawMsg)
      ? 'Browser security policy blocked WebLLM WASM. Hard-refresh (Ctrl+Shift+R) to load the updated CSP headers.'
      : /failed to fetch|networkerror/i.test(rawMsg)
      ? 'Could not download model weights from Hugging Face. Check internet access or firewall settings.'
      : rawMsg.slice(0, 160);
    emit({
      phase: 'error',
      modelId,
      progress: 0,
      message: friendlyMsg,
    });
    return false;
  }
}

export async function unloadNeuralModel(): Promise<void> {
  if (engineInstance) {
    await engineInstance.unload().catch(() => {});
  }
  engineInstance = null;
  loadedModelId = null;
  loadingPromise = null;
  emit({
    phase: detectWebGpuSupport() ? 'idle' : 'unsupported',
    progress: 0,
    message: detectWebGpuSupport()
      ? 'Model unloaded from GPU memory (cached weights stay on disk).'
      : 'WebGPU unavailable — ORBIS Core stays active offline',
  });
}

export async function askNeuralOrbis(
  userText: string,
  contextSnapshot: string,
  recentTurns: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<string> {
  if (!engineInstance || !loadedModelId) {
    throw new Error('Neural engine is not loaded yet.');
  }

  emit({ phase: 'generating', message: 'Thinking locally on your GPU...' });
  try {
    const systemPrompt = [
      'You are ORBIS, a warm, sharp, JARVIS-like private AI companion living inside Orbit Hub.',
      'Speak in natural conversational sentences as if talking aloud to a close friend — never dump bullet lists, tables, or markdown headers.',
      'Use ONLY the local Orbit Hub data snapshot below. Never invent balances, transactions, tasks, or outside facts.',
      'Never ask for passwords or reference the Personal Vault.',
      'Keep replies concise (2-4 fluent sentences) and helpful. If the user wants to log data, suggest the short phrase like "50rs for Snack".',
      '',
      '--- LOCAL ORBIT HUB DATA ---',
      contextSnapshot,
    ].join('\n');

    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: systemPrompt },
      ...recentTurns.slice(-4),
      { role: 'user', content: userText },
    ];

    const completion = await engineInstance.chat.completions.create({
      messages,
      temperature: 0.35,
      max_tokens: 220,
    });

    const reply = completion.choices?.[0]?.message?.content?.trim();
    emit({ phase: 'ready', message: 'Local Neural AI ready — 100% on-device' });
    return reply || 'I could not form a reply from your local Orbit Hub data.';
  } catch (err) {
    emit({
      phase: 'ready',
      message: err instanceof Error ? err.message.slice(0, 100) : 'Local Neural AI ready',
    });
    throw err;
  }
}

/**
 * Low-level structured text completion reusing the already-loaded on-device WebGPU model.
 * Keeps 100% of user prompts strictly local with zero cloud calls.
 */
export async function generateLocalNeuralCompletion(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 450
): Promise<string> {
  if (!engineInstance || !loadedModelId) {
    throw new Error('Local AI model is not loaded yet.');
  }
  emit({ phase: 'generating', message: 'Generating locally on your GPU...' });
  try {
    const completion = await engineInstance.chat.completions.create({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: maxTokens,
    });
    const text = completion.choices?.[0]?.message?.content?.trim() || '';
    emit({ phase: 'ready', message: 'Local Neural AI ready — 100% on-device' });
    return text;
  } catch (err) {
    emit({
      phase: 'ready',
      message: err instanceof Error ? err.message.slice(0, 100) : 'Local Neural AI ready',
    });
    throw err;
  }
}
