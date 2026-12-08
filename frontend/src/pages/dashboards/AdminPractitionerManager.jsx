import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { bookingService } from '../../services/bookingService.js';

const FIELD = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';
const CATEGORIES = ['marriage', 'griha_pravesh', 'rudrabhishek', 'shraddha', 'sanskara', 'other'];
const splitList = (value) => String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
const getServiceName = (service) => typeof service?.name === 'object' ? service.name.en || '' : service?.name || '';
const servicesToText = (services = []) => services.map((service) => [
  getServiceName(service), service.category || 'other', service.baseDakshina ?? '', service.currency || 'AED', service.durationMinutes ?? 60,
].join(' | ')).join('\n');
const profileToDraft = (profile) => ({
  displayName: profile.displayName || '', title: profile.title?.en || '', bio: profile.bio?.en || '',
  qualification: profile.qualification || '', educationalBackground: profile.educationalBackground || '',
  traditionalLearning: profile.traditionalLearning || '', sampradaya: profile.sampradaya || '',
  experienceYears: profile.experienceYears ?? 0, languagesSpoken: (profile.languagesSpoken || []).join(', '),
  specializations: (profile.specializations || []).join(', '), avatarUrl: profile.avatarUrl || '',
  country: profile.location?.country || '', stateProvince: profile.location?.stateProvince || '',
  city: profile.location?.city || '', localArea: profile.location?.localArea || '', address: profile.location?.address || '',
  timezone: profile.location?.timezone || '', supportsOnline: Boolean(profile.location?.supportsOnline),
  supportsInPerson: Boolean(profile.location?.supportsInPerson), acceptingBookings: profile.acceptingBookings === true,
  availabilityText: (profile.availabilitySlots || []).map((slot) => `${slot.dayOfWeek} | ${slot.startTime} | ${slot.endTime}`).join('\n'),
  servicesText: servicesToText(profile.servicesOffered),
});
const parseServices = (text) => String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
  const [name, category, price, currency, duration] = line.split('|').map((part) => part.trim());
  return { name: { en: name || '' }, category: CATEGORIES.includes(category) ? category : 'other', baseDakshina: Number(price), currency: (currency || 'AED').toUpperCase(), durationMinutes: Number(duration), active: true };
});
const parseAvailability = (text) => String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
  const [dayOfWeek, startTime, endTime] = line.split('|').map((part) => part.trim());
  return { dayOfWeek: dayOfWeek || '', startTime: startTime || '', endTime: endTime || '' };
});

