import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { apiClient } from '../../services/api.js';

const fieldClass = 'rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';

export default function AdminJyotishaPanel() {
  const dispatch = useDispatch();
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = () => apiClient.get('/admin/jyotisha-settings')
    .then((response) => setConfig(response.data || null))
    .catch((error) => dispatch(showToast({ type: 'error', message: error.message || 'Could not load Jyotisha settings.' })))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const updateFeature = (key, value) => setConfig((current) => ({
    ...current,
    featureAccess: { ...current.featureAccess, [key]: value },
  }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await apiClient.patch('/admin/jyotisha-settings', {
        isVisible: config.isVisible,
        featureAccess: config.featureAccess,
      });
      setConfig(response.data || config);
      dispatch(showToast({ type: 'success', message: 'Jyotisha feature assignments saved. Existing entitlement checks and disabled checkout remain in force.' }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Jyotisha settings could not be saved.' }));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <section className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-600">Loading Jyotisha settings…</section>;
  if (!config) return null;

  return (
    <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Jyotisha Feature Access</h2>
        <p className="mt-1 text-sm text-earth-700">Assign each feature as free, paid, or disabled. A paid label never creates membership or grants access; it only works with the existing active, payment-verified premium entitlement. Checkout is not configured.</p>
      </div>
      <form onSubmit={save} className="space-y-4">
        <label className="flex items-center gap-2 rounded-xl bg-ivory-50 p-3 text-sm font-semibold text-earth-800">
          <input type="checkbox" checked={Boolean(config.isVisible)} onChange={(event) => setConfig((current) => ({ ...current, isVisible: event.target.checked }))} /> Show Jyotisha calculator
        </label>
        <div className="space-y-2">
          {Object.entries(config.featureAccess || {}).map(([key, assignment]) => (
            <label key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-500/20 bg-ivory-50 p-3 text-sm">
              <span className="font-medium text-earth-800">{config.featureLabels?.[key] || key}</span>
              <select aria-label={`Access assignment for ${config.featureLabels?.[key] || key}`} value={assignment} onChange={(event) => updateFeature(key, event.target.value)} className={fieldClass}>
                <option value="free">Free</option>
                <option value="paid">Paid (verified membership required)</option>
                <option value="disabled">Disabled</option>
              </select>
            </label>
          ))}
        </div>
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">The local chart engine uses a labelled Lahiri approximation and is not independently ephemeris-certified. Ashtakavarga currently provides numeric BAV/SAV only; it uses the Mars-to-Venus house-4 variant, while some published tables use house 5. No strength interpretation or prediction is generated from bindus. Shadbala, complex yogas/doshas, personalized predictions, and detailed PDFs remain unconfigured regardless of access assignment.</p>
        <button type="submit" disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:opacity-60">{saving ? 'Saving…' : 'Save Jyotisha settings'}</button>
      </form>
    </section>
  );
}
