import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { apiClient } from '../../services/api.js';

const LANGUAGES = [['en', 'English'], ['ne', 'Nepali'], ['hi', 'Hindi'], ['sa', 'Sanskrit']];
const OBSERVANCES = ['Ekadashi', 'Purnima', 'Amavasya', 'Sankranti', 'Chaturthi', 'Pradosh', 'Shivaratri', 'Festival', 'Vrata', 'Muhurta'];
const fieldClass = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';
const emptyLocalized = () => ({ en: '', ne: '', hi: '', sa: '' });
const blankEvent = () => ({
  gregorianDate: '',
  bikramSambat: { year: 2083, month: 1, monthName: emptyLocalized(), day: 1 },
  panchanga: {
    tithi: emptyLocalized(), paksha: 'Shukla', nakshatra: emptyLocalized(),
    yoga: emptyLocalized(), karana: emptyLocalized(), sunrise: '06:38 AM', sunset: '05:12 PM',
  },
  specialObservances: [],
  festivals: [],
  isAuspiciousMuhurta: false,
  sourceCitation: '',
});
const recordId = (record) => String(record?._id ?? record?.id ?? '');
const statusLabel = (record) => record.status || (record.sourceVerified ? 'published' : 'draft');
const pathValue = (record, path) => path.split('.').reduce((value, key) => value?.[key], record);

function LocalizedFields({ label, value = {}, onChange, requiredEnglish = false, maxLength = 1200 }) {
  return <fieldset className="grid gap-2 rounded-lg border border-gold-500/20 p-3 sm:grid-cols-2">
    <legend className="px-1 text-xs font-semibold text-earth-800">{label}</legend>
    {LANGUAGES.map(([code, name]) => <label key={code} className="text-[11px] font-semibold text-earth-700">{name}{requiredEnglish && code === 'en' && <span aria-hidden="true"> *</span>}
      <input required={requiredEnglish && code === 'en'} maxLength={maxLength} value={value?.[code] || ''} onChange={(event) => onChange(code, event.target.value)} className={fieldClass} />
    </label>)}
  </fieldset>;
}

const formFromRecord = (record) => {
  const blank = blankEvent();
  return {
    ...blank,
    gregorianDate: record.gregorianDate || '',
    bikramSambat: { ...blank.bikramSambat, ...(record.bikramSambat || {}), monthName: { ...blank.bikramSambat.monthName, ...(record.bikramSambat?.monthName || {}) } },
    panchanga: {
      ...blank.panchanga,
      ...(record.panchanga || {}),
      tithi: { ...blank.panchanga.tithi, ...(record.panchanga?.tithi || {}) },
      nakshatra: { ...blank.panchanga.nakshatra, ...(record.panchanga?.nakshatra || {}) },
      yoga: { ...blank.panchanga.yoga, ...(record.panchanga?.yoga || {}) },
      karana: { ...blank.panchanga.karana, ...(record.panchanga?.karana || {}) },
    },
    specialObservances: [...(record.specialObservances || [])],
    festivals: (record.festivals || []).map((festival) => ({
      name: { ...emptyLocalized(), ...(festival.name || {}) },
      description: { ...emptyLocalized(), ...(festival.description || {}) },
    })),
    isAuspiciousMuhurta: Boolean(record.isAuspiciousMuhurta),
    sourceCitation: record.sourceCitation || '',
  };
};

