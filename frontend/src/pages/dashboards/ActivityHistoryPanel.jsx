import React, { useEffect, useState } from 'react';
import { Clock3, RefreshCw } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { useTranslation } from '../../i18n/index.js';

const languageLocales = { en: 'en-US', ne: 'ne-NP', hi: 'hi-IN', sa: 'sa-IN' };

const formatLabel = (value) => String(value || 'activity')
  .replace(/[_-]+/g, ' ')
  .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

const formatTimestamp = (value, language) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value || '') : date.toLocaleString(languageLocales[language] || 'en-US');
};

export default function ActivityHistoryPanel({ accountId }) {
  const { t, language } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHasError(false);
    setItems([]);
    authService.getMyActivityHistory()
      .then((response) => {
        if (active) setItems(Array.isArray(response.data?.items) ? response.data.items : []);
      })
      .catch(() => { if (active) setHasError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accountId, attempt]);

  return (
    <section className="sacred-manuscript-card rounded-2xl p-6" aria-labelledby="my-activity-history-heading" aria-busy={loading}>
      <div className="flex items-start gap-3">
        <Clock3 className="mt-1 h-5 w-5 shrink-0 text-maroon-800" />
        <div className="min-w-0 flex-1">
          <h2 id="my-activity-history-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.activityHistoryTitle')}</h2>
          <p className="mt-1 text-sm leading-relaxed text-earth-600">{t('dashboard.activityHistoryDescription')}</p>
        </div>
        {hasError && <button type="button" onClick={() => setAttempt((value) => value + 1)} disabled={loading} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-maroon-700 px-3 py-2 text-xs font-semibold text-maroon-800 disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" />{t('dashboard.activityHistoryRetry')}</button>}
      </div>

      {loading ? <p role="status" className="mt-4 text-sm text-earth-600">{t('dashboard.activityHistoryLoading')}</p>
        : hasError ? <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{t('dashboard.activityHistoryLoadError')}</p>
          : items.length === 0 ? <p className="mt-4 rounded-lg bg-ivory-100 p-3 text-sm text-earth-600">{t('dashboard.activityHistoryEmpty')}</p>
            : <ul aria-label={t('dashboard.activityHistoryTitle')} className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto pr-1">
              {items.map((item) => {
                const label = formatLabel(item.action || `${item.type?.split(':')[0] || 'account'}_${item.routeGroup || 'activity'}`);
                const module = formatLabel(item.resourceType || item.routeGroup || 'account');
                const isFailure = item.outcome === 'denied_or_failed';
                return <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ivory-100 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-maroon-900">{label}</p>
                    <p className="mt-0.5 text-xs text-earth-600">{module}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2.5 py-1 font-semibold ${isFailure ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>{isFailure ? t('dashboard.activityHistoryFailed') : item.outcome === 'success' ? t('dashboard.activityHistoryCompleted') : t('dashboard.activityHistoryNotRecorded')}</span>
                    <time dateTime={item.createdAt} className="text-earth-500">{formatTimestamp(item.createdAt, language)}</time>
                  </div>
                </li>;
              })}
            </ul>}
    </section>
  );
}
