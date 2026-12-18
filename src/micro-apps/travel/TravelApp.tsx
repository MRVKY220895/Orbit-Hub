import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { orbitConfirm } from '../../shell/ConfirmDialog';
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
  FileSpreadsheet,
  FileText,
  Split,
  ArrowRight,
  Send,
  LayoutGrid,
  Bell,
  ChevronLeft,
  PartyPopper,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import type { MicroAppProps } from '../../core/types';
import {
  buildGoogleMapsDayRouteUrl,
  buildGoogleMapsLegUrl,
  buildGoogleMapsPlaceUrl,
  calcDaysBetween,
  classifyTripBucket,
  computeTripSettlements,
  copyTripSplitsToFinances,
  daysUntilTrip,
  ESSENTIAL_PACKING_ITEMS,
  loadTravelDB,
  logPlannerExpenseToFinances,
  removeEventFromCalendar,
  removeTripFromCalendar,
  saveTravelDB,
  syncEventToCalendar,
  syncTripToCalendar,
} from './store';
import { exportTripToExcel, exportTripToPDF } from './exportTrip';
import { EventPlannerPanel } from './components/EventPlannerPanel';
import { TripMapAndVisitedPanel } from './components/TripMapAndVisitedPanel';
import type {
  PlannerEvent,
  StopCategory,
  TravelDatabase,
  TravelTrip,
  TripChecklistItem,
  TripSplitExpense,
  TripStay,
  TripStop,
  TripTransport,
} from './types';

