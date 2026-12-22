import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { MediaRecordType, WatchlistItem } from '../../types';
import { isBookItem, makeMediaRecord, todayIsoLocal } from './mediaMeta';

interface MediaRecordsBlockProps {
  item: WatchlistItem;
  onUpdateItem: (id: string, patch: (curr: WatchlistItem) => WatchlistItem) => void;
  onNotify: (msg: string) => void;
}

export const MediaRecordsBlock: React.FC<MediaRecordsBlockProps> = ({
  item,
  onUpdateItem,
  onNotify,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [date, setDate] = useState(todayIsoLocal());
  const [type, setType] = useState<MediaRecordType>('Progress');
  const [note, setNote] = useState('');

  const book = isBookItem(item);
  const reType: MediaRecordType = book ? 'Re-read' : 'Re-watch';
  const records = item.records || [];

  const handleSave = () => {
    const cleanDate = date || todayIsoLocal();
    const rec = makeMediaRecord(type, note, cleanDate);
    onUpdateItem(item.id, (curr) => {
      const next: WatchlistItem = {
        ...curr,
        records: [rec, ...(curr.records || [])],
        updatedAt: new Date().toISOString(),
      };
      if (type === 'Started' && !curr.startDate) {
        next.startDate = cleanDate;
        if (curr.status === 'want') next.status = 'watching';
      }
      if (type === 'Finished') {
        next.completedDate = cleanDate;
        next.watchedDate = cleanDate;
        next.status = 'completed';
        if (!curr.startDate) next.startDate = cleanDate;
        if (book && curr.pages) next.pagesRead = curr.pages;
      }
      if (type === 'Re-read' || type === 'Re-watch') {
        next.reCount = (curr.reCount || 0) + 1;
      }
      return next;
    });
    setNote('');
    setFormOpen(false);
    onNotify(`Record captured (${type})!`);
  };

  const handleDelete = (recId: string) => {
    onUpdateItem(item.id, (curr) => ({
      ...curr,
      records: (curr.records || []).filter((r) => r.id !== recId),
      updatedAt: new Date().toISOString(),
    }));
    onNotify('Record removed.');
  };

  return (
    <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/8 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          Records Capture
          <span className="font-mono-num text-emerald-300">{records.length}</span>
        </span>
        <button
          type="button"
          onClick={() => setFormOpen((o) => !o)}
          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
            formOpen
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-transparent border-white/10 text-slate-300 hover:border-emerald-500/40'
          }`}
        >
          {formOpen ? 'Cancel' : '+ Log Record'}
        </button>
      </div>

      {formOpen && (
        <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-white/8">
          <input
            type="date"
            aria-label="Record date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10.5px] font-mono-num text-white"
          />
          <select
            aria-label="Record type"
            value={type}
            onChange={(e) => setType(e.target.value as MediaRecordType)}
            className="media-select w-full px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10.5px] font-semibold text-white"
          >
            <option value="Progress">Progress</option>
            <option value="Started">Started</option>
            <option value="Finished">Finished</option>
            <option value={reType}>{reType}</option>
            <option value="Note">Note</option>
          </select>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Chapter, episode, note or takeaway..."
            className="col-span-2 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white"
          />
          <button
            type="button"
            onClick={handleSave}
            className="col-span-2 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
          >
            Save Record
          </button>
        </div>
      )}

      {records.length === 0 ? (
        <div className="text-[10.5px] text-slate-500">
          No records yet — capture a start, progress note, or finish date.
        </div>
      ) : (
        <div className="divide-y divide-white/6">
          {(expanded ? records : records.slice(0, 2)).map((r) => (
            <div key={r.id} className="py-1.5 first:pt-0.5 flex items-start justify-between gap-2 text-[11px]">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[8.5px] font-extrabold uppercase ${
                      r.type === 'Finished'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : r.type === 'Started'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-indigo-500/15 text-indigo-300'
                    }`}
                  >
                    {r.type}
                  </span>
                  <span className="font-mono-num text-[9.5px] text-slate-500">{r.date}</span>
                </div>
                <div className="text-slate-300 mt-0.5 leading-snug break-words">{r.note}</div>
              </div>
              <button
                type="button"
                aria-label="Remove record"
                onClick={() => handleDelete(r.id)}
                className="text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {records.length > 2 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="w-full pt-1.5 text-[10px] font-bold text-slate-400 hover:text-emerald-300 cursor-pointer"
            >
              {expanded ? 'Show Less' : `Show All ${records.length} Records`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
