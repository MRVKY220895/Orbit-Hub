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

        {/* Circular Animated Timer */}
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
            }}
            title="Reset timer"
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
