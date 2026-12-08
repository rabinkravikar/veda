import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiClient } from '../../services/api.js';
import { useTranslation } from '../../i18n/index.js';

const formatNumber = (value) => value === null || value === undefined ? '—' : new Intl.NumberFormat().format(value);
const label = (value) => String(value || '').replaceAll('_', ' ');

function MetricCard({ title, value, detail }) {
  return <article className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-earth-600">{title}</p>
    <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{value}</p>
    {detail && <p className="mt-1 text-xs text-earth-600">{detail}</p>}
  </article>;
}

function Breakdown({ title, values = {}, noRecords }) {
  return <div className="rounded-xl border border-gold-500/25 bg-white/60 p-4">
    <h3 className="font-semibold text-maroon-900">{title}</h3>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{Object.entries(values).length ? Object.entries(values).map(([key, value]) => <div key={key} className="rounded-lg bg-ivory-100 px-3 py-2"><p className="text-[11px] capitalize text-earth-600">{label(key)}</p><p className="font-semibold text-maroon-900">{formatNumber(value)}</p></div>) : <p className="col-span-full text-xs text-earth-600">{noRecords}</p>}</div>
  </div>;
}

function Availability({ title, item, unavailable, reason }) {
  if (!item?.unavailable) return null;
  return <div className="rounded-xl border border-amber-300 bg-amber-50 p-4"><h3 className="font-semibold text-amber-950">{title}: {unavailable}</h3><p className="mt-1 text-xs text-amber-900">{reason}</p></div>;
}

function CurrencyBreakdown({ title, values = {}, noRecords, recordCount, countLabel }) {
  return <div className="rounded-xl border border-gold-500/25 bg-white/60 p-4"><h3 className="font-semibold text-maroon-900">{title}</h3>{recordCount !== undefined && <p className="mt-1 text-xs text-earth-600">{formatNumber(recordCount)} {countLabel}</p>}<div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries(values).length ? Object.entries(values).map(([currency, amount]) => <MetricCard key={currency} title={currency} value={Number(amount).toFixed(2)} />) : <p className="col-span-full text-xs text-earth-600">{noRecords}</p>}</div></div>;
}

function PopularContent({ title, items = [], noRecords }) {
  return <div className="rounded-xl border border-gold-500/25 bg-white/60 p-4"><h3 className="font-semibold text-maroon-900">{title}</h3>{items.length ? <ul className="mt-3 space-y-2">{items.map((item) => <li key={item.contentKey} className="flex items-center justify-between gap-3 rounded-lg bg-ivory-100 px-3 py-2 text-xs"><span className="break-all text-earth-700">{item.contentKey}</span><span className="shrink-0 font-semibold text-maroon-900">{formatNumber(item.count)}</span></li>)}</ul> : <p className="mt-3 text-xs text-earth-600">{noRecords}</p>}</div>;
}

