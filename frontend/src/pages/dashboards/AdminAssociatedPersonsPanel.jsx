import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/api.js';
import { useTranslation } from '../../i18n/index.js';

const PAGE_SIZE = 10;
const EMPTY_DRAFT = {
  name: '', relationship: 'other', gender: 'prefer_not_to_say', dateOfBirth: '', birthDateCalendar: 'ad',
  exactBirthTime: '', birthCountry: '', birthCountryCode: '', birthCity: '', birthRegion: '', birthSubregion: '',
  latitude: '', longitude: '', elevationMeters: '', timeZone: '', chartLayout: 'north_indian',
};
const asDraft = (person) => {
  const birth = person.birthDetails || {};
  return {
    ...EMPTY_DRAFT,
    name: person.name || '', relationship: person.relationship || 'other', gender: person.gender || 'prefer_not_to_say',
    dateOfBirth: birth.dateOfBirth || '', birthDateCalendar: birth.birthDateCalendar || 'ad', exactBirthTime: birth.exactBirthTime || '',
    birthCountry: birth.birthCountry || '', birthCountryCode: birth.birthCountryCode || '', birthCity: birth.birthCity || '',
    birthRegion: birth.birthRegion || '', birthSubregion: birth.birthSubregion || '', latitude: birth.latitude ?? '', longitude: birth.longitude ?? '',
    elevationMeters: birth.elevationMeters ?? '', timeZone: birth.timeZone || '', chartLayout: birth.chartLayout || 'north_indian',
  };
};
const numberOrNull = (value) => value === '' ? null : Number(value);
const inputClass = 'mt-1 w-full rounded-xl border border-gold-500/40 bg-white px-3 py-2 text-sm';
const labelClass = 'block text-xs font-semibold text-earth-800';

