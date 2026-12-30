import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Flame,
  CheckCircle2,
  Circle,
  Sparkles,
  Volume2,
  VolumeX,
  BookOpen,
  ListTodo,
  Target,
  Hourglass,
  Clock,
  Wind,
} from 'lucide-react';
import { BreathingResetModal } from '../../../shell/BreathingResetModal';
import type { FocusSessionLog, TaskItem } from '../types';
import {
  getPomodoroState,
  POMODORO_PRESETS,
  registerPomodoroCompleteHandler,
  resetPomodoro,
  setPomodoroLinkedTask,
  setPomodoroMode,
  setPomodoroVisual,
  subscribePomodoro,
  togglePomodoroRunning,
  type PomodoroMode,
  type PomodoroState,
} from '../../../core/pomodoroEngine';

interface FocusPanelProps {
  tasks: TaskItem[];
  focusSessions: FocusSessionLog[];
  dailyTop3Ids: string[];
  scratchpad: string;
  onCompleteSession: (minutes: number, taskId?: string, taskTitle?: string) => void;
  onSaveTop3: (ids: string[]) => void;
  onSaveScratchpad: (text: string) => void;
  onMarkTaskDone: (id: string) => void;
  onConvertScratchToTask: (title: string) => void;
  onSendScratchToNote: (content: string) => void;
}

