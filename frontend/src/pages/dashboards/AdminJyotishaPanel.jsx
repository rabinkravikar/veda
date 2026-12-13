import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { apiClient } from '../../services/api.js';

const fieldClass = 'rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';
const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
};
const PDF_FIELD_GROUPS = [
  { title: 'Birth details and report identity', keys: ['birthName', 'birthDateAd', 'birthDateBs', 'birthTime', 'birthCountry', 'birthPlace', 'latitude', 'longitude', 'timezone', 'calculationMethod', 'ayanamsha', 'reportDate', 'reportId'] },
  { title: 'Lagna and Moon', keys: ['lagna', 'moonSign', 'moonNakshatra'] },
  { title: 'Divisional charts', keys: ['chartD1', 'chartD2', 'chartD3', 'chartD4', 'chartD7', 'chartD9', 'chartD10', 'chartD12', 'chartD16', 'chartD20', 'chartD24', 'chartD27', 'chartD30', 'chartD40', 'chartD45', 'chartD60'] },
  { title: 'Returned planetary fields', keys: ['planetaryLongitude', 'planetarySign', 'planetaryDegree', 'planetaryHouse', 'planetaryNakshatra', 'planetaryPada', 'planetaryMotionDirection', 'planetaryDailyMotion'] },
  { title: 'Other implemented data', keys: ['vimshottariDasha', 'ashtakavarga', 'currentTransits', 'introductoryInterpretation'] },
];
const STATUS_FILTERS = [
  { key: 'all', label: 'All features' },
  { key: 'free', label: 'Free' },
  { key: 'paid', label: 'Paid' },
  { key: 'disabled', label: 'Disabled' },
];

