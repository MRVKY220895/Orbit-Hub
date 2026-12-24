import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, BellRing, Check, Trash2, X } from 'lucide-react';
import {
  clearNotificationHistory,
  dispatchSystemNotification,
  getNotificationHistory,
  getNotificationPermissionState,
  markAllNotificationsRead,
  playReminderTone,
  requestNotificationPermission,
  subscribeNotifications,
  type LiveAlertPayload,
  type NotifPermissionState,
} from '../core/reminderNotifier';

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LiveAlertPayload[]>(() => getNotificationHistory());
  const [perm, setPerm] = useState<NotifPermissionState>(() => getNotificationPermissionState());
  const [testing, setTesting] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = subscribeNotifications(setItems);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!open) return;
    setPerm(getNotificationPermissionState());
    markAllNotificationsRead();
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const unread = items.filter((i) => !i.read).length;

  const handleEnable = async () => {
    const res = await requestNotificationPermission();
    setPerm(res);
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      playReminderTone('chime');
      await dispatchSystemNotification({
        title: 'Notifications Active',
        body: 'Desktop, Web & Mobile alerts are working smoothly in Orbit Hub.',
        category: 'system',
      });
    } finally {
      window.setTimeout(() => setTesting(false), 600);
    }
  };

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
        aria-expanded={open}
        title="Notifications & Alerts"
        className="orbit-tap relative w-8 h-8 sm:w-7 sm:h-7 rounded-full hover:bg-white/[0.08] flex items-center justify-center text-slate-400 hover:text-white transition cursor-pointer"
      >
        {perm === 'denied' ? (
          <BellOff className="w-3.5 h-3.5 text-rose-400" />
        ) : unread > 0 ? (
          <BellRing className="w-3.5 h-3.5 text-amber-400" />
        ) : (
          <Bell className="w-3.5 h-3.5" />
        )}
        {unread > 0 && (
          <span className="absolute top-1.5 right-1.5 sm:top-1 sm:right-1 w-1.5 h-1.5 rounded-full bg-amber-400 ring-1 ring-orbit-sidebar" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notification Center"
          className="orbit-popover-in fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[60px] sm:top-10 sm:w-80 z-50 rounded-2xl bg-orbit-card border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">Notifications</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {perm === 'granted'
                    ? 'Desktop & Web alerts enabled'
                    : perm === 'denied'
                    ? 'Blocked in browser settings'
                    : perm === 'unsupported'
                    ? 'In-app alerts active'
                    : 'Permission not enabled yet'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close notifications"
              className="orbit-tap p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-3.5 space-y-3 max-h-[65vh] overflow-y-auto">
            <div className="flex items-center gap-2">
              {perm === 'default' && (
                <button
                  type="button"
                  onClick={() => void handleEnable()}
                  className="orbit-tap flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Enable Alerts
                </button>
              )}
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTest()}
                className={`orbit-tap ${perm === 'default' ? 'px-3' : 'flex-1'} py-2 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55`}
              >
                {testing ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <BellRing className="w-3.5 h-3.5 text-amber-400" />}
                <span>{testing ? 'Sent!' : 'Send Test Alert'}</span>
              </button>
            </div>

            {items.length > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 px-0.5">
                  <span>Recent Alerts ({items.length})</span>
                  <button
                    type="button"
                    onClick={clearNotificationHistory}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Clear
                  </button>
                </div>
                <div className="divide-y divide-white/8 rounded-xl bg-orbit-bg border border-white/8 px-3 max-h-56 overflow-y-auto">
                  {items.slice(0, 12).map((n, idx) => (
                    <div key={n.id || idx} className="py-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white truncate">{n.title}</span>
                        {n.ts && (
                          <span className="text-[11px] font-mono-num text-slate-500 shrink-0">
                            {new Date(n.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{n.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-4">
                No recent alerts yet. Calendar reminders &amp; diet intervals appear here.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