export const FocusPanel: React.FC<FocusPanelProps> = ({
  tasks,
  focusSessions,
  dailyTop3Ids,
  scratchpad,
  onCompleteSession,
  onSaveTop3,
  onSaveScratchpad,
  onMarkTaskDone,
  onConvertScratchToTask,
  onSendScratchToNote,
}) => {
  const [pomo, setPomo] = useState<PomodoroState>(() => getPomodoroState());
  const [isFlipping, setIsFlipping] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [calmOpen, setCalmOpen] = useState(false);

  const ambientCtxRef = useRef<AudioContext | null>(null);
  const openTasks = useMemo(() => tasks.filter((t) => !t.deletedAt && t.status !== 'done'), [tasks]);

  const { mode, visual: timerVisual, totalSeconds, secondsLeft, running, linkedTaskId } = pomo;

  const linkedTask = useMemo(
    () => openTasks.find((t) => t.id === linkedTaskId) || null,
    [openTasks, linkedTaskId]
  );

  // Subscribe to persistent global Pomodoro engine (keeps ticking across tabs & micro-apps!)
  useEffect(() => {
    registerPomodoroCompleteHandler(onCompleteSession);
    const unsub = subscribePomodoro(setPomo);
    return () => {
      unsub();
    };
  }, [onCompleteSession]);

  // Offline Ambient Brown Noise generator (Web Audio API)
  useEffect(() => {
    if (!ambientOn) {
      if (ambientCtxRef.current) {
        ambientCtxRef.current.close().catch(() => {});
        ambientCtxRef.current = null;
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.5;
      }
      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      const gain = ctx.createGain();
      gain.gain.value = 0.08;

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      whiteNoise.start(0);
      ambientCtxRef.current = ctx;
    } catch {
      /* ignore */
    }
    return () => {
      if (ambientCtxRef.current) {
        ambientCtxRef.current.close().catch(() => {});
        ambientCtxRef.current = null;
      }
    };
  }, [ambientOn]);

  const switchMode = (next: PomodoroMode) => {
    setPomodoroMode(next);
  };

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayStats = useMemo(() => {
    const todayLogs = focusSessions.filter((s) => s.date === todayKey);
    return {
      count: todayLogs.length,
      minutes: todayLogs.reduce((s, x) => s + x.minutes, 0),
    };
  }, [focusSessions, todayKey]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const progress = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;
  const radius = 84;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (progress / 100) * circ;
  const strokeColor = POMODORO_PRESETS[mode].color;

  const top3Tasks = useMemo(
    () =>
      dailyTop3Ids
        .map((id) => tasks.find((t) => t.id === id && !t.deletedAt))
        .filter((t): t is TaskItem => Boolean(t)),
    [dailyTop3Ids, tasks]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* LEFT: POMODORO FOCUS CLOCK */}
      <div className="lg:col-span-6 rounded-2xl bg-orbit-card border border-white/8 p-6 flex flex-col items-center justify-between space-y-5">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Pomodoro Focus Clock</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
              Today: {todayStats.count} sessions · {todayStats.minutes}m
            </span>
            <div className="inline-flex rounded-full bg-orbit-bg border border-white/8 p-0.5">
              <button
                type="button"
                onClick={() => setPomodoroVisual('ring')}
                title="Ring Clock View"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition ${
                  timerVisual === 'ring' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Clock className="w-3 h-3" /> Ring
              </button>
              <button
                type="button"
                onClick={() => setPomodoroVisual('sand')}
                title="Realistic Sand Clock (Hourglass) View"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition ${
                  timerVisual === 'sand' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Hourglass className="w-3 h-3" /> Sand
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAmbientOn((v) => !v)}
              title="Toggle offline Brown Noise ambient focus sound"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                ambientOn
                  ? 'bg-indigo-500/25 text-indigo-300 border border-indigo-500/40'
                  : 'bg-white/5 text-slate-400 hover:text-white border border-white/8'
              }`}
            >
              {ambientOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Ambient
            </button>
            <button
              type="button"
              onClick={() => setCalmOpen(true)}
              title="Open Quick Calm guided breathing reset"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/35 transition cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5" />
              Calm
            </button>
          </div>
        </div>

        {/* Mode Switcher Pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-1 rounded-xl bg-orbit-bg border border-white/6">
          {(Object.keys(POMODORO_PRESETS) as PomodoroMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === m ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {POMODORO_PRESETS[m].label}
            </button>
          ))}
        </div>

        {/* Ring Clock OR Animated Sand Timer (Hourglass) */}
        {timerVisual === 'ring' ? (
          <div className="relative w-52 h-52 flex items-center justify-center">
            <svg className="w-52 h-52 -rotate-90" viewBox="0 0 192 192">
              <circle cx="96" cy="96" r={radius} fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="8" />
              <circle
                cx="96"
                cy="96"
                r={radius}
                fill="none"
                stroke={strokeColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={offset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-4xl font-extrabold font-mono-num text-white tracking-tight">
                {mins}:{secs}
              </span>
              <span className="text-[11px] text-slate-400 mt-1">
                {running ? 'Runs in background across tabs...' : secondsLeft === 0 ? 'Session complete!' : POMODORO_PRESETS[mode].label}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center space-y-2 py-1">
            {(() => {
              const fracRemaining = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
              const fracElapsed = 1 - fracRemaining;
              // Non-linear realistic bulb volume curve (cone drains faster near neck)
              const topSandHeight = Math.max(0, Math.pow(fracRemaining, 0.72) * 62);
              const topSandY = 94 - topSandHeight;
              const botSandHeight = Math.max(0, Math.pow(fracElapsed, 0.75) * 62);
              const botSandY = 170 - botSandHeight;
              const funnelDepth = running && fracRemaining > 0.03 ? Math.min(11, topSandHeight * 0.34) : 0;
              const peakY = Math.max(106, botSandY - 11);

              return (
                <div className={`relative w-52 h-52 flex items-center justify-center ${isFlipping ? 'orbit-hourglass-flip' : ''}`}>
                  <svg viewBox="0 0 180 206" className="w-48 h-52 drop-shadow-[0_14px_26px_rgba(0,0,0,0.5)]">
                    <defs>
                      <clipPath id="orbit-top-bulb">
                        <path d="M44 28 L136 28 C136 66 102 88 92.5 97 L87.5 97 C78 88 44 66 44 28 Z" />
                      </clipPath>
                      <clipPath id="orbit-bot-bulb">
                        <path d="M87.5 105 L92.5 105 C102 114 136 136 136 174 L44 174 C44 136 78 114 87.5 105 Z" />
                      </clipPath>
                      {/* Realistic Golden Quartz Sand Texture */}
                      <pattern id="orbit-sand-grain-tex" width="8" height="8" patternUnits="userSpaceOnUse">
                        <circle cx="1.5" cy="2" r="0.7" fill="#FEF3C7" opacity="0.55" />
                        <circle cx="5.5" cy="1.5" r="0.6" fill="#92400E" opacity="0.35" />
                        <circle cx="3.5" cy="5.5" r="0.8" fill="#FDE68A" opacity="0.45" />
                        <circle cx="7" cy="6.5" r="0.65" fill="#78350F" opacity="0.3" />
                      </pattern>
                      <linearGradient id="orbit-sand-top" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FEF3C7" />
                        <stop offset="40%" stopColor="#F59E0B" />
                        <stop offset="100%" stopColor="#B45309" />
                      </linearGradient>
                      <linearGradient id="orbit-sand-bot" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FDE68A" />
                        <stop offset="45%" stopColor="#D97706" />
                        <stop offset="100%" stopColor="#78350F" />
                      </linearGradient>
                      <linearGradient id="orbit-brass-frame" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#78350F" />
                        <stop offset="28%" stopColor="#F59E0B" />
                        <stop offset="50%" stopColor="#FDE68A" />
                        <stop offset="72%" stopColor="#B45309" />
                        <stop offset="100%" stopColor="#451A03" />
                      </linearGradient>
                      <linearGradient id="orbit-glass-body" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                        <stop offset="32%" stopColor="rgba(255,255,255,0.03)" />
                        <stop offset="70%" stopColor="rgba(255,255,255,0.02)" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0.16)" />
                      </linearGradient>
                    </defs>

                    {/* Brass / Walnut Hourglass Pillars */}
                    <rect x="33" y="24" width="4.5" height="156" rx="2.2" fill="url(#orbit-brass-frame)" opacity="0.92" />
                    <rect x="142.5" y="24" width="4.5" height="156" rx="2.2" fill="url(#orbit-brass-frame)" opacity="0.92" />

                    {/* Top & Bottom Beveled End-Caps */}
                    <rect x="24" y="14" width="132" height="12" rx="6" fill="url(#orbit-brass-frame)" stroke="rgba(254,243,199,0.35)" strokeWidth="1" />
                    <rect x="24" y="176" width="132" height="12" rx="6" fill="url(#orbit-brass-frame)" stroke="rgba(254,243,199,0.35)" strokeWidth="1" />

                    {/* Hand-blown Glass Silhouette */}
                    <path
                      d="M44 28 L136 28 C136 66 102 88 92.5 101 C102 114 136 136 136 174 L44 174 C44 136 78 114 87.5 101 C78 88 44 66 44 28 Z"
                      fill="url(#orbit-glass-body)"
                      stroke="rgba(226,232,240,0.48)"
                      strokeWidth="2.2"
                    />

                    {/* Top Bulb Sand + Concave Funnel Vortex + Quartz Grain Stipple */}
                    {fracRemaining > 0.004 && (
                      <g clipPath="url(#orbit-top-bulb)">
                        <path
                          d={`M38 ${topSandY} Q90 ${topSandY + funnelDepth * 2.2} 142 ${topSandY} L142 100 L38 100 Z`}
                          fill="url(#orbit-sand-top)"
                          className="transition-all duration-500"
                        />
                        <path
                          d={`M38 ${topSandY} Q90 ${topSandY + funnelDepth * 2.2} 142 ${topSandY} L142 100 L38 100 Z`}
                          fill="url(#orbit-sand-grain-tex)"
                          className="transition-all duration-500"
                        />
                        {/* Funnel Shadow Rim */}
                        <path
                          d={`M42 ${topSandY} Q90 ${topSandY + funnelDepth * 2.2} 138 ${topSandY}`}
                          fill="none"
                          stroke="#FEF3C7"
                          strokeWidth="1.4"
                          opacity="0.7"
                        />
                      </g>
                    )}

                    {/* Continuous Falling Quartz Sand Stream + Gravity Grains + Apex Splash */}
                    {running && secondsLeft > 0 && (
                      <g>
                        {/* Fine golden sand core */}
                        <line
                          x1="90"
                          y1="97"
                          x2="90"
                          y2={peakY + 4}
                          stroke="#F59E0B"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          opacity="0.92"
                        />
                        <line
                          x1="90"
                          y1="97"
                          x2="90"
                          y2={peakY + 4}
                          stroke="#FEF3C7"
                          strokeWidth="1.2"
                          strokeDasharray="2 4"
                          className="orbit-sand-stream"
                        />
                        {/* Individual Falling Quartz Grains */}
                        <circle cx="89.4" cy="100" r="1.2" fill="#FEF3C7" className="orbit-sand-grain-1" />
                        <circle cx="90.6" cy="100" r="1.1" fill="#FBBF24" className="orbit-sand-grain-2" />
                        <circle cx="89.9" cy="100" r="1.2" fill="#FDE68A" className="orbit-sand-grain-3" />
                        {/* Tiny bouncing quartz particles at cone apex */}
                        <circle cx="87.5" cy={peakY + 1} r="1.1" fill="#FEF3C7" opacity="0.85" className="animate-ping" />
                        <circle cx="92.5" cy={peakY + 2} r="1" fill="#FDE68A" opacity="0.75" className="animate-pulse" />
                      </g>
                    )}

                    {/* Bottom Bulb Rising Conical Sand Mound + Quartz Grain Texture */}
                    {fracElapsed > 0.004 && (
                      <g clipPath="url(#orbit-bot-bulb)">
                        <path
                          d={`M36 ${Math.min(176, botSandY + 18)} Q90 ${peakY} 144 ${Math.min(176, botSandY + 18)} L144 178 L36 178 Z`}
                          fill="url(#orbit-sand-bot)"
                          className="transition-all duration-500"
                        />
                        <path
                          d={`M36 ${Math.min(176, botSandY + 18)} Q90 ${peakY} 144 ${Math.min(176, botSandY + 18)} L144 178 L36 178 Z`}
                          fill="url(#orbit-sand-grain-tex)"
                          className="transition-all duration-500"
                        />
                      </g>
                    )}

                    {/* Glass Specular Reflections */}
                    <path
                      d="M52 35 C54 58 68 77 83 89"
                      fill="none"
                      stroke="rgba(255,255,255,0.44)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M52 166 C54 146 68 128 83 115"
                      fill="none"
                      stroke="rgba(255,255,255,0.24)"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              );
            })()}
            <div className="text-center">
              <div className="text-3xl font-extrabold font-mono-num text-white tracking-tight leading-none">
                {mins}:{secs}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {running ? 'Sand flowing · keeps running across tabs' : secondsLeft === 0 ? 'Hourglass complete!' : `${Math.round(progress)}% elapsed`}
              </div>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => togglePomodoroRunning()}
            className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition"
          >
            {running ? <><Pause className="w-4 h-4" /> Pause</> : <><Play className="w-4 h-4" /> {secondsLeft < totalSeconds ? 'Resume' : 'Start Focus'}</>}
          </button>
          <button
            type="button"
            onClick={() => {
              resetPomodoro();
              if (timerVisual === 'sand') {
                setIsFlipping(true);
                setTimeout(() => setIsFlipping(false), 580);
              }
            }}
            title="Reset & flip timer"
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Link Active Task */}
        <div className="w-full pt-3 border-t border-white/6 space-y-2">
          <label className="block text-[10px] uppercase tracking-wider text-slate-400">
            Focusing On Task (Optional)
          </label>
          <div className="flex items-center gap-2">
            <select
              value={linkedTaskId}
              onChange={(e) => {
                const picked = openTasks.find((t) => t.id === e.target.value);
                setPomodoroLinkedTask(e.target.value, picked?.title || '');
              }}
              className="flex-1 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            >
              <option value="" className="bg-orbit-card">Free focus session (no linked task)</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id} className="bg-orbit-card">
                  [{t.workspace === 'work' ? 'Work' : 'Personal'}] {t.title}
                </option>
              ))}
            </select>
            {linkedTask && (
              <button
                type="button"
                onClick={() => {
                  onMarkTaskDone(linkedTask.id);
                  setPomodoroLinkedTask('', '');
                }}
                className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-semibold shrink-0 cursor-pointer"
              >
                Mark Done
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: DAILY TOP 3 PRIORITIES + BRAIN-DUMP SCRATCHPAD */}
      <div className="lg:col-span-6 space-y-5">
        {/* Daily Top 3 MITs */}
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400" />
              Today&apos;s Top 3 Priorities
            </h3>
            <span className="text-[10px] font-mono-num text-slate-400">
              {top3Tasks.filter((t) => t.status === 'done').length}/{top3Tasks.length} won
            </span>
          </div>

          {top3Tasks.length > 0 && (
            <div className="space-y-2">
              {top3Tasks.map((t) => {
                const done = t.status === 'done';
                return (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onMarkTaskDone(t.id)}
                      className="flex items-center gap-2 text-left min-w-0 flex-1"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-500 hover:text-emerald-400 shrink-0" />
                      )}
                      <span className={done ? 'line-through text-slate-500 truncate' : 'text-white font-medium truncate'}>
                        {t.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveTop3(dailyTop3Ids.filter((x) => x !== t.id))}
                      className="text-[10px] text-slate-500 hover:text-rose-400 shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {top3Tasks.length < 3 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value && !dailyTop3Ids.includes(e.target.value)) {
                  onSaveTop3([...dailyTop3Ids, e.target.value].slice(0, 3));
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-dashed border-white/15 text-xs text-slate-300 focus:outline-none"
            >
              <option value="" className="bg-orbit-card">
                + Pick a must-win task for today ({3 - top3Tasks.length} slot{3 - top3Tasks.length > 1 ? 's' : ''} left)
              </option>
              {openTasks
                .filter((t) => !dailyTop3Ids.includes(t.id))
                .map((t) => (
                  <option key={t.id} value={t.id} className="bg-orbit-card">
                    {t.title}
                  </option>
                ))}
            </select>
          )}
        </div>

        {/* Quick Brain-Dump Scratchpad */}
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                Quick Brain-Dump Scratchpad
              </h3>
              <p className="text-[11px] text-slate-400">
                Park distractions while focusing — convert into a Task or Note in 1 click
              </p>
            </div>
          </div>

          <textarea
            rows={5}
            placeholder="Jot down quick thoughts, phone numbers, reminders, or ideas mid-focus..."
            value={scratchpad}
            onChange={(e) => onSaveScratchpad(e.target.value)}
            className="w-full p-3 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={!scratchpad.trim()}
              onClick={() => {
                onConvertScratchToTask(scratchpad.trim().split('\n')[0].slice(0, 120));
                onSaveScratchpad('');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-semibold text-slate-200 transition"
            >
              <ListTodo className="w-3.5 h-3.5 text-emerald-400" /> Convert to Task
            </button>
            <button
              type="button"
              disabled={!scratchpad.trim()}
              onClick={() => {
                onSendScratchToNote(scratchpad.trim());
                onSaveScratchpad('');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 disabled:opacity-40 text-xs font-semibold text-indigo-300 transition"
            >
              <BookOpen className="w-3.5 h-3.5" /> Save to Notes
            </button>
          </div>
        </div>
      </div>
      {calmOpen && <BreathingResetModal onClose={() => setCalmOpen(false)} />}
    </div>
  );
};