export default function AdminJyotishaPanel() {
  const dispatch = useDispatch();
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [downloadAuditRows, setDownloadAuditRows] = useState([]);
  const [downloadAuditLoading, setDownloadAuditLoading] = useState(true);
  const [downloadAuditError, setDownloadAuditError] = useState('');
  const [guestId, setGuestId] = useState('');
  const [loadedGuestId, setLoadedGuestId] = useState('');
  const [guestSessionExpiresAt, setGuestSessionExpiresAt] = useState('');
  const [guestPdfAccess, setGuestPdfAccess] = useState({ enabled: false, allowedFields: [], expiresAt: '', downloadLimit: '' });
  const [guestAccessBusy, setGuestAccessBusy] = useState(false);
  const [guestAccessMessage, setGuestAccessMessage] = useState('');

  const load = () => apiClient.get('/admin/jyotisha-settings')
    .then((response) => setConfig(response.data || null))
    .catch((error) => dispatch(showToast({ type: 'error', message: error.message || 'Could not load Jyotisha settings.' })))
    .finally(() => setLoading(false));

  const loadDownloadAudit = () => {
    setDownloadAuditLoading(true);
    setDownloadAuditError('');
    return apiClient.get('/admin/jyotisha-report-downloads')
      .then((response) => setDownloadAuditRows(Array.isArray(response.data?.items) ? response.data.items : []))
      .catch((error) => {
        setDownloadAuditRows([]);
        setDownloadAuditError(error.message || 'Could not load PDF download history.');
      })
      .finally(() => setDownloadAuditLoading(false));
  };

  useEffect(() => { load(); loadDownloadAudit(); }, []);

  const assignments = useMemo(() => Object.entries(config?.featureAccess || {}), [config]);
  const counts = useMemo(() => assignments.reduce((result, [, assignment]) => {
    result.all += 1;
    if (Object.hasOwn(result, assignment)) result[assignment] += 1;
    return result;
  }, { all: 0, free: 0, paid: 0, disabled: 0 }), [assignments]);
  const filteredAssignments = useMemo(() => assignments.filter(([, assignment]) => statusFilter === 'all' || assignment === statusFilter), [assignments, statusFilter]);
  const pdfOptions = config?.pdfContent || {};
  const enabledPdfCount = Object.values(pdfOptions).filter(Boolean).length;
  const visibility = config?.publicVisibility || {};

  const updateFeature = (key, value) => setConfig((current) => ({
    ...current,
    featureAccess: { ...current.featureAccess, [key]: value },
  }));
  const updateOption = (group, key, value) => setConfig((current) => ({
    ...current,
    [group]: { ...current[group], [key]: value },
  }));

  const loadGuestPdfAccess = async () => {
    const cleanGuestId = guestId.trim();
    if (!cleanGuestId) { setGuestAccessMessage('Enter the Guest ID shown in the guest Kundali workspace.'); return; }
    setGuestAccessBusy(true);
    setGuestAccessMessage('');
    try {
      const response = await apiClient.get(`/admin/guest-sessions/${encodeURIComponent(cleanGuestId)}/pdf-access`);
      const assignment = response.data || {};
      setGuestId(assignment.guestId || cleanGuestId);
      setLoadedGuestId(assignment.guestId || cleanGuestId);
      setGuestSessionExpiresAt(assignment.sessionExpiresAt || '');
      setGuestPdfAccess({
        enabled: Boolean(assignment.pdfAccess?.enabled),
        allowedFields: Array.isArray(assignment.pdfAccess?.allowedFields) ? assignment.pdfAccess.allowedFields : [],
        expiresAt: toLocalDateTimeInput(assignment.pdfAccess?.expiresAt),
        downloadLimit: Number.isInteger(assignment.pdfAccess?.downloadLimit) ? String(assignment.pdfAccess.downloadLimit) : '',
      });
      setGuestAccessMessage(`Loaded ${assignment.status || 'guest'} session. Its session expiry is ${assignment.sessionExpiresAt ? new Date(assignment.sessionExpiresAt).toLocaleString() : 'unavailable'}.`);
    } catch (error) {
      setGuestAccessMessage(error.message || 'Guest PDF assignment could not be loaded.');
    } finally {
      setGuestAccessBusy(false);
    }
  };

  const saveGuestPdfAccess = async () => {
    const cleanGuestId = guestId.trim();
    if (!cleanGuestId) { setGuestAccessMessage('Enter a Guest ID before saving.'); return; }
    if (loadedGuestId !== cleanGuestId) { setGuestAccessMessage('Load this guest assignment before saving changes.'); return; }
    setGuestAccessBusy(true);
    setGuestAccessMessage('');
    try {
      const response = await apiClient.patch(`/admin/guest-sessions/${encodeURIComponent(cleanGuestId)}/pdf-access`, {
        enabled: guestPdfAccess.enabled,
        allowedFields: guestPdfAccess.enabled ? guestPdfAccess.allowedFields : [],
        expiresAt: guestPdfAccess.enabled && guestPdfAccess.expiresAt ? new Date(guestPdfAccess.expiresAt).toISOString() : null,
        downloadLimit: guestPdfAccess.enabled && guestPdfAccess.downloadLimit ? Number(guestPdfAccess.downloadLimit) : null,
      });
      const assignment = response.data || {};
      setGuestSessionExpiresAt(assignment.sessionExpiresAt || '');
      setGuestAccessMessage(assignment.pdfAccess?.enabled ? 'Guest PDF assignment saved.' : 'Guest PDF access revoked.');
      await loadDownloadAudit();
      dispatch(showToast({ type: 'success', message: assignment.pdfAccess?.enabled ? 'Guest PDF access assigned.' : 'Guest PDF access revoked.' }));
    } catch (error) {
      setGuestAccessMessage(error.message || 'Guest PDF assignment could not be saved.');
    } finally {
      setGuestAccessBusy(false);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await apiClient.patch('/admin/jyotisha-settings', {
        isVisible: config.isVisible,
        featureAccess: config.featureAccess,
        pdfContent: config.pdfContent,
        publicVisibility: config.publicVisibility,
      });
      setConfig(response.data || config);
      dispatch(showToast({ type: 'success', message: 'Jyotisha, PDF, and user-display settings saved. Membership and server-side feature gates remain in force.' }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Jyotisha settings could not be saved.' }));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <section className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-600">Loading Jyotisha settings…</section>;
  if (!config) return null;

  return (
    <section className="sacred-manuscript-card space-y-6 rounded-2xl p-5 sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-saffron-700">Interactive administration</p>
        <h2 className="mt-1 font-sacred text-2xl font-bold text-maroon-900">Master Admin · Jyotisha Control Center</h2>
        <p className="mt-1 text-sm text-earth-700">Review feature assignments, tune user-facing sections, and choose which currently returned fields may appear in a printable PDF. These presentation settings never grant membership or reveal another user’s records.</p>
      </div>

      <div aria-label="Jyotisha feature summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <article className="rounded-xl border border-gold-500/25 bg-ivory-50 p-4"><p className="text-xs text-earth-600">Calculator module</p><p className="mt-1 text-lg font-bold text-maroon-900">{config.isVisible ? 'Visible' : 'Hidden'}</p><p className="mt-1 text-[11px] text-earth-600">Master switch</p></article>
        {STATUS_FILTERS.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={statusFilter === key} onClick={() => setStatusFilter(key)} className={`rounded-xl border p-4 text-left transition ${statusFilter === key ? 'border-maroon-700 bg-gold-100/70 ring-1 ring-maroon-700' : 'border-gold-500/25 bg-white hover:bg-ivory-100'}`}>
            <p className="text-xs text-earth-600">{label} assignment{key === 'all' ? 's' : ''}</p><p className="mt-1 text-2xl font-bold text-maroon-900">{counts[key]}</p><p className="mt-1 text-[11px] text-earth-600">Select to filter feature controls</p>
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <div className="rounded-xl border border-gold-500/25 bg-white/70 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="font-semibold text-maroon-900">Feature access map</h3><p className="mt-1 text-xs text-earth-600">Filter cards above; change each assignment below.</p></div>
            <label className="flex items-center gap-2 rounded-lg bg-ivory-100 px-3 py-2 text-xs font-semibold text-earth-800"><input type="checkbox" checked={Boolean(config.isVisible)} onChange={(event) => setConfig((current) => ({ ...current, isVisible: event.target.checked }))} /> Jyotisha module visible</label>
          </div>
          <div className="mt-3 space-y-2">
            {filteredAssignments.map(([key, assignment]) => (
              <label key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-500/20 bg-ivory-50 p-3 text-sm">
                <span className="font-medium text-earth-800">{config.featureLabels?.[key] || key}</span>
                <select aria-label={`Access assignment for ${config.featureLabels?.[key] || key}`} value={assignment} onChange={(event) => updateFeature(key, event.target.value)} className={fieldClass}>
                  <option value="free">Free</option><option value="paid">Paid (verified membership required)</option><option value="disabled">Disabled</option>
                </select>
              </label>
            ))}
            {!filteredAssignments.length && <p className="rounded-lg bg-ivory-100 p-3 text-xs text-earth-700">No features match this filter.</p>}
          </div>
        </div>

        <aside className="rounded-xl border border-gold-500/25 bg-ivory-50 p-4" aria-label="User-facing display preview">
          <h3 className="font-semibold text-maroon-900">User-facing display preview</h3>
          <p className="mt-1 text-xs leading-relaxed text-earth-700">A live preview of visibility choices, based on this configuration only—not personal chart data.</p>
          <div className="mt-3 space-y-2">
            {Object.entries(visibility).map(([key, enabled]) => (
              <div key={key} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs"><span>{config.publicVisibilityLabels?.[key] || key}</span><span className={`rounded-full px-2 py-1 font-semibold ${enabled ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-700'}`}>{enabled ? 'Shown' : 'Hidden'}</span></div>
            ))}
          </div>
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950">PDF selections apply only to data returned for that signed-in user under current server-side access. Unavailable sections, personal predictions, unverified remedies, and other users’ charts are never synthesized here.</p>
        </aside>
      </div>

      <form onSubmit={save} className="space-y-5">
        <section className="rounded-xl border border-gold-500/25 bg-white/70 p-4">
          <h3 className="font-semibold text-maroon-900">Public Jyotisha visibility</h3>
          <p className="mt-1 text-xs text-earth-600">These options control which public-page components are displayed. They do not override feature entitlement.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {Object.entries(config.publicVisibility || {}).map(([key, enabled]) => (
              <label key={key} className="flex items-center gap-2 rounded-lg bg-ivory-50 p-3 text-xs font-medium text-earth-800"><input type="checkbox" checked={Boolean(enabled)} onChange={(event) => updateOption('publicVisibility', key, event.target.checked)} />{config.publicVisibilityLabels?.[key] || key}</label>
            ))}
          </div>
        </section>

        <section aria-label="11-section report capability inventory" className="space-y-3 rounded-xl border border-gold-500/25 bg-ivory-50 p-4">
          <div><h3 className="font-semibold text-maroon-900">11-section report capability inventory · read-only</h3><p className="mt-1 text-xs leading-relaxed text-earth-700">Definition {config.reportCapabilitySnapshot?.version || 'unavailable'}. This is a status inventory, not a template or recipient assignment. “Partial” means limited returned facts only; unavailable interpretations, predictions, remedies, and uncertified astronomy are not generated.</p></div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {(config.reportCapabilitySnapshot?.sections || []).map((section) => (
              <article key={section.key} className="rounded-lg border border-gold-500/20 bg-white p-3">
                <div className="flex items-start justify-between gap-2"><h4 className="text-xs font-semibold text-earth-900">{section.number}. {section.title?.en || section.key}<span className="mt-1 block font-normal text-earth-600">{section.title?.ne || ''}</span></h4><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${section.capability === 'partial' ? 'bg-amber-100 text-amber-950' : 'bg-slate-100 text-slate-700'}`}>{section.capability === 'partial' ? 'Partial' : 'Not configured'}</span></div>
                <p className="mt-2 text-[11px] leading-relaxed text-earth-700">{section.reason?.en || ''}</p>
              </article>
            ))}
            {!config.reportCapabilitySnapshot?.sections?.length && <p className="rounded-lg bg-white p-3 text-xs text-earth-700">Capability inventory is unavailable.</p>}
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-gold-500/25 bg-white/70 p-4">
          <div><h3 className="font-semibold text-maroon-900">PDF content selection</h3><p className="mt-1 text-xs text-earth-600">{enabledPdfCount} of {Object.keys(pdfOptions).length} fields enabled. Each item is independent; the PDF includes it only when the result contains it and the signed-in user currently has access.</p></div>
          {PDF_FIELD_GROUPS.map((group) => (
            <fieldset key={group.title} className="rounded-lg border border-gold-500/20 bg-ivory-50 p-3">
              <legend className="px-1 text-xs font-semibold text-maroon-900">{group.title}</legend>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {group.keys.map((key) => (
                  <label key={key} className="flex items-start gap-2 rounded-md bg-white/80 p-2 text-xs text-earth-800"><input type="checkbox" checked={pdfOptions[key] !== false} onChange={(event) => updateOption('pdfContent', key, event.target.checked)} /><span>{config.pdfContentLabels?.[key] || key}</span></label>
                ))}
              </div>
            </fieldset>
          ))}
        </section>

        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">Accuracy and provider limits remain: local Lahiri values are approximate and not ephemeris-certified; numeric Ashtakavarga is not an interpretation. Detailed predictions, strength analysis, remedies, and unimplemented Dasha systems are not offered as PDF fields.</p>
        <button type="submit" disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:opacity-60">{saving ? 'Saving…' : 'Save Jyotisha dashboard settings'}</button>
      </form>
      <section aria-label="Guest PDF assignment" className="space-y-4 rounded-xl border border-gold-500/25 bg-white/70 p-4">
        <div><h3 className="font-semibold text-maroon-900">Guest PDF access assignments</h3><p className="mt-1 text-xs leading-relaxed text-earth-600">Look up a guest using the public Guest ID from their Kundali page. The ID is not a credential. Assign only selected fields; the guest-session expiry and current global PDF field settings remain enforced.</p></div>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="text-xs font-semibold text-earth-800">Guest ID<input value={guestId} onChange={(event) => { setGuestId(event.target.value); setLoadedGuestId(''); }} placeholder="gst_…" className={`${fieldClass} mt-1 w-full`} autoComplete="off" /></label>
          <button type="button" onClick={loadGuestPdfAccess} disabled={guestAccessBusy || !guestId.trim()} className="self-end rounded-lg border border-maroon-700 px-4 py-2 text-xs font-semibold text-maroon-800 disabled:opacity-50">{guestAccessBusy ? 'Loading…' : 'Load assignment'}</button>
        </div>
        {guestSessionExpiresAt && <p className="text-[11px] text-earth-600">Guest session expires {new Date(guestSessionExpiresAt).toLocaleString()}.</p>}
        <label className="flex items-center gap-2 rounded-lg bg-ivory-50 p-3 text-xs font-semibold text-earth-800"><input type="checkbox" checked={guestPdfAccess.enabled} onChange={(event) => setGuestPdfAccess((current) => ({ ...current, enabled: event.target.checked }))} /> Enable server-generated PDF access for this guest</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-earth-800">Optional access expiry<input type="datetime-local" value={guestPdfAccess.expiresAt} onChange={(event) => setGuestPdfAccess((current) => ({ ...current, expiresAt: event.target.value }))} className={`${fieldClass} mt-1 w-full`} /><span className="mt-1 block font-normal text-earth-600">Blank uses the guest-session expiry.</span></label>
          <label className="text-xs font-semibold text-earth-800">Maximum successful PDF downloads<input type="number" min="1" max="1000" step="1" value={guestPdfAccess.downloadLimit} onChange={(event) => setGuestPdfAccess((current) => ({ ...current, downloadLimit: event.target.value }))} placeholder="Unlimited" className={`${fieldClass} mt-1 w-full`} /><span className="mt-1 block font-normal text-earth-600">Blank means no additional quota.</span></label>
        </div>
        <div className="space-y-3">
          <p className="text-xs font-semibold text-maroon-900">Assigned PDF fields</p>
          {PDF_FIELD_GROUPS.map((group) => <fieldset key={group.title} className="rounded-lg border border-gold-500/20 bg-ivory-50 p-3"><legend className="px-1 text-xs font-semibold text-maroon-900">{group.title}</legend><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{group.keys.map((key) => { const selected = guestPdfAccess.allowedFields.includes(key); return <label key={key} className="flex items-start gap-2 rounded-md bg-white/80 p-2 text-xs text-earth-800"><input type="checkbox" checked={selected} disabled={!guestPdfAccess.enabled} onChange={(event) => setGuestPdfAccess((current) => ({ ...current, allowedFields: event.target.checked ? [...new Set([...current.allowedFields, key])] : current.allowedFields.filter((item) => item !== key) }))} /><span>{config.pdfContentLabels?.[key] || key}{pdfOptions[key] === false && <em className="ml-1 text-amber-800">(globally disabled)</em>}</span></label>; })}</div></fieldset>)}
        </div>
        <button type="button" onClick={saveGuestPdfAccess} disabled={guestAccessBusy || !guestId.trim() || loadedGuestId !== guestId.trim() || (guestPdfAccess.enabled && guestPdfAccess.allowedFields.length === 0)} className="rounded-lg bg-maroon-800 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{guestAccessBusy ? 'Saving…' : guestPdfAccess.enabled ? 'Save guest PDF assignment' : 'Revoke guest PDF access'}</button>
        {guestAccessMessage && <p role="status" className="text-xs text-earth-700">{guestAccessMessage}</p>}
      </section>
      <section aria-label="Recent Jyotisha PDF downloads" className="space-y-3 rounded-xl border border-gold-500/25 bg-white/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-semibold text-maroon-900">Recent server PDF downloads</h3><p className="mt-1 text-xs text-earth-600">Latest 100 events; this audit stores account or guest ID, report ID, time, language, and included field keys—not birth details or PDF contents.</p></div>
          <button type="button" onClick={loadDownloadAudit} disabled={downloadAuditLoading} className="rounded-lg border border-maroon-700 px-3 py-2 text-xs font-semibold text-maroon-800 disabled:opacity-50">{downloadAuditLoading ? 'Refreshing…' : 'Refresh history'}</button>
        </div>
        {downloadAuditError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{downloadAuditError}</p>}
        {downloadAuditLoading && <p className="text-sm text-earth-600">Loading audit history…</p>}
        {!downloadAuditLoading && !downloadAuditError && downloadAuditRows.length === 0 && <p className="rounded-lg bg-ivory-50 p-3 text-sm text-earth-600">No server PDF downloads recorded yet.</p>}
        {!downloadAuditLoading && downloadAuditRows.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[56rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2 pr-3">Downloaded</th><th className="pr-3">Owner</th><th className="pr-3">Report ID</th><th className="pr-3">Language</th><th className="pr-3">Included fields</th><th>Result</th></tr></thead><tbody className="divide-y divide-gold-500/15">{downloadAuditRows.map((item) => <tr key={item.id}><td className="py-2 pr-3 whitespace-nowrap">{item.downloadedAt ? new Date(item.downloadedAt).toLocaleString() : '—'}</td><td className="pr-3">{item.ownerType === 'guest' ? <><span>Guest session</span><span className="block font-mono text-[10px] text-earth-600">{item.guestId || 'Guest ID unavailable'}</span></> : <>{item.userName}{item.userEmail ? <span className="block text-[10px] text-earth-600">{item.userEmail}</span> : null}</>}</td><td className="pr-3 font-mono text-[10px]">{item.reportId || '—'}</td><td className="pr-3">{item.language || '—'}</td><td className="max-w-md pr-3 break-words">{Array.isArray(item.includedFields) ? item.includedFields.join(', ') : '—'}</td><td>{item.status || '—'}</td></tr>)}</tbody></table></div>}
      </section>
    </section>
  );
}
