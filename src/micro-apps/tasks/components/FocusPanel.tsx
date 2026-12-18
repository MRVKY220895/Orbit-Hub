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
} from 'lucide-react';
import type { FocusSessionLog, TaskItem } from '../types';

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

type TimerMode = 'focus' | 'deep' | 'short' | 'long';

const MODE_PRESETS: Record<TimerMode, { label: string; minutes: number; color: string }> = {
  focus: { label: 'Focus 25m', minutes: 25, color: '#10B981' },
  deep: { label: 'Deep Work 50m', minutes: 50, color: '#6366F1' },
  short: { label: 'Short Break 5m', minutes: 5, color: '#06B6D4' },
  long: { label: 'Long Break 15m', minutes: 15, color: '#F59E0B' },
};

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    /* ignore audio errors */
  }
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
  const [mode, setMode] = useState<TimerMode>('focus');
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [timerVisual, setTimerVisual] = useState<'ring' | 'sand'>('ring');
  const [isFlipping, setIsFlipping] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState<string>('');
  const [ambientOn, setAmbientOn] = useState(false);

  const ambientCtxRef = useRef<AudioContext | null>(null);
  const openTasks = useMemo(() => tasks.filter((t) => !t.deletedAt && t.status !== 'done'), [tasks]);

  const linkedTask = useMemo(
    () => openTasks.find((t) => t.id === linkedTaskId) || null,
    [openTasks, linkedTaskId]
  );

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          playGentleChime();
          if (mode === 'focus' || mode === 'deep') {
            onCompleteSession(
              Math.round(totalSeconds / 60),
              linkedTask?.id,
              linkedTask?.title
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, totalSeconds, linkedTask, onCompleteSession]);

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

  const switchMode = (next: TimerMode) => {
    setRunning(false);
    setMode(next);
    const secs = MODE_PRESETS[next].minutes * 60;
    setTotalSeconds(secs);
    setSecondsLeft(secs);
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
  const strokeColor = MODE_PRESETS[mode].color;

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
      <div className="lg:col-span-6 rounded-2xl bg-[#12151E] border border-white/8 p-6 flex flex-col items-center justify-between space-y-5">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Pomodoro Focus Clock</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
              Today: {todayStats.count} sessions · {todayStats.minutes}m
            </span>
            <div className="inline-flex rounded-full bg-[#0B0D12] border border-white/8 p-0.5">
              <button
                type="button"
                onClick={() => setTimerVisual('ring')}
                title="Ring Clock View"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition ${
                  timerVisual === 'ring' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Clock className="w-3 h-3" /> Ring
              </button>
              <button
                type="button"
                onClick={() => setTimerVisual('sand')}
                title="Animated Sand Timer (Hourglass) View"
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
          </div>
        </div>

        {/* Mode Switcher Pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-1 rounded-xl bg-[#0B0D12] border border-white/6">
          {(Object.keys(MODE_PRESETS) as TimerMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === m ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {MODE_PRESETS[m].label}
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
                {running ? 'Stay in flow...' : secondsLeft === 0 ? 'Session complete!' : MODE_PRESETS[mode].label}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center space-y-2 py-1">
            {(() => {
              const fracRemaining = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
              const fracElapsed = 1 - fracRemaining;
              const topSandHeight = Math.max(0, fracRemaining * 62);
              const topSandY = 92 - topSandHeight;
              const botSandHeight = Math.max(0, fracElapsed * 62);
              const botSandY = 164 - botSandHeight;
              const funnelDip = running && fracRemaining > 0.04 ? Math.min(8, topSandHeight * 0.25) : 0;
              return (
                <div className={`relative w-48 h-48 flex items-center justify-center ${isFlipping ? 'orbit-hourglass-flip' : ''}`}>
                  <svg viewBox="0 0 180 200" className="w-44 h-48 drop-shadow-[0_12px_24px_rgba(0,0,0,0.45)]">
                    <defs>
                      <clipPath id="orbit-top-bulb">
                        <path d="M44 28 L136 28 C136 64 102 86 92 95 L88 95 C78 86 44 64 44 28 Z" />
                      </clipPath>
                      <clipPath id="orbit-bot-bulb">
                        <path d="M88 103 L92 103 C102 112 136 134 136 170 L44 170 C44 134 78 112 88 103 Z" />
                      </clipPath>
                      <linearGradient id="orbit-sand-top" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FDE68A" />
                        <stop offset="45%" stopColor="#F59E0B" />
                        <stop offset="100%" stopColor={strokeColor} />
                      </linearGradient>
                      <linearGradient id="orbit-sand-bot" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FCD34D" />
                        <stop offset="55%" stopColor="#D97706" />
                        <stop offset="100%" stopColor="#92400E" />
                      </linearGradient>
                      <linearGradient id="orbit-frame-cap" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#1E293B" />
                        <stop offset="50%" stopColor="#475569" />
                        <stop offset="100%" stopColor="#0F172A" />
                      </linearGradient>
                      <linearGradient id="orbit-glass-shine" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
                        <stop offset="40%" stopColor="rgba(255,255,255,0.03)" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0.14)" />
                      </linearGradient>
                    </defs>

                    {/* Side Metallic Support Pillars */}
                    <rect x="34" y="24" width="4" height="150" rx="2" fill="url(#orbit-frame-cap)" opacity="0.85" />
                    <rect x="142" y="24" width="4" height="150" rx="2" fill="url(#orbit-frame-cap)" opacity="0.85" />

                    {/* Top & Bottom Beveled Caps */}
                    <rect x="26" y="16" width="128" height="11" rx="5.5" fill="url(#orbit-frame-cap)" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                    <rect x="26" y="171" width="128" height="11" rx="5.5" fill="url(#orbit-frame-cap)" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />

                    {/* Glass Body */}
                    <path
                      d="M44 28 L136 28 C136 64 102 86 92 99 C102 112 136 134 136 170 L44 170 C44 134 78 112 88 99 C78 86 44 64 44 28 Z"
                      fill="url(#orbit-glass-shine)"
                      stroke="rgba(203,213,225,0.45)"
                      strokeWidth="2.2"
                    />

                    {/* Top Sand with Concave Funnel Vortex */}
                    {fracRemaining > 0.005 && (
                      <path
                        d={`M38 ${topSandY} Q90 ${topSandY + funnelDip * 2} 142 ${topSandY} L142 98 L38 98 Z`}
                        fill="url(#orbit-sand-top)"
                        clipPath="url(#orbit-top-bulb)"
                        className="transition-all duration-700"
                      />
                    )}

                    {/* Continuous Flowing Sand Stream + Animated Falling Grains */}
                    {running && secondsLeft > 0 && (
                      <g>
                        <line
                          x1="90"
                          y1="95"
                          x2="90"
                          y2={Math.max(106, botSandY + 2)}
                          stroke="#FBBF24"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          opacity="0.88"
                        />
                        <line
                          x1="90"
                          y1="95"
                          x2="90"
                          y2={Math.max(106, botSandY + 2)}
                          stroke="#FEF3C7"
                          strokeWidth="1.4"
                          strokeDasharray="3 5"
                          className="orbit-sand-stream"
                        />
                        <circle cx="89.5" cy="99" r="1.4" fill="#FEF3C7" className="orbit-sand-grain-1" />
                        <circle cx="90.8" cy="99" r="1.2" fill="#F59E0B" className="orbit-sand-grain-2" />
                        <circle cx="89.8" cy="99" r="1.3" fill="#FDE68A" className="orbit-sand-grain-3" />
                        <circle cx="90" cy={Math.max(106, botSandY - 2)} r="2.6" fill="#FDE68A" opacity="0.65" className="animate-ping" />
                      </g>
                    )}

                    {/* Rising Conical Bottom Sand Pile */}
                    {fracElapsed > 0.005 && (
                      <path
                        d={`M38 ${Math.min(172, botSandY + 14)} Q90 ${Math.max(102, botSandY - 12)} 142 ${Math.min(172, botSandY + 14)} L142 174 L38 174 Z`}
                        fill="url(#orbit-sand-bot)"
                        clipPath="url(#orbit-bot-bulb)"
                        className="transition-all duration-700"
                      />
                    )}

                    {/* Specular Glass Glare Highlights */}
                    <path
                      d="M52 34 C53 56 68 74 82 86"
                      fill="none"
                      stroke="rgba(255,255,255,0.38)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M52 162 C54 142 68 124 82 112"
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="1.8"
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
                {running ? 'Sand flowing — stay in flow...' : secondsLeft === 0 ? 'Hourglass complete!' : `${Math.round(progress)}% elapsed`}
              </div>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (secondsLeft === 0) setSecondsLeft(totalSeconds);
              setRunning((v) => !v);
            }}
            className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition"
          >
            {running ? <><Pause className="w-4 h-4" /> Pause</> : <><Play className="w-4 h-4" /> {secondsLeft < totalSeconds ? 'Resume' : 'Start Focus'}</>}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(totalSeconds);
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
              onChange={(e) => setLinkedTaskId(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
            >
              <option value="" className="bg-[#12151E]">Free focus session (no linked task)</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#12151E]">
                  [{t.workspace === 'work' ? 'Work' : 'Personal'}] {t.title}
                </option>
              ))}
            </select>
            {linkedTask && (
              <button
                type="button"
                onClick={() => {
                  onMarkTaskDone(linkedTask.id);
                  setLinkedTaskId('');
                }}
                className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-semibold shrink-0"
              >
                Mark Done ✓
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: DAILY TOP 3 PRIORITIES + BRAIN-DUMP SCRATCHPAD */}
      <div className="lg:col-span-6 space-y-5">
        {/* Daily Top 3 MITs */}
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-3">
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
                    className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2 text-xs"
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
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-dashed border-white/15 text-xs text-slate-300 focus:outline-none"
            >
              <option value="" className="bg-[#12151E]">
                + Pick a must-win task for today ({3 - top3Tasks.length} slot{3 - top3Tasks.length > 1 ? 's' : ''} left)
              </option>
              {openTasks
                .filter((t) => !dailyTop3Ids.includes(t.id))
                .map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#12151E]">
                    {t.title}
                  </option>
                ))}
            </select>
          )}
        </div>

        {/* Quick Brain-Dump Scratchpad */}
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-3">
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
            className="w-full p-3 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none leading-relaxed"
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
    </div>
  );
};