export function AdminAnalyticsPanel() {
  const { t } = useTranslation();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try { const response = await apiClient.get('/admin/analytics'); setAnalytics(response.data); }
    catch { setError(t('admin.analyticsLoadError')); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const downloadCsv = async () => {
    setDownloading(true);
    try {
      const response = await apiClient.get('/admin/analytics.csv', { responseType: 'blob' });
      const blob = response.data instanceof Blob ? response.data : new Blob([response.data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'veda-dharma-admin-analytics.csv'; anchor.click(); URL.revokeObjectURL(url);
    } catch { setError(t('admin.analyticsDownloadError')); }
    finally { setDownloading(false); }
  };

  if (loading) return <section className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-600">{t('admin.loadingAnalytics')}</section>;
  if (error) return <section className="sacred-manuscript-card rounded-2xl p-6"><p className="text-sm text-red-800" role="alert">{error}</p><button type="button" onClick={load} className="mt-3 rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white">{t('admin.tryAgain')}</button></section>;
  if (!analytics) return null;

  return <section className="sacred-manuscript-card space-y-6 rounded-2xl p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-saffron-600" /><h2 className="font-sacred text-2xl font-bold text-maroon-900">{t('admin.analyticsTitle')}</h2></div><p className="mt-1 text-sm text-earth-700">{t('admin.analyticsDescription')}</p></div>
      <div className="flex gap-2"><button type="button" onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-gold-500/40 px-3 py-2 text-xs font-semibold text-maroon-900"><RefreshCw className="h-3.5 w-3.5" /> {t('admin.refresh')}</button><button type="button" onClick={downloadCsv} disabled={downloading} className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Download className="h-3.5 w-3.5" /> {downloading ? t('admin.preparing') : t('admin.downloadCsv')}</button></div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard title={t('admin.users')} value={formatNumber(analytics.users.total)} detail={`${formatNumber(analytics.users.active)} ${t('admin.active')}`} />
      <MetricCard title={t('admin.memberships')} value={formatNumber(analytics.memberships.total)} detail={t('admin.storedMemberships')} />
      <MetricCard title={t('admin.bookings')} value={formatNumber(analytics.bookings.total)} detail={t('admin.pujaBookingRecords')} />
      <MetricCard title={t('admin.consultations')} value={formatNumber(analytics.consultations.total)} detail={t('admin.consultationRecords')} />
      <MetricCard title={t('admin.failedPayments')} value={formatNumber(analytics.paymentFailures)} />
    </div>

    <div className="grid gap-4 lg:grid-cols-2"><Breakdown title={t('admin.usersByRole')} values={analytics.users.byRole} noRecords={t('admin.noStoredRecords')} /><Breakdown title={t('admin.membershipsByStatus')} values={analytics.memberships.byStatus} noRecords={t('admin.noStoredRecords')} /><Breakdown title={t('admin.bookingsByStatus')} values={analytics.bookings.byStatus} noRecords={t('admin.noStoredRecords')} /><Breakdown title={t('admin.consultationsByStatus')} values={analytics.consultations.byStatus} noRecords={t('admin.noStoredRecords')} /></div>

    <div className="grid gap-4 lg:grid-cols-2"><div className="space-y-4"><CurrencyBreakdown title={t('admin.verifiedRevenue')} values={analytics.revenue.byCurrency} noRecords={t('admin.noSucceededPayments')} recordCount={analytics.revenue.verifiedSucceededPayments} countLabel={t('admin.succeededPayments')} /><p className="text-xs text-earth-600">{t('admin.verifiedRevenueNote')}</p><CurrencyBreakdown title={t('admin.bookingRevenue')} values={analytics.revenue.bookingByCurrency} noRecords={t('admin.noBookingPayments')} /><CurrencyBreakdown title={t('admin.consultationRevenue')} values={analytics.revenue.consultationByCurrency} noRecords={t('admin.noConsultationPayments')} /></div><div className="space-y-4"><Breakdown title={t('admin.storedContentByType')} values={analytics.content.byType} noRecords={t('admin.noStoredRecords')} /><PopularContent title={t('admin.popularReadingContent')} items={analytics.content.anonymousEngagement.popularReadingContent} noRecords={t('admin.noPopularContent')} /><PopularContent title={t('admin.popularBookmarkedContent')} items={analytics.content.anonymousEngagement.popularBookmarkedContent} noRecords={t('admin.noPopularContent')} /></div></div>

    <div className="grid gap-4 lg:grid-cols-2"><Availability title={t('admin.freePaidBreakdown')} item={analytics.users.freePaidBreakdown} unavailable={t('admin.unavailable')} reason={t('admin.freePaidUnavailableReason')} /><Availability title={t('admin.sanghaMembers')} item={analytics.users.sanghaMembers} unavailable={t('admin.unavailable')} reason={t('admin.sanghaUnavailableReason')} /><Availability title={t('admin.subscriptionRevenue')} item={analytics.subscriptionRevenue} unavailable={t('admin.unavailable')} reason={t('admin.subscriptionRevenueUnavailableReason')} /><Availability title={t('admin.contentPurchases')} item={analytics.contentPurchases} unavailable={t('admin.unavailable')} reason={t('admin.contentPurchasesUnavailableReason')} /><Availability title={t('admin.popularSearches')} item={analytics.popularSearches} unavailable={t('admin.unavailable')} reason={t('admin.popularSearchesUnavailableReason')} /><Availability title={t('admin.renewalTracking')} item={analytics.renewalTracking} unavailable={t('admin.unavailable')} reason={t('admin.renewalUnavailableReason')} />{analytics.refunds.unavailable ? <Availability title={t('admin.refunds')} item={analytics.refunds} unavailable={t('admin.unavailable')} reason={t('admin.refundsUnavailableReason')} /> : <CurrencyBreakdown title={t('admin.refunds')} values={analytics.refunds.byCurrency} noRecords={t('admin.noRefunds')} recordCount={analytics.refunds.verifiedRefundedPayments} countLabel={t('admin.refundRecords')} />}<Availability title={t('admin.activity')} item={analytics.activity} unavailable={t('admin.unavailable')} reason={t('admin.activityUnavailableReason')} /></div>
    <p className="text-[11px] text-earth-600">{t('admin.anonymousEngagement')}: {formatNumber(analytics.content.anonymousEngagement.readingHistoryEvents)} {t('admin.readingHistoryEvents')} and {formatNumber(analytics.content.anonymousEngagement.bookmarkEvents)} {t('admin.bookmarks')}. {t('admin.noPii')}</p>
  </section>;
}

export default AdminAnalyticsPanel;
