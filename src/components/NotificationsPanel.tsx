import React, { useState } from 'react';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { patchRecord, resolveDemoFlag } from '../lib/dataLayer';
import { NotificationItem } from '../types/offertrust';
import { formatTimestamp } from '../lib/audit';

interface NotificationsPanelProps {
  notifications: NotificationItem[];
  isDemo?: boolean;
  onNavigate?: (relatedEntityType?: string, relatedEntityId?: string) => void | Promise<void>;
}

export function NotificationsPanel({ notifications, isDemo, onNavigate }: NotificationsPanelProps) {
  const [navError, setNavError] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const demoMode = resolveDemoFlag(isDemo);

  async function markAsRead(notif: NotificationItem) {
    if (notif.read) return;
    try {
      await patchRecord(demoMode, 'notifications', notif.notifId, { read: true });
    } catch (err) {
      console.warn('Unable to mark notification read:', err);
    }
  }

  async function markAllRead() {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => markAsRead(n)));
  }

  async function handleOpenRecord(n: NotificationItem) {
    if (!onNavigate) return;
    setNavError('');
    setOpeningId(n.notifId);
    try {
      await markAsRead(n);
      await onNavigate(n.relatedEntityType, n.relatedEntityId);
    } catch (err) {
      setNavError(err instanceof Error ? err.message : 'Could not open linked record.');
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900">Notifications</h2>
        </div>
        {notifications.some((n) => !n.read) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      {navError && (
        <div className="mx-6 mt-4 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
          {navError}
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          No notifications yet. Activity updates across your offers, verifications, and consent requests will appear here.
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {notifications.map((n) => (
            <div
              key={n.notifId}
              className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.read ? 'bg-white' : 'bg-emerald-50/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900 text-sm">{n.title}</span>
                  {!n.read && (
                    <span className="text-[11px] font-semibold text-emerald-700">Unread</span>
                  )}
                </div>
                <p className="text-xs text-slate-600">{n.message}</p>
                <p className="text-[11px] text-slate-400 font-mono">
                  {formatTimestamp(n.createdAt)}
                  {n.relatedEntityId ? ` · Ref: ${n.relatedEntityId}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onNavigate && (n.relatedEntityType || n.relatedEntityId) && (
                  <button
                    type="button"
                    disabled={openingId === n.notifId}
                    onClick={() => handleOpenRecord(n)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer disabled:opacity-50"
                  >
                    <span>{openingId === n.notifId ? 'Opening...' : 'Open Record'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markAsRead(n)}
                    className="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
