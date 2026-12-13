import React, { useEffect, useState } from 'react';
import { authService } from '../../services/authService.js';
import { useTranslation } from '../../i18n/index.js';

const EMPTY_DRAFT = {
  name: '', relationship: 'parent', gender: 'prefer_not_to_say', dateOfBirth: '', birthDateCalendar: 'ad',
  exactBirthTime: '', birthCountry: '', birthCountryCode: '', birthCity: '', birthRegion: '', birthSubregion: '',
  latitude: '', longitude: '', elevationMeters: '', timeZone: '', chartLayout: 'north_indian',
};
const optionalNumber = (value) => value === '' ? undefined : Number(value);
const dateLabel = (value, language) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(language === 'ne' ? 'ne-NP' : 'en-US');
};
const relationshipKeys = { parent: 'associatedParent', spouse: 'associatedSpouse', child: 'associatedChild', sibling: 'associatedSibling', relative: 'associatedRelative', other: 'associatedOther' };
const genderKeys = { female: 'genderFemale', male: 'genderMale', non_binary: 'genderNonBinary', another_identity: 'genderAnother', prefer_not_to_say: 'genderPreferNot' };
const calendarKey = (calendar) => calendar === 'bs' ? 'calendarBs' : 'calendarAd';

export default function AssociatedPersonManager() {
  const { t, language } = useTranslation();
  const [people, setPeople] = useState([]);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [editing, setEditing] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formMessage, setFormMessage] = useState('');

  const loadPeople = async () => {
    setLoading(true);
    try {
      const response = await authService.getAssociatedPersons();
      setPeople(response.data || []);
      setError('');
    } catch (loadError) {
      setError(loadError.message || t('dashboard.associatedLoadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadPeople(); }, []);

  const setField = (field, value) => setDraft((current) => ({ ...current, [field]: value }));
  const resetForm = () => {
    setDraft(EMPTY_DRAFT);
    setEditing(null);
    setFormMessage('');
  };
  const beginEdit = (person) => {
    const birth = person.birthDetails || {};
    setDraft({
      ...EMPTY_DRAFT,
      name: person.name || '',
      relationship: person.relationship || 'other',
      gender: person.gender || 'prefer_not_to_say',
      dateOfBirth: birth.dateOfBirth || '',
      birthDateCalendar: birth.birthDateCalendar || 'ad',
      exactBirthTime: birth.exactBirthTime || '',
      birthCountry: birth.birthCountry || '',
      birthCountryCode: birth.birthCountryCode || '',
      birthCity: birth.birthCity || '',
      birthRegion: birth.birthRegion || '',
      birthSubregion: birth.birthSubregion || '',
      latitude: birth.latitude ?? '',
      longitude: birth.longitude ?? '',
      elevationMeters: birth.elevationMeters ?? '',
      timeZone: birth.timeZone || '',
      chartLayout: birth.chartLayout || 'north_indian',
    });
    setEditing(person);
    setFormMessage('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFormMessage('');
    const birthDetails = {
      dateOfBirth: draft.dateOfBirth.trim(),
      birthDateCalendar: draft.birthDateCalendar,
      exactBirthTime: draft.exactBirthTime.trim(),
      birthCountry: draft.birthCountry.trim(),
      birthCountryCode: draft.birthCountryCode.trim().toUpperCase(),
      birthCity: draft.birthCity.trim(),
      birthRegion: draft.birthRegion.trim(),
      birthSubregion: draft.birthSubregion.trim(),
      latitude: optionalNumber(draft.latitude),
      longitude: optionalNumber(draft.longitude),
      elevationMeters: optionalNumber(draft.elevationMeters),
      timeZone: draft.timeZone.trim(),
      chartLayout: draft.chartLayout,
    };
    const payload = {
      name: draft.name.trim(),
      relationship: draft.relationship,
      gender: draft.gender,
      birthDetails,
      ...(editing ? { version: editing.version } : {}),
    };
    try {
      if (editing) await authService.updateAssociatedPerson(editing._id, payload);
      else await authService.createAssociatedPerson(payload);
      await loadPeople();
      setFormMessage(editing ? t('dashboard.associatedUpdated') : t('dashboard.associatedCreated'));
      setDraft(EMPTY_DRAFT);
      setEditing(null);
    } catch (saveError) {
      setError(saveError.message || t('dashboard.associatedSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const archivePerson = async (person) => {
    if (!window.confirm(t('dashboard.associatedArchiveConfirm'))) return;
    try {
      await authService.deleteAssociatedPerson(person._id);
      if (editing?._id === person._id) resetForm();
      if (history?.personId === person._id) setHistory(null);
      await loadPeople();
    } catch (archiveError) {
      setError(archiveError.message || t('dashboard.associatedArchiveFailed'));
    }
  };

  const toggleHistory = async (person) => {
    if (history?.personId === person._id) {
      setHistory(null);
      return;
    }
    try {
      const response = await authService.getAssociatedPersonHistory(person._id);
      setHistory({ personId: person._id, items: response.data || [] });
      setError('');
    } catch (historyError) {
      setError(historyError.message || t('dashboard.associatedHistoryFailed'));
    }
  };

  const inputClass = 'mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm';
  const labelClass = 'block text-xs font-semibold text-earth-800';

  return (
    <section className="sacred-manuscript-card rounded-2xl p-6" aria-labelledby="associated-persons-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="associated-persons-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.associatedTitle')}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-earth-600">{t('dashboard.associatedDescription')}</p>
        </div>
        <span className="rounded-full bg-saffron-500/15 px-3 py-1 text-xs font-semibold text-maroon-800">{people.length} / 100</span>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {formMessage && <p role="status" className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{formMessage}</p>}

      <form onSubmit={submit} className="mt-5 space-y-4 rounded-xl border border-gold-500/25 bg-ivory-50/70 p-4">
        <h3 className="font-semibold text-maroon-900">{editing ? t('dashboard.associatedEdit') : t('dashboard.associatedAdd')}</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>{t('dashboard.associatedName')}<input required maxLength={120} value={draft.name} onChange={(event) => setField('name', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.associatedRelationship')}<select value={draft.relationship} onChange={(event) => setField('relationship', event.target.value)} className={inputClass}><option value="parent">{t('dashboard.associatedParent')}</option><option value="spouse">{t('dashboard.associatedSpouse')}</option><option value="child">{t('dashboard.associatedChild')}</option><option value="sibling">{t('dashboard.associatedSibling')}</option><option value="relative">{t('dashboard.associatedRelative')}</option><option value="other">{t('dashboard.associatedOther')}</option></select></label>
          <label className={labelClass}>{t('dashboard.associatedGender')}<select required value={draft.gender} onChange={(event) => setField('gender', event.target.value)} className={inputClass}><option value="female">{t('dashboard.genderFemale')}</option><option value="male">{t('dashboard.genderMale')}</option><option value="non_binary">{t('dashboard.genderNonBinary')}</option><option value="another_identity">{t('dashboard.genderAnother')}</option><option value="prefer_not_to_say">{t('dashboard.genderPreferNot')}</option></select></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>{t('dashboard.dateOfBirth')}<input inputMode="numeric" placeholder="YYYY-MM-DD" maxLength={10} value={draft.dateOfBirth} onChange={(event) => setField('dateOfBirth', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.birthDateCalendar')}<select value={draft.birthDateCalendar} onChange={(event) => setField('birthDateCalendar', event.target.value)} className={inputClass}><option value="ad">{t('dashboard.calendarAd')}</option><option value="bs">{t('dashboard.calendarBs')}</option></select></label>
          <label className={labelClass}>{t('dashboard.birthTime')}<input type="time" value={draft.exactBirthTime} onChange={(event) => setField('exactBirthTime', event.target.value)} className={inputClass} /></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>{t('dashboard.birthCountry')}<input maxLength={80} value={draft.birthCountry} onChange={(event) => setField('birthCountry', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.birthCountryCode')}<input maxLength={2} autoCapitalize="characters" placeholder="NP" value={draft.birthCountryCode} onChange={(event) => setField('birthCountryCode', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.birthCity')}<input maxLength={100} value={draft.birthCity} onChange={(event) => setField('birthCity', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.birthRegion')}<input maxLength={120} value={draft.birthRegion} onChange={(event) => setField('birthRegion', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.birthSubregion')}<input maxLength={120} value={draft.birthSubregion} onChange={(event) => setField('birthSubregion', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.timezone')}<input maxLength={100} placeholder="Asia/Kathmandu" value={draft.timeZone} onChange={(event) => setField('timeZone', event.target.value)} className={inputClass} /></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className={labelClass}>{t('dashboard.latitude')}<input type="number" step="any" min="-90" max="90" value={draft.latitude} onChange={(event) => setField('latitude', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.longitude')}<input type="number" step="any" min="-180" max="180" value={draft.longitude} onChange={(event) => setField('longitude', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.elevationMeters')}<input type="number" step="any" min="-500" max="9000" value={draft.elevationMeters} onChange={(event) => setField('elevationMeters', event.target.value)} className={inputClass} /></label>
          <label className={labelClass}>{t('dashboard.chartLayout')}<select value={draft.chartLayout} onChange={(event) => setField('chartLayout', event.target.value)} className={inputClass}><option value="north_indian">{t('dashboard.northIndian')}</option><option value="south_indian">{t('dashboard.southIndian')}</option></select></label>
        </div>
        <p className="text-xs leading-relaxed text-earth-600">{t('dashboard.associatedLocationNote')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving || people.length >= 100 && !editing} className="rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:cursor-wait disabled:opacity-60">{saving ? t('dashboard.saving') : editing ? t('dashboard.associatedSaveChanges') : t('dashboard.associatedCreate')}</button>
          {editing && <button type="button" onClick={resetForm} className="rounded-xl border border-maroon-800 px-4 py-2.5 text-sm font-semibold text-maroon-900">{t('dashboard.cancel')}</button>}
        </div>
      </form>

      <div className="mt-5 space-y-3" aria-live="polite">
        {loading ? <p className="text-sm text-earth-600">{t('dashboard.associatedLoading')}</p> : people.length === 0 ? <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-600">{t('dashboard.associatedEmpty')}</p> : people.map((person) => (
          <article key={person._id} className="rounded-xl border border-gold-500/30 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-maroon-900">{person.name}</h3>
                <p className="mt-1 text-xs text-earth-600">{t(`dashboard.${relationshipKeys[person.relationship] || 'associatedOther'}`)} · {t(`dashboard.${genderKeys[person.gender] || 'genderPreferNot'}`)}</p>
                <p className="mt-1 text-xs text-earth-600">{person.birthDetails?.dateOfBirth || t('dashboard.associatedNoDate')} {person.birthDetails?.birthDateCalendar ? `(${t(`dashboard.${calendarKey(person.birthDetails.birthDateCalendar)}`)})` : ''}{person.birthDetails?.birthCity ? ` · ${person.birthDetails.birthCity}` : ''} · {t('dashboard.associatedVersion')} {person.version}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => beginEdit(person)} className="rounded-lg border border-gold-600/50 px-3 py-1.5 text-xs font-semibold text-maroon-800">{t('dashboard.associatedEditAction')}</button>
                <button type="button" onClick={() => void toggleHistory(person)} className="rounded-lg border border-gold-600/50 px-3 py-1.5 text-xs font-semibold text-maroon-800">{t('dashboard.associatedHistory')}</button>
                <button type="button" onClick={() => void archivePerson(person)} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800">{t('dashboard.associatedArchive')}</button>
              </div>
            </div>
            {history?.personId === person._id && <ol className="mt-3 space-y-2 border-t border-gold-500/20 pt-3">{history.items.map((revision) => <li key={revision.id} className="rounded-lg bg-ivory-100 p-3 text-xs text-earth-700"><span className="font-semibold text-maroon-900">{t('dashboard.associatedVersion')} {revision.version} · {t(`dashboard.associatedAction${revision.action[0].toUpperCase()}${revision.action.slice(1)}`)}</span><span className="ml-2">{dateLabel(revision.createdAt, language)}</span><p className="mt-1">{revision.snapshot?.name || person.name}{revision.snapshot?.birthDetails?.dateOfBirth ? ` · ${revision.snapshot.birthDetails.dateOfBirth} (${t(`dashboard.${calendarKey(revision.snapshot.birthDetails.birthDateCalendar || 'ad')}`)})` : ''}</p></li>)}</ol>}
          </article>
        ))}
      </div>
    </section>
  );
}
