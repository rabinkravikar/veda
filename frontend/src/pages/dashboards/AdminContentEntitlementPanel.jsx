import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/api.js';

const CONTENT_TYPES = [
  ['article', 'Article'],
  ['scripture', 'Scripture'],
  ['shloka', 'Shloka'],
  ['mantra', 'Mantra'],
  ['puja', 'Puja procedure'],
];
const FIELD_CLASS = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';
const displayDate = (value) => value ? new Date(value).toLocaleString() : 'Not recorded';
const userLabel = (user) => user ? `${user.fullName || 'Unnamed account'}${user.email ? ` · ${user.email}` : ''}` : 'Unknown account';

export default function AdminContentEntitlementPanel({ currentUserId }) {
  const [records, setRecords] = useState([]);
  const [contentType, setContentType] = useState('article');
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [contentId, setContentId] = useState('');
  const [externalReference, setExternalReference] = useState('');
  const [verificationNote, setVerificationNote] = useState('');
  const [revocationNotes, setRevocationNotes] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRecords = async () => {
    try {
      const response = await apiClient.get('/admin/content-entitlements');
      setRecords(Array.isArray(response.data) ? response.data : []);
    } catch (requestError) {
      setError(requestError.message || 'Could not load entitlement records.');
    }
  };

  const loadItems = async (type) => {
    setItems([]);
    setContentId('');
    try {
      const response = await apiClient.get('/admin/content-entitlements/items', { params: { contentType: type } });
      const nextItems = Array.isArray(response.data) ? response.data : [];
      setItems(nextItems);
      if (nextItems.length) setContentId(String(nextItems[0].contentId));
    } catch (requestError) {
      setError(requestError.message || 'Could not load eligible published content.');
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([loadRecords(), loadItems(contentType)]).finally(() => setLoading(false));
  }, []);

  const searchUsers = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const query = searchText.trim();
    if (query.length < 2) {
      setError('Enter at least two characters to search for a user.');
      return;
    }
    try {
      const response = await apiClient.get('/admin/content-entitlements/users', { params: { q: query } });
      const matches = (Array.isArray(response.data) ? response.data : [])
        .filter((candidate) => String(candidate.id) !== String(currentUserId || ''));
      setUsers(matches);
      setSelectedUserId(matches[0]?.id || '');
      if (!matches.length) setNotice('No eligible account matched; your own account is excluded and cannot receive a grant.');
    } catch (requestError) {
      setError(requestError.message || 'User search failed.');
    }
  };

  const changeContentType = async (type) => {
    setContentType(type);
    setError('');
    setNotice('');
    await loadItems(type);
  };

  const grant = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!selectedUserId || !contentId) {
      setError('Select both an eligible user and an eligible content item.');
      return;
    }
    if (String(selectedUserId) === String(currentUserId || '')) {
      setError('A Master Admin cannot grant an entitlement to their own account.');
      return;
    }
    setSaving(true);
    try {
      await apiClient.post('/admin/content-entitlements', {
        targetUserId: selectedUserId,
        contentType,
        contentId,
        externalPaymentReference: externalReference,
        verificationNote,
      });
      setNotice('Manual grant recorded. The app did not process or independently verify the external payment.');
      setExternalReference('');
      setVerificationNote('');
      await loadRecords();
    } catch (requestError) {
      setError(requestError.message || 'The entitlement could not be recorded.');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (record) => {
    const note = String(revocationNotes[record._id] || '').trim();
    if (note.length < 10) {
      setError('A revocation note of at least 10 characters is required.');
      return;
    }
    if (!window.confirm(`Revoke premium access to “${record.contentLabelAtGrant}”? The user will lose access, while the original grant and its audit history remain recorded.`)) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await apiClient.patch(`/admin/content-entitlements/${encodeURIComponent(record._id)}/revoke`, { revocationNote: note });
      setNotice('Entitlement revoked; the original grant and its audit history remain recorded.');
      setRevocationNotes((current) => ({ ...current, [record._id]: '' }));
      await loadRecords();
    } catch (requestError) {
      setError(requestError.message || 'The entitlement could not be revoked.');
    } finally {
      setSaving(false);
    }
  };

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-5 sm:p-6">
    <header>
      <h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Individual content entitlements</h2>
      <p className="mt-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950"><strong>Manual attestation only.</strong> Enter an external transaction/reference and the human verification note. This app does not process or independently verify payment, offers no checkout, and cannot confirm settlement or refund status. This record documents the Master Admin’s assertion; do not enter invented or unverified transactions.</p>
    </header>

    <form onSubmit={searchUsers} className="grid gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 sm:grid-cols-[1fr_auto]">
      <label className="text-xs font-semibold text-earth-800">Find an existing user by name or email
        <input minLength="2" maxLength="120" value={searchText} onChange={(event) => setSearchText(event.target.value)} className={FIELD_CLASS} placeholder="Name or email" />
      </label>
      <button type="submit" className="self-end rounded-lg bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white">Search users</button>
      {users.length > 0 && <label className="text-xs font-semibold text-earth-800 sm:col-span-2">Target user<select required value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)} className={FIELD_CLASS}><option value="">Select account</option>{users.map((candidate) => <option key={candidate.id} value={candidate.id}>{userLabel(candidate)}</option>)}</select></label>}
      {users.length > 0 && <p className="text-[11px] text-earth-600 sm:col-span-2">Your own account is excluded. The server independently rejects self-grants and validates the target user.</p>}
    </form>

    <form onSubmit={grant} className="grid gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 md:grid-cols-2">
      <h3 className="font-semibold text-maroon-900 md:col-span-2">Record a manual grant</h3>
      <label className="text-xs font-semibold text-earth-800">Content type<select value={contentType} onChange={(event) => changeContentType(event.target.value)} className={FIELD_CLASS}>{CONTENT_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="text-xs font-semibold text-earth-800">Eligible published content<select required value={contentId} onChange={(event) => setContentId(event.target.value)} className={FIELD_CLASS}><option value="">Choose content</option>{items.map((item) => <option key={item.contentId} value={item.contentId}>{item.label}</option>)}</select><span className="mt-1 block font-normal text-earth-600">Only reviewed/published items already configured with the individual_purchase access rule appear here.</span></label>
      <label className="text-xs font-semibold text-earth-800 md:col-span-2">External payment/reference ID<input required minLength="3" maxLength="300" value={externalReference} onChange={(event) => setExternalReference(event.target.value)} className={FIELD_CLASS} placeholder="Human-checked external reference" /></label>
      <label className="text-xs font-semibold text-earth-800 md:col-span-2">Verification note<textarea required minLength="10" maxLength="2000" rows="3" value={verificationNote} onChange={(event) => setVerificationNote(event.target.value)} className={FIELD_CLASS} placeholder="What was checked, by whom/source, and the basis for granting access" /></label>
      <button type="submit" disabled={saving || !selectedUserId || !contentId} className="rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 md:col-span-2">{saving ? 'Saving…' : 'Record grant (no payment is processed)'}</button>
    </form>

    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}

    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-sacred text-xl font-bold text-maroon-900">Grant and revocation audit trail</h3><button type="button" onClick={loadRecords} disabled={loading} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold text-maroon-900 disabled:opacity-50">Refresh</button></div>
      {loading ? <p className="mt-3 text-sm text-earth-600">Loading entitlement records…</p> : records.length === 0 ? <p className="mt-3 rounded-xl bg-ivory-100 p-4 text-sm text-earth-700">No manual entitlement records.</p> : <div className="mt-3 space-y-3">{records.map((record) => <article key={record._id} className="rounded-xl border border-gold-500/30 bg-white/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-semibold text-maroon-900">{record.contentLabelAtGrant}</h4><p className="mt-1 text-xs text-earth-600">{userLabel(record.targetUser)} · {record.contentType} · {record.status}</p></div><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${record.status === 'active' ? 'bg-emerald-100 text-emerald-900' : 'bg-earth-100 text-earth-700'}`}>{record.status}</span></div>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2"><div><dt className="font-semibold text-earth-700">External reference</dt><dd className="break-all text-earth-900">{record.externalPaymentReference}</dd></div><div><dt className="font-semibold text-earth-700">Grant recorded</dt><dd className="text-earth-900">{displayDate(record.grantedAt)} · {userLabel(record.grantedByUser)}</dd></div><div className="sm:col-span-2"><dt className="font-semibold text-earth-700">Human verification note</dt><dd className="whitespace-pre-wrap text-earth-900">{record.verificationNote}</dd></div></dl>
        <ol className="mt-3 space-y-2 border-l-2 border-gold-500/30 pl-3 text-[11px] text-earth-700">{(record.auditTrail || []).map((event, index) => <li key={`${event.action}-${index}`}><strong>{event.action === 'granted' ? 'Grant attested' : 'Grant revoked'}</strong> · {displayDate(event.recordedAt)} · {event.actorRole || 'actor'} ({event.actorId}){event.revocationNote && <p className="mt-0.5 whitespace-pre-wrap">Reason: {event.revocationNote}</p>}</li>)}</ol>
        {record.status === 'active' && <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]"><label className="text-xs font-semibold text-earth-800">Revocation note<textarea minLength="10" maxLength="2000" rows="2" value={revocationNotes[record._id] || ''} onChange={(event) => setRevocationNotes((current) => ({ ...current, [record._id]: event.target.value }))} className={FIELD_CLASS} placeholder="Why access is being revoked" /></label><button type="button" disabled={saving} onClick={() => revoke(record)} className="self-end rounded-lg border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-800 disabled:opacity-50">Revoke access</button></div>}
        {record.status === 'revoked' && <p className="mt-3 text-xs text-earth-600">Revoked {displayDate(record.revokedAt)} by {userLabel(record.revokedByUser)}. Note: {record.revocationNote}</p>}
      </article>)}</div>}
    </div>
  </section>;
}
