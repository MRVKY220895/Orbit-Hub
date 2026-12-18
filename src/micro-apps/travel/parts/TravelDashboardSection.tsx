import React from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { Compass, Plus, Bell } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { daysUntilTrip } from '../store';
import type { TravelAppController } from './useTravelApp';

export const TravelDashboardSection: React.FC<{ ctx: TravelAppController }> = ({ ctx }) => {
  const { activeTrip, creatingTrip, db, handleSyncToCalendar, setCreatingTrip, setSelectedDay, setSelectedTripId, tripBuckets } = ctx;
  if (!db) return null;
  return (
    <>
        {!activeTrip && !creatingTrip && (
          <div className="space-y-5">
            {/* Travel KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-orbit-card border border-emerald-500/25 p-4">
                <div className="text-[10px] uppercase font-bold text-slate-400">Active Trips</div>
                <div className="text-2xl font-mono-num font-extrabold text-emerald-300 mt-1">
                  {tripBuckets.active.length}
                </div>
                <div className="text-[10px] text-slate-500">Currently underway</div>
              </div>
              <div className="rounded-2xl bg-orbit-card border border-cyan-500/25 p-4">
                <div className="text-[10px] uppercase font-bold text-slate-400">Next Planned</div>
                <div className="text-2xl font-mono-num font-extrabold text-cyan-300 mt-1">
                  {tripBuckets.planned.length}
                </div>
                <div className="text-[10px] text-slate-500">
                  {tripBuckets.nextCountdown !== null
                    ? tripBuckets.nextCountdown === 0
                      ? 'Starts today!'
                      : `Next in ${tripBuckets.nextCountdown} days`
                    : 'No upcoming dates'}
                </div>
              </div>
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-4">
                <div className="text-[10px] uppercase font-bold text-slate-400">Inactive / Completed</div>
                <div className="text-2xl font-mono-num font-extrabold text-slate-300 mt-1">
                  {tripBuckets.inactive.length}
                </div>
                <div className="text-[10px] text-slate-500">Past & archived trips</div>
              </div>
              <div className="rounded-2xl bg-orbit-card border border-amber-500/25 p-4">
                <div className="text-[10px] uppercase font-bold text-slate-400">Total Travel Budget</div>
                <div className="text-xl font-mono-num font-extrabold text-amber-300 mt-1">
                  {getCurrencySymbol()}{tripBuckets.totalActual.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num">
                  Actual / {getCurrencySymbol()}{tripBuckets.totalBudget.toLocaleString()} target
                </div>
              </div>
            </div>

            {/* Trip Budget vs Actuals Graph */}
            {db.trips.length > 0 && (
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Trip Budget vs Estimated vs Actual Spend ({getCurrencySymbol()})
                </h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={db.trips.slice(0, 6).map((t) => ({
                        name: t.destination,
                        Target: t.budgetTarget || 0,
                        Estimated:
                          t.stays.reduce((a, x) => a + (x.costTotal || 0), 0) +
                          t.transports.reduce((a, x) => a + (x.cost || 0), 0) +
                          t.stops.reduce((a, x) => a + (x.estimatedCost || 0), 0),
                        Actual:
                          t.stays.reduce((a, x) => a + (x.actualCost ?? 0), 0) +
                          t.transports.reduce((a, x) => a + (x.actualCost ?? 0), 0) +
                          t.stops.reduce((a, x) => a + (x.actualCost ?? 0), 0),
                      }))}
                    >
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} width={48} />
                      <Tooltip />
                      <Bar dataKey="Target" fill="#6366F1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Estimated" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Actual" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {db.trips.length === 0 ? (
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-10 text-center space-y-3">
                <Compass className="w-10 h-10 text-cyan-400 mx-auto" />
                <h2 className="text-base font-bold text-white">No trips planned yet</h2>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Create your first trip to map From → To routes, track Estimated vs Actual costs, split expenses
                  with travelers, and sync dates straight to Calendar & Reminders.
                </p>
                <button
                  type="button"
                  onClick={() => setCreatingTrip(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
                >
                  <Plus className="w-4 h-4" /> Plan Your First Trip
                </button>
              </div>
            ) : (
              (
                [
                  {
                    key: 'active',
                    title: 'Active Trips',
                    items: tripBuckets.active,
                    accent: 'text-emerald-300 border-emerald-500/30',
                  },
                  {
                    key: 'planned',
                    title: 'Next Planned Trips',
                    items: tripBuckets.planned,
                    accent: 'text-cyan-300 border-cyan-500/30',
                  },
                  {
                    key: 'inactive',
                    title: 'Inactive / Completed Trips',
                    items: tripBuckets.inactive,
                    accent: 'text-slate-400 border-white/10',
                  },
                ] as const
              ).map((sec) => (
                <div key={sec.key} className="space-y-2.5">
                  <h2 className={`text-xs font-bold uppercase tracking-wider ${sec.accent.split(' ')[0]}`}>
                    {sec.title} ({sec.items.length})
                  </h2>
                  {sec.items.length === 0 ? (
                    <div className="rounded-2xl bg-orbit-card border border-white/6 px-4 py-4 text-xs text-slate-500">
                      No trips in {sec.title.toLowerCase()}.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {sec.items.map((t) => {
                        const cd = daysUntilTrip(t.startDate);
                        const names =
                          t.travelerNames && t.travelerNames.length > 0
                            ? t.travelerNames
                            : [`${t.travelers} travelers`];
                        return (
                          <div
                            key={t.id}
                            onClick={() => {
                              setSelectedTripId(t.id);
                              setSelectedDay(1);
                            }}
                            className={`rounded-2xl bg-orbit-card border ${sec.accent.split(' ')[1]} p-4 space-y-2.5 cursor-pointer hover:border-emerald-400/60 transition`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-sm font-extrabold text-white">{t.title}</div>
                                <div className="text-xs font-semibold text-cyan-300">{t.destination}</div>
                              </div>
                              {sec.key === 'planned' && cd >= 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-[10px] font-mono-num font-bold shrink-0">
                                  {cd === 0 ? 'Today' : `In ${cd}d`}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-400">
                              {t.startDate} → {t.endDate} · {t.numDays}d
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {names.slice(0, 4).map((n) => (
                                <span
                                  key={n}
                                  className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] text-slate-300"
                                >
                                  {n}
                                </span>
                              ))}
                              {names.length > 4 && (
                                <span className="text-[10px] text-slate-400">+{names.length - 4}</span>
                              )}
                            </div>
                            <div
                              className="pt-2 border-t border-white/6 flex items-center justify-between text-[11px]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="font-mono-num text-amber-300 font-semibold">
                                Budget {getCurrencySymbol()}{t.budgetTarget.toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleSyncToCalendar(t)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-semibold text-indigo-300"
                              >
                                <Bell className="w-3 h-3" /> Sync Calendar
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
    </>
  );
};
