import React, { useEffect, useState } from 'react';
import { MousePointer2, Power, ShieldCheck } from 'lucide-react';

export const MouseWigglerCard: React.FC = () => {
  const [active, setActive] = useState(false);
  const [nudges, setNudges] = useState(0);
  const [intervalSec, setIntervalSec] = useState(60);
  const [nudgeMouse, setNudgeMouse] = useState(true);
  const [durationMin, setDurationMin] = useState(60);
  const [webWakeActive, setWebWakeActive] = useState(false);
  const wakeLockRef = React.useRef<{ release?: () => Promise<void> } | null>(null);
  const isElectron = Boolean(window.orbitDesktop?.wigglerStart);

  useEffect(() => {
    return () => {
      wakeLockRef.current?.release?.().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!isElectron) return;
    window.orbitDesktop?.wigglerStatus?.().then((res) => {
      setActive(res.active);
      setNudges(res.nudges);
    });
  }, [isElectron]);

  useEffect(() => {
    if (!active || !isElectron) return;
    const id = window.setInterval(() => {
      window.orbitDesktop?.wigglerStatus?.().then((res) => {
        setActive(res.active);
        setNudges(res.nudges);
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [active, isElectron]);

  const handleToggle = async () => {
    if (!isElectron) {
      if (active) {
        await wakeLockRef.current?.release?.().catch(() => {});
        wakeLockRef.current = null;
        setWebWakeActive(false);
        setActive(false);
      } else {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        try {
          if (nav.wakeLock) {
            wakeLockRef.current = await nav.wakeLock.request('screen');
            setWebWakeActive(true);
          }
        } catch {
          setWebWakeActive(false);
        }
        setActive(true);
      }
      return;
    }
    if (active) {
      const res = await window.orbitDesktop!.wigglerStop!();
      setActive(res.active);
      setNudges(res.nudges);
    } else {
      const res = await window.orbitDesktop!.wigglerStart!({
        intervalSec,
        nudgeMouse,
        durationMin,
      });
      setActive(res.active);
      setNudges(res.nudges);
    }
  };

  return (
    <div
      className={`rounded-2xl bg-[#12151E] border p-4 space-y-3 transition ${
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
              Mouse Wiggler & Keep Awake
              {active && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-bold uppercase">
                  Active
                </span>
              )}
            </h3>
            <p className="text-[10px] text-slate-400">
              {isElectron
                ? 'Prevents display sleep + optional 1px micro-nudge to keep status Active.'
                : webWakeActive
                ? 'Web Screen Wake Lock active — display stays awake while this tab is open. (OS mouse nudge requires Desktop app.)'
                : 'On Web: keeps screen awake via Browser Wake Lock API. (OS mouse cursor nudge requires Windows/Mac Desktop app.)'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition ${
            active
              ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          {active ? 'Stop Wiggler' : 'Start Wiggler'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/8">
          <span className="text-[11px] text-slate-400">Interval</span>
          <select
            disabled={active}
            value={intervalSec}
            onChange={(e) => setIntervalSec(Number(e.target.value))}
            className="bg-transparent text-xs font-mono-num text-white focus:outline-none disabled:opacity-50"
          >
            <option value={30} className="bg-[#12151E]">30 sec</option>
            <option value={60} className="bg-[#12151E]">1 min</option>
            <option value={120} className="bg-[#12151E]">2 min</option>
            <option value={240} className="bg-[#12151E]">4 min</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/8">
          <span className="text-[11px] text-slate-400">Auto-Stop</span>
          <select
            disabled={active}
            value={durationMin}
            onChange={(e) => setDurationMin(Number(e.target.value))}
            className="bg-transparent text-xs font-mono-num text-white focus:outline-none disabled:opacity-50"
          >
            <option value={30} className="bg-[#12151E]">30 min</option>
            <option value={60} className="bg-[#12151E]">1 hour</option>
            <option value={120} className="bg-[#12151E]">2 hours</option>
            <option value={240} className="bg-[#12151E]">4 hours</option>
            <option value={0} className="bg-[#12151E]">Until stopped</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/8 cursor-pointer">
          <span className="text-[11px] text-slate-400">1px Cursor Nudge</span>
          <input
            type="checkbox"
            disabled={active}
            checked={nudgeMouse}
            onChange={(e) => setNudgeMouse(e.target.checked)}
            className="accent-emerald-500"
          />
        </label>
      </div>

      {active && (
        <div className="flex items-center justify-between text-[11px] text-emerald-300 font-mono-num pt-1">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Screen sleep blocked
          </span>
          <span>Nudges: {nudges}</span>
        </div>
      )}
    </div>
  );
};
