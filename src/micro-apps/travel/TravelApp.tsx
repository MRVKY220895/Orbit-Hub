import React, { useState } from 'react';
import { MobileTabDropdown } from '../../shell/MobileTabDropdown';
import { getCurrencySymbol } from '../../core/currency';
import { buildTripWhatsAppUrl, publishSharedTrip } from '../../core/sharedTrip';
import { Compass, MapPin, Navigation, Hotel, Plane, CheckSquare, Plus, Trash2, ExternalLink, Calendar, Users, Wallet, FileSpreadsheet, FileText, Split, LayoutGrid, Bell, ChevronLeft, PartyPopper, Share2, Copy, X } from 'lucide-react';
import type { MicroAppProps } from '../../core/types';
import { buildGoogleMapsPlaceUrl, removeEventFromCalendar, syncEventToCalendar } from './store';
import { exportTripToExcel, exportTripToPDF } from './exportTrip';
import { EventPlannerPanel } from './components/EventPlannerPanel';
import type { TravelTrip } from './types';
import { useTravelApp } from './parts/useTravelApp';
import { TravelDashboardSection } from './parts/TravelDashboardSection';
import { TravelNewTripForm } from './parts/TravelNewTripForm';
import { TravelItineraryTab } from './parts/TravelItineraryTab';
import { TravelStaysTransportTabs } from './parts/TravelStaysTransportTabs';
import { TravelBudgetSplitsChecklistTabs } from './parts/TravelBudgetSplitsChecklistTabs';

