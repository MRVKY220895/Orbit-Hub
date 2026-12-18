import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import type { MicroAppProps } from '../../../core/types';
import { buildGoogleMapsDayRouteUrl, calcDaysBetween, classifyTripBucket, computeTripSettlements, copyTripSplitsToFinances, daysUntilTrip, ESSENTIAL_PACKING_ITEMS, loadTravelDB, logPlannerExpenseToFinances, removeTripFromCalendar, saveTravelDB, syncTripToCalendar } from '../store';
import type { PlannerEvent, StopCategory, TravelDatabase, TravelTrip, TripChecklistItem, TripSplitExpense, TripStay, TripStop, TripTransport } from '../types';
import { TripTab } from './travelMeta';

export function useTravelApp({ profile, onDataMutated, syncVersion }: MicroAppProps) {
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
    const t = db?.trips.find((x) => x.id === id);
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
    showToast(`Logged ${getCurrencySymbol()}${amount.toLocaleString()} to Finances Ledger (${accountName})`);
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
  return {
    activeTrip,
    budgetSummary,
    checkText,
    creatingTrip,
    dayRouteUrl,
    dayStops,
    dayTotals,
    db,
    handleAddChecklist,
    handleAddSplitExpense,
    handleAddSplitMember,
    handleAddStay,
    handleAddStop,
    handleAddTransport,
    handleAddTravelerName,
    handleCopySplitsToFinances,
    handleCreateTrip,
    handleDeleteTrip,
    handleImportCostsToSplits,
    handleLogToLedger,
    handleMoveStop,
    handleRemoveTravelerName,
    handleSaveEvents,
    handleSeedEssentials,
    handleSyncToCalendar,
    newMemberName,
    ntBudget,
    ntDest,
    ntEnd,
    ntStart,
    ntTitle,
    ntTravelerNames,
    ntTravelers,
    onDataMutated,
    plannerMode,
    profile,
    quickTravelerName,
    selectedDay,
    selectedTripId,
    setCheckText,
    setCreatingTrip,
    setNewMemberName,
    setNtBudget,
    setNtDest,
    setNtEnd,
    setNtStart,
    setNtTitle,
    setNtTravelerNames,
    setNtTravelers,
    setPlannerMode,
    setQuickTravelerName,
    setSelectedDay,
    setSelectedTripId,
    setSpAmount,
    setSpPaidBy,
    setSpTitle,
    setStActual,
    setStCat,
    setStCost,
    setStDistKm,
    setStFrom,
    setStMapLink,
    setStNotes,
    setStPlace,
    setStTime,
    setStTravelMins,
    setStayActual,
    setStayAddr,
    setStayCost,
    setStayIn,
    setStayName,
    setStayOut,
    setStayRef,
    setTrActual,
    setTrCost,
    setTrDateTime,
    setTrFrom,
    setTrMode,
    setTrRef,
    setTrTitle,
    setTrTo,
    setTripTab,
    showToast,
    spAmount,
    spPaidBy,
    spTitle,
    splitCalc,
    splitMembers,
    stActual,
    stCat,
    stCost,
    stDistKm,
    stFrom,
    stMapLink,
    stNotes,
    stPlace,
    stTime,
    stTravelMins,
    stayActual,
    stayAddr,
    stayCost,
    stayIn,
    stayName,
    stayOut,
    stayRef,
    suggestedFrom,
    toast,
    trActual,
    trCost,
    trDateTime,
    trFrom,
    trMode,
    trRef,
    trTitle,
    trTo,
    tripBuckets,
    tripTab,
    updateActiveTrip,
  };
}

export type TravelAppController = ReturnType<typeof useTravelApp>;