export default function AdminAssociatedPersonsPanel() {
  const { t, language } = useTranslation();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [histories, setHistories] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [historyBusyId, setHistoryBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient.get('/admin/associated-persons', { params: { page, pageSize: PAGE_SIZE, search: search || undefined, includeArchived: String(includeArchived) } })
      .then((response) => {
        if (!active) return;
        setItems(response.data?.items || []);
        setTotalItems(response.data?.totalItems || 0);
        setError('');
      })
      .catch((loadError) => { if (active) setError(loadError.message || t('dashboard.adminAssociatedError')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, search, includeArchived, refresh, t]);

  const beginEdit = (person) => {
    setEditing(person);
    setDraft(asDraft(person));
    setNotice('');
    setError('');
  };
  const setField = (field, value) => setDraft((current) => ({ ...current, [field]: value }));
  const closeEditor = () => { setEditing(null); setDraft(EMPTY_DRAFT); };

  const saveEdit = async (event) => {
    event.preventDefault();
    if (!editing) return;
    setBusyId(editing._id);
    setError('');
    setNotice('');
    const birthDetails = {
      dateOfBirth: draft.dateOfBirth.trim(), birthDateCalendar: draft.birthDateCalendar,
      exactBirthTime: draft.exactBirthTime.trim(), birthCountry: draft.birthCountry.trim(),
      birthCountryCode: draft.birthCountryCode.trim().toUpperCase(), birthCity: draft.birthCity.trim(),
      birthRegion: draft.birthRegion.trim(), birthSubregion: draft.birthSubregion.trim(),
      latitude: numberOrNull(draft.latitude), longitude: numberOrNull(draft.longitude), elevationMeters: numberOrNull(draft.elevationMeters),
      timeZone: draft.timeZone.trim(), chartLayout: draft.chartLayout,
    };
    try {
      await apiClient.patch(`/admin/associated-persons/${encodeURIComponent(editing._id)}`, {
        version: editing.version, name: draft.name.trim(), relationship: draft.relationship, gender: draft.gender, birthDetails,
      });
      closeEditor();
      setNotice(t('dashboard.adminAssociatedUpdated'));
      setRefresh((value) => value + 1);
    } catch (saveError) {
      setError(saveError.message || t('dashboard.adminAssociatedError'));
    } finally { setBusyId(''); }
  };

  const archive = async (person) => {
    if (!window.confirm(t('dashboard.adminAssociatedArchiveConfirm'))) return;
    setBusyId(person._id);
    setError('');
    setNotice('');
    try {
      await apiClient.delete(`/admin/associated-persons/${encodeURIComponent(person._id)}`, { data: { version: person.version } });
      if (editing?._id === person._id) closeEditor();
      setNotice(t('dashboard.adminAssociatedArchivedNotice'));
      setRefresh((value) => value + 1);
    } catch (archiveError) {
      setError(archiveError.message || t('dashboard.adminAssociatedError'));
    } finally { setBusyId(''); }
  };

  const toggleHistory = async (person) => {
    if (histories[person._id]) {
      setHistories((current) => { const next = { ...current }; delete next[person._id]; return next; });
      return;
    }
    setHistoryBusyId(person._id);
    setError('');
    try {
      const response = await apiClient.get(`/admin/associated-persons/${encodeURIComponent(person._id)}/history`);
      setHistories((current) => ({ ...current, [person._id]: response.data || [] }));
    } catch (historyError) {
      setError(historyError.message || t('dashboard.adminAssociatedError'));
    } finally { setHistoryBusyId(''); }
  };

  const applySearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(draftSearch.trim());
  };
  const lastPage = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

  return (
    <section className="sacred-manuscript-card rounded-2xl p-5 sm:p-6" aria-labelledby="admin-associated-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="admin-associated-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.adminAssociatedTitle')}</h2>
          <p className="mt-1 max-w-3xl text-sm text-earth-600">{t('dashboard.adminAssociatedDescription')}</p>
        </div>
        <span className="rounded-full bg-maroon-800/10 px-3 py-1 text-xs font-semibold text-maroon-800">{totalItems}</span>
      </div>

      <form onSubmit={applySearch} className="mt-4 flex flex-wrap items-end gap-3">
        <label className={`${labelClass} min-w-52 flex-1`}>{t('dashboard.adminAssociatedSearch')}
          <input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} maxLength={80} placeholder={t('dashboard.adminAssociatedSearchPlaceholder')} className={inputClass} />
        </label>
        <button type="submit" className="rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white">{t('nav.search')}</button>
        <label className="inline-flex items-center gap-2 pb-2 text-xs font-medium text-earth-700">
          <input type="checkbox" checked={includeArchived} onChange={(event) => { setIncludeArchived(event.target.checked); setPage(1); }} />
          {t('dashboard.adminAssociatedIncludeArchived')}
        </label>
      </form>

      {error && <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {loading ? <p className="mt-5 text-sm text-earth-600">{t('dashboard.adminAssociatedLoading')}</p>
        : items.length === 0 ? <p className="mt-5 rounded-xl bg-ivory-100 p-4 text-sm text-earth-600">{t('dashboard.adminAssociatedEmpty')}</p>
          : <div className="mt-5 space-y-3">{items.map((person) => {
            const isArchived = Boolean(person.deletedAt);
            return <article key={person._id} className="rounded-xl border border-gold-500/30 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-maroon-900">{person.name} {isArchived && <span className="ml-2 rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700">{t('dashboard.adminAssociatedArchived')}</span>}</h3>
                  <p className="mt-1 break-all text-xs text-earth-600">{person.owner?.fullName || '—'} · {person.owner?.email || person.owner?.id || '—'}</p>
                  <p className="mt-1 text-xs text-earth-600">{person.relationship} · {person.gender} · {person.birthDetails?.dateOfBirth || t('dashboard.associatedNoDate')}{person.birthDetails?.dateOfBirth ? ` (${person.birthDetails.birthDateCalendar === 'bs' ? t('dashboard.calendarBs') : t('dashboard.calendarAd')})` : ''}{person.birthDetails?.birthCity ? ` · ${person.birthDetails.birthCity}` : ''}</p>
                  <p className="mt-1 text-[11px] text-earth-500">{t('dashboard.associatedVersion')} {person.version}{(person.birthDetails?.birthCity || person.birthDetails?.latitude != null) && ` · ${t('dashboard.associatedLocationUnverified')}`}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!isArchived && <>
                    <button type="button" onClick={() => beginEdit(person)} className="rounded-lg border border-gold-600/50 px-3 py-1.5 text-xs font-semibold text-maroon-800">{t('dashboard.associatedEditAction')}</button>
                    <button type="button" onClick={() => void archive(person)} disabled={busyId === person._id} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 disabled:opacity-50">{t('dashboard.adminAssociatedArchive')}</button>
                  </>}
                  <button type="button" onClick={() => void toggleHistory(person)} disabled={historyBusyId === person._id} className="rounded-lg border border-gold-600/50 px-3 py-1.5 text-xs font-semibold text-maroon-800 disabled:opacity-50">{t('dashboard.associatedHistory')}</button>
                </div>
              </div>

              {editing?._id === person._id && <form onSubmit={saveEdit} className="mt-4 space-y-3 border-t border-gold-500/20 pt-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className={labelClass}>{t('dashboard.associatedName')}<input required maxLength={120} value={draft.name} onChange={(event) => setField('name', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.associatedRelationship')}<select value={draft.relationship} onChange={(event) => setField('relationship', event.target.value)} className={inputClass}><option value="parent">{t('dashboard.associatedParent')}</option><option value="spouse">{t('dashboard.associatedSpouse')}</option><option value="child">{t('dashboard.associatedChild')}</option><option value="sibling">{t('dashboard.associatedSibling')}</option><option value="relative">{t('dashboard.associatedRelative')}</option><option value="other">{t('dashboard.associatedOther')}</option></select></label>
                  <label className={labelClass}>{t('dashboard.associatedGender')}<select value={draft.gender} onChange={(event) => setField('gender', event.target.value)} className={inputClass}><option value="female">{t('dashboard.genderFemale')}</option><option value="male">{t('dashboard.genderMale')}</option><option value="non_binary">{t('dashboard.genderNonBinary')}</option><option value="another_identity">{t('dashboard.genderAnother')}</option><option value="prefer_not_to_say">{t('dashboard.genderPreferNot')}</option></select></label>
                  <label className={labelClass}>{t('dashboard.dateOfBirth')}<input inputMode="numeric" maxLength={10} placeholder="YYYY-MM-DD" value={draft.dateOfBirth} onChange={(event) => setField('dateOfBirth', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.birthDateCalendar')}<select value={draft.birthDateCalendar} onChange={(event) => setField('birthDateCalendar', event.target.value)} className={inputClass}><option value="ad">{t('dashboard.calendarAd')}</option><option value="bs">{t('dashboard.calendarBs')}</option></select></label>
                  <label className={labelClass}>{t('dashboard.birthTime')}<input type="time" value={draft.exactBirthTime} onChange={(event) => setField('exactBirthTime', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.birthCountry')}<input maxLength={80} value={draft.birthCountry} onChange={(event) => setField('birthCountry', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.birthCountryCode')}<input maxLength={2} value={draft.birthCountryCode} onChange={(event) => setField('birthCountryCode', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.birthCity')}<input maxLength={100} value={draft.birthCity} onChange={(event) => setField('birthCity', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.birthRegion')}<input maxLength={120} value={draft.birthRegion} onChange={(event) => setField('birthRegion', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.birthSubregion')}<input maxLength={120} value={draft.birthSubregion} onChange={(event) => setField('birthSubregion', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.timezone')}<input maxLength={100} placeholder="Asia/Kathmandu" value={draft.timeZone} onChange={(event) => setField('timeZone', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.latitude')}<input type="number" step="any" min="-90" max="90" value={draft.latitude} onChange={(event) => setField('latitude', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.longitude')}<input type="number" step="any" min="-180" max="180" value={draft.longitude} onChange={(event) => setField('longitude', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.elevationMeters')}<input type="number" step="any" min="-500" max="9000" value={draft.elevationMeters} onChange={(event) => setField('elevationMeters', event.target.value)} className={inputClass} /></label>
                  <label className={labelClass}>{t('dashboard.chartLayout')}<select value={draft.chartLayout} onChange={(event) => setField('chartLayout', event.target.value)} className={inputClass}><option value="north_indian">{t('dashboard.northIndian')}</option><option value="south_indian">{t('dashboard.southIndian')}</option></select></label>
                </div>
                <p className="text-xs text-earth-600">{t('dashboard.associatedLocationNote')}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={busyId === person._id} className="rounded-xl bg-maroon-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t('dashboard.associatedSaveChanges')}</button>
                  <button type="button" onClick={closeEditor} className="rounded-xl border border-maroon-800 px-4 py-2 text-sm font-semibold text-maroon-900">{t('dashboard.cancel')}</button>
                </div>
              </form>}

              {histories[person._id] && <ol className="mt-4 space-y-2 border-t border-gold-500/20 pt-3">{histories[person._id].map((revision) => <li key={revision.id} className="rounded-lg bg-ivory-100 p-3 text-xs text-earth-700"><div className="flex flex-wrap justify-between gap-2"><span className="font-semibold text-maroon-900">{t('dashboard.associatedVersion')} {revision.version} · {t(`dashboard.associatedAction${revision.action[0].toUpperCase()}${revision.action.slice(1)}`)}</span><time>{revision.createdAt ? new Date(revision.createdAt).toLocaleString(language === 'ne' ? 'ne-NP' : 'en-US') : ''}</time></div><p className="mt-1">{revision.snapshot?.name || person.name}{revision.snapshot?.birthDetails?.dateOfBirth ? ` · ${revision.snapshot.birthDetails.dateOfBirth} (${revision.snapshot.birthDetails.birthDateCalendar === 'bs' ? t('dashboard.calendarBs') : t('dashboard.calendarAd')})` : ''}</p><p className="mt-1 text-[11px] text-earth-500">{t('dashboard.adminAssociatedChangedBy')} {revision.actor?.fullName || revision.actor?.email || revision.actor?.id || '—'}</p></li>)}</ol>}
            </article>;
          })}</div>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-earth-600">
        <span>{totalItems ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, totalItems)} / ${totalItems}` : '0'} · {t('dashboard.adminAssociatedPage')} {page} / {lastPage}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-gold-600/50 px-3 py-1.5 font-semibold text-maroon-800 disabled:opacity-40">{t('dashboard.adminAssociatedPrevious')}</button>
          <button type="button" disabled={page >= lastPage || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-gold-600/50 px-3 py-1.5 font-semibold text-maroon-800 disabled:opacity-40">{t('dashboard.adminAssociatedNext')}</button>
        </div>
      </div>
    </section>
  );
}
