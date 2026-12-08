import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { apiClient } from '../../services/api.js';

const fieldClass = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';

export default function AdminNumerologyPanel() {
  const dispatch = useDispatch();
  const [config, setConfig] = useState(null);
  const [letterMapText, setLetterMapText] = useState('{}');
  const [contentText, setContentText] = useState('{}');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = () => apiClient.get('/admin/numerology-settings')
    .then((response) => {
      const next = response.data || {};
      setConfig({
        isVisible: Boolean(next.isVisible),
        advancedVisible: Boolean(next.advancedVisible),
        displayPrice: next.displayPrice ?? '',
        currency: next.currency || 'AED',
        conventionId: next.conventionId || 'fixed_chaldean_v1',
        conventionLabel: next.conventionLabel || '',
      });
      setLetterMapText(JSON.stringify(next.letterValues || {}, null, 2));
      setContentText(JSON.stringify(next.numberContent || {}, null, 2));
    })
    .catch((error) => dispatch(showToast({ type: 'error', message: error.message || 'Could not load Numerology settings.' })))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const update = (key, value) => setConfig((current) => ({ ...current, [key]: value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const letterValues = JSON.parse(letterMapText);
      const numberContent = JSON.parse(contentText);
      const response = await apiClient.patch('/admin/numerology-settings', {
        ...config,
        displayPrice: config.displayPrice === '' ? null : Number(config.displayPrice),
        letterValues,
        numberContent,
      });
      const saved = response.data || {};
      setConfig((current) => ({ ...current, ...saved, displayPrice: saved.displayPrice ?? '' }));
      setLetterMapText(JSON.stringify(saved.letterValues || letterValues, null, 2));
      setContentText(JSON.stringify(saved.numberContent || numberContent, null, 2));
      dispatch(showToast({ type: 'success', message: 'Numerology settings saved. Premium entitlement and checkout remain unchanged.' }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error instanceof SyntaxError ? 'Letter map or interpretation content must be valid JSON.' : error.message || 'Numerology settings could not be saved.' }));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <section className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-600">Loading Numerology settings…</section>;
  if (!config) return null;

  return (
    <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Numerology Configuration</h2>
        <p className="mt-1 text-sm text-earth-700">Control module visibility, calculation convention, and interpretation copy. The displayed price is informational only: no checkout, payment, membership, or premium access is created by these settings.</p>
      </div>
      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-xl bg-ivory-50 p-3 text-sm font-semibold text-earth-800">
            <input type="checkbox" checked={config.isVisible} onChange={(event) => update('isVisible', event.target.checked)} /> Show Numerology module
          </label>
          <label className="flex items-center gap-2 rounded-xl bg-ivory-50 p-3 text-sm font-semibold text-earth-800">
            <input type="checkbox" checked={config.advancedVisible} onChange={(event) => update('advancedVisible', event.target.checked)} /> Show advanced-report section
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-xs font-semibold text-earth-800">Display-only price
            <input type="number" min="0" max="999999.99" step="0.01" value={config.displayPrice} onChange={(event) => update('displayPrice', event.target.value)} className={fieldClass} placeholder="Not displayed" />
          </label>
          <label className="text-xs font-semibold text-earth-800">Currency
            <select value={config.currency} onChange={(event) => update('currency', event.target.value)} className={fieldClass}>{['AED', 'USD', 'INR', 'NPR'].map((currency) => <option key={currency}>{currency}</option>)}</select>
          </label>
          <label className="text-xs font-semibold text-earth-800">Calculation convention
            <select value={config.conventionId} onChange={(event) => { update('conventionId', event.target.value); if (event.target.value === 'admin_custom_v1' && config.conventionId !== 'admin_custom_v1') update('conventionLabel', 'Admin-defined alternative'); }} className={fieldClass}>
              <option value="fixed_chaldean_v1">Fixed app-selected default</option>
              <option value="admin_custom_v1">Admin-configured alternative (non-canonical)</option>
            </select>
          </label>
        </div>
        <label className="block text-xs font-semibold text-earth-800">Convention label
          <input maxLength="80" disabled={config.conventionId !== 'admin_custom_v1'} value={config.conventionLabel} onChange={(event) => update('conventionLabel', event.target.value)} className={`${fieldClass} disabled:bg-ivory-100 disabled:text-earth-500`} />
        </label>
        <label className="block text-xs font-semibold text-earth-800">A–Z letter values (JSON; each value must be an integer from 1 to 9)
          <textarea rows="7" spellCheck="false" value={letterMapText} onChange={(event) => setLetterMapText(event.target.value)} className={`${fieldClass} font-mono text-xs`} />
        </label>
        <label className="block text-xs font-semibold text-earth-800">Interpretation content by number (JSON; keys 1–9; editable fields: qualities, sadhanaAdvice, careerReflection, financialReflection)
          <textarea rows="10" spellCheck="false" value={contentText} onChange={(event) => setContentText(event.target.value)} className={`${fieldClass} font-mono text-xs`} />
        </label>
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">Only the fixed app-selected convention is presented as the existing default. Custom letter maps are labeled as admin-configured and non-canonical. Visibility, price, and calculation configuration do not modify the membership ledger or grant premium entitlement; the advanced API continues to require existing verified access.</p>
        <button type="submit" disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:opacity-60">{saving ? 'Saving…' : 'Save Numerology settings'}</button>
      </form>
    </section>
  );
}
