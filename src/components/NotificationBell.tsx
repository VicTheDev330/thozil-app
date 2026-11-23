import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, Info, ShieldAlert } from 'lucide-react';
import { t } from '../i18n';
import { dataService } from '../services/dataService';
import { AppNotification, LangCode } from '../types';

interface NotificationBellProps {
  lang: LangCode;
  userId: number;
  refreshTick: number;
  onDataChanged: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  lang,
  userId,
  refreshTick,
  onDataChanged,
  onSelectNotification,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const notifications = dataService.getUserNotifications(userId);
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  void refreshTick;

  const handleMarkAll = () => {
    dataService.markAllNotificationsRead(userId);
    onDataChanged();
  };

  const handleItemClick = (n: AppNotification) => {
    if (!n.is_read) {
      dataService.markNotificationRead(n.id, userId);
      onDataChanged();
    }
    setOpen(false);
    onSelectNotification(n);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t(lang, 'notificationsTitle')}
        className="relative min-h-[40px] min-w-[40px] px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="ml-1 font-mono-nums text-[11px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white leading-none">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label={t(lang, 'notificationsTitle')}
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-12 sm:w-96 max-h-[75vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl z-50"
        >
          <div className="sticky top-0 bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {t(lang, 'notificationsTitle')}
              {unreadCount > 0 && (
                <span className="ml-1.5 font-mono-nums text-xs font-bold text-red-700">
                  ({unreadCount})
                </span>
              )}
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'markAllRead')}</span>
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">
              {t(lang, 'noNotifications')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.slice(0, 20).map((n) => {
                const isComplaintAlert =
                  n.notification_type === 'new_complaint' ||
                  n.notification_type === 'complaint_escalated';
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleItemClick(n)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-3 cursor-pointer ${
                      !n.is_read ? 'bg-amber-50/60' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isComplaintAlert
                          ? 'bg-red-100 text-red-700'
                          : n.complaint_id
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {isComplaintAlert ? (
                        <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                      ) : n.complaint_id ? (
                        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Info className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            !n.is_read ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'
                          }`}
                        >
                          {n.title}
                        </span>
                        {!n.is_read && (
                          <span className="text-[10px] font-bold text-red-700 shrink-0">NEW</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{n.message}</p>
                      <div className="text-[11px] font-mono-nums text-slate-400">
                        {new Date(n.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
