import React, { useMemo, useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import {
  PartyPopper,
  Plus,
  Trash2,
  MapPin,
  Users,
  Wallet,
  CheckCircle2,
  Circle,
  Share2,
  Copy,
  Check,
  ChevronLeft,
  Calendar,
  ExternalLink,
  Bell,
} from 'lucide-react';
import { buildGoogleMapsPlaceUrl, daysUntilTrip } from '../store';
import type { EventChecklistItem, EventGuest, EventKind, EventVendor, PlannerEvent } from '../types';

interface EventPlannerPanelProps {
  events: PlannerEvent[];
  onSaveEvents: (next: PlannerEvent[]) => void;
  onSyncEventCalendar: (ev: PlannerEvent) => void;
  onRemoveEventCalendar: (eventId: string) => void;
}

const KIND_META: Record<EventKind, { label: string; cls: string }> = {
  birthday: { label: 'Birthday', cls: 'bg-pink-500/15 text-pink-300' },
  wedding: { label: 'Wedding / Reception', cls: 'bg-amber-500/15 text-amber-300' },
  party: { label: 'Party / Get-Together', cls: 'bg-purple-500/15 text-purple-300' },
  family: { label: 'Family Function', cls: 'bg-emerald-500/15 text-emerald-300' },
  corporate: { label: 'Work / Offsite', cls: 'bg-indigo-500/15 text-indigo-300' },
  other: { label: 'Other Event', cls: 'bg-cyan-500/15 text-cyan-300' },
};

export const EventPlannerPanel: React.FC<EventPlannerPanelProps> = ({
  events,
  onSaveEvents,
  onSyncEventCalendar,
  onRemoveEventCalendar,
}) => {
  const [selectedId, setSelectedId] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [innerTab, setInnerTab] = useState<'guests' | 'vendors' | 'timeline'>('guests');
  const [copied, setCopied] = useState(false);

  // Create Event form
  const [evTitle, setEvTitle] = useState('');
  const [evKind, setEvKind] = useState<EventKind>('birthday');
  const [evDate, setEvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState('18:30');
  const [evVenue, setEvVenue] = useState('');
  const [evBudget, setEvBudget] = useState('25000');

  // Guest form
  const [gName, setGName] = useState('');
  const [gPhone, setGPhone] = useState('');
  const [gSize, setGSize] = useState(1);

  // Vendor form
  const [vRole, setVRole] = useState('Catering');
  const [vName, setVName] = useState('');
  const [vContact, setVContact] = useState('');
  const [vEst, setVEst] = useState('');
  const [vAct, setVAct] = useState('');

  // Checklist form
  const [cTime, setCTime] = useState('');
  const [cText, setCText] = useState('');

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedId) || null,
    [events, selectedId]
  );

  const today = new Date().toISOString().slice(0, 10);
  const upcomingEvents = useMemo(
    () => events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)),
    [events, today]
  );
  const pastEvents = useMemo(
    () => events.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date)),
    [events, today]
  );

  const updateActive = (updater: (ev: PlannerEvent) => PlannerEvent) => {
    if (!activeEvent) return;
    const updated = { ...updater(activeEvent), updatedAt: new Date().toISOString() };
    onSaveEvents(events.map((e) => (e.id === activeEvent.id ? updated : e)));
    onSyncEventCalendar(updated);
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const now = new Date().toISOString();
    const item: PlannerEvent = {
      id: `evt_${Date.now().toString(36)}`,
      title: evTitle.trim(),
      kind: evKind,
      date: evDate,
      time: evTime || undefined,
      venue: evVenue.trim(),
      budgetTarget: parseFloat(evBudget) || 0,
      guests: [],
      vendors: [],
      checklist: [],
      createdAt: now,
      updatedAt: now,
    };
    onSaveEvents([item, ...events]);
    onSyncEventCalendar(item);
    setSelectedId(item.id);
    setCreating(false);
    setEvTitle('');
    setEvVenue('');
  };

  const handleDeleteEvent = async (id: string) => {
    const ev = events.find((e) => e.id === id);
    if (!(await orbitConfirm({ title: 'Delete Event', message: `Delete event "${ev?.title || 'this event'}" and remove it from Calendar?` }))) {
      return;
    }
    onSaveEvents(events.filter((e) => e.id !== id));
    onRemoveEventCalendar(id);
    if (selectedId === id) setSelectedId('');
  };

  const buildShareText = (ev: PlannerEvent) => {
    const confirmedHeadcount = ev.guests
      .filter((g) => g.rsvp === 'confirmed')
      .reduce((a, g) => a + g.partySize, 0);
    return [
      `🎉 *${ev.title}*`,
      `📅 ${ev.date}${ev.time ? ` at ${ev.time}` : ''}`,
      ev.venue ? `📍 Venue: ${ev.venue}` : '',
      `👥 Confirmed Guests: ${confirmedHeadcount} (${ev.guests.length} invited)`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  // ================= EVENT DASHBOARD LANDING =================
  if (!activeEvent && !creating) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <PartyPopper className="w-5 h-5 text-purple-400" /> Event Planner Dashboard
            </h2>
            <p className="text-xs text-slate-400">
              Plan birthdays, weddings, family functions & parties — guests, RSVPs, vendors, budgets & Calendar sync.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
          >
            <Plus className="w-4 h-4" /> New Event
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-orbit-card border border-purple-500/25 p-4">
            <div className="text-[10px] uppercase font-bold text-slate-400">Upcoming Events</div>
            <div className="text-2xl font-mono-num font-extrabold text-purple-300 mt-1">
              {upcomingEvents.length}
            </div>
          </div>
          <div className="rounded-2xl bg-orbit-card border border-emerald-500/25 p-4">
            <div className="text-[10px] uppercase font-bold text-slate-400">Total Guests Invited</div>
            <div className="text-2xl font-mono-num font-extrabold text-emerald-300 mt-1">
              {events.reduce((a, e) => a + e.guests.reduce((x, g) => x + g.partySize, 0), 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-orbit-card border border-amber-500/25 p-4">
            <div className="text-[10px] uppercase font-bold text-slate-400">Total Vendor Budget</div>
            <div className="text-xl font-mono-num font-extrabold text-amber-300 mt-1">
              {getCurrencySymbol()}
              {events
                .reduce((a, e) => a + e.vendors.reduce((x, v) => x + (v.actualCost ?? v.estimatedCost), 0), 0)
                .toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-4">
            <div className="text-[10px] uppercase font-bold text-slate-400">Past Events</div>
            <div className="text-2xl font-mono-num font-extrabold text-slate-300 mt-1">{pastEvents.length}</div>
          </div>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-10 text-center space-y-3">
            <PartyPopper className="w-10 h-10 text-purple-400 mx-auto" />
            <p className="text-xs text-slate-400">
              No events planned yet. Create an event to manage guests, WhatsApp RSVPs, vendors, and timeline!
            </p>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
            >
              <Plus className="w-4 h-4" /> Plan First Event
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {[...upcomingEvents, ...pastEvents].map((ev) => {
              const cd = daysUntilTrip(ev.date);
              const confirmed = ev.guests
                .filter((g) => g.rsvp === 'confirmed')
                .reduce((a, g) => a + g.partySize, 0);
              return (
                <div
                  key={ev.id}
                  onClick={() => setSelectedId(ev.id)}
                  className="rounded-2xl bg-orbit-card border border-white/8 hover:border-purple-400/60 p-4 space-y-2.5 cursor-pointer transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${KIND_META[ev.kind].cls}`}>
                        {KIND_META[ev.kind].label}
                      </span>
                      <div className="text-sm font-extrabold text-white mt-1.5">{ev.title}</div>
                    </div>
                    {cd >= 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-[10px] font-mono-num font-bold shrink-0">
                        {cd === 0 ? 'Today' : `In ${cd}d`}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-400">
                    {ev.date} {ev.time ? `· ${ev.time}` : ''} {ev.venue ? `· ${ev.venue}` : ''}
                  </div>
                  <div className="pt-2 border-t border-white/6 flex items-center justify-between text-[11px]">
                    <span className="text-emerald-300 font-semibold">{confirmed} confirmed</span>
                    <span className="font-mono-num text-amber-300 font-semibold">
                      Budget {getCurrencySymbol()}{ev.budgetTarget.toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ================= CREATE EVENT FORM =================
  if (creating) {
    return (
      <form
        onSubmit={handleCreateEvent}
        className="rounded-2xl bg-orbit-card border border-purple-500/30 p-5 space-y-4 max-w-2xl mx-auto"
      >
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-purple-400" /> Create New Event
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Event Name *</label>
            <input
              type="text"
              required
              placeholder="e.g., Birthday Dinner, Housewarming..."
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Event Type</label>
            <select
              value={evKind}
              onChange={(e) => setEvKind(e.target.value as EventKind)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              {(Object.keys(KIND_META) as EventKind[]).map((k) => (
                <option key={k} value={k} className="bg-orbit-card">
                  {KIND_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Event Date *</label>
            <input
              type="date"
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Start Time</label>
            <input
              type="time"
              value={evTime}
              onChange={(e) => setEvTime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Venue / Location</label>
            <input
              type="text"
              placeholder="Hall, Restaurant, Home..."
              value={evVenue}
              onChange={(e) => setEvVenue(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">{`Target Budget ${getCurrencySymbol()}`}</label>
            <input
              type="number"
              value={evBudget}
              onChange={(e) => setEvBudget(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setCreating(false)}
            className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
          >
            Create Event & Sync Calendar
          </button>
        </div>
      </form>
    );
  }

  // ================= ACTIVE EVENT WORKSPACE =================
  const totalVendorEst = activeEvent!.vendors.reduce((a, v) => a + v.estimatedCost, 0);
  const totalVendorAct = activeEvent!.vendors.reduce((a, v) => a + (v.actualCost ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedId('')}
              className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-lg font-extrabold text-white">{activeEvent!.title}</h2>
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${KIND_META[activeEvent!.kind].cls}`}>
              {KIND_META[activeEvent!.kind].label}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono-num">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" /> {activeEvent!.date}{' '}
              {activeEvent!.time ? `· ${activeEvent!.time}` : ''}
            </span>
            {activeEvent!.venue && (
              <a
                href={buildGoogleMapsPlaceUrl(activeEvent!.venue)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
              >
                <MapPin className="w-3.5 h-3.5" /> {activeEvent!.venue} <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <span className="text-amber-300">
              Est {getCurrencySymbol()}{totalVendorEst.toLocaleString()} · Act {getCurrencySymbol()}{totalVendorAct.toLocaleString()} / Target {getCurrencySymbol()}
              {activeEvent!.budgetTarget.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSyncEventCalendar(activeEvent!)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-300 text-xs font-semibold"
          >
            <Bell className="w-3.5 h-3.5" /> Sync Calendar
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(buildShareText(activeEvent!));
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-300"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />} Copy
          </button>
          <button
            type="button"
            onClick={() =>
              window.open(
                `https://wa.me/?text=${encodeURIComponent(buildShareText(activeEvent!))}`,
                '_blank',
                'noopener'
              )
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950"
          >
            <Share2 className="w-3.5 h-3.5" /> WhatsApp
          </button>
          <button
            type="button"
            onClick={() => handleDeleteEvent(activeEvent!.id)}
            className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inner Tabs */}
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: 'guests', label: `Guests & RSVP (${activeEvent!.guests.length})`, icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'vendors', label: `Vendors & Budget (${activeEvent!.vendors.length})`, icon: <Wallet className="w-3.5 h-3.5" /> },
            { id: 'timeline', label: `Run-of-Show (${activeEvent!.checklist.length})`, icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setInnerTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              innerTab === t.id
                ? 'bg-purple-500/15 border-purple-500/40 text-purple-300'
                : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* GUESTS TAB */}
      {innerTab === 'guests' && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!gName.trim()) return;
              const guest: EventGuest = {
                id: `gst_${Date.now().toString(36)}`,
                name: gName.trim(),
                phone: gPhone.trim() || undefined,
                partySize: Math.max(1, gSize),
                rsvp: 'invited',
              };
              updateActive((ev) => ({ ...ev, guests: [guest, ...ev.guests] }));
              setGName('');
              setGPhone('');
              setGSize(1);
            }}
            className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 flex flex-wrap gap-2 items-center"
          >
            <input
              type="text"
              placeholder="Guest / Family Name *"
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Phone (optional)"
              value={gPhone}
              onChange={(e) => setGPhone(e.target.value)}
              className="w-36 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
            <input
              type="number"
              min={1}
              value={gSize}
              onChange={(e) => setGSize(Number(e.target.value))}
              title="Number of people"
              className="w-20 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
            <button
              type="submit"
              disabled={!gName.trim()}
              className="px-4 py-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950"
            >
              + Add Guest
            </button>
          </form>

          <div className="rounded-2xl bg-orbit-card border border-white/8 divide-y divide-white/6 overflow-hidden">
            {activeEvent!.guests.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">No guests added yet.</p>
            ) : (
              activeEvent!.guests.map((g) => (
                <div key={g.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {g.name} <span className="text-[10px] text-slate-400 font-mono-num">({g.partySize} pax)</span>
                    </div>
                    {g.phone && <div className="text-[10px] font-mono-num text-slate-400">{g.phone}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={g.rsvp}
                      onChange={(e) =>
                        updateActive((ev) => ({
                          ...ev,
                          guests: ev.guests.map((x) =>
                            x.id === g.id ? { ...x, rsvp: e.target.value as EventGuest['rsvp'] } : x
                          ),
                        }))
                      }
                      className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white"
                    >
                      <option value="invited" className="bg-orbit-card">Invited</option>
                      <option value="confirmed" className="bg-orbit-card">Confirmed</option>
                      <option value="declined" className="bg-orbit-card">Declined</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const msg = `Hi ${g.name}! You're invited to *${activeEvent!.title}* on ${activeEvent!.date}${
                          activeEvent!.time ? ` at ${activeEvent!.time}` : ''
                        }${activeEvent!.venue ? ` — Venue: ${activeEvent!.venue}` : ''}. Looking forward to seeing you!`;
                        const num = (g.phone || '').replace(/[^\d]/g, '');
                        window.open(
                          `https://wa.me/${num}?text=${encodeURIComponent(msg)}`,
                          '_blank',
                          'noopener'
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold"
                    >
                      WhatsApp Invite
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateActive((ev) => ({
                          ...ev,
                          guests: ev.guests.filter((x) => x.id !== g.id),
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
      )}

      {/* VENDORS TAB */}
      {innerTab === 'vendors' && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!vName.trim()) return;
              const v: EventVendor = {
                id: `vnd_${Date.now().toString(36)}`,
                role: vRole.trim() || 'Vendor',
                name: vName.trim(),
                contact: vContact.trim() || undefined,
                estimatedCost: parseFloat(vEst) || 0,
                actualCost: vAct ? parseFloat(vAct) : undefined,
                paid: false,
              };
              updateActive((ev) => ({ ...ev, vendors: [v, ...ev.vendors] }));
              setVName('');
              setVContact('');
              setVEst('');
              setVAct('');
            }}
            className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 grid grid-cols-2 sm:grid-cols-12 gap-2 items-end"
          >
            <input
              type="text"
              placeholder="Role (Venue/Catering)"
              value={vRole}
              onChange={(e) => setVRole(e.target.value)}
              className="col-span-1 sm:col-span-2 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Vendor Name *"
              value={vName}
              onChange={(e) => setVName(e.target.value)}
              className="col-span-1 sm:col-span-3 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Contact"
              value={vContact}
              onChange={(e) => setVContact(e.target.value)}
              className="col-span-1 sm:col-span-2 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              type="number"
              placeholder={`Est ${getCurrencySymbol()}`}
              value={vEst}
              onChange={(e) => setVEst(e.target.value)}
              className="col-span-1 sm:col-span-2 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
            <input
              type="number"
              placeholder={`Actual ${getCurrencySymbol()}`}
              value={vAct}
              onChange={(e) => setVAct(e.target.value)}
              className="col-span-1 sm:col-span-1 px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
            <button
              type="submit"
              disabled={!vName.trim()}
              className="col-span-1 sm:col-span-2 py-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950"
            >
              + Add Vendor
            </button>
          </form>

          <div className="space-y-2">
            {activeEvent!.vendors.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold text-white">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 mr-2">
                      {v.role}
                    </span>
                    {v.name}
                  </div>
                  {v.contact && <div className="text-[10px] text-slate-400 mt-0.5">{v.contact}</div>}
                </div>
                <div className="flex items-center gap-2.5 text-xs font-mono-num">
                  <span className="text-slate-400">Est {getCurrencySymbol()}{v.estimatedCost.toLocaleString()}</span>
                  <span className="text-emerald-300 font-bold">
                    Act {getCurrencySymbol()}{(v.actualCost ?? 0).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive((ev) => ({
                        ...ev,
                        vendors: ev.vendors.map((x) => (x.id === v.id ? { ...x, paid: !x.paid } : x)),
                      }))
                    }
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                      v.paid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {v.paid ? (
                      <>
                        <Check className="w-2.5 h-2.5 shrink-0" /> Paid
                      </>
                    ) : (
                      'Pending'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive((ev) => ({
                        ...ev,
                        vendors: ev.vendors.filter((x) => x.id !== v.id),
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

      {/* TIMELINE TAB */}
      {innerTab === 'timeline' && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!cText.trim()) return;
              const item: EventChecklistItem = {
                id: `ecl_${Date.now().toString(36)}`,
                time: cTime.trim() || undefined,
                text: cText.trim(),
                done: false,
              };
              updateActive((ev) => ({ ...ev, checklist: [...ev.checklist, item] }));
              setCTime('');
              setCText('');
            }}
            className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 flex gap-2"
          >
            <input
              type="text"
              placeholder="Time (e.g. 7:00 PM)"
              value={cTime}
              onChange={(e) => setCTime(e.target.value)}
              className="w-32 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Run-of-show task / checklist item..."
              value={cText}
              onChange={(e) => setCText(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <button
              type="submit"
              disabled={!cText.trim()}
              className="px-4 py-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950"
            >
              + Add
            </button>
          </form>

          <div className="space-y-1.5">
            {activeEvent!.checklist.map((item) => (
              <div
                key={item.id}
                className="px-3.5 py-2.5 rounded-xl bg-orbit-card border border-white/8 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() =>
                    updateActive((ev) => ({
                      ...ev,
                      checklist: ev.checklist.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                    }))
                  }
                  className="flex items-center gap-2 text-left flex-1"
                >
                  {item.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  {item.time && (
                    <span className="text-[11px] font-mono-num text-cyan-300 shrink-0">{item.time}</span>
                  )}
                  <span className={`text-xs ${item.done ? 'line-through text-slate-500' : 'text-white'}`}>
                    {item.text}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateActive((ev) => ({
                      ...ev,
                      checklist: ev.checklist.filter((x) => x.id !== item.id),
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
    </div>
  );
};
