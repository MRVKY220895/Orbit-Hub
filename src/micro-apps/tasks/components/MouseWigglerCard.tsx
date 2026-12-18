import React, { useEffect, useRef, useState } from 'react';
import { logDiagnostic } from '../../../core/diagnostics';
import { MousePointer2, Power, ShieldCheck, Terminal, Trash2, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';

interface WigglerLogEntry {
  id: string;
  time: string;
  text: string;
  kind: 'info' | 'pulse' | 'warn';
}

function nowTimeStr(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export const MouseWigglerCard: React.FC = () => {
  const [active, setActive] = useState(false);
  const [nudges, setNudges] = useState(0);
  const [intervalSec, setIntervalSec] = useState(30);
  const [nudgeMouse, setNudgeMouse] = useState(true);
  const [durationMin, setDurationMin] = useState(60);
  const [webWakeActive, setWebWakeActive] = useState(false);
  const [audioKeepAliveActive, setAudioKeepAliveActive] = useState(false);
  const [showLogs, setShowLogs] = useState(true);
  const [logs, setLogs] = useState<WigglerLogEntry[]>([]);

  const wakeLockRef = useRef<{
    release?: () => Promise<void>;
    addEventListener?: (evt: string, fn: () => void) => void;
  } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const webPulseTimerRef = useRef<number | null>(null);
  const webAutoStopTimerRef = useRef<number | null>(null);
  const prevElectronNudgesRef = useRef(0);
  const isElectron = Boolean(window.orbitDesktop?.wigglerStart);

  const appendLog = (text: string, kind: WigglerLogEntry['kind'] = 'info') => {
    setLogs((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time: nowTimeStr(), text, kind },
      ...prev.slice(0, 39),
    ]);
  };

  const acquireWebWakeLock = async (silent = false): Promise<boolean> => {
    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (
          type: 'screen'
        ) => Promise<{
          release: () => Promise<void>;
          addEventListener?: (evt: string, fn: () => void) => void;
        }>;
      };
    };
    try {
      if (nav.wakeLock) {
        const lock = await nav.wakeLock.request('screen');
        wakeLockRef.current = lock;
        setWebWakeActive(true);
        lock.addEventListener?.('release', () => {
          setWebWakeActive(false);
        });
        return true;
      }
    } catch {
      setWebWakeActive(false);
      if (!silent) {
        appendLog('Browser Wake Lock unavailable — using silent audio keep-alive fallback.', 'warn');
      }
    }
    return false;
  };

  const startSilentAudioKeepAlive = (): boolean => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 20; // Inaudible sub-bass
      gain.gain.value = 0.00001; // Effectively silent, keeps macOS Safari/Chrome tab awake
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      audioCtxRef.current = ctx;
      oscRef.current = osc;
      setAudioKeepAliveActive(true);
      return true;
    } catch {
      setAudioKeepAliveActive(false);
      return false;
    }
  };

  const stopWebKeepAwake = async () => {
    if (webPulseTimerRef.current) {
      window.clearInterval(webPulseTimerRef.current);
      webPulseTimerRef.current = null;
    }
    if (webAutoStopTimerRef.current) {
      window.clearTimeout(webAutoStopTimerRef.current);
      webAutoStopTimerRef.current = null;
    }
    try {
      await wakeLockRef.current?.release?.();
    } catch (err) {
      logDiagnostic('wiggler.releaseWakeLock', err);
    }
    wakeLockRef.current = null;
    setWebWakeActive(false);

    try {
      oscRef.current?.stop();
      oscRef.current?.disconnect();
    } catch (err) {
      logDiagnostic('wiggler.stopOscillator', err);
    }
    try {
      await audioCtxRef.current?.close();
    } catch (err) {
      logDiagnostic('wiggler.closeAudioCtx', err);
    }
    oscRef.current = null;
    audioCtxRef.current = null;
    setAudioKeepAliveActive(false);
  };

  useEffect(() => {
    return () => {
      stopWebKeepAwake().catch(() => {});
    };
  }, []);

  // Re-acquire Web Wake Lock automatically when returning to the tab on macOS/Chrome/Safari
  useEffect(() => {
    if (!active || isElectron) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        acquireWebWakeLock(true).then((ok) => {
          if (ok) appendLog('Tab focused — Screen Wake Lock re-acquired.', 'info');
        });
        if (audioCtxRef.current?.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }
      } else {
        appendLog('Tab backgrounded — silent audio keep-alive holding session.', 'warn');
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [active, isElectron]);

  useEffect(() => {
    if (!isElectron) return;
    window.orbitDesktop?.wigglerStatus?.().then((res) => {
      setActive(res.active);
      setNudges(res.nudges);
      prevElectronNudgesRef.current = res.nudges;
    });
  }, [isElectron]);

  useEffect(() => {
    if (!active || !isElectron) return;
    const id = window.setInterval(() => {
      window.orbitDesktop?.wigglerStatus?.().then((res) => {
        setActive(res.active);
        setNudges(res.nudges);
        if (res.nudges > prevElectronNudgesRef.current) {
          prevElectronNudgesRef.current = res.nudges;
          appendLog(
            `OS Keep-Awake ${nudgeMouse ? '+ 1px Cursor Nudge' : 'pulse'} #${res.nudges}`,
            'pulse'
          );
        }
        if (!res.active) {
          appendLog('Auto-stop timer reached — Wiggler stopped.', 'info');
        }
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [active, isElectron, nudgeMouse]);

  const handleToggle = async () => {
    if (!isElectron) {
      if (active) {
        await stopWebKeepAwake();
        setActive(false);
        appendLog('Stopped Web Keep-Awake.', 'info');
      } else {
        setNudges(0);
        const wakeOk = await acquireWebWakeLock(false);
        const audioOk = startSilentAudioKeepAlive();
        setActive(true);
        appendLog(
          `Started Keep-Awake (${wakeOk ? 'Screen Wake Lock' : 'Fallback'}${
            audioOk ? ' + Silent Audio Keep-Alive' : ''
          }) · Interval ${intervalSec}s`,
          'info'
        );

        const runPulse = async () => {
          if (!wakeLockRef.current) {
            await acquireWebWakeLock(true);
          }
          if (audioCtxRef.current?.state === 'suspended') {
            audioCtxRef.current.resume().catch(() => {});
          }
          setNudges((prev) => {
            const next = prev + 1;
            appendLog(
              `Keep-Awake Pulse #${next} · ${
                document.visibilityState === 'visible' ? 'Screen awake' : 'Audio hold active'
              }`,
              'pulse'
            );
            return next;
          });
        };

        // Immediate first pulse so user sees live confirmation right away
        runPulse();

        webPulseTimerRef.current = window.setInterval(() => {
          runPulse();
        }, Math.max(10, intervalSec) * 1000);

        if (durationMin > 0) {
          webAutoStopTimerRef.current = window.setTimeout(async () => {
            await stopWebKeepAwake();
            setActive(false);
            appendLog(`Auto-stop reached (${durationMin} min) — Keep-Awake stopped.`, 'info');
          }, durationMin * 60 * 1000);
        }
      }
      return;
    }

    if (active) {
      const res = await window.orbitDesktop!.wigglerStop!();
      setActive(res.active);
      setNudges(res.nudges);
      appendLog('Stopped Desktop Mouse Wiggler.', 'info');
    } else {
      const res = await window.orbitDesktop!.wigglerStart!({
        intervalSec,
        nudgeMouse,
        durationMin,
      });
      setActive(res.active);
      setNudges(res.nudges);
      prevElectronNudgesRef.current = res.nudges;
      appendLog(
        `Started Desktop Wiggler · Interval ${intervalSec}s · ${nudgeMouse ? '1px Cursor Nudge ON' : 'Sleep Blocker Only'}`,
        'info'
      );
    }
  };

  const handlePopOutMiniWindow = () => {
    const safeIntervalSec = Math.min(3600, Math.max(10, Math.round(intervalSec)));
    const safeDurationMin = Math.min(1440, Math.max(0, Math.round(durationMin)));
    const popupUrl = `./keep-awake.html?intervalSec=${encodeURIComponent(String(safeIntervalSec))}&durationMin=${encodeURIComponent(String(safeDurationMin))}`;
    const popup = window.open(
      popupUrl,
      'orbit-keep-awake-mini',
      'width=340,height=290,menubar=no,toolbar=no,location=no,status=no,resizable=yes'
    );
    if (!popup) {
      appendLog('Popup blocked by browser — allow popups for this site to use Mini Window.', 'warn');
      return;
    }
    popup.focus?.();
    appendLog('Opened CSP-safe Pop-Out Mini Keep-Awake Window — safe to switch tabs in main window!', 'info');
  };

  return (
    <div
      className={`rounded-2xl bg-orbit-card border p-4 space-y-3 transition ${
        active ? 'border-emerald-500/50 ring-1 ring-emerald-500/25' : 'border-white/8'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`p-2 rounded-xl ${
              active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400'
            }`}
          >
            <MousePointer2 className={`w-4 h-4 ${active ? 'animate-bounce' : ''}`} />
          </span>
          <div>
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              Mouse Wiggler &amp; Keep Awake
              {active && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-bold uppercase">
                  Active
                </span>
              )}
            </h3>
            <p className="text-[10px] text-slate-400">
              {isElectron
                ? 'Prevents display sleep + optional OS 1px micro-nudge to keep status Active.'
                : active
                ? `Dual Keep-Awake running (${webWakeActive ? 'Screen Wake Lock' : 'Wake Lock pending'}${
                    audioKeepAliveActive ? ' + Silent Audio Hold' : ''
                  }). For OS-level cursor nudge on Mac/Win, use the Desktop app.`
                : 'On Web (Mac/Win): Screen Wake Lock + Silent Audio Keep-Alive prevents browser/display sleep. OS cursor nudge requires Desktop app.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isElectron && (
            <button
              type="button"
              onClick={handlePopOutMiniWindow}
              title="Open a small separate Keep-Awake window so you can freely switch tabs in your main browser on Mac/Windows"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-indigo-300 text-xs font-bold transition cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Pop-Out Mini
            </button>
          )}
          <button
            type="button"
            onClick={handleToggle}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              active
                ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {active ? 'Stop Wiggler' : 'Start Wiggler'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/8">
          <span className="text-[11px] text-slate-400">Interval</span>
          <select
            disabled={active}
            value={intervalSec}
            onChange={(e) => setIntervalSec(Number(e.target.value))}
            className="bg-transparent text-xs font-mono-num text-white focus:outline-none disabled:opacity-50"
          >
            <option value={15} className="bg-orbit-card">15 sec</option>
            <option value={30} className="bg-orbit-card">30 sec</option>
            <option value={60} className="bg-orbit-card">1 min</option>
            <option value={120} className="bg-orbit-card">2 min</option>
            <option value={240} className="bg-orbit-card">4 min</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/8">
          <span className="text-[11px] text-slate-400">Auto-Stop</span>
          <select
            disabled={active}
            value={durationMin}
            onChange={(e) => setDurationMin(Number(e.target.value))}
            className="bg-transparent text-xs font-mono-num text-white focus:outline-none disabled:opacity-50"
          >
            <option value={30} className="bg-orbit-card">30 min</option>
            <option value={60} className="bg-orbit-card">1 hour</option>
            <option value={120} className="bg-orbit-card">2 hours</option>
            <option value={240} className="bg-orbit-card">4 hours</option>
            <option value={0} className="bg-orbit-card">Until stopped</option>
          </select>
        </label>

        <label
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/8 ${
            isElectron ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'
          }`}
          title={
            isElectron
              ? 'Moves OS cursor by 1px and back'
              : 'Browsers block OS cursor movement for security — install Desktop app for 1px cursor nudge'
          }
        >
          <span className="text-[11px] text-slate-400">
            {isElectron ? '1px Cursor Nudge' : '1px Nudge (Desktop Only)'}
          </span>
          <input
            type="checkbox"
            disabled={active || !isElectron}
            checked={isElectron ? nudgeMouse : false}
            onChange={(e) => setNudgeMouse(e.target.checked)}
            className="accent-emerald-500"
          />
        </label>
      </div>

      {/* Status + Live Logs Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num pt-1">
        <span className={`inline-flex items-center gap-1.5 ${active ? 'text-emerald-300' : 'text-slate-500'}`}>
          <ShieldCheck className="w-3.5 h-3.5" />
          {active
            ? isElectron
              ? 'Screen sleep blocked · OS active'
              : `Screen awake${audioKeepAliveActive ? ' · Audio hold ON' : ''}`
            : 'Idle'}
        </span>

        <div className="flex items-center gap-3">
          <span className={active ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
            {isElectron ? 'Nudges' : 'Keep-Awake Pulses'}: {nudges}
          </span>
          <button
            type="button"
            onClick={() => setShowLogs((v) => !v)}
            className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-white cursor-pointer"
          >
            <Terminal className="w-3 h-3" />
            Logs ({logs.length})
            {showLogs ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Live Activity Log Drawer */}
      {showLogs && (
        <div className="rounded-xl bg-orbit-bg border border-white/8 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-slate-500">
            <span className="font-semibold uppercase tracking-wider flex items-center gap-1">
              <Terminal className="w-3 h-3 text-emerald-400" /> Activity Logs
            </span>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => setLogs([])}
                className="inline-flex items-center gap-1 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
          {logs.length === 0 ? (
            <div className="text-[10px] text-slate-500 py-1">
              No logs yet. Click <strong>Start Wiggler</strong> to see live keep-awake pulses &amp; timestamps.
            </div>
          ) : (
            <div className="max-h-28 overflow-y-auto space-y-1 font-mono-num text-[10px]">
              {logs.map((entry) => (
                <div key={entry.id} className="flex items-start gap-2 leading-tight">
                  <span className="text-slate-500 shrink-0">{entry.time}</span>
                  <span
                    className={
                      entry.kind === 'pulse'
                        ? 'text-emerald-300'
                        : entry.kind === 'warn'
                        ? 'text-amber-300'
                        : 'text-slate-300'
                    }
                  >
                    {entry.text}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
