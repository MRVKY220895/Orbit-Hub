import { loadMicroAppData } from './db';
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

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.58);
  } catch {
    // ignore audio block
  }
}

/**
 * Starts a lightweight 30-second background watcher that fires native OS/Browser Notifications
 * + a gentle chime when a Calendar Reminder matches today's date & current HH:mm time.
 */
export function startReminderWatcher(
  profileId: string,
  onInAppAlert?: (title: string, body: string) => void
): () => void {
  const firedKeys = new Set<string>();

  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }

  const checkNow = async () => {
    try {
      const db = await loadMicroAppData<TasksDatabase>(profileId, 'tasks');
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

          const body = rem.notes || `Scheduled for ${rem.time}`;
          playChime();
          onInAppAlert?.(rem.title, body);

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
