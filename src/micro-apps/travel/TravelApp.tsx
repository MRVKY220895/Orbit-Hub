import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  MapPin,
  Navigation,
  Hotel,
  Plane,
  CheckSquare,
  Plus,
  Trash2,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Clock,
  CheckCircle2,
  Circle,
  Calendar,
  Users,
  Wallet,
  Sparkles,
} from 'lucide-react';
import type { MicroAppProps } from '../../core/types';
import {
  buildGoogleMapsDayRouteUrl,
  buildGoogleMapsPlaceUrl,
  calcDaysBetween,
  ESSENTIAL_PACKING_ITEMS,
  loadTravelDB,
  saveTravelDB,
} from './store';
import type {
  StopCategory,
  TravelDatabase,
  TravelTrip,
  TripChecklistItem,
  TripStay,
  TripStop,
  TripTransport,
} from './types';

type TripTab = 'itinerary' | 'stays' | 'transport' | 'checklist';

const STOP_CAT_META: Record<StopCategory, { label: string; cls: string }> = {
  sightseeing: { label: 'Sightseeing', cls: 'bg-indigo-500/15 text-indigo-300' },
  food: { label: 'Food / Cafe', cls: 'bg-amber-500/15 text-amber-300' },
  nature: { label: 'Nature / View', cls: 'bg-emerald-500/15 text-emerald-300' },
  shopping: { label: 'Shopping', cls: 'bg-pink-500/15 text-pink-300' },
  transit: { label: 'Transit', cls: 'bg-cyan-500/15 text-cyan-300' },
  relax: { label: 'Relax / Stay', cls: 'bg-purple-500/15 text-purple-300' },
};

