import React from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { MapPin, Navigation, Trash2, ExternalLink, GripVertical, Clock, CheckCircle2, Circle, ArrowRight } from 'lucide-react';
import { arrayMove } from '../../../shell/dragReorder';
import { useDragReorder } from '../../../shell/useDragReorder';
import { buildGoogleMapsLegUrl, buildGoogleMapsPlaceUrl } from '../store';
import { TripMapAndVisitedPanel } from '../components/TripMapAndVisitedPanel';
import type { StopCategory } from '../types';
import { STOP_CAT_META } from './travelMeta';
import type { TravelAppController } from './useTravelApp';

export const TravelItineraryTab: React.FC<{ ctx: TravelAppController }> = ({ ctx }) => {
  const { activeTrip, dayRouteUrl, dayStops, dayTotals, db, handleAddStop, selectedDay, setSelectedDay, setStActual, setStCat, setStCost, setStDistKm, setStFrom, setStMapLink, setStNotes, setStPlace, setStTime, setStTravelMins, stActual, stCat, stCost, stDistKm, stFrom, stMapLink, stNotes, stPlace, stTime, stTravelMins, suggestedFrom, tripTab, updateActiveTrip } = ctx;
  const drag = useDragReorder({
    itemCount: dayStops.length,
    onReorder: (fromIdx, toIdx) => {
      const reordered = arrayMove(dayStops, fromIdx, toIdx);
      updateActiveTrip((t) => {
        const others = t.stops.filter((s) => s.dayNumber !== selectedDay);
        return { ...t, stops: [...others, ...reordered] };
      });
    },
  });
  if (!db || !activeTrip) return null;
  return (
    <>
            {tripTab === 'itinerary' && (
              <div className="space-y-4">
                <TripMapAndVisitedPanel
                  trip={activeTrip}
                  allTrips={db.trips}
                  selectedDay={selectedDay}
                  onToggleStopVisited={(stopId) =>
                    updateActiveTrip((t) => ({
                      ...t,
                      stops: t.stops.map((s) =>
                        s.id === stopId ? { ...s, visited: !s.visited } : s
                      ),
                    }))
                  }
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {Array.from({ length: activeTrip.numDays }, (_, i) => i + 1).map((dayNum) => {
                      const count = activeTrip.stops.filter((s) => s.dayNumber === dayNum).length;
                      if (!db || !activeTrip) return null;
  return (
                        <button
                          key={dayNum}
                          type="button"
                          onClick={() => setSelectedDay(dayNum)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            selectedDay === dayNum
                              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
                              : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
                          }`}
                        >
                          Day {dayNum} <span className="text-[10px] opacity-80">({count})</span>
                        </button>
                      );
                    })}
                  </div>

                  {dayRouteUrl && (
                    <a
                      href={dayRouteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Open Full Day {selectedDay} Route in Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {/* Day Summary Strip */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                  <span className="px-3 py-1 rounded-xl bg-orbit-card border border-white/8 text-slate-300">
                    Stops: <strong className="text-white">{dayStops.length}</strong>
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-orbit-card border border-white/8 text-cyan-300">
                    Route Distance: <strong>{dayTotals.km.toFixed(1)} km</strong>
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-orbit-card border border-white/8 text-amber-300">
                    Drive Time: <strong>{dayTotals.mins} min</strong>
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-orbit-card border border-white/8 text-emerald-300">
                    Est: <strong>{getCurrencySymbol()}{dayTotals.est.toLocaleString()}</strong> · Actual:{' '}
                    <strong>{getCurrencySymbol()}{dayTotals.act.toLocaleString()}</strong>
                  </span>
                </div>

                {/* Add Leg / Stop Form */}
                <form
                  onSubmit={handleAddStop}
                  className="rounded-2xl bg-orbit-card border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">
                      From (Starting Place)
                    </label>
                    <input
                      type="text"
                      placeholder={suggestedFrom || 'Hotel / Airport / Previous stop...'}
                      value={stFrom}
                      onChange={(e) => setStFrom(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">
                      To (Place to Visit) *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Baga Beach, Chapora Fort..."
                      value={stPlace}
                      onChange={(e) => setStPlace(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">When</label>
                    <input
                      type="text"
                      placeholder="09:30 AM / Sunset"
                      value={stTime}
                      onChange={(e) => setStTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Category</label>
                    <select
                      value={stCat}
                      onChange={(e) => setStCat(e.target.value as StopCategory)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    >
                      {(Object.keys(STOP_CAT_META) as StopCategory[]).map((k) => (
                        <option key={k} value={k} className="bg-orbit-card">
                          {STOP_CAT_META[k].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Dist km</label>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="12"
                      value={stDistKm}
                      onChange={(e) => setStDistKm(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Drive m</label>
                    <input
                      type="number"
                      placeholder="25"
                      value={stTravelMins}
                      onChange={(e) => setStTravelMins(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">{`Est. Cost ${getCurrencySymbol()}`}</label>
                    <input
                      type="number"
                      placeholder="500"
                      value={stCost}
                      onChange={(e) => setStCost(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">{`Actual ${getCurrencySymbol()}`}</label>
                    <input
                      type="number"
                      placeholder="Optional"
                      value={stActual}
                      onChange={(e) => setStActual(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">
                      Custom Maps Link (optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://maps.app.goo.gl/..."
                      value={stMapLink}
                      onChange={(e) => setStMapLink(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Tips / Notes</label>
                    <input
                      type="text"
                      placeholder="Best at sunset, parking info..."
                      value={stNotes}
                      onChange={(e) => setStNotes(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={!stPlace.trim()}
                      className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950"
                    >
                      + Add Stop
                    </button>
                  </div>
                </form>

                {/* Route Timeline List */}
                <div className="space-y-2.5">
                  {dayStops.length === 0 ? (
                    <div className="rounded-2xl bg-orbit-card border border-white/8 py-10 text-center text-xs text-slate-400">
                      No places planned for Day {selectedDay} yet. Add your first From → To stop above!
                    </div>
                  ) : (
                    dayStops.map((stop, idx) => {
                      const prevName =
                        stop.fromPlace || (idx > 0 ? dayStops[idx - 1].placeName : activeTrip.stays[0]?.name);
                      const legUrl = prevName
                        ? buildGoogleMapsLegUrl(
                            `${prevName}, ${activeTrip.destination}`,
                            `${stop.placeName}, ${activeTrip.destination}`
                          )
                        : null;
                      const placeUrl =
                        stop.mapLink ||
                        buildGoogleMapsPlaceUrl(`${stop.placeName}, ${activeTrip.destination}`);

                      const itemProps = drag.getItemProps(idx);
                      if (!db || !activeTrip) return null;
  return (
                        <div
                          key={stop.id}
                          ref={itemProps.ref}
                          data-dragging={itemProps['data-dragging']}
                          className={`rounded-2xl bg-orbit-card border border-white/8 p-3.5 flex flex-wrap items-start justify-between gap-3 ${itemProps.className}`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <div className="flex flex-col items-center gap-1 pt-0.5">
                              <button
                                {...drag.getHandleProps(idx, stop.placeName)}
                                className="p-0.5 rounded text-slate-400 hover:text-emerald-400 cursor-grab active:cursor-grabbing"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-300 tabular-nums text-xs font-bold flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveTrip((t) => ({
                                    ...t,
                                    stops: t.stops.map((s) =>
                                      s.id === stop.id ? { ...s, visited: !s.visited } : s
                                    ),
                                  }))
                                }
                                className="text-slate-400 hover:text-emerald-400"
                              >
                                {stop.visited ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <Circle className="w-4 h-4" />
                                )}
                              </button>
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {prevName && (
                                  <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                                    {prevName} <ArrowRight className="w-3 h-3" />
                                  </span>
                                )}
                                <span
                                  className={`text-sm font-bold ${
                                    stop.visited ? 'line-through text-slate-500' : 'text-white'
                                  }`}
                                >
                                  {stop.placeName}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${STOP_CAT_META[stop.category].cls}`}
                                >
                                  {STOP_CAT_META[stop.category].label}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-400 font-mono-num">
                                {stop.visitTime && (
                                  <span className="inline-flex items-center gap-1 text-emerald-300">
                                    <Clock className="w-3 h-3" /> {stop.visitTime}
                                  </span>
                                )}
                                {stop.distanceFromPrevKm && (
                                  <span className="text-cyan-300">{stop.distanceFromPrevKm} km</span>
                                )}
                                {stop.travelMinsFromPrev && <span>{stop.travelMinsFromPrev}m drive</span>}
                                <span className="text-slate-300">
                                  Est {getCurrencySymbol()}{(stop.estimatedCost || 0).toLocaleString()}
                                </span>
                                <label className="inline-flex items-center gap-1 text-amber-300">
                                  Actual {getCurrencySymbol()}
                                  <input
                                    type="number"
                                    value={stop.actualCost ?? ''}
                                    placeholder="0"
                                    onChange={(e) => {
                                      const val = e.target.value ? parseFloat(e.target.value) : undefined;
                                      updateActiveTrip((t) => ({
                                        ...t,
                                        stops: t.stops.map((s) =>
                                          s.id === stop.id ? { ...s, actualCost: val } : s
                                        ),
                                      }));
                                    }}
                                    className="w-16 px-1.5 py-0.5 rounded bg-orbit-bg border border-white/10 text-[11px] text-white"
                                  />
                                </label>
                              </div>
                              {stop.notes && <p className="text-xs text-slate-400">{stop.notes}</p>}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {legUrl && (
                              <a
                                href={legUrl}
                                target="_blank"
                                rel="noreferrer"
                                title={`Directions from ${prevName} to ${stop.placeName}`}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1"
                              >
                                <Navigation className="w-3 h-3" /> Route
                              </a>
                            )}
                            <a
                              href={placeUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Open Place on Google Maps"
                              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-cyan-300 inline-flex items-center gap-1"
                            >
                              <MapPin className="w-3 h-3" /> Map
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveTrip((t) => ({
                                  ...t,
                                  stops: t.stops.filter((s) => s.id !== stop.id),
                                }))
                              }
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
    </>
  );
};
