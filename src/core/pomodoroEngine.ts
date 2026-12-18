export type PomodoroMode = 'focus' | 'deep' | 'short' | 'long';
export type PomodoroVisual = 'ring' | 'sand';

export const POMODORO_PRESETS: Record<
  PomodoroMode,
  { label: string; minutes: number; color: string }
> = {
  focus: { label: 'Focus 25m', minutes: 25, color: '#10B981' },
  deep: { label: 'Deep Work 50m', minutes: 50, color: '#6366F1' },
  short: { label: 'Short Break 5m', minutes: 5, color: '#06B6D4' },
  long: { label: 'Long Break 15m', minutes: 15, color: '#F59E0B' },
};

export interface PomodoroState {
  mode: PomodoroMode;
  visual: PomodoroVisual;
  totalSeconds: number;
  secondsLeft: number;
  running: boolean;
  endTimeMs: number | null;
  linkedTaskId: string;
  linkedTaskTitle: string;
}

type Listener = (state: PomodoroState) => void;
type CompleteHandler = (minutes: number, taskId?: string, taskTitle?: string) => void;

let state: PomodoroState = {
  mode: 'focus',
  visual: 'sand',
  totalSeconds: 25 * 60,
  secondsLeft: 25 * 60,
  running: false,
  endTimeMs: null,
  linkedTaskId: '',
  linkedTaskTitle: '',
};

const listeners = new Set<Listener>();
let tickHandle: number | null = null;
let completeHandler: CompleteHandler | null = null;

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.6);
    });
  } catch {
    // ignore audio errors
  }
}

function emit() {
  const snapshot = { ...state };
  listeners.forEach((fn) => fn(snapshot));
}

function stopTicker() {
  if (tickHandle !== null) {
    window.clearInterval(tickHandle);
    tickHandle = null;
  }
}

function startTicker() {
  stopTicker();
  tickHandle = window.setInterval(() => {
    if (!state.running || !state.endTimeMs) {
      stopTicker();
      return;
    }
    const remaining = Math.max(0, Math.ceil((state.endTimeMs - Date.now()) / 1000));
    if (remaining !== state.secondsLeft) {
      state = { ...state, secondsLeft: remaining };
      emit();
    }
    if (remaining <= 0) {
      const finishedMode = state.mode;
      const finishedMins = Math.round(state.totalSeconds / 60);
      const taskId = state.linkedTaskId || undefined;
      const taskTitle = state.linkedTaskTitle || undefined;
      state = {
        ...state,
        running: false,
        secondsLeft: 0,
        endTimeMs: null,
      };
      stopTicker();
      playGentleChime();
      if ((finishedMode === 'focus' || finishedMode === 'deep') && completeHandler) {
        completeHandler(finishedMins, taskId, taskTitle);
      }
      emit();
    }
  }, 250);
}

export function getPomodoroState(): PomodoroState {
  if (state.running && state.endTimeMs) {
    const remaining = Math.max(0, Math.ceil((state.endTimeMs - Date.now()) / 1000));
    state = { ...state, secondsLeft: remaining };
  }
  return { ...state };
}

export function subscribePomodoro(listener: Listener): () => void {
  listeners.add(listener);
  listener(getPomodoroState());
  return () => {
    listeners.delete(listener);
  };
}

export function registerPomodoroCompleteHandler(handler: CompleteHandler | null) {
  completeHandler = handler;
}

export function setPomodoroMode(mode: PomodoroMode) {
  stopTicker();
  const secs = POMODORO_PRESETS[mode].minutes * 60;
  state = {
    ...state,
    mode,
    totalSeconds: secs,
    secondsLeft: secs,
    running: false,
    endTimeMs: null,
  };
  emit();
}

export function setPomodoroVisual(visual: PomodoroVisual) {
  state = { ...state, visual };
  emit();
}

export function setPomodoroLinkedTask(taskId: string, taskTitle: string) {
  state = { ...state, linkedTaskId: taskId, linkedTaskTitle: taskTitle };
  emit();
}

export function togglePomodoroRunning() {
  if (state.running) {
    const remaining = state.endTimeMs
      ? Math.max(0, Math.ceil((state.endTimeMs - Date.now()) / 1000))
      : state.secondsLeft;
    stopTicker();
    state = {
      ...state,
      running: false,
      secondsLeft: remaining,
      endTimeMs: null,
    };
    emit();
    return;
  }

  const baseSecs = state.secondsLeft <= 0 ? state.totalSeconds : state.secondsLeft;
  state = {
    ...state,
    running: true,
    secondsLeft: baseSecs,
    endTimeMs: Date.now() + baseSecs * 1000,
  };
  startTicker();
  emit();
}

export function resetPomodoro() {
  stopTicker();
  state = {
    ...state,
    running: false,
    secondsLeft: state.totalSeconds,
    endTimeMs: null,
  };
  emit();
}
