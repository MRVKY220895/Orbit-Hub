import { loadMicroAppData, loadSetting } from './db';
import type { ReminderToneId } from './types';
import type { CalendarReminder, TasksDatabase } from '../micro-apps/tasks/types';

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function toHHMM(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function occursToday(rem: CalendarReminder, todayKey: string): boolean {
  if (rem.date === todayKey) return true;
  if (rem.endDate && todayKey >= rem.date && todayKey <= rem.endDate) return true;
  if (rem.repeat === 'none' || todayKey < rem.date) return false;
  const start = new Date(`${rem.date}T00:00:00`);
  const now = new Date(`${todayKey}T00:00:00`);
  if (rem.repeat === 'daily') return true;
  if (rem.repeat === 'weekly') return start.getDay() === now.getDay();
  if (rem.repeat === 'monthly') return start.getDate() === now.getDate();
  if (rem.repeat === 'yearly')
    return start.getMonth() === now.getMonth() && start.getDate() === now.getDate();
  return false;
}

export const REMINDER_TONES: Array<{ id: ReminderToneId; label: string }> = [
  { id: 'chime', label: 'Gentle Chime' },
  { id: 'bell', label: 'Bell Ding' },
  { id: 'pulse', label: 'Digital Pulse' },
  { id: 'alarm', label: 'Urgent Alarm' },
  { id: 'harp', label: 'Soft Harp' },
  { id: 'custom', label: 'Custom Audio' },
];

export function playReminderTone(tone: ReminderToneId = 'chime', customDataUrl?: string) {
  try {
    if (tone === 'custom' && customDataUrl) {
      const audio = new Audio(customDataUrl);
      audio.volume = 0.85;
      audio.play().catch(() => {});
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const note = (
      freq: number,
      startOffset: number,
      dur: number,
      type: OscillatorType = 'sine',
      vol = 0.1
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(vol, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.02);
    };

    if (tone === 'bell') {
      note(880, 0, 0.7, 'sine', 0.12);
      note(1320, 0.05, 0.55, 'triangle', 0.06);
    } else if (tone === 'pulse') {
      note(740, 0, 0.14, 'square', 0.06);
      note(740, 0.2, 0.14, 'square', 0.06);
      note(988, 0.4, 0.22, 'square', 0.07);
    } else if (tone === 'alarm') {
      note(880, 0, 0.18, 'sawtooth', 0.08);
      note(660, 0.22, 0.18, 'sawtooth', 0.08);
      note(880, 0.44, 0.18, 'sawtooth', 0.08);
      note(660, 0.66, 0.25, 'sawtooth', 0.08);
    } else if (tone === 'harp') {
      note(523.25, 0, 0.45, 'triangle', 0.09);
      note(659.25, 0.12, 0.45, 'triangle', 0.09);
      note(783.99, 0.24, 0.45, 'triangle', 0.09);
      note(1046.5, 0.36, 0.6, 'triangle', 0.09);
    } else {
      // Gentle Chime
      note(660, 0, 0.32, 'sine', 0.09);
      note(880, 0.18, 0.5, 'sine', 0.09);
    }
  } catch {
    // ignore audio block
  }
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface LiveAlertPayload {
  title: string;
  body: string;
  whatsappUrl?: string;
}

/**
 * Starts a lightweight 30-second background watcher that fires native OS/Browser Notifications
 * + plays the selected reminder tone + supports Scheduled WhatsApp Messages.
 */
export function startReminderWatcher(
  profileId: string,
  onInAppAlert?: (alert: LiveAlertPayload) => void
): () => void {
  const firedKeys = new Set<string>();

  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }

  const checkNow = async () => {
    try {
      const [db, defaultTone, customToneUrl] = await Promise.all([
        loadMicroAppData<TasksDatabase>(profileId, 'tasks'),
        loadSetting<ReminderToneId>('reminderTone', 'chime'),
        loadSetting<string>('customReminderToneDataUrl', ''),
      ]);
      if (!db || !Array.isArray(db.reminders)) return;
      const now = new Date();
      const todayKey = toDateKey(now);
      const hhmm = toHHMM(now);

      for (const rem of db.reminders) {
        if (!rem.time) continue;
        if (!occursToday(rem, todayKey)) continue;
        const alreadyDone =
          rem.repeat === 'none'
            ? Boolean(rem.done)
            : (rem.completedDates || []).includes(todayKey);
        if (alreadyDone) continue;

        if (rem.time === hhmm) {
          const dedupe = `${rem.id}_${todayKey}_${hhmm}`;
          if (firedKeys.has(dedupe)) continue;
          firedKeys.add(dedupe);

          const toneToPlay = rem.tone || defaultTone || 'chime';
          playReminderTone(toneToPlay, customToneUrl || undefined);

          const whatsappUrl = rem.whatsappMessage
            ? buildWhatsAppUrl(rem.whatsappPhone, rem.whatsappMessage)
            : undefined;
          const body = rem.whatsappMessage
            ? `WhatsApp scheduled: "${rem.whatsappMessage.slice(0, 80)}"`
            : rem.notes || `Scheduled for ${rem.time}`;

          onInAppAlert?.({ title: rem.title, body, whatsappUrl });

          if (whatsappUrl && rem.whatsappAutoOpen) {
            window.open(whatsappUrl, '_blank', 'noopener');
          }

          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(`Orbit Hub: ${rem.title}`, { body });
          }
        }
      }
    } catch {
      // silent
    }
  };

  checkNow();
  const id = window.setInterval(checkNow, 30_000);
  return () => window.clearInterval(id);
}
