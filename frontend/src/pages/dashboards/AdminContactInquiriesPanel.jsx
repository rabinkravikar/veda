import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/api.js';

const FIELD = 'rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-xs';

export default function AdminContactInquiriesPanel() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const load = async ({ requestedPage = 1, append = false } = {}) => {
    if (append) setLoadingMore(true); else setLoading(true);
    try {
      const response = await apiClient.get('/contact/admin', { params: { page: requestedPage, limit: 50 } });
      const result = response.data || {};
      setItems((current) => append ? [...current, ...(result.items || [])] : (result.items || []));
      setPage(result.page || requestedPage);
      setTotal(result.total || 0);
      setHasMore(Boolean(result.hasMore));
      setError('');
    }
    catch (requestError) { setError(requestError.message || 'Could not load contact inquiries.'); }
    finally { setLoading(false); setLoadingMore(false); }
  };
  useEffect(() => { load(); }, []);
  const updateStatus = async (item, status) => {
    try {
      const response = await apiClient.patch(`/contact/admin/${encodeURIComponent(item._id)}/status`, { status });
      setItems((current) => current.map((entry) => entry._id === item._id ? response.data : entry));
    } catch (requestError) { setError(requestError.message || 'Inquiry status could not be updated.'); }
  };

  return <section className="sacred-manuscript-card space-y-4 rounded-2xl p-6">
    <header className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-sacred text-2xl font-bold text-maroon-900">Contact inquiry inbox</h2><p className="mt-1 text-sm text-earth-700">Submissions are stored for administrator review. No email notification or response service is configured.</p></div><button type="button" onClick={load} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold text-maroon-900">Refresh</button></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {loading ? <p className="text-sm text-earth-600">Loading inquiries…</p> : items.length === 0 ? <p className="rounded-lg bg-ivory-100 p-4 text-sm text-earth-700">No inquiries have been submitted.</p> : <><p className="text-xs text-earth-600">Showing {items.length} of {total} inquiries · page {page}</p><div className="space-y-3">{items.map((item) => <article key={item._id} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-maroon-900">{item.name} · {item.subject.replaceAll('_', ' ')}</h3><a className="text-xs text-maroon-800 underline" href={`mailto:${item.email}`}>{item.email}</a><p className="mt-1 text-[11px] text-earth-600">{new Date(item.createdAt).toLocaleString()}</p></div><select aria-label={`Inquiry status for ${item.name}`} value={item.status} onChange={(event) => updateStatus(item, event.target.value)} className={FIELD}><option value="new">New</option><option value="in_review">In review</option><option value="resolved">Resolved</option></select></div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-earth-800">{item.message}</p>
    </article>)}</div>{hasMore && <button type="button" disabled={loadingMore} onClick={() => load({ requestedPage: page + 1, append: true })} className="rounded-lg border border-gold-500/40 px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">{loadingMore ? 'Loading…' : 'Load older inquiries'}</button>}</>}
  </section>;
}
