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
  id?: string;
  title: string;
  body: string;
  whatsappUrl?: string;
  category?: 'reminder' | 'diet' | 'workout' | 'system';
  ts?: number;
  read?: boolean;
}

export type NotifPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

const HISTORY_KEY = 'orbit_notif_history_v1';
const SNOOZE_KEY = 'orbit_notif_snooze_v1';
const MAX_HISTORY = 20;

interface SnoozedEntry {
  fireAt: number;
  payload: LiveAlertPayload;
}

const listeners = new Set<(items: LiveAlertPayload[]) => void>();

function emitHistory(items: LiveAlertPayload[]) {
  listeners.forEach((fn) => fn(items));
}

export function getNotificationHistory(): LiveAlertPayload[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as LiveAlertPayload[]) : [];
  } catch {
    return [];
  }
}

export function pushNotificationHistory(alert: LiveAlertPayload): LiveAlertPayload[] {
  const entry: LiveAlertPayload = {
    ...alert,
    id: alert.id || `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    ts: alert.ts || Date.now(),
    read: false,
  };
  const next = [entry, ...getNotificationHistory()].slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {}
  emitHistory(next);
  return next;
}

export function markAllNotificationsRead(): void {
  const next = getNotificationHistory().map((n) => ({ ...n, read: true }));
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {}
  emitHistory(next);
}

export function clearNotificationHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {}
  emitHistory([]);
}

export function subscribeNotifications(fn: (items: LiveAlertPayload[]) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function snoozeNotificationAlert(alert: LiveAlertPayload, minutes = 15): void {
  try {
    const raw = localStorage.getItem(SNOOZE_KEY);
    const arr: SnoozedEntry[] = raw ? (JSON.parse(raw) as SnoozedEntry[]) : [];
    arr.push({
      fireAt: Date.now() + Math.max(1, minutes) * 60_000,
      payload: { ...alert, id: undefined, ts: undefined, read: false },
    });
    localStorage.setItem(SNOOZE_KEY, JSON.stringify(arr.slice(-12)));
  } catch {}
}

export function getNotificationPermissionState(): NotifPermissionState {
  if (typeof window === 'undefined') return 'unsupported';
  const desk = (window as unknown as { orbitDesktop?: { notify?: unknown } }).orbitDesktop;
  if (desk && typeof desk.notify === 'function') return 'granted';
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotifPermissionState> {
  const desk = (window as unknown as { orbitDesktop?: { notify?: unknown } }).orbitDesktop;
  if (desk && typeof desk.notify === 'function') return 'granted';
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Cross-platform OS/App/PWA notification dispatcher:
 * 1) Electron Desktop native IPC notification (restores window on click)
 * 2) Service Worker showNotification (required for Android Chrome PWA)
 * 3) Standard browser Notification API fallback
 */
export async function dispatchSystemNotification(alert: LiveAlertPayload): Promise<boolean> {
  pushNotificationHistory(alert);
  const fullTitle = `Orbit Hub · ${alert.title}`;
  const tag = alert.id || `orbit_${alert.category || 'reminder'}`;

  const desk = (
    window as unknown as { orbitDesktop?: { notify?: (p: { title: string; body: string }) => void } }
  ).orbitDesktop;
  if (desk && typeof desk.notify === 'function') {
    try {
      desk.notify({ title: fullTitle, body: alert.body });
      return true;
    } catch {}
  }

  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(fullTitle, {
          body: alert.body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag,
          renotify: true,
        } as NotificationOptions);
        return true;
      }
    } catch {}
  }

  try {
    const n = new Notification(fullTitle, {
      body: alert.body,
      icon: './icon-192.png',
      tag,
    });
    n.onclick = () => {
      try {
        window.focus();
      } catch {}
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Fires a lightweight 30-second watcher for Calendar Reminders AND persisted snoozed alerts.
 * Never silently auto-prompts Notification.requestPermission() on load (browsers suppress it).
 */
export function startReminderWatcher(
  profileId: string,
  onInAppAlert?: (alert: LiveAlertPayload) => void
): () => void {
  const firedKeys = new Set<string>();

  const checkNow = async () => {
    try {
      const now = new Date();
      const nowMs = now.getTime();

      // 1) Process any due snoozed alerts
      try {
        const rawSnooze = localStorage.getItem(SNOOZE_KEY);
        if (rawSnooze) {
          const all: SnoozedEntry[] = JSON.parse(rawSnooze) as SnoozedEntry[];
          const due = all.filter((s) => s.fireAt <= nowMs);
          if (due.length > 0) {
            const keep = all.filter((s) => s.fireAt > nowMs);
            localStorage.setItem(SNOOZE_KEY, JSON.stringify(keep));
            const defaultTone = await loadSetting<ReminderToneId>('reminderTone', 'chime');
            for (const s of due) {
              playReminderTone(defaultTone || 'chime');
              onInAppAlert?.(s.payload);
              void dispatchSystemNotification(s.payload);
            }
          }
        }
      } catch {}

      // 2) Calendar Reminders
      const [db, defaultTone, customToneUrl] = await Promise.all([
        loadMicroAppData<TasksDatabase>(profileId, 'tasks'),
        loadSetting<ReminderToneId>('reminderTone', 'chime'),
        loadSetting<string>('customReminderToneDataUrl', ''),
      ]);
      if (!db || !Array.isArray(db.reminders)) return;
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

          const payload: LiveAlertPayload = {
            title: rem.title,
            body,
            whatsappUrl,
            category: 'reminder',
          };

          onInAppAlert?.(payload);
          void dispatchSystemNotification(payload);

          if (whatsappUrl && rem.whatsappAutoOpen) {
            window.open(whatsappUrl, '_blank', 'noopener');
          }
        }
      }
    } catch {
      // silent
    }
  };

  void checkNow();
  const id = window.setInterval(() => void checkNow(), 30_000);
  return () => window.clearInterval(id);
}
