import React from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { MapPin, Trash2 } from 'lucide-react';
import { buildGoogleMapsLegUrl, buildGoogleMapsPlaceUrl } from '../store';
import type { TripTransport } from '../types';
import type { TravelAppController } from './useTravelApp';

export const TravelStaysTransportTabs: React.FC<{ ctx: TravelAppController }> = ({ ctx }) => {
  const { activeTrip, handleAddStay, handleAddTransport, handleLogToLedger, setStayActual, setStayAddr, setStayCost, setStayIn, setStayName, setStayOut, setStayRef, setTrActual, setTrCost, setTrDateTime, setTrFrom, setTrMode, setTrRef, setTrTitle, setTrTo, stayActual, stayAddr, stayCost, stayIn, stayName, stayOut, stayRef, trActual, trCost, trDateTime, trFrom, trMode, trRef, trTitle, trTo, tripTab, updateActiveTrip } = ctx;
  if (!activeTrip) return null;
  return (
    <>
            {tripTab === 'stays' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddStay}
                  className="rounded-2xl bg-orbit-card border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] text-slate-400 block mb-1">Hotel / Resort / Airbnb *</label>
                    <input
                      type="text"
                      placeholder="Property name"
                      value={stayName}
                      onChange={(e) => setStayName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] text-slate-400 block mb-1">Address / Area</label>
                    <input
                      type="text"
                      placeholder="Location for Maps"
                      value={stayAddr}
                      onChange={(e) => setStayAddr(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Check-In</label>
                    <input
                      type="date"
                      value={stayIn || activeTrip.startDate}
                      onChange={(e) => setStayIn(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Check-Out</label>
                    <input
                      type="date"
                      value={stayOut || activeTrip.endDate}
                      onChange={(e) => setStayOut(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">{`Est ${getCurrencySymbol()}`}</label>
                    <input
                      type="number"
                      placeholder="8000"
                      value={stayCost}
                      onChange={(e) => setStayCost(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">{`Actual ${getCurrencySymbol()}`}</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={stayActual}
                      onChange={(e) => setStayActual(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-10">
                    <input
                      type="text"
                      placeholder="Booking Reference / Confirmation ID (optional)"
                      value={stayRef}
                      onChange={(e) => setStayRef(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={!stayName.trim()}
                      className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950"
                    >
                      + Add Stay
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeTrip.stays.map((st) => (
                    <div
                      key={st.id}
                      className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{st.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {st.checkIn} → {st.checkOut}
                          </div>
                        </div>
                        <div className="text-right font-mono-num">
                          <div className="text-xs text-slate-400">Est {getCurrencySymbol()}{st.costTotal.toLocaleString()}</div>
                          <label className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                            Act {getCurrencySymbol()}
                            <input
                              type="number"
                              value={st.actualCost ?? ''}
                              placeholder="0"
                              onChange={(e) => {
                                const val = e.target.value ? parseFloat(e.target.value) : undefined;
                                updateActiveTrip((t) => ({
                                  ...t,
                                  stays: t.stays.map((x) =>
                                    x.id === st.id ? { ...x, actualCost: val } : x
                                  ),
                                }));
                              }}
                              className="w-20 px-1.5 py-0.5 rounded bg-orbit-bg border border-white/10 text-xs text-white"
                            />
                          </label>
                        </div>
                      </div>
                      {st.address && <p className="text-xs text-slate-400">{st.address}</p>}
                      {st.bookingRef && (
                        <div className="text-[11px] font-mono-num text-indigo-300">Ref: {st.bookingRef}</div>
                      )}
                      <div className="flex items-center justify-between pt-2 border-t border-white/6">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveTrip((t) => ({
                              ...t,
                              stays: t.stays.map((x) =>
                                x.id === st.id ? { ...x, booked: !x.booked } : x
                              ),
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                            st.booked
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {st.booked ? 'Booked ✓' : 'Pending Booking'}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleLogToLedger(
                                `Stay: ${st.name}`,
                                st.actualCost && st.actualCost > 0 ? st.actualCost : st.costTotal,
                                st.checkIn
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[11px] font-semibold text-emerald-300"
                          >
                            Log to Ledger
                          </button>
                          <a
                            href={buildGoogleMapsPlaceUrl(st.address || `${st.name}, ${activeTrip.destination}`)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] font-semibold text-cyan-300 inline-flex items-center gap-1"
                          >
                            <MapPin className="w-3 h-3" /> Maps
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveTrip((t) => ({
                                ...t,
                                stays: t.stays.filter((x) => x.id !== st.id),
                              }))
                            }
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tripTab === 'transport' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddTransport}
                  className="rounded-2xl bg-orbit-card border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Mode</label>
                    <select
                      value={trMode}
                      onChange={(e) => setTrMode(e.target.value as TripTransport['mode'])}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    >
                      <option value="flight" className="bg-orbit-card">Flight</option>
                      <option value="train" className="bg-orbit-card">Train</option>
                      <option value="bus" className="bg-orbit-card">Bus</option>
                      <option value="car" className="bg-orbit-card">Self Drive</option>
                      <option value="cab" className="bg-orbit-card">Cab / Taxi</option>
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <label className="text-[10px] text-slate-400 block mb-1">Carrier / Title *</label>
                    <input
                      type="text"
                      placeholder="e.g., IndiGo 6E-204"
                      value={trTitle}
                      onChange={(e) => setTrTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">From</label>
                    <input
                      type="text"
                      placeholder="Origin"
                      value={trFrom}
                      onChange={(e) => setTrFrom(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">To</label>
                    <input
                      type="text"
                      placeholder={activeTrip.destination}
                      value={trTo}
                      onChange={(e) => setTrTo(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">{`Est ${getCurrencySymbol()}`}</label>
                    <input
                      type="number"
                      placeholder="4500"
                      value={trCost}
                      onChange={(e) => setTrCost(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">{`Actual ${getCurrencySymbol()}`}</label>
                    <input
                      type="number"
                      placeholder="Optional"
                      value={trActual}
                      onChange={(e) => setTrActual(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Departure Date & Time (e.g., Dec 20, 06:30 AM)"
                      value={trDateTime}
                      onChange={(e) => setTrDateTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-5">
                    <input
                      type="text"
                      placeholder="PNR / Booking Ref (optional)"
                      value={trRef}
                      onChange={(e) => setTrRef(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={!trTitle.trim()}
                      className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950"
                    >
                      + Add Transit
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {activeTrip.transports.map((tr) => (
                    <div
                      key={tr.id}
                      className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-2">
                          <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                            {tr.mode}
                          </span>
                          {tr.title}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {tr.fromPlace} → {tr.toPlace} {tr.dateTime ? `· ${tr.dateTime}` : ''}{' '}
                          {tr.bookingRef ? `· PNR: ${tr.bookingRef}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 font-mono-num text-xs">
                        <span className="text-slate-400">Est {getCurrencySymbol()}{tr.cost.toLocaleString()}</span>
                        <label className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                          Act {getCurrencySymbol()}
                          <input
                            type="number"
                            value={tr.actualCost ?? ''}
                            placeholder="0"
                            onChange={(e) => {
                              const val = e.target.value ? parseFloat(e.target.value) : undefined;
                              updateActiveTrip((t) => ({
                                ...t,
                                transports: t.transports.map((x) =>
                                  x.id === tr.id ? { ...x, actualCost: val } : x
                                ),
                              }));
                            }}
                            className="w-20 px-1.5 py-0.5 rounded bg-orbit-bg border border-white/10 text-xs text-white"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            handleLogToLedger(
                              `Transit: ${tr.title}`,
                              tr.actualCost && tr.actualCost > 0 ? tr.actualCost : tr.cost,
                              activeTrip.startDate
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[11px] font-semibold text-emerald-300"
                        >
                          Log to Ledger
                        </button>
                        <a
                          href={buildGoogleMapsLegUrl(tr.fromPlace, tr.toPlace)}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-1 rounded-lg bg-white/5 text-[11px] font-semibold text-cyan-300"
                        >
                          Route
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveTrip((t) => ({
                              ...t,
                              transports: t.transports.filter((x) => x.id !== tr.id),
                            }))
                          }
                          className="p-1 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
    </>
  );
};
