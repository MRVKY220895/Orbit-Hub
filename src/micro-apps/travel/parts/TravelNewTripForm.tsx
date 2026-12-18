import React from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { Compass } from 'lucide-react';
import { calcDaysBetween } from '../store';
import type { TravelAppController } from './useTravelApp';

export const TravelNewTripForm: React.FC<{ ctx: TravelAppController }> = ({ ctx }) => {
  const { creatingTrip, handleCreateTrip, ntBudget, ntDest, ntEnd, ntStart, ntTitle, ntTravelerNames, ntTravelers, setCreatingTrip, setNtBudget, setNtDest, setNtEnd, setNtStart, setNtTitle, setNtTravelerNames, setNtTravelers } = ctx;
  return (
    <>
        {creatingTrip && (
          <form
            onSubmit={handleCreateTrip}
            className="rounded-2xl bg-orbit-card border border-cyan-500/30 p-5 space-y-4 max-w-2xl mx-auto"
          >
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Compass className="w-5 h-5 text-cyan-400" /> Plan a New Trip
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Set your destination, travel dates (auto-calculates number of days), travelers, and target budget.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Destination / Place *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Goa, Munnar, Kyoto..."
                  value={ntDest}
                  onChange={(e) => setNtDest(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Trip Name (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Feb Goa Getaway"
                  value={ntTitle}
                  onChange={(e) => setNtTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Start Date</label>
                <input
                  type="date"
                  value={ntStart}
                  onChange={(e) => setNtStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  End Date ({calcDaysBetween(ntStart, ntEnd)} Days)
                </label>
                <input
                  type="date"
                  value={ntEnd}
                  min={ntStart}
                  onChange={(e) => setNtEnd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Travelers</label>
                <input
                  type="number"
                  min={1}
                  value={ntTravelers}
                  onChange={(e) => setNtTravelers(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Target Budget ({getCurrencySymbol()})
                </label>
                <input
                  type="number"
                  value={ntBudget}
                  onChange={(e) => setNtBudget(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Traveler Names (comma-separated — auto-fills Trip Splits)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Me, Alex, Sam, Priya"
                  value={ntTravelerNames}
                  onChange={(e) => setNtTravelerNames(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreatingTrip(false)}
                className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
              >
                Create Trip Plan
              </button>
            </div>
          </form>
        )}
    </>
  );
};
