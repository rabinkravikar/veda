import React from 'react';
import { Bell, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/index.js';
import { safeDashboardActionPath } from '../../utils/notificationActionPath.js';

const displayDate = (value, language) => {
  if (!value) return '';
  const date = new Date(value);
  const locale = { en: 'en-US', ne: 'ne-NP', hi: 'hi-IN', sa: 'sa-IN' }[language] || 'en-US';
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString(locale);
};

export default function NotificationList({ notifications = [], onMarkRead }) {
  const { l, t, language } = useTranslation();
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  return (
    <section className="sacred-manuscript-card rounded-2xl p-6" aria-label={t('dashboard.notifications')}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-sacred text-2xl font-bold text-maroon-900">
          <Bell className="h-5 w-5 text-saffron-600" />
          {t('dashboard.notifications')}
        </h2>
        <span className="rounded-full bg-saffron-500/15 px-3 py-1 text-xs font-semibold text-maroon-900">
          {t('dashboard.unread')}: {unreadCount}
        </span>
      </div>
      {notifications.length === 0 ? (
        <p className="mt-3 text-sm text-earth-600">{t('dashboard.noNotifications')}</p>
      ) : (
        <div className="mt-3 space-y-2" aria-live="polite">
          {notifications.map((notification) => {
            const actionPath = safeDashboardActionPath(notification.actionUrl);
            const title = l(notification.title);
            return (
              <article key={notification._id} className="flex items-start justify-between gap-4 rounded-xl bg-ivory-200/50 p-3.5 text-sm">
                <div className="min-w-0">
                  {actionPath ? (
                    <Link
                      to={actionPath}
                      className="font-semibold text-maroon-900 underline decoration-maroon-700/40 underline-offset-2 hover:decoration-maroon-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon-800"
                    >
                      {title}
                    </Link>
                  ) : (
                    <p className="font-semibold text-maroon-900">{title}</p>
                  )}
                  <p className="text-xs text-earth-700">{l(notification.message)}</p>
                  <p className="mt-1 text-[11px] text-earth-500">
                    {displayDate(notification.createdAt, language)} · {notification.isRead ? t('dashboard.read') : t('dashboard.unread')}
                  </p>
                </div>
                {!notification.isRead && onMarkRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(notification)}
                    aria-label={t('dashboard.markRead')}
                    title={t('dashboard.markRead')}
                    className="shrink-0 rounded-lg p-2 text-maroon-800 hover:bg-ivory-100"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
