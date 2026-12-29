import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  MapPin,
  Route,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { OrbisPlanDraft } from '../core/orbis/agentPlanner';

interface OrbisPlanCardProps {
  plan: OrbisPlanDraft;
  saved?: boolean;
  busy?: boolean;
  onSave: () => void;
}

export const OrbisPlanCard: React.FC<OrbisPlanCardProps> = ({ plan, saved, busy, onSave }) => {
  const [expanded, setExpanded] = useState(true);
  const days = plan.trip
    ? Array.from(new Set(plan.trip.stops.map((s) => s.dayNumber))).sort((a, b) => a - b)
    : [];

  return (
    <div
      className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
        saved
          ? 'border-emerald-500/35 bg-emerald-500/8'
          : 'border-cyan-400/35 bg-orbit-bg/90'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
              <Sparkles className="w-2.5 h-2.5" />
              {plan.targetAppLabel} Plan
            </span>
            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-white/[0.06] text-slate-300 border border-white/10">
              {plan.sourceEngine === 'gemini' ? 'Gemini' : 'ORBIS Core'}
            </span>
          </div>
          <h4 className="text-sm font-extrabold text-white mt-1.5 truncate">{plan.title}</h4>
          <p className="text-[11px] text-slate-400 mt-0.5">{plan.summary}</p>
        </div>

        {(plan.trip || plan.workout || plan.envelopes || plan.checklist || plan.groceries || plan.event) && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Collapse plan preview' : 'Expand plan preview'}
            className="orbit-tap w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {expanded && plan.trip && (
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {days.map((day) => {
            const stops = plan.trip!.stops.filter((s) => s.dayNumber === day);
            return (
              <div
                key={day}
                className="rounded-xl bg-orbit-card/70 border border-white/8 p-2.5 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-cyan-300">
                  <CalendarDays className="w-3 h-3" /> Day {day}
                </div>
                {stops.map((s) => (
                  <div key={s.id} className="text-[11px] pl-1 border-l-2 border-cyan-500/35 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap text-slate-100 font-semibold">
                      <Clock className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                      <span className="font-mono-num text-amber-200">{s.visitTime}</span>
                      <span>{s.placeName}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                      {s.fromPlace && (
                        <span className="inline-flex items-center gap-0.5">
                          <Route className="w-2.5 h-2.5 text-emerald-300" />
                          {s.fromPlace} → {s.placeName}
                          {s.distanceFromPrevKm ? ` (${s.distanceFromPrevKm} km)` : ''}
                        </span>
                      )}
                    </div>
                    {s.notes && (
                      <div className="text-[10px] text-emerald-300/90 flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                        <span>{s.notes}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px] text-slate-300">
            <div className="rounded-lg bg-orbit-card/60 border border-white/8 px-2 py-1.5 truncate">
              <strong className="text-white">Stay:</strong> {plan.trip.stays[0]?.name || 'TBD'}
            </div>
            <div className="rounded-lg bg-orbit-card/60 border border-white/8 px-2 py-1.5 truncate">
              <strong className="text-white">Budget:</strong> ₹{plan.trip.budgetTarget.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      )}

      {expanded && plan.event && (
        <div className="rounded-xl bg-orbit-card/70 border border-white/8 p-2.5 space-y-1 text-[11px] text-slate-200">
          {plan.event.vendors.map((v) => (
            <div key={v.id} className="flex justify-between">
              <span>{v.role} — {v.name}</span>
              <span className="font-mono-num text-emerald-300">₹{v.estimatedCost.toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      )}

      {expanded && plan.workout && (
        <div className="rounded-xl bg-orbit-card/70 border border-white/8 p-2.5 space-y-1 text-[11px] text-slate-200">
          {plan.workout.exercises.map((e) => (
            <div key={e.id} className="flex justify-between gap-2">
              <span>{e.name}</span>
              <span className="font-mono-num text-cyan-300 shrink-0">{e.targetSets}×{e.targetReps}</span>
            </div>
          ))}
        </div>
      )}

      {expanded && plan.envelopes && (
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          {plan.envelopes.map((e) => (
            <div
              key={e.id}
              className="rounded-lg bg-orbit-card/70 border border-white/8 px-2.5 py-1.5 flex justify-between gap-2"
            >
              <span className="text-slate-200 truncate">{e.label}</span>
              <span className="font-mono-num text-emerald-300 shrink-0">₹{e.amount.toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      )}

      {expanded && plan.checklist && (
        <div className="rounded-xl bg-orbit-card/70 border border-white/8 p-2.5 flex flex-wrap gap-1.5">
          {plan.checklist.items.map((item) => (
            <span
              key={item.id}
              className="px-2 py-0.5 rounded-full text-[10.5px] bg-white/[0.05] border border-white/10 text-slate-200"
            >
              {item.text}
            </span>
          ))}
        </div>
      )}

      {expanded && plan.groceries && (
        <div className="rounded-xl bg-orbit-card/70 border border-white/8 p-2.5 flex flex-wrap gap-1.5">
          {plan.groceries.map((g) => (
            <span
              key={g.id}
              className="px-2 py-0.5 rounded-full text-[10.5px] bg-white/[0.05] border border-white/10 text-slate-200"
            >
              {g.name} ({g.qty})
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end pt-0.5">
        {saved ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
            <Check className="w-3.5 h-3.5" /> Saved to {plan.targetAppLabel}
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={onSave}
            className="orbit-tap px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" /> Save to {plan.targetAppLabel}
          </button>
        )}
      </div>
    </div>
  );
};

interface OrbisFollowUpBarProps {
  targetAppLabel: string;
  onOpen: () => void;
  onWalkthrough: () => void;
  onShareTrip?: () => void;
  shareBusy?: boolean;
}

export const OrbisFollowUpBar: React.FC<OrbisFollowUpBarProps> = ({
  targetAppLabel,
  onOpen,
  onWalkthrough,
  onShareTrip,
  shareBusy,
}) => (
  <div className="flex flex-wrap gap-2 pt-0.5">
    <button
      type="button"
      onClick={onOpen}
      className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer"
    >
      Open in {targetAppLabel} <ArrowRight className="w-3 h-3" />
    </button>
    <button
      type="button"
      onClick={onWalkthrough}
      className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-200 text-[11px] font-bold cursor-pointer"
    >
      <Footprints className="w-3.5 h-3.5" /> Walk Me Through It
    </button>
    {onShareTrip && (
      <button
        type="button"
        disabled={shareBusy}
        onClick={onShareTrip}
        className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
      >
        <Share2 className="w-3.5 h-3.5" /> {shareBusy ? 'Sharing...' : 'Share Link'}
      </button>
    )}
  </div>
);