export default function AdminPractitionerManager({ practitioners = [], onRefresh }) {
  const dispatch = useDispatch();
  const [editingId, setEditingId] = useState('');
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  const save = async (event, profile) => {
    event.preventDefault();
    setSaving(true);
    try {
      await bookingService.updatePractitioner(profile._id, {
        displayName: draft.displayName.trim(), title: { en: draft.title.trim() }, bio: { en: draft.bio.trim() },
        qualification: draft.qualification.trim(), educationalBackground: draft.educationalBackground.trim(),
        traditionalLearning: draft.traditionalLearning.trim(), sampradaya: draft.sampradaya.trim(),
        experienceYears: Number(draft.experienceYears), languagesSpoken: splitList(draft.languagesSpoken),
        specializations: splitList(draft.specializations), avatarUrl: draft.avatarUrl.trim(),
        location: {
          country: draft.country.trim(), stateProvince: draft.stateProvince.trim(), city: draft.city.trim(),
          localArea: draft.localArea.trim(), address: draft.address.trim(), timezone: draft.timezone.trim(),
          supportsOnline: draft.supportsOnline, supportsInPerson: draft.supportsInPerson,
        },
        acceptingBookings: draft.acceptingBookings, availabilitySlots: parseAvailability(draft.availabilityText),
        servicesOffered: parseServices(draft.servicesText),
      });
      dispatch(showToast({ type: 'success', message: 'Practitioner profile and service settings updated.' }));
      setEditingId('');
      setDraft(null);
      onRefresh?.();
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Profile update failed.' }));
    } finally { setSaving(false); }
  };

  const setVerification = async (profile, verificationStatus) => {
    try {
      await bookingService.verifyPractitioner(profile._id, verificationStatus);
      dispatch(showToast({ type: 'success', message: `Profile marked ${verificationStatus}. This is admin review, not independent credential verification.` }));
      onRefresh?.();
    } catch (error) { dispatch(showToast({ type: 'error', message: error.message || 'Profile status could not be updated.' })); }
  };

  const textInput = (label, key, props = {}) => <label className="text-xs font-semibold text-earth-800">{label}<input {...props} value={draft[key]} onChange={(event) => set(key, event.target.value)} className={FIELD} /></label>;
  const textArea = (label, key, rows = 2) => <label className="text-xs font-semibold text-earth-800">{label}<textarea rows={rows} value={draft[key]} onChange={(event) => set(key, event.target.value)} className={FIELD} /></label>;
  const check = (label, key) => <label className="inline-flex items-center gap-2 text-xs font-semibold text-earth-800"><input type="checkbox" checked={draft[key]} onChange={(event) => set(key, event.target.checked)} />{label}</label>;

  return (
    <section className="sacred-manuscript-card space-y-4 rounded-2xl p-6">
      <div><h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Manage Practitioner Profiles</h2><p className="mt-1 text-sm text-earth-700">Edit qualifications, photograph reference, Country → State/Province → City → Local Area, practice address, service prices, and whether booking requests are accepted. Profile approval is not independent credential verification; image uploads are unavailable without storage.</p></div>
      {!practitioners.length && <p className="rounded-xl bg-ivory-50 p-4 text-sm text-earth-600">No practitioner profiles have been created.</p>}
      <div className="space-y-3">
        {practitioners.map((profile) => <article key={profile._id} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="font-semibold text-maroon-900">{profile.displayName} <span className="ml-1 rounded-full bg-maroon-800/10 px-2 py-0.5 text-[10px] uppercase">{profile.practitionerType}</span></h3><p className="text-xs text-earth-600">{[profile.location?.country, profile.location?.stateProvince, profile.location?.city, profile.location?.localArea].filter(Boolean).join(' → ') || 'Location not set'} · {profile.acceptingBookings ? 'Accepting requests' : 'Not accepting requests'} · Review: {profile.verificationStatus}</p></div>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setEditingId(String(profile._id)); setDraft(profileToDraft(profile)); }} className="rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800">Edit profile</button>{profile.verificationStatus !== 'verified' && <button type="button" onClick={() => setVerification(profile, 'verified')} className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white">Approve listing</button>}{profile.verificationStatus !== 'rejected' && <button type="button" onClick={() => setVerification(profile, 'rejected')} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800">Reject listing</button>}</div>
          </div>
          {editingId === String(profile._id) && draft && <form onSubmit={(event) => save(event, profile)} className="mt-4 grid gap-3 border-t border-gold-500/30 pt-4 md:grid-cols-2">
            {textInput('Display name', 'displayName', { required: true, minLength: 2, maxLength: 120 })}
            {textInput('Title (English)', 'title', { required: true })}
            {textArea('Biography (English)', 'bio', 3)}
            {textInput('Qualification', 'qualification')}
            {textArea('Educational background', 'educationalBackground')}
            {textArea('Traditional learning / guru-shishya training', 'traditionalLearning')}
            {textInput('Sampradaya', 'sampradaya')}
            {textInput('Experience (years)', 'experienceYears', { type: 'number', min: 0, max: 80, step: 1 })}
            {textInput('Languages (comma-separated)', 'languagesSpoken')}
            {textInput('Specializations (comma-separated)', 'specializations')}
            {textInput('Photograph URL (storage upload not configured)', 'avatarUrl', { type: 'url' })}
            {textInput('Country', 'country', { required: true })}
            {textInput('State / province', 'stateProvince')}
            {textInput('City', 'city', { required: true })}
            {textInput('Local area / neighborhood', 'localArea')}
            {textInput('Practice address', 'address')}
            {textInput('IANA time zone', 'timezone', { placeholder: 'e.g. Asia/Dubai', required: draft.acceptingBookings })}
            <div className="flex flex-wrap gap-4 md:col-span-2">{check('Online service', 'supportsOnline')}{check('In-person service', 'supportsInPerson')}{check('Accept booking requests', 'acceptingBookings')}</div>
            <label className="text-xs font-semibold text-earth-800 md:col-span-2">Weekly booking availability — one window per line: <code>Full weekday | HH:MM | HH:MM</code><textarea rows={Math.max(2, String(draft.availabilityText || '').split('\n').length)} value={draft.availabilityText} onChange={(event) => set('availabilityText', event.target.value)} placeholder={'Monday | 09:00 | 17:00\nSaturday | 10:00 | 14:00'} className={FIELD} /><span className="mt-1 block font-normal">Times are in the practitioner's listed time zone. If no windows are listed, the practitioner confirms each request separately.</span></label>
            <label className="text-xs font-semibold text-earth-800 md:col-span-2">Service offerings — one per line: <code>name | category | price | ISO 4217 currency | durationMinutes</code><textarea rows={Math.max(3, String(draft.servicesText || '').split('\n').length)} value={draft.servicesText} onChange={(event) => set('servicesText', event.target.value)} placeholder="Griha Pravesh Puja | griha_pravesh | 500 | AED | 180" className={FIELD} /><span className="mt-1 block font-normal">Categories: marriage, griha_pravesh, rudrabhishek, shraddha, sanskara, other. Use a supported three-letter ISO 4217 code (for example AED, EUR, NPR). Prices are informational; checkout is disabled.</span></label>
            <div className="flex gap-2 md:col-span-2"><button type="submit" disabled={saving} className="rounded-lg bg-maroon-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save profile'}</button><button type="button" onClick={() => { setEditingId(''); setDraft(null); }} className="rounded-lg border border-gold-500/40 px-4 py-2 text-xs font-semibold">Cancel</button></div>
          </form>}
        </article>)}
      </div>
    </section>
  );
}
