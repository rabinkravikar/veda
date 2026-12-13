import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import { apiClient } from '../../services/api.js';
import { useTranslation } from '../../i18n/index.js';

const PAGE_SIZE = 25;
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const ACTIVITY_COLUMNS = ['createdAt', 'actorName', 'actorId', 'actorRole', 'action', 'resourceType', 'resourceId', 'assetId', 'targetRecordType', 'targetRecordId', 'targetField', 'changedFields', 'outcome'];

function downloadCsv(items) {
  const rows = [ACTIVITY_COLUMNS, ...items.map((item) => ACTIVITY_COLUMNS.map((key) => Array.isArray(item[key]) ? item[key].join(' | ') : item[key] ?? ''))];
  const csv = `${rows.map((row) => row.map(csvCell).join(',')).join('\n')}\n`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'activity-history.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

export function AdminActivityHistoryPanel() {
  const { t } = useTranslation();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [actorRole, setActorRole] = useState('');
  const [outcome, setOutcome] = useState('');
  const [search, setSearch] = useState('');

  const loadPage = async (targetPage = 1, overrides = {}) => {
    setLoading(true);
    setError('');
    const filters = { from, to, actorRole, outcome, search, ...overrides };
    try {
      const response = await apiClient.get('/admin/activity', {
        params: {
          page: targetPage,
          pageSize: PAGE_SIZE,
          from: filters.from || undefined,
          to: filters.to || undefined,
          actorRole: filters.actorRole || undefined,
          outcome: filters.outcome || undefined,
          search: filters.search || undefined,
        },
      });
      setResult(response.data);
      setPage(targetPage);
    } catch (requestError) {
      setError(requestError?.statusCode === 503 ? t('admin.activityMongoUnavailable') : t('admin.activityHistoryLoadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPage(1); }, []);

  const items = result?.items || [];
  const pagination = result?.pagination || { page, pageSize: PAGE_SIZE, totalItems: 0, totalPages: 0 };
  const sourceLabel = result?.source === 'mongodb' ? t('admin.activitySourceMongo') : t('admin.activitySourceLocal');

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">{t('admin.activityHistoryTitle')}</h2>
        <p className="mt-1 text-sm text-earth-700">{t('admin.activityHistoryDescription')}</p>
        {result && <p className="mt-1 text-xs text-earth-600">{t('admin.activityRetention')}: {result.retentionDays} {t('admin.days')} · {sourceLabel}</p>}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => loadPage(page)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-gold-500/40 px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> {t('admin.refresh')}</button>
        <button type="button" onClick={() => downloadCsv(items)} disabled={!items.length || loading} className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Download className="h-3.5 w-3.5" /> {t('admin.activityExportPage')}</button>
      </div>
    </div>

    <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">{t('admin.activityCoverageNote')}</p>

    <form onSubmit={(event) => { event.preventDefault(); loadPage(1); }} className="grid gap-3 rounded-xl border border-gold-500/25 bg-white/60 p-4 sm:grid-cols-2 lg:grid-cols-6">
      <label className="text-xs font-medium text-earth-700">{t('admin.activityFrom')}<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1 block w-full rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-2" /></label>
      <label className="text-xs font-medium text-earth-700">{t('admin.activityTo')}<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1 block w-full rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-2" /></label>
      <label className="text-xs font-medium text-earth-700">{t('admin.activityRole')}<select value={actorRole} onChange={(event) => setActorRole(event.target.value)} className="mt-1 block w-full rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-2"><option value="">{t('admin.activityAnyRole')}</option>{['super_admin', 'admin', 'content_editor', 'vedic_scholar', 'scholar', 'pandit', 'astrologer', 'numerologist', 'user', 'guest', 'anonymous'].map((role) => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}</select></label>
      <label className="text-xs font-medium text-earth-700">{t('admin.activityOutcome')}<select value={outcome} onChange={(event) => setOutcome(event.target.value)} className="mt-1 block w-full rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-2"><option value="">{t('admin.activityAnyOutcome')}</option><option value="success">{t('admin.activitySuccess')}</option><option value="denied_or_failed">{t('admin.activityDeniedOrFailed')}</option></select></label>
      <label className="text-xs font-medium text-earth-700 sm:col-span-2">{t('admin.activitySearch')}<input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={80} placeholder={t('admin.activitySearchPlaceholder')} className="mt-1 block w-full rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-2" /></label>
      <div className="flex items-end"><button type="submit" disabled={loading} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Search className="h-3.5 w-3.5" /> {t('admin.activityApplyFilters')}</button></div>
    </form>

    {error && <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}<button type="button" onClick={() => loadPage(page)} className="ml-2 font-semibold underline">{t('admin.tryAgain')}</button></div>}
    {loading && <p className="text-sm text-earth-600" role="status">{t('admin.activityLoading')}</p>}
    {!loading && !error && !items.length && <div className="rounded-xl border border-gold-500/25 bg-white/60 p-5 text-sm text-earth-700">{t('admin.activityEmpty')}</div>}

    {!!items.length && <>
      <div className="overflow-x-auto rounded-xl border border-gold-500/25">
        <table className="w-full min-w-[1050px] text-left text-xs">
          <thead className="bg-ivory-100 text-maroon-900"><tr>{[t('admin.activityWhen'), t('admin.activityActor'), t('admin.activityRole'), t('admin.activityAction'), t('admin.activityModule'), t('admin.activityRecord'), t('admin.activityChangedFields'), t('admin.activityResult')].map((heading) => <th key={heading} className="px-3 py-2.5 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-gold-500/15 bg-white/60">{items.map((item) => <tr key={item.id}>
            <td className="px-3 py-2.5 text-earth-700">{new Date(item.createdAt).toLocaleString()}</td>
            <td className="px-3 py-2.5 text-earth-700"><span className="font-semibold">{item.actorName || item.actorId || '—'}</span>{item.actorName && item.actorId && <span className="mt-0.5 block break-all font-mono text-[10px] text-earth-500">{item.actorId}</span>}</td>
            <td className="px-3 py-2.5 text-earth-700">{item.actorRole}</td>
            <td className="px-3 py-2.5 font-semibold text-maroon-900">{item.action || item.type}<span className="mt-0.5 block text-[10px] font-normal text-earth-500">{item.method}</span></td>
            <td className="px-3 py-2.5 text-earth-700">{item.resourceType || item.routeGroup}</td>
            <td className="px-3 py-2.5 break-all font-mono text-earth-700">{item.targetRecordId ? <><span>{item.targetRecordType || 'record'} · {item.targetRecordId}</span>{item.targetField && <span className="mt-0.5 block text-[10px]">Field: {item.targetField}</span>}{item.assetId && <span className="mt-0.5 block text-[10px]">Asset: {item.assetId}</span>}</> : item.resourceId || '—'}</td>
            <td className="px-3 py-2.5 text-earth-700">{item.changedFields?.length ? item.changedFields.join(', ') : '—'}</td>
            <td className="px-3 py-2.5 text-earth-700">{item.outcome}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-earth-700">
        <p>{t('admin.activityShowing')} {items.length} / {pagination.totalItems}</p>
        <div className="flex items-center gap-2"><button type="button" onClick={() => loadPage(Math.max(1, page - 1))} disabled={loading || page <= 1} className="rounded-lg border border-gold-500/40 px-3 py-1.5 font-semibold disabled:opacity-50">{t('admin.activityPrevious')}</button><span>{t('admin.activityPage')} {pagination.page} / {Math.max(1, pagination.totalPages)}</span><button type="button" onClick={() => loadPage(page + 1)} disabled={loading || page >= pagination.totalPages} className="rounded-lg border border-gold-500/40 px-3 py-1.5 font-semibold disabled:opacity-50">{t('admin.activityNext')}</button></div>
      </div>
    </>}
  </section>;
}

export default AdminActivityHistoryPanel;