export const TravelApp: React.FC<MicroAppProps> = ({ profile, onDataMutated, syncVersion }) => {
  const [db, setDb] = useState<TravelDatabase | null>(null);
  const dbRef = useRef<TravelDatabase | null>(null);
  const persistChainRef = useRef<Promise<void>>(Promise.resolve());

  const [selectedTripId, setSelectedTripId] = useState<string>('');
  const [tripTab, setTripTab] = useState<TripTab>('itinerary');
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [creatingTrip, setCreatingTrip] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // New Trip form
  const [ntTitle, setNtTitle] = useState('');
  const [ntDest, setNtDest] = useState('');
  const [ntStart, setNtStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [ntEnd, setNtEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [ntTravelers, setNtTravelers] = useState(2);
  const [ntBudget, setNtBudget] = useState('25000');

  // New Stop form
  const [stPlace, setStPlace] = useState('');
  const [stTime, setStTime] = useState('09:30');
  const [stDur, setStDur] = useState('2');
  const [stCat, setStCat] = useState<StopCategory>('sightseeing');
  const [stDistKm, setStDistKm] = useState('');
  const [stTravelMins, setStTravelMins] = useState('');
  const [stCost, setStCost] = useState('');
  const [stNotes, setStNotes] = useState('');

  // New Stay form
  const [stayName, setStayName] = useState('');
  const [stayAddr, setStayAddr] = useState('');
  const [stayIn, setStayIn] = useState('');
  const [stayOut, setStayOut] = useState('');
  const [stayCost, setStayCost] = useState('');
  const [stayRef, setStayRef] = useState('');

  // New Transport form
  const [trMode, setTrMode] = useState<TripTransport['mode']>('flight');
  const [trTitle, setTrTitle] = useState('');
  const [trFrom, setTrFrom] = useState('');
  const [trTo, setTrTo] = useState('');
  const [trDateTime, setTrDateTime] = useState('');
  const [trCost, setTrCost] = useState('');
  const [trRef, setTrRef] = useState('');

  // Checklist input
  const [checkText, setCheckText] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    let active = true;
    loadTravelDB(profile.id).then((loaded) => {
      if (!active) return;
      dbRef.current = loaded;
      setDb(loaded);
      if (loaded.trips.length > 0) {
        setSelectedTripId((prev) => prev || loaded.trips[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, [profile.id, syncVersion]);

  const persistPatch = useCallback(
    async (updater: (current: TravelDatabase) => TravelDatabase) => {
      const current = dbRef.current;
      if (!current) return;
      const next = updater(current);
      dbRef.current = next;
      setDb(next);
      persistChainRef.current = persistChainRef.current
        .then(async () => {
          const saved = await saveTravelDB(profile.id, next);
          dbRef.current = saved;
          onDataMutated();
        })
        .catch(() => {});
      await persistChainRef.current;
    },
    [profile.id, onDataMutated]
  );

  const activeTrip = useMemo(() => {
    if (!db || db.trips.length === 0) return null;
    return db.trips.find((t) => t.id === selectedTripId) || db.trips[0];
  }, [db, selectedTripId]);

  const updateActiveTrip = async (updater: (t: TravelTrip) => TravelTrip) => {
    if (!activeTrip) return;
    await persistPatch((curr) => ({
      ...curr,
      trips: curr.trips.map((t) =>
        t.id === activeTrip.id ? { ...updater(t), updatedAt: new Date().toISOString() } : t
      ),
    }));
  };

  const dayStops = useMemo(() => {
    if (!activeTrip) return [];
    return activeTrip.stops.filter((s) => s.dayNumber === selectedDay);
  }, [activeTrip, selectedDay]);

  const dayTotals = useMemo(() => {
    let km = 0;
    let mins = 0;
    let cost = 0;
    for (const s of dayStops) {
      km += s.distanceFromPrevKm || 0;
      mins += s.travelMinsFromPrev || 0;
      cost += s.estimatedCost || 0;
    }
    return { km, mins, cost };
  }, [dayStops]);

  const tripBudgetTotals = useMemo(() => {
    if (!activeTrip) return { stays: 0, transport: 0, activities: 0, total: 0 };
    const stays = activeTrip.stays.reduce((a, b) => a + (b.costTotal || 0), 0);
    const transport = activeTrip.transports.reduce((a, b) => a + (b.cost || 0), 0);
    const activities = activeTrip.stops.reduce((a, b) => a + (b.estimatedCost || 0), 0);
    return { stays, transport, activities, total: stays + transport + activities };
  }, [activeTrip]);

  if (!db) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        Loading Travel Planner...
      </div>
    );
  }

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ntDest.trim()) return;
    const numDays = calcDaysBetween(ntStart, ntEnd);
    const now = new Date().toISOString();
    const trip: TravelTrip = {
      id: `trp_${Date.now().toString(36)}`,
      title: ntTitle.trim() || `${ntDest.trim()} Trip`,
      destination: ntDest.trim(),
      startDate: ntStart,
      endDate: ntEnd,
      numDays,
      travelers: Math.max(1, ntTravelers),
      budgetTarget: parseFloat(ntBudget) || 0,
      status: 'planning',
      stops: [],
      stays: [],
      transports: [],
      checklist: [],
      createdAt: now,
      updatedAt: now,
    };
    await persistPatch((curr) => ({ ...curr, trips: [trip, ...curr.trips] }));
    setSelectedTripId(trip.id);
    setSelectedDay(1);
    setCreatingTrip(false);
    setNtTitle('');
    setNtDest('');
    showToast(`Created ${trip.title} (${numDays} days)`);
  };

  const handleDeleteTrip = async (id: string) => {
    await persistPatch((curr) => ({ ...curr, trips: curr.trips.filter((t) => t.id !== id) }));
    setSelectedTripId('');
    showToast('Trip removed');
  };

  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !stPlace.trim()) return;
    const stop: TripStop = {
      id: `stp_${Date.now().toString(36)}`,
      dayNumber: selectedDay,
      placeName: stPlace.trim(),
      visitTime: stTime.trim() || undefined,
      durationHrs: parseFloat(stDur) || undefined,
      category: stCat,
      distanceFromPrevKm: parseFloat(stDistKm) || undefined,
      travelMinsFromPrev: parseInt(stTravelMins, 10) || undefined,
      estimatedCost: parseFloat(stCost) || undefined,
      notes: stNotes.trim() || undefined,
      visited: false,
    };
    await updateActiveTrip((t) => ({ ...t, stops: [...t.stops, stop] }));
    setStPlace('');
    setStDistKm('');
    setStTravelMins('');
    setStCost('');
    setStNotes('');
    showToast(`Added to Day ${selectedDay}`);
  };

  const handleMoveStop = async (stopId: string, dir: -1 | 1) => {
    if (!activeTrip) return;
    const list = activeTrip.stops.filter((s) => s.dayNumber === selectedDay);
    const idx = list.findIndex((s) => s.id === stopId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;
    const reordered = [...list];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    const others = activeTrip.stops.filter((s) => s.dayNumber !== selectedDay);
    await updateActiveTrip((t) => ({ ...t, stops: [...others, ...reordered] }));
  };

  const handleAddStay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !stayName.trim()) return;
    const stay: TripStay = {
      id: `sty_${Date.now().toString(36)}`,
      name: stayName.trim(),
      address: stayAddr.trim() || undefined,
      checkIn: stayIn || activeTrip.startDate,
      checkOut: stayOut || activeTrip.endDate,
      costTotal: parseFloat(stayCost) || 0,
      bookingRef: stayRef.trim() || undefined,
      booked: false,
    };
    await updateActiveTrip((t) => ({ ...t, stays: [...t.stays, stay] }));
    setStayName('');
    setStayAddr('');
    setStayCost('');
    setStayRef('');
    showToast('Stay added');
  };

  const handleAddTransport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !trTitle.trim()) return;
    const tr: TripTransport = {
      id: `trn_${Date.now().toString(36)}`,
      mode: trMode,
      title: trTitle.trim(),
      fromPlace: trFrom.trim() || 'Origin',
      toPlace: trTo.trim() || activeTrip.destination,
      dateTime: trDateTime.trim() || undefined,
      cost: parseFloat(trCost) || 0,
      bookingRef: trRef.trim() || undefined,
      booked: false,
    };
    await updateActiveTrip((t) => ({ ...t, transports: [...t.transports, tr] }));
    setTrTitle('');
    setTrFrom('');
    setTrTo('');
    setTrDateTime('');
    setTrCost('');
    setTrRef('');
    showToast('Transport added');
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !checkText.trim()) return;
    const item: TripChecklistItem = {
      id: `chk_${Date.now().toString(36)}`,
      text: checkText.trim(),
      packed: false,
    };
    await updateActiveTrip((t) => ({ ...t, checklist: [...t.checklist, item] }));
    setCheckText('');
  };

  const handleSeedEssentials = async () => {
    if (!activeTrip) return;
    const existing = new Set(activeTrip.checklist.map((c) => c.text.toLowerCase()));
    const toAdd: TripChecklistItem[] = ESSENTIAL_PACKING_ITEMS.filter(
      (txt) => !existing.has(txt.toLowerCase())
    ).map((txt, idx) => ({
      id: `chk_${Date.now().toString(36)}_${idx}`,
      text: txt,
      packed: false,
    }));
    if (toAdd.length === 0) return;
    await updateActiveTrip((t) => ({ ...t, checklist: [...t.checklist, ...toAdd] }));
    showToast(`Added ${toAdd.length} travel essentials`);
  };

  const dayRouteUrl = activeTrip
    ? buildGoogleMapsDayRouteUrl(dayStops, activeTrip.destination)
    : null;

  return (
    <div className="flex flex-col h-full">
      {/* Top Bar: Trip Selector + New Trip */}
      <div className="sticky top-0 z-20 bg-[#0B0D12]/90 backdrop-blur-md border-b border-white/6 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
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
                  : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {t.destination} <span className="text-[10px] opacity-70">({t.numDays}d)</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setCreatingTrip((v) => !v)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition shrink-0"
        >
          <Plus className="w-4 h-4" /> New Trip
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-24 sm:pb-8 max-w-7xl w-full mx-auto space-y-5">
        {/* New Trip Form */}
        {(creatingTrip || !activeTrip) && (
          <form
            onSubmit={handleCreateTrip}
            className="rounded-2xl bg-[#12151E] border border-cyan-500/30 p-5 space-y-4 max-w-2xl mx-auto"
          >
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Compass className="w-5 h-5 text-cyan-400" /> Plan a New Trip
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Set your destination, travel dates (auto-calculates number of days), and budget.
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
                  placeholder="e.g., Munnar, Goa, Kyoto..."
                  value={ntDest}
                  onChange={(e) => setNtDest(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Trip Name (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Year-End Hill Retreat"
                  value={ntTitle}
                  onChange={(e) => setNtTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Start Date</label>
                <input
                  type="date"
                  value={ntStart}
                  onChange={(e) => setNtStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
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
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Travelers</label>
                <input
                  type="number"
                  min={1}
                  value={ntTravelers}
                  onChange={(e) => setNtTravelers(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Target Budget (₹)
                </label>
                <input
                  type="number"
                  value={ntBudget}
                  onChange={(e) => setNtBudget(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              {activeTrip && (
                <button
                  type="button"
                  onClick={() => setCreatingTrip(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
              >
                Create Trip Plan
              </button>
            </div>
          </form>
        )}

        {/* Active Trip Workspace */}
        {activeTrip && !creatingTrip && (
          <>
            {/* Trip Overview Banner */}
            <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-extrabold text-white">{activeTrip.title}</h1>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[10px] font-bold">
                    {activeTrip.destination}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono-num">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    {activeTrip.startDate} → {activeTrip.endDate} ({activeTrip.numDays} Days / {Math.max(0, activeTrip.numDays - 1)} Nights)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-indigo-400" />
                    {activeTrip.travelers} traveler{activeTrip.travelers > 1 ? 's' : ''}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5 text-amber-400" />
                    ₹{tripBudgetTotals.total.toLocaleString()} / ₹{activeTrip.budgetTarget.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={buildGoogleMapsPlaceUrl(activeTrip.destination)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-cyan-300"
                >
                  <MapPin className="w-3.5 h-3.5" /> Explore on Maps <ExternalLink className="w-3 h-3" />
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

            {/* Inner Trip Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'itinerary', label: `Day-by-Day Route (${activeTrip.stops.length})`, icon: <Navigation className="w-3.5 h-3.5" /> },
                  { id: 'stays', label: `Stays & Hotels (${activeTrip.stays.length})`, icon: <Hotel className="w-3.5 h-3.5" /> },
                  { id: 'transport', label: `Transport (${activeTrip.transports.length})`, icon: <Plane className="w-3.5 h-3.5" /> },
                  { id: 'checklist', label: `Packing & Budget`, icon: <CheckSquare className="w-3.5 h-3.5" /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTripTab(t.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                    tripTab === t.id
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {/* ================= TAB 1: DAY-BY-DAY ROUTE & PLACES ================= */}
            {tripTab === 'itinerary' && (
              <div className="space-y-4">
                {/* Day Pills + Open Day Route in Google Maps */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {Array.from({ length: activeTrip.numDays }, (_, i) => i + 1).map((dayNum) => {
                      const count = activeTrip.stops.filter((s) => s.dayNumber === dayNum).length;
                      return (
                        <button
                          key={dayNum}
                          type="button"
                          onClick={() => setSelectedDay(dayNum)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            selectedDay === dayNum
                              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                              : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
                          }`}
                        >
                          Day {dayNum} <span className="text-[10px] opacity-65">({count})</span>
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
                      <Navigation className="w-3.5 h-3.5" /> Open Day {selectedDay} Route in Google Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {/* Day Summary Strip */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                  <span className="px-3 py-1 rounded-xl bg-[#12151E] border border-white/8 text-slate-300">
                    Stops: <strong className="text-white">{dayStops.length}</strong>
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-[#12151E] border border-white/8 text-cyan-300">
                    Route Distance: <strong>{dayTotals.km.toFixed(1)} km</strong>
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-[#12151E] border border-white/8 text-amber-300">
                    Drive Time: <strong>{dayTotals.mins} min</strong>
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-[#12151E] border border-white/8 text-emerald-300">
                    Day Est. Cost: <strong>₹{dayTotals.cost.toLocaleString()}</strong>
                  </span>
                </div>

                {/* Add Place to Selected Day */}
                <form
                  onSubmit={handleAddStop}
                  className="rounded-2xl bg-[#12151E] border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] text-slate-400 block mb-1">Place / Location to Visit *</label>
                    <input
                      type="text"
                      placeholder="e.g., Echo Point, Tea Museum..."
                      value={stPlace}
                      onChange={(e) => setStPlace(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">When to Visit</label>
                    <input
                      type="text"
                      placeholder="09:30 AM / Sunset"
                      value={stTime}
                      onChange={(e) => setStTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Category</label>
                    <select
                      value={stCat}
                      onChange={(e) => setStCat(e.target.value as StopCategory)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    >
                      {(Object.keys(STOP_CAT_META) as StopCategory[]).map((k) => (
                        <option key={k} value={k} className="bg-[#12151E]">
                          {STOP_CAT_META[k].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">Dist (km)</label>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="12"
                      value={stDistKm}
                      onChange={(e) => setStDistKm(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">Drive (m)</label>
                    <input
                      type="number"
                      placeholder="25"
                      value={stTravelMins}
                      onChange={(e) => setStTravelMins(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">Cost ₹</label>
                    <input
                      type="number"
                      placeholder="500"
                      value={stCost}
                      onChange={(e) => setStCost(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={!stPlace.trim()}
                      className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-bold text-slate-950"
                    >
                      + Add Stop
                    </button>
                  </div>
                  <div className="col-span-2 sm:col-span-12 flex gap-2">
                    <input
                      type="text"
                      placeholder="Tips / notes (e.g., Buy tickets online, best lighting at 5 PM...)"
                      value={stNotes}
                      onChange={(e) => setStNotes(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={stDur}
                      onChange={(e) => setStDur(e.target.value)}
                      placeholder="Hrs"
                      title="Duration in hours"
                      className="w-20 px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                </form>

                {/* Route Timeline List */}
                <div className="space-y-2.5">
                  {dayStops.length === 0 ? (
                    <div className="rounded-2xl bg-[#12151E] border border-white/8 py-10 text-center text-xs text-slate-500">
                      No places planned for Day {selectedDay} yet. Add your first stop above!
                    </div>
                  ) : (
                    dayStops.map((stop, idx) => (
                      <div
                        key={stop.id}
                        className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="flex flex-col items-center gap-1 pt-0.5">
                            <span className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-300 font-mono-num text-xs font-bold flex items-center justify-center">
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

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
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
                              {stop.durationHrs && <span>~{stop.durationHrs}h visit</span>}
                              {stop.distanceFromPrevKm && (
                                <span className="text-cyan-300">
                                  {stop.distanceFromPrevKm} km from prev
                                </span>
                              )}
                              {stop.travelMinsFromPrev && <span>{stop.travelMinsFromPrev}m drive</span>}
                              {stop.estimatedCost && (
                                <span className="text-amber-300">₹{stop.estimatedCost.toLocaleString()}</span>
                              )}
                            </div>
                            {stop.notes && <p className="text-xs text-slate-400">{stop.notes}</p>}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={buildGoogleMapsPlaceUrl(`${stop.placeName}, ${activeTrip.destination}`)}
                            target="_blank"
                            rel="noreferrer"
                            title="Open in Google Maps"
                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-cyan-300 inline-flex items-center gap-1"
                          >
                            <MapPin className="w-3 h-3" /> Map
                          </a>
                          <button
                            type="button"
                            onClick={() => handleMoveStop(stop.id, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveStop(stop.id, 1)}
                            disabled={idx === dayStops.length - 1}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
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
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ================= TAB 2: STAYS & HOTELS ================= */}
            {tripTab === 'stays' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddStay}
                  className="rounded-2xl bg-[#12151E] border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] text-slate-400 block mb-1">Hotel / Resort / Airbnb *</label>
                    <input
                      type="text"
                      placeholder="Property name"
                      value={stayName}
                      onChange={(e) => setStayName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] text-slate-400 block mb-1">Address / Area</label>
                    <input
                      type="text"
                      placeholder="Location for Maps"
                      value={stayAddr}
                      onChange={(e) => setStayAddr(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Check-In</label>
                    <input
                      type="date"
                      value={stayIn || activeTrip.startDate}
                      onChange={(e) => setStayIn(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Check-Out</label>
                    <input
                      type="date"
                      value={stayOut || activeTrip.endDate}
                      onChange={(e) => setStayOut(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">Total ₹</label>
                    <input
                      type="number"
                      placeholder="8000"
                      value={stayCost}
                      onChange={(e) => setStayCost(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <button
                      type="submit"
                      disabled={!stayName.trim()}
                      className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-bold text-slate-950"
                    >
                      + Add
                    </button>
                  </div>
                  <div className="col-span-2 sm:col-span-12">
                    <input
                      type="text"
                      placeholder="Booking Reference / Confirmation ID (optional)"
                      value={stayRef}
                      onChange={(e) => setStayRef(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeTrip.stays.map((st) => (
                    <div
                      key={st.id}
                      className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{st.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {st.checkIn} → {st.checkOut}
                          </div>
                        </div>
                        <span className="text-sm font-mono-num font-bold text-emerald-300">
                          ₹{st.costTotal.toLocaleString()}
                        </span>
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
                          <a
                            href={buildGoogleMapsPlaceUrl(st.address || `${st.name}, ${activeTrip.destination}`)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-cyan-300 inline-flex items-center gap-1"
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

            {/* ================= TAB 3: TRANSPORT ================= */}
            {tripTab === 'transport' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddTransport}
                  className="rounded-2xl bg-[#12151E] border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Mode</label>
                    <select
                      value={trMode}
                      onChange={(e) => setTrMode(e.target.value as TripTransport['mode'])}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    >
                      <option value="flight" className="bg-[#12151E]">Flight</option>
                      <option value="train" className="bg-[#12151E]">Train</option>
                      <option value="bus" className="bg-[#12151E]">Bus</option>
                      <option value="car" className="bg-[#12151E]">Self Drive</option>
                      <option value="cab" className="bg-[#12151E]">Cab / Taxi</option>
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <label className="text-[10px] text-slate-400 block mb-1">Title / Carrier *</label>
                    <input
                      type="text"
                      placeholder="e.g., IndiGo 6E-204"
                      value={trTitle}
                      onChange={(e) => setTrTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">From</label>
                    <input
                      type="text"
                      placeholder="Origin"
                      value={trFrom}
                      onChange={(e) => setTrFrom(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">To</label>
                    <input
                      type="text"
                      placeholder={activeTrip.destination}
                      value={trTo}
                      onChange={(e) => setTrTo(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Cost ₹</label>
                    <input
                      type="number"
                      placeholder="4500"
                      value={trCost}
                      onChange={(e) => setTrCost(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <button
                      type="submit"
                      disabled={!trTitle.trim()}
                      className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-bold text-slate-950"
                    >
                      + Add
                    </button>
                  </div>
                  <div className="col-span-1 sm:col-span-6">
                    <input
                      type="text"
                      placeholder="Departure Date & Time (e.g., Dec 20, 06:30 AM)"
                      value={trDateTime}
                      onChange={(e) => setTrDateTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-6">
                    <input
                      type="text"
                      placeholder="PNR / Booking Ref (optional)"
                      value={trRef}
                      onChange={(e) => setTrRef(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                </form>

                <div className="space-y-2">
                  {activeTrip.transports.map((tr) => (
                    <div
                      key={tr.id}
                      className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5 flex flex-wrap items-center justify-between gap-2"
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
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono-num font-bold text-emerald-300">
                          ₹{tr.cost.toLocaleString()}
                        </span>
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

            {/* ================= TAB 4: PACKING & BUDGET ================= */}
            {tripTab === 'checklist' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Packing Checklist ({activeTrip.checklist.filter((c) => c.packed).length}/
                      {activeTrip.checklist.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleSeedEssentials}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-[11px] font-semibold text-indigo-300"
                    >
                      <Sparkles className="w-3 h-3" /> Add Essentials
                    </button>
                  </div>

                  <form onSubmit={handleAddChecklist} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add item to pack..."
                      value={checkText}
                      onChange={(e) => setCheckText(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={!checkText.trim()}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950"
                    >
                      Add
                    </button>
                  </form>

                  <div className="space-y-1.5">
                    {activeTrip.checklist.map((item) => (
                      <div
                        key={item.id}
                        className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveTrip((t) => ({
                              ...t,
                              checklist: t.checklist.map((c) =>
                                c.id === item.id ? { ...c, packed: !c.packed } : c
                              ),
                            }))
                          }
                          className="flex items-center gap-2 text-left flex-1"
                        >
                          {item.packed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <span
                            className={`text-xs ${
                              item.packed ? 'line-through text-slate-500' : 'text-slate-200'
                            }`}
                          >
                            {item.text}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveTrip((t) => ({
                              ...t,
                              checklist: t.checklist.filter((c) => c.id !== item.id),
                            }))
                          }
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Budget Summary Card */}
                <div className="lg:col-span-5 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Trip Budget Summary
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between p-2.5 rounded-xl bg-[#0B0D12]">
                      <span className="text-slate-400">Stays & Hotels</span>
                      <span className="font-mono-num font-bold text-white">
                        ₹{tripBudgetTotals.stays.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-[#0B0D12]">
                      <span className="text-slate-400">Transport & Transit</span>
                      <span className="font-mono-num font-bold text-white">
                        ₹{tripBudgetTotals.transport.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-xl bg-[#0B0D12]">
                      <span className="text-slate-400">Activities & Food Stops</span>
                      <span className="font-mono-num font-bold text-white">
                        ₹{tripBudgetTotals.activities.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                      <span className="font-bold text-emerald-300">Planned Total</span>
                      <span className="font-mono-num font-extrabold text-emerald-300">
                        ₹{tripBudgetTotals.total.toLocaleString()}
                      </span>
                    </div>
                    {activeTrip.budgetTarget > 0 && (
                      <div className="text-[11px] font-mono-num text-slate-400 text-right">
                        {tripBudgetTotals.total <= activeTrip.budgetTarget
                          ? `₹${(activeTrip.budgetTarget - tripBudgetTotals.total).toLocaleString()} under target budget`
                          : `₹${(tripBudgetTotals.total - activeTrip.budgetTarget).toLocaleString()} over target budget`}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
