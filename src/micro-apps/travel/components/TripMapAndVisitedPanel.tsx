import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  Navigation,
} from 'lucide-react';
import type { TravelTrip, TripStop } from '../types';

interface TripMapAndVisitedPanelProps {
  trip: TravelTrip;
  allTrips: TravelTrip[];
  selectedDay: number;
  onToggleStopVisited: (stopId: string) => void;
}

export const TripMapAndVisitedPanel: React.FC<TripMapAndVisitedPanelProps> = ({
  trip,
  allTrips,
  selectedDay,
  onToggleStopVisited,
}) => {
  const [showMap, setShowMap] = useState(true);
  const [visitedFilter, setVisitedFilter] = useState<'all' | 'remaining' | 'visited'>('all');
  const [focusedPlace, setFocusedPlace] = useState<string>('');

  const allStops = trip.stops || [];
  const visitedCount = allStops.filter((s) => s.visited).length;
  const visitedPct = allStops.length > 0 ? Math.round((visitedCount / allStops.length) * 100) : 0;

  const globalVisitedStops = useMemo(
    () =>
      allTrips.reduce(
        (sum, t) => sum + (t.stops || []).filter((s) => s.visited).length,
        0
      ),
    [allTrips]
  );
  const globalVisitedDestinations = useMemo(
    () =>
      new Set(
        allTrips
          .filter((t) => t.status === 'completed' || (t.stops || []).some((s) => s.visited))
          .map((t) => t.destination.trim().toLowerCase())
      ).size,
    [allTrips]
  );

  const dayStops = useMemo(
    () => allStops.filter((s) => s.dayNumber === selectedDay),
    [allStops, selectedDay]
  );

  const filteredStops = useMemo(() => {
    const base = dayStops.length > 0 ? dayStops : allStops;
    if (visitedFilter === 'visited') return base.filter((s) => s.visited);
    if (visitedFilter === 'remaining') return base.filter((s) => !s.visited);
    return base;
  }, [dayStops, allStops, visitedFilter]);

  const mapQuery = focusedPlace || dayStops[0]?.addressOrQuery || dayStops[0]?.placeName || trip.destination;
  const embedMapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    mapQuery.includes(trip.destination) ? mapQuery : `${mapQuery}, ${trip.destination}`
  )}&t=&z=12&ie=UTF8&iwloc=&output=embed`;

  const multiStopRouteUrl = useMemo(() => {
    const stopsForRoute = dayStops.length >= 2 ? dayStops : allStops;
    if (stopsForRoute.length < 2) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
    }
    const parts = stopsForRoute.slice(0, 10).map((s) =>
      encodeURIComponent(s.addressOrQuery || `${s.placeName}, ${trip.destination}`)
    );
    return `https://www.google.com/maps/dir/${parts.join('/')}`;
  }, [dayStops, allStops, mapQuery, trip.destination]);

  return (
    <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3.5">
      {/* Header: Visited Progress + Passport Stats + Map Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                Interactive Trip Map & Visited Passport
                <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                  {visitedCount}/{allStops.length} visited ({visitedPct}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Lifetime Passport: <strong className="text-cyan-300">{globalVisitedDestinations}</strong> destinations ·{' '}
                <strong className="text-emerald-300">{globalVisitedStops}</strong> stops checked in
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={multiStopRouteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-semibold text-cyan-300 transition"
          >
            <Navigation className="w-3.5 h-3.5" /> Full Route in Google Maps <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 transition"
          >
            <MapIcon className="w-3.5 h-3.5 text-emerald-400" />
            {showMap ? 'Hide Map' : 'Show Live Map'}
          </button>
        </div>
      </div>

      {/* Visited Progress Bar */}
      <div className="h-2 rounded-full bg-white/8 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all duration-500"
          style={{ width: `${visitedPct}%` }}
        />
      </div>

      {/* Live Map + Quick Visited Check-In Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {showMap && (
          <div className="lg:col-span-7 rounded-xl overflow-hidden border border-white/10 bg-[#0B0D12] relative min-h-[230px]">
            <iframe
              title={`Map of ${mapQuery}`}
              src={embedMapUrl}
              className="w-full h-[230px] border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-[#0B0D12]/85 backdrop-blur-sm border border-white/10 text-[10px] text-cyan-300 font-medium flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Pin: {mapQuery}
            </div>
          </div>
        )}

        <div className={`${showMap ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {dayStops.length > 0 ? `Day ${selectedDay} Stops` : 'All Trip Stops'} Check-In
            </span>
            <div className="inline-flex rounded-lg bg-[#0B0D12] border border-white/8 p-0.5 text-[10px]">
              {(['all', 'remaining', 'visited'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setVisitedFilter(f)}
                  className={`px-2 py-0.5 rounded-md capitalize font-semibold transition ${
                    visitedFilter === f
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 max-h-[195px] overflow-y-auto pr-1">
            {filteredStops.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No stops in this filter. Add stops below to pin them on the map.
              </p>
            ) : (
              filteredStops.map((stop: TripStop, idx: number) => (
                <div
                  key={stop.id}
                  className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition ${
                    stop.visited
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : 'bg-[#0B0D12] border-white/6 hover:border-cyan-500/35'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleStopVisited(stop.id)}
                      className="shrink-0"
                      title={stop.visited ? 'Marked Visited — click to undo' : 'Mark as Visited'}
                    >
                      {stop.visited ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-500 hover:text-emerald-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFocusedPlace(stop.addressOrQuery || stop.placeName)}
                      className="text-left min-w-0"
                      title="Focus this stop on the embedded map"
                    >
                      <div
                        className={`text-xs font-semibold truncate ${
                          stop.visited ? 'text-emerald-300 line-through' : 'text-white'
                        }`}
                      >
                        {idx + 1}. {stop.placeName}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        Day {stop.dayNumber}
                        {stop.visitTime ? ` · ${stop.visitTime}` : ''}
                        {stop.visited ? ' · Visited ✓' : ' · Tap to pin on map'}
                      </div>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFocusedPlace(stop.addressOrQuery || stop.placeName)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-cyan-500/20 text-cyan-300 shrink-0"
                    title="Show on Map"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