export const TravelApp: React.FC<MicroAppProps> = (props) => {
  const ctx = useTravelApp(props);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareBanner, setShareBanner] = useState<{ tripId: string; url: string; mode: 'cloud' | 'offline' } | null>(null);
  const { activeTrip, budgetSummary, creatingTrip, db, handleAddTravelerName, handleDeleteTrip, handleRemoveTravelerName, handleSaveEvents, handleSyncToCalendar, onDataMutated, plannerMode, profile, quickTravelerName, selectedTripId, setCreatingTrip, setPlannerMode, setQuickTravelerName, setSelectedDay, setSelectedTripId, setTripTab, showToast, splitMembers, toast, tripTab, updateActiveTrip } = ctx;

  const handleShareTrip = async (trip: TravelTrip) => {
    setShareBusy(true);
    try {
      const res = await publishSharedTrip(trip);
      setShareBanner({ tripId: trip.id, url: res.url, mode: res.mode });
      try {
        await navigator.clipboard.writeText(res.url);
        showToast(res.mode === 'cloud' ? 'Live Trip Link copied!' : 'Offline Trip Link copied!');
      } catch {
        showToast('Trip Link ready below!');
      }
    } finally {
      setShareBusy(false);
    }
  };
  if (!db) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        Loading Travel Planner...
      </div>
    );
  }
  return (
    <div className="flex flex-col h-full">
      <div className="sticky top-0 z-20 bg-orbit-bg/90 backdrop-blur-md border-b border-white/6 px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        <MobileTabDropdown
          ariaLabel="Planner tabs"
          className="flex-1 min-w-0"
          activeId={
            plannerMode === 'events'
              ? 'events'
              : activeTrip && !creatingTrip
              ? `trip:${activeTrip.id}`
              : 'trips'
          }
          onSelect={(id) => {
            if (id === 'events') {
              setPlannerMode('events');
            } else if (id === 'trips') {
              setPlannerMode('trips');
              setSelectedTripId('');
              setCreatingTrip(false);
            } else if (id.startsWith('trip:')) {
              setPlannerMode('trips');
              setSelectedTripId(id.slice(5));
              setSelectedDay(1);
              setCreatingTrip(false);
            }
          }}
          options={[
            { id: 'trips', label: `Trips Dashboard (${db.trips.length})`, icon: <Compass className="w-4 h-4 text-cyan-400" /> },
            { id: 'events', label: `Events Planner (${(db.events || []).length})`, icon: <PartyPopper className="w-4 h-4 text-purple-400" /> },
            ...db.trips.map((t) => ({
              id: `trip:${t.id}`,
              label: `${t.destination} (${t.numDays}d)`,
              icon: <MapPin className="w-4 h-4 text-emerald-400" />,
            })),
          ]}
        />
        <div className="hidden sm:flex sm:flex-wrap items-center gap-2 min-w-0 flex-1">
          {/* Mode Switcher */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-card border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPlannerMode('trips');
                setSelectedTripId('');
                setCreatingTrip(false);
              }}
              className={`orbit-tap inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                plannerMode === 'trips'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="sm:hidden">Trips</span>
              <span className="hidden sm:inline">Trips ({db.trips.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setPlannerMode('events')}
              className={`orbit-tap inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                plannerMode === 'events'
                  ? 'bg-purple-500/20 text-purple-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <PartyPopper className="w-3.5 h-3.5" />
              <span className="sm:hidden">Events</span>
              <span className="hidden sm:inline">Events ({(db.events || []).length})</span>
            </button>
          </div>

          {plannerMode === 'trips' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedTripId('');
                  setCreatingTrip(false);
                }}
                className={`orbit-tap inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition shrink-0 cursor-pointer ${
                  !selectedTripId && !creatingTrip
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="sm:hidden">Home</span>
                <span className="hidden sm:inline">Dashboard</span>
              </button>
              {db.trips.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTripId(t.id);
                    setSelectedDay(1);
                    setCreatingTrip(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                    activeTrip?.id === t.id && !creatingTrip
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                      : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
                  }`}
                >
                  {t.destination} <span className="text-[10px] opacity-80">({t.numDays}d)</span>
                </button>
              ))}
            </>
          )}
        </div>

        {plannerMode === 'trips' && (
          <button
            type="button"
            onClick={() => setCreatingTrip((v) => !v)}
            className="orbit-tap flex items-center gap-1 px-3 py-2 sm:py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="sm:hidden">Trip</span>
            <span className="hidden sm:inline">New Trip</span>
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-28 sm:pb-8 max-w-7xl w-full mx-auto space-y-5">
        {plannerMode === 'events' ? (
          <EventPlannerPanel
            events={db.events || []}
            onSaveEvents={handleSaveEvents}
            onSyncEventCalendar={(ev) => {
              syncEventToCalendar(profile.id, ev).then(() => onDataMutated());
              showToast(`Synced "${ev.title}" to Calendar & Reminders`);
            }}
            onRemoveEventCalendar={(eventId) => {
              removeEventFromCalendar(profile.id, eventId).then(() => onDataMutated());
              showToast('Event removed from Calendar');
            }}
          />
        ) : (
        <>
          <TravelDashboardSection ctx={ctx} />
          <TravelNewTripForm ctx={ctx} />
          {activeTrip && !creatingTrip && (
            <>
            <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedTripId('')}
                      className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
                      title="Back to All Trips"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <h1 className="text-lg font-extrabold text-white">{activeTrip.title}</h1>
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[11px] font-bold">
                      {activeTrip.destination}
                    </span>
                    <select
                      value={activeTrip.status}
                      onChange={(e) =>
                        updateActiveTrip((t) => ({
                          ...t,
                          status: e.target.value as TravelTrip['status'],
                        }))
                      }
                      className="px-2 py-0.5 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-semibold text-slate-200"
                    >
                      <option value="active" className="bg-orbit-card">Active</option>
                      <option value="planning" className="bg-orbit-card">Planned</option>
                      <option value="booked" className="bg-orbit-card">Booked</option>
                      <option value="completed" className="bg-orbit-card">Completed</option>
                      <option value="inactive" className="bg-orbit-card">Inactive</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono-num">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                      {activeTrip.startDate} → {activeTrip.endDate} ({activeTrip.numDays} Days /{' '}
                      {Math.max(0, activeTrip.numDays - 1)} Nights)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      {activeTrip.travelers} travelers
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Wallet className="w-3.5 h-3.5 text-amber-400" />
                      Est {getCurrencySymbol()}{budgetSummary.totalEst.toLocaleString()} · Actual {getCurrencySymbol()}
                      {budgetSummary.totalAct.toLocaleString()} / Target {getCurrencySymbol()}
                      {activeTrip.budgetTarget.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={shareBusy}
                    onClick={() => handleShareTrip(activeTrip)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-bold text-cyan-200 cursor-pointer disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5" /> {shareBusy ? 'Creating...' : 'Share Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSyncToCalendar(activeTrip)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-300"
                  >
                    <Bell className="w-3.5 h-3.5" /> Sync Calendar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportTripToExcel(activeTrip);
                      showToast('Exported multi-sheet Excel (.xls)');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-300"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await exportTripToPDF(activeTrip);
                      if (res.ok) showToast('PDF saved successfully!');
                      else if (!res.canceled && res.error) showToast(`PDF error: ${res.error}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-xs font-semibold text-indigo-300"
                  >
                    <FileText className="w-3.5 h-3.5" /> PDF
                  </button>
                  <a
                    href={buildGoogleMapsPlaceUrl(activeTrip.destination)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-cyan-300"
                  >
                    <MapPin className="w-3.5 h-3.5" /> Maps <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeleteTrip(activeTrip.id)}
                    title="Delete trip"
                    className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Shareable Zero-Login Trip Link Bar */}
              {shareBanner && shareBanner.tripId === activeTrip.id && (
                <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/35 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[11px] font-bold text-cyan-200 shrink-0">
                    {shareBanner.mode === 'cloud' ? 'Live link ready (no login to view):' : 'Offline share link:'}
                  </span>
                  <input
                    readOnly
                    value={shareBanner.url}
                    aria-label="Shareable trip link"
                    className="flex-1 min-w-[160px] px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-mono text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(shareBanner.url).then(() => showToast('Link copied!'));
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                  <a
                    href={buildTripWhatsAppUrl(activeTrip, shareBanner.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold"
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    aria-label="Close share link bar"
                    onClick={() => setShareBanner(null)}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Traveler Names Strip */}
              <div className="pt-2.5 border-t border-white/6 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Travelers:
                </span>
                {(activeTrip.travelerNames && activeTrip.travelerNames.length > 0
                  ? activeTrip.travelerNames
                  : splitMembers
                ).map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-xs font-semibold"
                  >
                    {name}
                    {name !== 'Me' && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTravelerName(name)}
                        className="hover:text-rose-400 ml-0.5"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
                <form onSubmit={handleAddTravelerName} className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="+ Add traveler name"
                    value={quickTravelerName}
                    onChange={(e) => setQuickTravelerName(e.target.value)}
                    className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white w-36"
                  />
                  {quickTravelerName.trim() && (
                    <button
                      type="submit"
                      className="px-2 py-1 rounded-lg bg-emerald-500 text-[10px] font-bold text-slate-950"
                    >
                      Add
                    </button>
                  )}
                </form>
              </div>
            </div>

            {/* Inner Trip Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'itinerary', label: `Day-by-Day Route (${activeTrip.stops.length})`, icon: <Navigation className="w-3.5 h-3.5" /> },
                  { id: 'stays', label: `Stays (${activeTrip.stays.length})`, icon: <Hotel className="w-3.5 h-3.5" /> },
                  { id: 'transport', label: `Transport (${activeTrip.transports.length})`, icon: <Plane className="w-3.5 h-3.5" /> },
                  { id: 'budget', label: `Budget vs Actuals`, icon: <Wallet className="w-3.5 h-3.5" /> },
                  { id: 'splits', label: `Trip Splits (${(activeTrip.splitExpenses || []).length})`, icon: <Split className="w-3.5 h-3.5" /> },
                  { id: 'checklist', label: `Packing (${activeTrip.checklist.filter((c) => c.packed).length}/${activeTrip.checklist.length})`, icon: <CheckSquare className="w-3.5 h-3.5" /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTripTab(t.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                    tripTab === t.id
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
              <TravelItineraryTab ctx={ctx} />
              <TravelStaysTransportTabs ctx={ctx} />
              <TravelBudgetSplitsChecklistTabs ctx={ctx} />
            </>
          )}
        </>
        )}
      </div>
      {toast && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
};
