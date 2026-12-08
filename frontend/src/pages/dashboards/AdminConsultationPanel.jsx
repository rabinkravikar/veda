import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { apiClient } from '../../services/api.js';

const LABELS = {
  birth_chart_analysis: 'Birth Chart Analysis', career: 'Career', finance: 'Finance', marriage: 'Marriage',
  dasha_transit: 'Dasha and Transit', muhurta: 'Muhurta', numerology: 'Numerology', vastu: 'Vastu', general_jyotisha: 'General Jyotisha',
};
const FIELD = 'rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';

export default function AdminConsultationPanel({ practitioners = [] }) {
  const dispatch = useDispatch();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    apiClient.get('/admin/consultation-settings')
      .then((response) => setSettings(response.data))
      .catch((error) => dispatch(showToast({ type: 'error', message: error.message || 'Consultation settings could not be loaded.' })))
      .finally(() => setLoading(false));
  }, [dispatch]);

  const update = (key, changes) => setSettings((current) => ({
    ...current,
    categories: current.categories.map((item) => item.key === key ? { ...item, ...changes } : item),
  }));
  const eligibleProfiles = (category) => practitioners.filter((profile) => profile.verificationStatus === 'verified' &&
    (category === 'numerology' ? profile.practitionerType === 'numerologist' : profile.practitionerType === 'astrologer'));
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const categories = settings.categories.map((item) => ({
        ...item,
        amount: item.amount === '' || item.amount === null ? null : Number(item.amount),
        durationMinutes: item.durationMinutes === '' || item.durationMinutes === null ? null : Number(item.durationMinutes),
        eligiblePractitioners: (item.eligiblePractitioners || []).map((id) => String(id?._id || id)),
      }));
      const response = await apiClient.patch('/admin/consultation-settings', { categories });
      setSettings(response.data);
      dispatch(showToast({ type: 'success', message: 'Consultation pricing and availability saved. Paid checkout remains disabled.' }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Consultation settings could not be saved.' }));
    } finally { setSaving(false); }
  };

  if (loading) return <section className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-600">Loading consultation settings…</section>;
  if (!settings) return null;
  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
    <div><h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · One-on-One Consultation Services</h2><p className="mt-1 text-sm text-earth-700">Set informational fees, duration, which categories accept future requests, and which verified astrologers (or numerologists for Numerology) are eligible. Configuration does not accept bookings or create payments.</p></div>
    <div role="note" className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950"><strong>Checkout is disabled.</strong> No payment gateway or verified webhook is configured, so consultation intake stays closed and no case can be assigned or scheduled as paid.</div>
    <form onSubmit={save} className="space-y-3">
      {settings.categories.map((item) => <article key={item.key} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
        <h3 className="font-semibold text-maroon-900">{LABELS[item.key] || item.key}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-earth-800">Fee (blank = not priced)<input type="number" min="0" step="0.01" value={item.amount ?? ''} onChange={(event) => update(item.key, { amount: event.target.value })} className={`mt-1 w-full ${FIELD}`} /></label>
          <label className="text-xs font-semibold text-earth-800">Currency<select value={item.currency || 'AED'} onChange={(event) => update(item.key, { currency: event.target.value })} className={`mt-1 w-full ${FIELD}`}>{['AED', 'USD', 'INR', 'NPR'].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="text-xs font-semibold text-earth-800">Duration in minutes<input type="number" min="1" max="240" step="1" value={item.durationMinutes ?? ''} onChange={(event) => update(item.key, { durationMinutes: event.target.value })} className={`mt-1 w-full ${FIELD}`} /></label>
          <label className="sm:col-span-3 text-xs font-semibold text-earth-800">Eligible verified specialists<select multiple size={Math.min(5, Math.max(2, eligibleProfiles(item.key).length))} value={(item.eligiblePractitioners || []).map((id) => String(id?._id || id))} onChange={(event) => update(item.key, { eligiblePractitioners: Array.from(event.target.selectedOptions, (option) => option.value) })} className={`mt-1 w-full ${FIELD}`}>
            {eligibleProfiles(item.key).map((profile) => <option key={profile._id} value={profile._id}>{profile.displayName} ({profile.location?.city || 'location not listed'})</option>)}
          </select><span className="mt-1 block font-normal">Use Ctrl/Cmd to choose multiple specialists. Only admin-approved linked accounts appear.</span></label>
          <label className="sm:col-span-3 flex items-center gap-2 text-xs font-semibold text-earth-800"><input type="checkbox" checked={Boolean(item.acceptingRequests)} onChange={(event) => update(item.key, { acceptingRequests: event.target.checked })} /> Mark category available for future booking (this alone does not open checkout)</label>
        </div>
      </article>)}
      <button type="submit" disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save consultation settings'}</button>
    </form>
  </section>;
}