export default function AdminCalendarEventsPanel() {
  const dispatch = useDispatch();
  const [records, setRecords] = useState([]);
  const [draft, setDraft] = useState(blankEvent);
  const [editingId, setEditingId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiClient.get('/admin/calendar-events');
      setRecords(response.data || []);
    } catch (requestError) {
      setError(requestError.message || 'Calendar events could not be loaded.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const visibleRecords = useMemo(() => records.filter((record) => {
    const status = statusLabel(record);
    const matchesStatus = statusFilter === 'all' || status === statusFilter;
    const haystack = [record.gregorianDate, record.bikramSambat?.monthName?.en, record.panchanga?.tithi?.en,
      record.panchanga?.nakshatra?.en, ...(record.festivals || []).map((festival) => festival.name?.en),
      ...(record.specialObservances || [])].join(' ').toLowerCase();
    return matchesStatus && haystack.includes(search.trim().toLowerCase());
  }), [records, statusFilter, search]);

  const reset = () => { setDraft(blankEvent()); setEditingId(''); setError(''); };
  const setPath = (path, value) => setDraft((current) => {
    const next = { ...current };
    const keys = path.split('.');
    let target = next;
    for (const key of keys.slice(0, -1)) {
      target[key] = { ...target[key] };
      target = target[key];
    }
    target[keys.at(-1)] = value;
    return next;
  });
  const updateLocalized = (path, language, text) => setDraft((current) => {
    const keys = path.split('.');
    const next = { ...current };
    let target = next;
    for (const key of keys.slice(0, -1)) {
      target[key] = Array.isArray(target[key]) ? [...target[key]] : { ...target[key] };
      target = target[key];
    }
    const key = keys.at(-1);
    target[key] = { ...target[key], [language]: text };
    return next;
  });
  const startEdit = (record) => {
    setEditingId(recordId(record));
    setDraft(formFromRecord(record));
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveDraft = async (event) => {
    event.preventDefault();
    const currentRecord = records.find((record) => recordId(record) === editingId);
    if (currentRecord && statusLabel(currentRecord) === 'published'
      && !window.confirm('Saving edits returns this event to draft and removes the current version from the public calendar. Continue?')) return;
    setSaving(true);
    setError('');
    try {
      if (editingId) await apiClient.patch(`/admin/calendar-events/${encodeURIComponent(editingId)}`, draft);
      else await apiClient.post('/admin/calendar-events', draft);
      dispatch(showToast({ type: 'success', message: 'Calendar event saved as a draft.' }));
      reset();
      await load();
    } catch (requestError) {
      setError(requestError.message || 'Calendar event could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const transition = async (record, action) => {
    const id = encodeURIComponent(recordId(record));
    const label = record.festivals?.[0]?.name?.en || record.gregorianDate;
    const prompts = {
      approve: `Approve “${label}” after checking its date and Panchanga details against the cited source?`,
      publish: `Publish approved event “${label}” to the public calendar?`,
      unpublish: `Unpublish “${label}” and return it to draft?`,
      archive: `Archive “${label}”? It will no longer appear in the public calendar.`,
      delete: `Permanently delete this unpublished calendar event? This cannot be undone.`,
    };
    const pastTense = { approve: 'approved', publish: 'published', unpublish: 'unpublished', archive: 'archived', delete: 'deleted' }[action];
    if (!window.confirm(prompts[action])) return;
    setSaving(true);
    setError('');
    try {
      if (action === 'delete') await apiClient.delete(`/admin/calendar-events/${id}`);
      else if (action === 'approve') await apiClient.post(`/admin/calendar-events/${id}/approve`, { confirmSourceReviewed: true });
      else if (action === 'publish') await apiClient.post(`/admin/calendar-events/${id}/publish`, { confirmPublication: true });
      else await apiClient.post(`/admin/calendar-events/${id}/${action}`);
      dispatch(showToast({ type: 'success', message: `Calendar event ${action === 'unpublish' ? 'returned to its approved review state' : pastTense}.` }));
      await load();
    } catch (requestError) {
      setError(requestError.message || `Calendar event could not be ${pastTense}.`);
    } finally {
      setSaving(false);
    }
  };

  return <section id="admin-calendar-events" className="sacred-manuscript-card scroll-mt-6 space-y-5 rounded-2xl p-5 sm:p-6">
    <header>
      <h2 className="font-sacred text-2xl font-bold text-maroon-900">Calendar events · source-reviewed publishing</h2>
      <p className="mt-1 max-w-4xl text-sm text-earth-700">Create and review Bikram Sambat / Gregorian calendar records. New records follow draft → approved → published; source review and publication are recorded separately. Legacy source-verified entries are preserved. File uploads are unavailable until secure storage is configured.</p>
    </header>

    <form onSubmit={saveDraft} className="space-y-4 rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
      <h3 className="font-semibold text-maroon-900">{editingId ? 'Edit calendar event' : 'Create calendar-event draft'}</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-earth-800">Gregorian date (AD)
          <input required type="date" value={draft.gregorianDate} onChange={(event) => setPath('gregorianDate', event.target.value)} className={fieldClass} />
        </label>
        <label className="text-xs font-semibold text-earth-800">Bikram Sambat year
          <input required type="number" min="1978" max="2099" value={draft.bikramSambat.year} onChange={(event) => setPath('bikramSambat.year', Number(event.target.value))} className={fieldClass} />
        </label>
        <label className="text-xs font-semibold text-earth-800">BS month number
          <input required type="number" min="1" max="12" value={draft.bikramSambat.month} onChange={(event) => setPath('bikramSambat.month', Number(event.target.value))} className={fieldClass} />
        </label>
        <label className="text-xs font-semibold text-earth-800">BS day
          <input required type="number" min="1" max="32" value={draft.bikramSambat.day} onChange={(event) => setPath('bikramSambat.day', Number(event.target.value))} className={fieldClass} />
        </label>
      </div>
      <LocalizedFields label="Bikram Sambat month name" requiredEnglish value={draft.bikramSambat.monthName} onChange={(language, text) => updateLocalized('bikramSambat.monthName', language, text)} maxLength={80} />

      <div className="grid gap-3 sm:grid-cols-2">
        <LocalizedFields label="Tithi" requiredEnglish value={draft.panchanga.tithi} onChange={(language, text) => updateLocalized('panchanga.tithi', language, text)} maxLength={150} />
        <LocalizedFields label="Nakshatra" requiredEnglish value={draft.panchanga.nakshatra} onChange={(language, text) => updateLocalized('panchanga.nakshatra', language, text)} maxLength={150} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-earth-800">Paksha
          <select value={draft.panchanga.paksha} onChange={(event) => setPath('panchanga.paksha', event.target.value)} className={fieldClass}><option value="Shukla">Shukla</option><option value="Krishna">Krishna</option></select>
        </label>
        <label className="text-xs font-semibold text-earth-800">Sunrise (12-hour)
          <input required pattern="(0[1-9]|1[0-2]):[0-5][0-9] (AM|PM)" placeholder="06:38 AM" value={draft.panchanga.sunrise} onChange={(event) => setPath('panchanga.sunrise', event.target.value)} className={fieldClass} />
        </label>
        <label className="text-xs font-semibold text-earth-800">Sunset (12-hour)
          <input required pattern="(0[1-9]|1[0-2]):[0-5][0-9] (AM|PM)" placeholder="05:12 PM" value={draft.panchanga.sunset} onChange={(event) => setPath('panchanga.sunset', event.target.value)} className={fieldClass} />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-xs font-semibold text-earth-800"><input type="checkbox" checked={draft.isAuspiciousMuhurta} onChange={(event) => setPath('isAuspiciousMuhurta', event.target.checked)} /> Auspicious muhurta</label>
      </div>
      <details className="rounded-lg border border-gold-500/20 p-3">
        <summary className="cursor-pointer text-xs font-semibold text-maroon-900">Optional yoga and karana</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <LocalizedFields label="Yoga" value={draft.panchanga.yoga} onChange={(language, text) => updateLocalized('panchanga.yoga', language, text)} maxLength={150} />
          <LocalizedFields label="Karana" value={draft.panchanga.karana} onChange={(language, text) => updateLocalized('panchanga.karana', language, text)} maxLength={150} />
        </div>
      </details>

      <fieldset className="rounded-lg border border-gold-500/20 p-3">
        <legend className="px-1 text-xs font-semibold text-earth-800">Special observances</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{OBSERVANCES.map((observance) => <label key={observance} className="flex items-center gap-2 text-xs text-earth-700"><input type="checkbox" checked={draft.specialObservances.includes(observance)} onChange={(event) => setPath('specialObservances', event.target.checked ? [...draft.specialObservances, observance] : draft.specialObservances.filter((item) => item !== observance))} />{observance}</label>)}</div>
      </fieldset>

      <div className="space-y-3 rounded-lg border border-gold-500/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-xs font-semibold text-earth-800">Festival details</h4><button type="button" onClick={() => setDraft((current) => ({ ...current, festivals: [...current.festivals, { name: emptyLocalized(), description: emptyLocalized() }] }))} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold">Add festival</button></div>
        {draft.festivals.length === 0 && <p className="text-xs text-earth-600">No festival title is required for non-festival observances.</p>}
        {draft.festivals.map((festival, index) => <div key={`festival-${index}`} className="space-y-2 rounded-lg bg-white/70 p-3">
          <div className="flex items-center justify-between"><p className="text-xs font-semibold text-maroon-900">Festival {index + 1}</p><button type="button" onClick={() => setDraft((current) => ({ ...current, festivals: current.festivals.filter((_, itemIndex) => itemIndex !== index) }))} className="text-xs font-semibold text-red-800">Remove</button></div>
          <LocalizedFields label="Festival name" requiredEnglish value={festival.name} onChange={(language, text) => updateLocalized(`festivals.${index}.name`, language, text)} maxLength={240} />
          <div className="grid gap-2 sm:grid-cols-2">{LANGUAGES.map(([language, name]) => <label key={language} className="text-[11px] font-semibold text-earth-700">Description ({name})
            <textarea rows="2" maxLength="2000" value={festival.description?.[language] || ''} onChange={(event) => updateLocalized(`festivals.${index}.description`, language, event.target.value)} className={fieldClass} />
          </label>)}</div>
        </div>)}
      </div>

      <label className="block text-xs font-semibold text-earth-800">Source citation (required before publication)
        <textarea rows="3" maxLength="4000" value={draft.sourceCitation} onChange={(event) => setPath('sourceCitation', event.target.value)} placeholder="Name the source and provide its URL or publication details." className={fieldClass} />
      </label>
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save as draft' : 'Create draft'}</button>
        {editingId && <button type="button" onClick={reset} className="rounded-xl border border-gold-500/40 px-4 py-2.5 text-sm">Cancel</button>}
      </div>
    </form>

    <div>
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="font-semibold text-maroon-900">Calendar records ({visibleRecords.length})</h3><p className="mt-1 text-xs text-earth-600">Public calendar results include published source-verified events only.</p></div><div className="flex flex-wrap gap-2">
        <label className="text-[11px] font-semibold text-earth-700">Status<select aria-label="Calendar event status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="ml-1 rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-xs"><option value="all">All</option><option value="draft">Draft</option><option value="approved">Approved</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
        <input aria-label="Search calendar events" placeholder="Search date or observance" value={search} onChange={(event) => setSearch(event.target.value)} className="rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-xs" />
        <button type="button" onClick={load} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold">Refresh</button>
      </div></div>
      {loading ? <p className="mt-3 text-sm text-earth-600">Loading calendar events…</p> : visibleRecords.length === 0 ? <p className="mt-3 rounded-lg bg-ivory-100 p-4 text-sm text-earth-700">No calendar events match this filter.</p> : <div className="mt-3 space-y-2">{visibleRecords.map((record) => {
        const status = statusLabel(record);
        const label = record.festivals?.[0]?.name?.en || record.panchanga?.tithi?.en || record.gregorianDate;
        return <article key={recordId(record)} className="rounded-xl border border-gold-500/25 bg-white/70 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="font-semibold text-maroon-900">{label}</h4><span className="rounded-full bg-maroon-800/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-maroon-800">{status}</span></div>
            <p className="mt-1 text-xs text-earth-700">{record.gregorianDate} AD · {record.bikramSambat?.year}-{String(record.bikramSambat?.month || '').padStart(2, '0')}-{String(record.bikramSambat?.day || '').padStart(2, '0')} BS · {record.panchanga?.tithi?.en} · {record.panchanga?.nakshatra?.en}</p>
            <p className="mt-1 text-[11px] text-earth-600">{(record.specialObservances || []).join(' · ') || 'No observance label'}{record.sourceCitation ? ` · Source: ${record.sourceCitation}` : ' · No source citation yet'}</p>
            {record.approvedBy && <p className="mt-1 text-[10px] text-earth-500">Source-reviewed by {record.approvedBy}{record.approvedAt ? ` · ${new Date(record.approvedAt).toLocaleString()}` : ''}</p>}
            {record.publishedBy && <p className="mt-1 text-[10px] text-earth-500">Published by {record.publishedBy}{record.publishedAt ? ` · ${new Date(record.publishedAt).toLocaleString()}` : ''}</p>}
          </div><div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => startEdit(record)} disabled={saving} className="rounded-lg border border-gold-500/40 px-2.5 py-1.5 text-xs font-semibold">Edit</button>
            {status === 'draft' && <button type="button" onClick={() => transition(record, 'approve')} disabled={saving || !String(record.sourceCitation || '').trim()} title={!record.sourceCitation ? 'Add a source citation before approval' : ''} className="rounded-lg border border-blue-700/40 px-2.5 py-1.5 text-xs font-semibold text-blue-900 disabled:opacity-40">Approve</button>}
            {status === 'approved' && <button type="button" onClick={() => transition(record, 'publish')} disabled={saving} className="rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Publish</button>}
            {status === 'published' && <button type="button" onClick={() => transition(record, 'unpublish')} disabled={saving} className="rounded-lg border border-amber-500/50 px-2.5 py-1.5 text-xs font-semibold text-amber-900">Unpublish</button>}
            {status !== 'archived' && <button type="button" onClick={() => transition(record, 'archive')} disabled={saving} className="rounded-lg border border-earth-400/50 px-2.5 py-1.5 text-xs font-semibold text-earth-700">Archive</button>}
            {status !== 'published' && <button type="button" onClick={() => transition(record, 'delete')} disabled={saving} className="rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-semibold text-red-800">Delete</button>}
          </div></div>
        </article>;
      })}</div>}
    </div>
  </section>;
}
