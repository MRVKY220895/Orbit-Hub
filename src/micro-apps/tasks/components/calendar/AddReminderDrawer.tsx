import React from 'react';
import { Camera, MessageCircle, Plus, Volume2, X } from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import { playReminderTone, REMINDER_TONES } from '../../../../core/reminderNotifier';
import type { ReminderToneId } from '../../../../core/types';
import type { ReminderCategory, ReminderRepeat } from '../../types';
import { CATEGORY_META } from './calendarMeta';

interface AddReminderDrawerProps {
  title: string;
  time: string;
  repeat: ReminderRepeat;
  category: ReminderCategory;
  tone: ReminderToneId;
  notes: string;
  photoDataUrl: string;
  waEnabled: boolean;
  waPhone: string;
  waMsg: string;
  waAutoOpen: boolean;
  setTitle: (v: string) => void;
  setTime: (v: string) => void;
  setRepeat: (v: ReminderRepeat) => void;
  setCategory: (v: ReminderCategory) => void;
  setTone: (v: ReminderToneId) => void;
  setNotes: (v: string) => void;
  setPhotoDataUrl: (v: string) => void;
  setWaEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setWaPhone: (v: string) => void;
  setWaMsg: (v: string) => void;
  setWaAutoOpen: (v: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const AddReminderDrawer: React.FC<AddReminderDrawerProps> = ({
  title,
  time,
  repeat,
  category,
  tone,
  notes,
  photoDataUrl,
  waEnabled,
  waPhone,
  waMsg,
  waAutoOpen,
  setTitle,
  setTime,
  setRepeat,
  setCategory,
  setTone,
  setNotes,
  setPhotoDataUrl,
  setWaEnabled,
  setWaPhone,
  setWaMsg,
  setWaAutoOpen,
  onSubmit,
  onClose,
}) => {
  return (
    <form
      onSubmit={(e) => {
        onSubmit(e);
        if (title.trim()) onClose();
      }}
      className="orbit-enter-card rounded-2xl bg-orbit-bg border border-emerald-500/35 p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
          Quick Add Reminder
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reminder form"
          className="orbit-tap p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <input
        type="text"
        autoFocus
        placeholder="Title (e.g., Pay rent, Doctor visit, Birthday...)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
      />

      <div className="grid grid-cols-3 gap-2">
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="px-2 py-2 rounded-xl bg-orbit-card border border-white/10 text-[11px] font-mono-num text-slate-200 focus:outline-none"
        />
        <select
          value={repeat}
          onChange={(e) => setRepeat(e.target.value as ReminderRepeat)}
          className="px-2 py-2 rounded-xl bg-orbit-card border border-white/10 text-[11px] text-slate-200 focus:outline-none"
        >
          <option value="none" className="bg-orbit-card">Once</option>
          <option value="daily" className="bg-orbit-card">Daily</option>
          <option value="weekly" className="bg-orbit-card">Weekly</option>
          <option value="monthly" className="bg-orbit-card">Monthly</option>
          <option value="yearly" className="bg-orbit-card">Yearly</option>
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ReminderCategory)}
          className="px-2 py-2 rounded-xl bg-orbit-card border border-white/10 text-[11px] text-slate-200 focus:outline-none"
        >
          {(Object.keys(CATEGORY_META) as ReminderCategory[]).map((k) => (
            <option key={k} value={k} className="bg-orbit-card">
              {CATEGORY_META[k].label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={tone}
          onChange={(e) => setTone(e.target.value as ReminderToneId)}
          className="flex-1 min-w-[130px] px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-[11px] text-slate-200 focus:outline-none"
        >
          {REMINDER_TONES.map((rt) => (
            <option key={rt.id} value={rt.id} className="bg-orbit-card">
              Tone: {rt.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => playReminderTone(tone)}
          className="orbit-tap inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-[11px] font-semibold text-amber-300 cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5" /> Test
        </button>
        <button
          type="button"
          onClick={() => setWaEnabled((v) => !v)}
          className={`orbit-tap inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
            waEnabled
              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
              : 'bg-orbit-card border-white/10 text-slate-300'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" /> WA
        </button>
      </div>

      {waEnabled && (
        <div className="p-2.5 rounded-xl bg-orbit-card border border-emerald-500/30 space-y-2">
          <input
            type="text"
            placeholder="WhatsApp phone w/ country code (optional)"
            value={waPhone}
            onChange={(e) => setWaPhone(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-mono-num text-white"
          />
          <textarea
            rows={2}
            placeholder="Scheduled WhatsApp message..."
            value={waMsg}
            onChange={(e) => setWaMsg(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white"
          />
          <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={waAutoOpen}
              onChange={(e) => setWaAutoOpen(e.target.checked)}
              className="accent-emerald-500"
            />
            Auto-open WhatsApp when scheduled time hits
          </label>
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder="Optional note..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none"
        />
        <label
          title="Attach photo to agenda item"
          aria-label="Attach photo"
          className="orbit-tap w-9 h-9 rounded-xl bg-orbit-card border border-white/10 hover:border-emerald-500/40 text-slate-300 hover:text-emerald-300 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                const compressed = await compressImageFileToDataUrl(file, {
                  maxDim: 720,
                  quality: 0.78,
                  preferWebP: true,
                });
                setPhotoDataUrl(compressed.dataUrl);
              } catch {
                // ignore
              }
            }}
          />
        </label>
        <button
          type="submit"
          disabled={!title.trim()}
          className="orbit-tap inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-xs font-bold text-slate-950 transition cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Save
        </button>
      </div>
      {photoDataUrl && (
        <div className="flex items-center gap-2 pt-0.5">
          <img src={photoDataUrl} alt="Agenda attachment" className="w-12 h-12 rounded-lg object-cover border border-white/10" />
          <button
            type="button"
            onClick={() => setPhotoDataUrl('')}
            className="text-[11px] text-rose-400 hover:underline cursor-pointer"
          >
            Remove photo
          </button>
        </div>
      )}
    </form>
  );
};
