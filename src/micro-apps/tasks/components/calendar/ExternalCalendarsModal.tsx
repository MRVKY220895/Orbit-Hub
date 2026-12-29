import React, { useState } from 'react';
import { Calendar, Eye, EyeOff, Trash2, Upload, X } from 'lucide-react';
import type { ExternalCalendarEvent, ExternalCalendarFeed } from '../../types';
import { parseIcsEvents } from './icsParser';

interface ExternalCalendarsModalProps {
  feeds: ExternalCalendarFeed[];
  events: ExternalCalendarEvent[];
  onClose: () => void;
  onSave: (feeds: ExternalCalendarFeed[], events: ExternalCalendarEvent[]) => void;
}

const FEED_COLORS = ['#38BDF8', '#A78BFA', '#F472B6', '#FB923C', '#2DD4BF', '#818CF8'];

export const ExternalCalendarsModal: React.FC<ExternalCalendarsModalProps> = ({
  feeds,
  events,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState(FEED_COLORS[feeds.length % FEED_COLORS.length]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImportFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setMsg(null);
    if (file.size > 2 * 1024 * 1024) {
      setError('File exceeds 2 MB limit. Export a single year or smaller calendar file.');
      return;
    }
    try {
      const text = await file.text();
      if (!/BEGIN:VCALENDAR/i.test(text) && !/BEGIN:VEVENT/i.test(text)) {
        setError('This does not look like a valid .ics calendar file.');
        return;
      }
      const calId = `ics_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const parsed = parseIcsEvents(text, calId);
      if (parsed.length === 0) {
        setError('No events found inside this .ics file.');
        return;
      }
      const feedName = name.trim() || file.name.replace(/\.ics$/i, '') || 'Imported Calendar';
      const newFeed: ExternalCalendarFeed = {
        id: calId,
        name: feedName,
        color,
        enabled: true,
        lastSyncedAt: new Date().toISOString(),
      };
      onSave([newFeed, ...feeds], [...parsed, ...events]);
      setName('');
      setMsg(`Imported ${parsed.length} read-only event${parsed.length === 1 ? '' : 's'} into "${feedName}".`);
    } catch {
      setError('Could not read that .ics file.');
    }
  };

  const toggleFeed = (id: string) => {
    onSave(
      feeds.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f)),
      events
    );
  };

  const deleteFeed = (id: string) => {
    onSave(
      feeds.filter((f) => f.id !== id),
      events.filter((e) => e.calendarId !== id)
    );
  };

  return (
    <div
      className="orbit-sheet-fade fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="External Calendars (.ics)"
        className="orbit-sheet-in w-full sm:max-w-lg max-h-[86dvh] flex flex-col rounded-t-[24px] sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl overflow-hidden text-xs"
      >
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">External Calendars (.ics)</h3>
              <p className="text-[10.5px] text-slate-400 truncate">
                Read-only events alongside your Orbit Hub Calendar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close external calendars"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          <div className="p-3 rounded-xl bg-orbit-bg border border-white/8 space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Calendar name (e.g. Work, Outlook, iCloud)"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500"
              />
              <div className="flex items-center gap-1 shrink-0">
                {FEED_COLORS.slice(0, 4).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    onClick={() => setColor(c)}
                    className={`w-5 h-5 rounded-full cursor-pointer transition ${
                      color === c ? 'ring-2 ring-white scale-110' : 'opacity-70'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <label className="w-full py-2.5 px-3 rounded-xl bg-sky-500/14 hover:bg-sky-500/22 border border-sky-500/35 text-sky-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition">
              <Upload className="w-3.5 h-3.5" /> Import .ics File (Google / Outlook / Apple)
              <input
                type="file"
                accept=".ics,text/calendar"
                className="hidden"
                onChange={(e) => {
                  handleImportFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>

            <p className="text-[10.5px] text-slate-500 leading-relaxed">
              Export your calendar as <span className="font-mono text-slate-400">.ics</span> from Google Calendar, Outlook, or Apple iCloud and import it here — works 100% offline with zero CORS issues or secret feed URLs stored in the browser.
            </p>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px]">
              {error}
            </div>
          )}
          {msg && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px]">
              {msg}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              Imported Feeds ({feeds.length})
            </div>
            {feeds.length === 0 ? (
              <p className="text-[11px] text-slate-500 py-3 text-center rounded-xl border border-dashed border-white/10">
                No external calendars imported yet.
              </p>
            ) : (
              feeds.map((f) => {
                const count = events.filter((e) => e.calendarId === f.id).length;
                return (
                  <div
                    key={f.id}
                    className="p-2.5 rounded-xl bg-orbit-bg border border-white/8 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: f.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate flex items-center gap-1.5">
                          {f.name}
                          <span className="px-1.5 py-0.5 rounded bg-white/8 text-[10px] font-semibold text-slate-300">
                            Read-only
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono-num">
                          {count} event{count === 1 ? '' : 's'}
                          {f.lastSyncedAt ? ` · Imported ${f.lastSyncedAt.slice(0, 10)}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFeed(f.id)}
                        aria-label={f.enabled ? `Hide ${f.name}` : `Show ${f.name}`}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                      >
                        {f.enabled ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFeed(f.id)}
                        aria-label={`Remove ${f.name}`}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer"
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
      </div>
    </div>
  );
};