type TripTab = 'itinerary' | 'stays' | 'transport' | 'budget' | 'splits' | 'checklist';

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

  const [plannerMode, setPlannerMode] = useState<'trips' | 'events'>('trips');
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
  const [ntTravelerNames, setNtTravelerNames] = useState('Me');
  const [ntBudget, setNtBudget] = useState('25000');
  const [quickTravelerName, setQuickTravelerName] = useState('');

  // New Stop form (with From -> To & Map Link & Est/Actual)
  const [stFrom, setStFrom] = useState('');
  const [stPlace, setStPlace] = useState('');
  const [stMapLink, setStMapLink] = useState('');
  const [stTime, setStTime] = useState('09:30');
  const [stCat, setStCat] = useState<StopCategory>('sightseeing');
  const [stDistKm, setStDistKm] = useState('');
  const [stTravelMins, setStTravelMins] = useState('');
  const [stCost, setStCost] = useState('');
  const [stActual, setStActual] = useState('');
  const [stNotes, setStNotes] = useState('');

  // New Stay form
  const [stayName, setStayName] = useState('');
  const [stayAddr, setStayAddr] = useState('');
  const [stayIn, setStayIn] = useState('');
  const [stayOut, setStayOut] = useState('');
  const [stayCost, setStayCost] = useState('');
  const [stayActual, setStayActual] = useState('');
  const [stayRef, setStayRef] = useState('');

  // New Transport form
  const [trMode, setTrMode] = useState<TripTransport['mode']>('flight');
  const [trTitle, setTrTitle] = useState('');
  const [trFrom, setTrFrom] = useState('');
  const [trTo, setTrTo] = useState('');
  const [trDateTime, setTrDateTime] = useState('');
  const [trCost, setTrCost] = useState('');
  const [trActual, setTrActual] = useState('');
  const [trRef, setTrRef] = useState('');

  // Splits form
  const [newMemberName, setNewMemberName] = useState('');
  const [spTitle, setSpTitle] = useState('');
  const [spAmount, setSpAmount] = useState('');
  const [spPaidBy, setSpPaidBy] = useState('Me');
  const [spNotes, setSpNotes] = useState('');

  // Checklist input
  const [checkText, setCheckText] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    let active = true;
    loadTravelDB(profile.id).then((loaded) => {
      if (!active) return;
      dbRef.current = loaded;
      setDb(loaded);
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
    if (!db || !selectedTripId) return null;
    return db.trips.find((t) => t.id === selectedTripId) || null;
  }, [db, selectedTripId]);

  const tripBuckets = useMemo(() => {
    const active: TravelTrip[] = [];
    const planned: TravelTrip[] = [];
    const inactive: TravelTrip[] = [];
    if (!db) return { active, planned, inactive, totalBudget: 0, totalActual: 0, nextCountdown: null as number | null };
    let totalBudget = 0;
    let totalActual = 0;
    for (const t of db.trips) {
      const b = classifyTripBucket(t);
      if (b === 'active') active.push(t);
      else if (b === 'planned') planned.push(t);
      else inactive.push(t);
      totalBudget += t.budgetTarget || 0;
      const act =
        t.stays.reduce((a, x) => a + (x.actualCost ?? 0), 0) +
        t.transports.reduce((a, x) => a + (x.actualCost ?? 0), 0) +
        t.stops.reduce((a, x) => a + (x.actualCost ?? 0), 0);
      totalActual += act;
    }
    planned.sort((a, b) => a.startDate.localeCompare(b.startDate));
    const nextCountdown = planned.length > 0 ? daysUntilTrip(planned[0].startDate) : null;
    return { active, planned, inactive, totalBudget, totalActual, nextCountdown };
  }, [db]);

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

  // Suggest default "From" location = last stop on this day OR first stay
  const suggestedFrom = useMemo(() => {
    if (dayStops.length > 0) return dayStops[dayStops.length - 1].placeName;
    if (activeTrip?.stays[0]?.name) return activeTrip.stays[0].name;
    return '';
  }, [dayStops, activeTrip]);

  const dayTotals = useMemo(() => {
    let km = 0;
    let mins = 0;
    let est = 0;
    let act = 0;
    for (const s of dayStops) {
      km += s.distanceFromPrevKm || 0;
      mins += s.travelMinsFromPrev || 0;
      est += s.estimatedCost || 0;
      act += s.actualCost ?? 0;
    }
    return { km, mins, est, act };
  }, [dayStops]);

  const budgetSummary = useMemo(() => {
    if (!activeTrip) {
      return {
        estStays: 0,
        actStays: 0,
        estTr: 0,
        actTr: 0,
        estStops: 0,
        actStops: 0,
        totalEst: 0,
        totalAct: 0,
      };
    }
    const estStays = activeTrip.stays.reduce((a, b) => a + (b.costTotal || 0), 0);
    const actStays = activeTrip.stays.reduce((a, b) => a + (b.actualCost ?? 0), 0);
    const estTr = activeTrip.transports.reduce((a, b) => a + (b.cost || 0), 0);
    const actTr = activeTrip.transports.reduce((a, b) => a + (b.actualCost ?? 0), 0);
    const estStops = activeTrip.stops.reduce((a, b) => a + (b.estimatedCost || 0), 0);
    const actStops = activeTrip.stops.reduce((a, b) => a + (b.actualCost ?? 0), 0);
    return {
      estStays,
      actStays,
      estTr,
      actTr,
      estStops,
      actStops,
      totalEst: estStays + estTr + estStops,
      totalAct: actStays + actTr + actStops,
    };
  }, [activeTrip]);

  const splitMembers = useMemo(() => {
    if (!activeTrip) return ['Me'];
    return activeTrip.splitMembers && activeTrip.splitMembers.length > 0
      ? activeTrip.splitMembers
      : ['Me'];
  }, [activeTrip]);

  const splitCalc = useMemo(() => {
    return computeTripSettlements(splitMembers, activeTrip?.splitExpenses || []);
  }, [splitMembers, activeTrip]);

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
    const parsedNames = ntTravelerNames
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const names = parsedNames.length > 0 ? parsedNames : ['Me'];
    const now = new Date().toISOString();
    const trip: TravelTrip = {
      id: `trp_${Date.now().toString(36)}`,
      title: ntTitle.trim() || `${ntDest.trim()} Trip`,
      destination: ntDest.trim(),
      startDate: ntStart,
      endDate: ntEnd,
      numDays,
      travelers: Math.max(names.length, ntTravelers),
      travelerNames: names,
      budgetTarget: parseFloat(ntBudget) || 0,
      status: 'planning',
      stops: [],
      stays: [],
      transports: [],
      checklist: [],
      splitMembers: names,
      splitExpenses: [],
      createdAt: now,
      updatedAt: now,
    };
    await persistPatch((curr) => ({ ...curr, trips: [trip, ...curr.trips] }));
    await syncTripToCalendar(profile.id, trip).catch(() => {});
    onDataMutated();
    setSelectedTripId(trip.id);
    setSelectedDay(1);
    setCreatingTrip(false);
    setNtTitle('');
    setNtDest('');
    setNtTravelerNames('Me');
    showToast(`Created ${trip.title} & synced to Calendar & Reminders`);
  };

  const handleAddTravelerName = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = quickTravelerName.trim();
    if (!activeTrip || !name) return;
    const currNames =
      activeTrip.travelerNames && activeTrip.travelerNames.length > 0
        ? activeTrip.travelerNames
        : splitMembers;
    if (currNames.some((n) => n.toLowerCase() === name.toLowerCase())) return;
    const nextNames = [...currNames, name];
    await updateActiveTrip((t) => ({
      ...t,
      travelerNames: nextNames,
      travelers: Math.max(t.travelers, nextNames.length),
      splitMembers: nextNames,
    }));
    setQuickTravelerName('');
    showToast(`Added traveler ${name}`);
  };

  const handleRemoveTravelerName = async (name: string) => {
    if (!activeTrip) return;
    const currNames = activeTrip.travelerNames || splitMembers;
    const nextNames = currNames.filter((n) => n !== name);
    await updateActiveTrip((t) => ({
      ...t,
      travelerNames: nextNames.length > 0 ? nextNames : ['Me'],
      travelers: Math.max(1, nextNames.length),
      splitMembers: nextNames.length > 0 ? nextNames : ['Me'],
    }));
  };

  const handleSyncToCalendar = async (trip: TravelTrip) => {
    await syncTripToCalendar(profile.id, trip);
    onDataMutated();
    showToast(`Synced "${trip.title}" to Life Desk → Calendar & Reminders`);
  };

  const handleDeleteTrip = async (id: string) => {
    const t = db.trips.find((x) => x.id === id);
    if (
      !(await orbitConfirm({
        title: 'Delete Trip',
        message: `Delete trip "${t?.title || 'this trip'}" and remove its reminders from Calendar?`,
      }))
    ) {
      return;
    }
    await persistPatch((curr) => ({ ...curr, trips: curr.trips.filter((t) => t.id !== id) }));
    await removeTripFromCalendar(profile.id, id).catch(() => {});
    onDataMutated();
    setSelectedTripId('');
    showToast('Trip deleted & removed from Calendar');
  };

  const handleLogToLedger = async (title: string, amount: number, date?: string) => {
    if (!amount || amount <= 0) {
      showToast('Enter an Estimated or Actual amount first');
      return;
    }
    const { accountName } = await logPlannerExpenseToFinances(profile.id, {
      title,
      amount,
      category: 'Travel',
      date,
      notes: activeTrip ? `Trip: ${activeTrip.title}` : undefined,
    });
    onDataMutated();
    showToast(`Logged ₹${amount.toLocaleString()} to Finances Ledger (${accountName})`);
  };

  const handleSaveEvents = async (events: PlannerEvent[]) => {
    await persistPatch((curr) => ({ ...curr, events }));
  };

  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !stPlace.trim()) return;
    const stop: TripStop = {
      id: `stp_${Date.now().toString(36)}`,
      dayNumber: selectedDay,
      fromPlace: stFrom.trim() || suggestedFrom || undefined,
      placeName: stPlace.trim(),
      mapLink: stMapLink.trim() || undefined,
      visitTime: stTime.trim() || undefined,
      category: stCat,
      distanceFromPrevKm: parseFloat(stDistKm) || undefined,
      travelMinsFromPrev: parseInt(stTravelMins, 10) || undefined,
      estimatedCost: parseFloat(stCost) || undefined,
      actualCost: stActual ? parseFloat(stActual) || 0 : undefined,
      notes: stNotes.trim() || undefined,
      visited: false,
    };
    await updateActiveTrip((t) => ({ ...t, stops: [...t.stops, stop] }));
    setStFrom(stop.placeName);
    setStPlace('');
    setStMapLink('');
    setStDistKm('');
    setStTravelMins('');
    setStCost('');
    setStActual('');
    setStNotes('');
    showToast(`Added leg to Day ${selectedDay}`);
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
      actualCost: stayActual ? parseFloat(stayActual) || 0 : undefined,
      bookingRef: stayRef.trim() || undefined,
      booked: false,
    };
    await updateActiveTrip((t) => ({ ...t, stays: [...t.stays, stay] }));
    setStayName('');
    setStayAddr('');
    setStayCost('');
    setStayActual('');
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
      actualCost: trActual ? parseFloat(trActual) || 0 : undefined,
      bookingRef: trRef.trim() || undefined,
      booked: false,
    };
    await updateActiveTrip((t) => ({ ...t, transports: [...t.transports, tr] }));
    setTrTitle('');
    setTrFrom('');
    setTrTo('');
    setTrDateTime('');
    setTrCost('');
    setTrActual('');
    setTrRef('');
    showToast('Transport added');
  };

  // ===== SPLITS HANDLERS =====
  const handleAddSplitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newMemberName.trim();
    if (!activeTrip || !name) return;
    if (splitMembers.some((m) => m.toLowerCase() === name.toLowerCase())) return;
    await updateActiveTrip((t) => ({
      ...t,
      splitMembers: [...splitMembers, name],
    }));
    setNewMemberName('');
    showToast(`Added ${name} to trip splits`);
  };

  const handleAddSplitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(spAmount);
    if (!activeTrip || !spTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    const perHead = Math.round((amt / splitMembers.length) * 100) / 100;
    const shares: Record<string, number> = {};
    for (const m of splitMembers) shares[m] = perHead;
    const exp: TripSplitExpense = {
      id: `tsp_${Date.now().toString(36)}`,
      title: spTitle.trim(),
      amount: amt,
      paidBy: spPaidBy || splitMembers[0],
      date: new Date().toISOString().slice(0, 10),
      shares,
      notes: spNotes.trim() || undefined,
    };
    await updateActiveTrip((t) => ({
      ...t,
      splitMembers,
      splitExpenses: [exp, ...(t.splitExpenses || [])],
    }));
    setSpTitle('');
    setSpAmount('');
    setSpNotes('');
    showToast('Trip split expense added');
  };

  const handleImportCostsToSplits = async () => {
    if (!activeTrip) return;
    const existingTitles = new Set((activeTrip.splitExpenses || []).map((e) => e.title.toLowerCase()));
    const toAdd: TripSplitExpense[] = [];
    const perHead = (amt: number) => {
      const share = Math.round((amt / splitMembers.length) * 100) / 100;
      const obj: Record<string, number> = {};
      for (const m of splitMembers) obj[m] = share;
      return obj;
    };

    for (const st of activeTrip.stays) {
      const amt = st.actualCost && st.actualCost > 0 ? st.actualCost : st.costTotal;
      if (amt > 0 && !existingTitles.has(`stay: ${st.name}`.toLowerCase())) {
        toAdd.push({
          id: `tsp_st_${st.id}`,
          title: `Stay: ${st.name}`,
          amount: amt,
          paidBy: splitMembers[0],
          date: st.checkIn || activeTrip.startDate,
          shares: perHead(amt),
        });
      }
    }
    for (const tr of activeTrip.transports) {
      const amt = tr.actualCost && tr.actualCost > 0 ? tr.actualCost : tr.cost;
      if (amt > 0 && !existingTitles.has(`transport: ${tr.title}`.toLowerCase())) {
        toAdd.push({
          id: `tsp_tr_${tr.id}`,
          title: `Transport: ${tr.title}`,
          amount: amt,
          paidBy: splitMembers[0],
          date: activeTrip.startDate,
          shares: perHead(amt),
        });
      }
    }
    if (toAdd.length === 0) {
      showToast('All stays & transport are already in Splits');
      return;
    }
    await updateActiveTrip((t) => ({
      ...t,
      splitMembers,
      splitExpenses: [...toAdd, ...(t.splitExpenses || [])],
    }));
    showToast(`Imported ${toAdd.length} trip costs into Splits`);
  };

  const handleCopySplitsToFinances = async () => {
    if (!activeTrip) return;
    const groupId = await copyTripSplitsToFinances(profile.id, activeTrip);
    await updateActiveTrip((t) => ({ ...t, syncedFinanceSplitGroupId: groupId }));
    onDataMutated();
    showToast('Copied to Finances → Splits! Open Finances to settle or share UPI links.');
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
      {/* Top Bar: Planner Mode Switcher (Trips | Events) + Trip Pills + New Trip */}
      <div className="sticky top-0 z-20 bg-[#0B0D12]/90 backdrop-blur-md border-b border-white/6 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {/* Mode Switcher */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#12151E] border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPlannerMode('trips');
                setSelectedTripId('');
                setCreatingTrip(false);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition ${
                plannerMode === 'trips'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" /> Trips ({db.trips.length})
            </button>
            <button
              type="button"
              onClick={() => setPlannerMode('events')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition ${
                plannerMode === 'events'
                  ? 'bg-purple-500/20 text-purple-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <PartyPopper className="w-3.5 h-3.5" /> Events ({(db.events || []).length})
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
                  !selectedTripId && !creatingTrip
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Dashboard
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
                      : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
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
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition shrink-0"
          >
            <Plus className="w-4 h-4" /> New Trip
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-24 sm:pb-8 max-w-7xl w-full mx-auto space-y-5">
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
        {/* ================= TRAVEL DASHBOARD LANDING PAGE ================= */}
        {!activeTrip && !creatingTrip && (
          <div className="space-y-5">
            {/* Travel KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#12151E] border border-emerald-500/25 p-4">
                <div className="text-[10px] uppercase font-bold text-slate-400">Active Trips</div>
                <div className="text-2xl font-mono-num font-extrabold text-emerald-300 mt-1">
                  {tripBuckets.active.length}
                </div>
                <div className="text-[10px] text-slate-500">Currently underway</div>
              </div>
              <div className="rounded-2xl bg-[#12151E] border border-cyan-500/25 p-4">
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
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
                <div className="text-[10px] uppercase font-bold text-slate-400">Inactive / Completed</div>
                <div className="text-2xl font-mono-num font-extrabold text-slate-300 mt-1">
                  {tripBuckets.inactive.length}
                </div>
                <div className="text-[10px] text-slate-500">Past & archived trips</div>
              </div>
              <div className="rounded-2xl bg-[#12151E] border border-amber-500/25 p-4">
                <div className="text-[10px] uppercase font-bold text-slate-400">Total Travel Budget</div>
                <div className="text-xl font-mono-num font-extrabold text-amber-300 mt-1">
                  ₹{tripBuckets.totalActual.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num">
                  Actual / ₹{tripBuckets.totalBudget.toLocaleString()} target
                </div>
              </div>
            </div>

            {/* Trip Budget vs Actuals Graph */}
            {db.trips.length > 0 && (
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Trip Budget vs Estimated vs Actual Spend (₹)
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
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-10 text-center space-y-3">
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
                    <div className="rounded-2xl bg-[#12151E] border border-white/6 px-4 py-4 text-xs text-slate-500">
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
                            className={`rounded-2xl bg-[#12151E] border ${sec.accent.split(' ')[1]} p-4 space-y-2.5 cursor-pointer hover:border-emerald-400/60 transition`}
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
                                Budget ₹{t.budgetTarget.toLocaleString()}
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

        {/* New Trip Form */}
        {creatingTrip && (
          <form
            onSubmit={handleCreateTrip}
            className="rounded-2xl bg-[#12151E] border border-cyan-500/30 p-5 space-y-4 max-w-2xl mx-auto"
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
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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
              <div className="sm:col-span-2">
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Traveler Names (comma-separated — auto-fills Trip Splits)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Me, Alex, Sam, Priya"
                  value={ntTravelerNames}
                  onChange={(e) => setNtTravelerNames(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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

        {/* Active Trip Workspace */}
        {activeTrip && !creatingTrip && (
          <>
            {/* Trip Overview Banner + Traveler Names + Export Excel / PDF + Calendar Sync */}
            <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 space-y-3">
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
                      className="px-2 py-0.5 rounded-lg bg-[#0B0D12] border border-white/10 text-[11px] font-semibold text-slate-200"
                    >
                      <option value="active" className="bg-[#12151E]">Active</option>
                      <option value="planning" className="bg-[#12151E]">Planned</option>
                      <option value="booked" className="bg-[#12151E]">Booked</option>
                      <option value="completed" className="bg-[#12151E]">Completed</option>
                      <option value="inactive" className="bg-[#12151E]">Inactive</option>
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
                      Est ₹{budgetSummary.totalEst.toLocaleString()} · Actual ₹
                      {budgetSummary.totalAct.toLocaleString()} / Target ₹
                      {activeTrip.budgetTarget.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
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
                    className="px-2.5 py-1 rounded-lg bg-[#0B0D12] border border-white/10 text-[11px] text-white w-36"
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
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
                      : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {/* ================= TAB 1: DAY-BY-DAY ROUTE & FROM->TO MAPS ================= */}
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
                      return (
                        <button
                          key={dayNum}
                          type="button"
                          onClick={() => setSelectedDay(dayNum)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            selectedDay === dayNum
                              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
                              : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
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
                    Est: <strong>₹{dayTotals.est.toLocaleString()}</strong> · Actual:{' '}
                    <strong>₹{dayTotals.act.toLocaleString()}</strong>
                  </span>
                </div>

                {/* Add Leg / Stop Form */}
                <form
                  onSubmit={handleAddStop}
                  className="rounded-2xl bg-[#12151E] border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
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
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">When</label>
                    <input
                      type="text"
                      placeholder="09:30 AM / Sunset"
                      value={stTime}
                      onChange={(e) => setStTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Category</label>
                    <select
                      value={stCat}
                      onChange={(e) => setStCat(e.target.value as StopCategory)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    >
                      {(Object.keys(STOP_CAT_META) as StopCategory[]).map((k) => (
                        <option key={k} value={k} className="bg-[#12151E]">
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
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Drive m</label>
                    <input
                      type="number"
                      placeholder="25"
                      value={stTravelMins}
                      onChange={(e) => setStTravelMins(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Est. Cost ₹</label>
                    <input
                      type="number"
                      placeholder="500"
                      value={stCost}
                      onChange={(e) => setStCost(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Actual ₹</label>
                    <input
                      type="number"
                      placeholder="Optional"
                      value={stActual}
                      onChange={(e) => setStActual(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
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
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="text-[10px] font-semibold text-slate-400 block mb-1">Tips / Notes</label>
                    <input
                      type="text"
                      placeholder="Best at sunset, parking info..."
                      value={stNotes}
                      onChange={(e) => setStNotes(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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
                    <div className="rounded-2xl bg-[#12151E] border border-white/8 py-10 text-center text-xs text-slate-400">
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

                      return (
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
                                  Est ₹{(stop.estimatedCost || 0).toLocaleString()}
                                </span>
                                <label className="inline-flex items-center gap-1 text-amber-300">
                                  Actual ₹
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
                                    className="w-16 px-1.5 py-0.5 rounded bg-[#0B0D12] border border-white/10 text-[11px] text-white"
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
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ================= TAB 2: STAYS ================= */}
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
                    <label className="text-[10px] text-slate-400 block mb-1">Est ₹</label>
                    <input
                      type="number"
                      placeholder="8000"
                      value={stayCost}
                      onChange={(e) => setStayCost(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">Actual ₹</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={stayActual}
                      onChange={(e) => setStayActual(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-10">
                    <input
                      type="text"
                      placeholder="Booking Reference / Confirmation ID (optional)"
                      value={stayRef}
                      onChange={(e) => setStayRef(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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
                      className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{st.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {st.checkIn} → {st.checkOut}
                          </div>
                        </div>
                        <div className="text-right font-mono-num">
                          <div className="text-xs text-slate-400">Est ₹{st.costTotal.toLocaleString()}</div>
                          <label className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                            Act ₹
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
                              className="w-20 px-1.5 py-0.5 rounded bg-[#0B0D12] border border-white/10 text-xs text-white"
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
                    <label className="text-[10px] text-slate-400 block mb-1">Carrier / Title *</label>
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
                  <div className="col-span-1 sm:col-span-1">
                    <label className="text-[10px] text-slate-400 block mb-1">Est ₹</label>
                    <input
                      type="number"
                      placeholder="4500"
                      value={trCost}
                      onChange={(e) => setTrCost(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] text-slate-400 block mb-1">Actual ₹</label>
                    <input
                      type="number"
                      placeholder="Optional"
                      value={trActual}
                      onChange={(e) => setTrActual(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Departure Date & Time (e.g., Dec 20, 06:30 AM)"
                      value={trDateTime}
                      onChange={(e) => setTrDateTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-5">
                    <input
                      type="text"
                      placeholder="PNR / Booking Ref (optional)"
                      value={trRef}
                      onChange={(e) => setTrRef(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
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
                      <div className="flex items-center gap-3 font-mono-num text-xs">
                        <span className="text-slate-400">Est ₹{tr.cost.toLocaleString()}</span>
                        <label className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                          Act ₹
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
                            className="w-20 px-1.5 py-0.5 rounded bg-[#0B0D12] border border-white/10 text-xs text-white"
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

            {/* ================= TAB 4: BUDGET VS ACTUALS ================= */}
            {tripTab === 'budget' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Target Budget</div>
                    <div className="text-lg font-mono-num font-extrabold text-white mt-1">
                      ₹{activeTrip.budgetTarget.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Planned Estimate</div>
                    <div className="text-lg font-mono-num font-extrabold text-indigo-300 mt-1">
                      ₹{budgetSummary.totalEst.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Actual Spent</div>
                    <div className="text-lg font-mono-num font-extrabold text-emerald-300 mt-1">
                      ₹{budgetSummary.totalAct.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">
                      Per Person ({activeTrip.travelers})
                    </div>
                    <div className="text-lg font-mono-num font-extrabold text-amber-300 mt-1">
                      ₹
                      {Math.round(
                        (budgetSummary.totalAct > 0 ? budgetSummary.totalAct : budgetSummary.totalEst) /
                          Math.max(1, activeTrip.travelers)
                      ).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#12151E] border border-white/8 overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/8 text-[10px] uppercase text-slate-400">
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Estimated ₹</th>
                        <th className="py-3 px-4 text-right">Actual Spent ₹</th>
                        <th className="py-3 px-4 text-right">Variance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6 font-mono-num">
                      {[
                        { label: 'Stays & Hotels', est: budgetSummary.estStays, act: budgetSummary.actStays },
                        { label: 'Transport & Transit', est: budgetSummary.estTr, act: budgetSummary.actTr },
                        { label: 'Activities & Food Stops', est: budgetSummary.estStops, act: budgetSummary.actStops },
                      ].map((row) => {
                        const diff = row.est - row.act;
                        return (
                          <tr key={row.label}>
                            <td className="py-3 px-4 font-sans font-semibold text-white">{row.label}</td>
                            <td className="py-3 px-4 text-right text-slate-300">₹{row.est.toLocaleString()}</td>
                            <td className="py-3 px-4 text-right text-white font-bold">₹{row.act.toLocaleString()}</td>
                            <td
                              className={`py-3 px-4 text-right font-bold ${
                                diff >= 0 ? 'text-emerald-300' : 'text-rose-400'
                              }`}
                            >
                              {diff >= 0 ? `+₹${diff.toLocaleString()} saved` : `-₹${Math.abs(diff).toLocaleString()} over`}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-white/[0.03] font-extrabold">
                        <td className="py-3.5 px-4 font-sans text-white">TOTAL</td>
                        <td className="py-3.5 px-4 text-right text-indigo-300">
                          ₹{budgetSummary.totalEst.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right text-emerald-300">
                          ₹{budgetSummary.totalAct.toLocaleString()}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right ${
                            budgetSummary.totalEst - budgetSummary.totalAct >= 0
                              ? 'text-emerald-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {budgetSummary.totalEst - budgetSummary.totalAct >= 0
                            ? `₹${(budgetSummary.totalEst - budgetSummary.totalAct).toLocaleString()} under est`
                            : `₹${Math.abs(budgetSummary.totalEst - budgetSummary.totalAct).toLocaleString()} over est`}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ================= TAB 5: TRIP SPLITS + COPY TO FINANCES ================= */}
            {tripTab === 'splits' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-4">
                  {/* Members & Actions */}
                  <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        Trip Group Members ({splitMembers.length})
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={handleImportCostsToSplits}
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-indigo-300"
                        >
                          Import Stays & Transport
                        </button>
                        <button
                          type="button"
                          onClick={handleCopySplitsToFinances}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-bold text-slate-950"
                        >
                          <Send className="w-3 h-3" />
                          {activeTrip.syncedFinanceSplitGroupId
                            ? 'Update in Finances Splits'
                            : 'Copy to Finances Splits'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {splitMembers.map((m) => (
                        <span
                          key={m}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 text-xs font-semibold"
                        >
                          {m}
                          {m !== 'Me' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveTrip((t) => ({
                                  ...t,
                                  splitMembers: splitMembers.filter((x) => x !== m),
                                }))
                              }
                              className="hover:text-rose-400"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>

                    <form onSubmit={handleAddSplitMember} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Add friend / traveler name..."
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={!newMemberName.trim()}
                        className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-semibold text-white"
                      >
                        + Add Person
                      </button>
                    </form>
                  </div>

                  {/* Add Split Expense */}
                  <form
                    onSubmit={handleAddSplitExpense}
                    className="rounded-2xl bg-[#12151E] border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                  >
                    <div className="col-span-2 sm:col-span-4">
                      <label className="text-[10px] text-slate-400 block mb-1">Expense Title *</label>
                      <input
                        type="text"
                        placeholder="e.g., Dinner, Scooter Rent..."
                        value={spTitle}
                        onChange={(e) => setSpTitle(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-3">
                      <label className="text-[10px] text-slate-400 block mb-1">Amount ₹ *</label>
                      <input
                        type="number"
                        placeholder="2400"
                        value={spAmount}
                        onChange={(e) => setSpAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-3">
                      <label className="text-[10px] text-slate-400 block mb-1">Paid By</label>
                      <select
                        value={spPaidBy}
                        onChange={(e) => setSpPaidBy(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                      >
                        {splitMembers.map((m) => (
                          <option key={m} value={m} className="bg-[#12151E]">
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2 sm:col-span-2">
                      <button
                        type="submit"
                        disabled={!spTitle.trim() || !spAmount}
                        className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950"
                      >
                        + Split
                      </button>
                    </div>
                  </form>

                  {/* Split Expenses List */}
                  <div className="rounded-2xl bg-[#12151E] border border-white/8 divide-y divide-white/6 overflow-hidden">
                    {(activeTrip.splitExpenses || []).length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        No split expenses yet. Add one above or click "Import Stays & Transport".
                      </p>
                    ) : (
                      (activeTrip.splitExpenses || []).map((exp) => (
                        <div key={exp.id} className="px-4 py-3 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white">{exp.title}</div>
                            <div className="text-[10px] text-slate-400">
                              Paid by <strong>{exp.paidBy}</strong> · Split equally across{' '}
                              {Object.keys(exp.shares).length} people
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono-num font-bold text-emerald-300">
                              ₹{exp.amount.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveTrip((t) => ({
                                  ...t,
                                  splitExpenses: (t.splitExpenses || []).filter((x) => x.id !== exp.id),
                                }))
                              }
                              className="p-1 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Right: Settlements Summary */}
                <div className="lg:col-span-5 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Who Owes Whom
                    </h3>
                    <span className="text-xs font-mono-num font-bold text-emerald-300">
                      Total: ₹{splitCalc.totalSpent.toLocaleString()}
                    </span>
                  </div>

                  {splitCalc.settlements.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4">Everyone is settled up!</p>
                  ) : (
                    <div className="space-y-2">
                      {splitCalc.settlements.map((s, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#0B0D12] border border-white/8 flex items-center justify-between text-xs"
                        >
                          <span className="text-white">
                            <strong>{s.from}</strong> → <strong>{s.to}</strong>
                          </span>
                          <span className="font-mono-num font-extrabold text-amber-300">
                            ₹{s.amount.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400 pt-2 border-t border-white/8">
                    Click <strong>Copy to Finances Splits</strong> anytime to push this trip group directly into
                    your Finances → Splits tab for UPI payment links & ledger sync.
                  </p>
                </div>
              </div>
            )}

            {/* ================= TAB 6: PACKING CHECKLIST ================= */}
            {tripTab === 'checklist' && (
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3 max-w-3xl">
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
            )}
          </>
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
