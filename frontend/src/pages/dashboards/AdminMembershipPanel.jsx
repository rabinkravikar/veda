import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { membershipService } from '../../services/membershipService.js';

const toDraft = (plan) => ({
  name: plan.name || '',
  description: plan.description || '',
  amount: plan.amount ?? '',
  currency: plan.currency || 'USD',
  billingInterval: plan.billingInterval || 'none',
  isActive: Boolean(plan.isActive),
  benefits: (plan.benefits || []).join('\n'),
  accessTags: (plan.accessTags || []).join(', '),
});

export default function AdminMembershipPanel() {
  const dispatch = useDispatch();
  const [data, setData] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [statusDrafts, setStatusDrafts] = useState({});
  const [loading, setLoading] = useState(true);

  const load = () => membershipService.getAdminData()
    .then((response) => {
      const next = response.data || { plans: [], memberships: [] };
      setData(next);
      setDrafts(Object.fromEntries((next.plans || []).map((plan) => [plan.slug, toDraft(plan)])));
      setStatusDrafts(Object.fromEntries((next.memberships || []).map((item) => [item._id, {
        status: item.effectiveStatus || item.status,
        expiresAt: item.expiresAt ? String(item.expiresAt).slice(0, 10) : '',
        adminGrant: item.entitlementSource === 'admin_grant',
        cancelAtPeriodEnd: Boolean(item.cancelAtPeriodEnd),
      }])));
    })
    .catch((error) => dispatch(showToast({ type: 'error', message: error.message || 'Could not load membership settings.' })))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const updateDraft = (slug, key, value) => setDrafts((current) => ({
    ...current,
    [slug]: { ...current[slug], [key]: value },
  }));

  const savePlan = async (plan) => {
    const draft = drafts[plan.slug];
    try {
      await membershipService.updatePlan(plan.slug, {
        name: draft.name,
        description: draft.description,
        amount: draft.amount === '' ? null : Number(draft.amount),
        currency: draft.currency,
        billingInterval: draft.billingInterval,
        isActive: draft.isActive,
        benefits: draft.benefits.split('\n').map((value) => value.trim()).filter(Boolean),
        accessTags: draft.accessTags.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean),
      });
      dispatch(showToast({ type: 'success', message: 'Plan settings saved and audited; pricing does not grant access and checkout remains disabled.' }));
      load();
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Plan update failed.' }));
    }
  };

  const saveMembership = async (item) => {
    const draft = statusDrafts[item._id];
    try {
      await membershipService.updateStatus(item._id, {
        status: draft.status,
        expiresAt: draft.expiresAt || null,
        adminGrant: draft.adminGrant,
        cancelAtPeriodEnd: draft.cancelAtPeriodEnd,
      });
      dispatch(showToast({ type: 'success', message: 'Membership metadata saved and audited; no payment or renewal was recorded.' }));
      load();
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Membership update failed.' }));
    }
  };

  if (loading) return <section className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-600">Loading membership settings…</section>;
  if (!data) return null;

  return (
    <section className="sacred-manuscript-card space-y-6 rounded-2xl p-6">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Membership & Sangha</h2>
        <p className="mt-1 text-sm text-earth-700">Manage display pricing, plan details, included benefits, access tags, member status and expiry. All changes are separately audited, never recorded as payments.</p>
        <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">Checkout and automatic renewal are unavailable because no payment gateway is configured. AED, USD, INR and NPR are allowed for informational plan display only; their appearance here does not claim gateway support or collect money.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {(data.plans || []).map((plan) => {
          const draft = drafts[plan.slug] || toDraft(plan);
          return (
            <article key={plan.slug} className="rounded-xl border border-gold-500/35 bg-ivory-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-saffron-700">{plan.slug} · {plan.planType}</p>
              <label className="mt-3 block text-xs font-semibold text-earth-800">Plan name
                <input value={draft.name} onChange={(event) => updateDraft(plan.slug, 'name', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="mt-3 block text-xs font-semibold text-earth-800">Description
                <textarea rows="2" value={draft.description} onChange={(event) => updateDraft(plan.slug, 'description', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
              </label>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-earth-800">Price
                  <input type="number" min="0" step="0.01" value={draft.amount} onChange={(event) => updateDraft(plan.slug, 'amount', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
                </label>
                <label className="text-xs font-semibold text-earth-800">Currency
                  <select value={draft.currency} onChange={(event) => updateDraft(plan.slug, 'currency', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
                    {['AED', 'USD', 'INR', 'NPR'].map((currency) => <option key={currency}>{currency}</option>)}
                  </select>
                </label>
              </div>
              <label className="mt-3 block text-xs font-semibold text-earth-800">Billing interval
                <select value={draft.billingInterval} onChange={(event) => updateDraft(plan.slug, 'billingInterval', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
                  <option value="none">None</option><option value="monthly">Monthly</option><option value="annual">Annual</option>
                </select>
              </label>
              <label className="mt-3 block text-xs font-semibold text-earth-800">Included benefits (one per line)
                <textarea rows="3" value={draft.benefits} onChange={(event) => updateDraft(plan.slug, 'benefits', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="mt-3 block text-xs font-semibold text-earth-800">Access tags (comma-separated)
                <input value={draft.accessTags} onChange={(event) => updateDraft(plan.slug, 'accessTags', event.target.value)} placeholder="public, sangha, premium" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-earth-800">
                <input type="checkbox" checked={draft.isActive} onChange={(event) => updateDraft(plan.slug, 'isActive', event.target.checked)} /> Plan visible/active
              </label>
              <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Display price only · Checkout disabled · Editing price never grants access</p>
              <button type="button" onClick={() => savePlan(plan)} className="mt-3 w-full rounded-lg bg-maroon-800 px-3 py-2 text-sm font-semibold text-white hover:bg-saffron-600">Save plan</button>
            </article>
          );
        })}
      </div>

      <div className="overflow-x-auto">
        <h3 className="mb-3 font-sacred text-xl font-bold text-maroon-900">Member status, expiry & entitlement</h3>
        {(data.memberships || []).length === 0 ? <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-700">No membership records yet. Paid access requires verified payment or an explicit, audited Master Admin grant.</p> : (
          <table className="w-full min-w-[1080px] text-left text-xs">
            <thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">Member</th><th>Plan / source</th><th>Status</th><th>Expiry</th><th>Cancellation / renewal</th><th /></tr></thead>
            <tbody className="divide-y divide-gold-500/15">{data.memberships.map((item) => {
              const draft = statusDrafts[item._id] || { status: item.effectiveStatus || item.status, expiresAt: '', adminGrant: item.entitlementSource === 'admin_grant', cancelAtPeriodEnd: Boolean(item.cancelAtPeriodEnd) };
              const hasPaidEntitlement = item.paymentStatus === 'paid' || item.entitlementSource === 'admin_grant';
              const canUsePaidPlan = item.planSlug !== 'free';
              const updateMemberDraft = (key, value) => setStatusDrafts((current) => ({ ...current, [item._id]: { ...draft, [key]: value } }));
              return <tr key={item._id}>
                <td className="py-2">{item.user?.fullName || item.user?.email || String(item.user || 'Member')}</td>
                <td><span className="font-semibold">{item.planSlug}</span><span className="mt-1 block text-[10px] text-earth-600">{item.entitlementSource === 'admin_grant' ? 'Admin grant (no payment)' : item.paymentStatus === 'paid' ? 'Payment marked verified' : item.planSlug === 'free' ? 'System free access' : `No paid entitlement · ${item.paymentStatus || 'not recorded'}`}</span></td>
                <td><select value={draft.status} onChange={(event) => updateMemberDraft('status', event.target.value)} className="rounded border border-gold-500/40 bg-white px-2 py-1">
                  {['active', 'cancelled', 'suspended', 'expired'].filter((status) => !(status === 'active' && canUsePaidPlan && !hasPaidEntitlement && !draft.adminGrant)).map((status) => <option key={status}>{status}</option>)}
                </select></td>
                <td><input type="date" aria-label={`Expiry for ${item.user?.email || item._id}`} value={draft.expiresAt} onChange={(event) => updateMemberDraft('expiresAt', event.target.value)} className="rounded border border-gold-500/40 bg-white px-2 py-1" /></td>
                <td className="space-y-1.5">
                  {canUsePaidPlan && <label className="flex items-center gap-1.5"><input type="checkbox" checked={draft.adminGrant} onChange={(event) => updateMemberDraft('adminGrant', event.target.checked)} />Explicit admin grant (no payment)</label>}
                  {canUsePaidPlan && <label className="flex items-center gap-1.5 text-earth-700"><input type="checkbox" checked={draft.cancelAtPeriodEnd} disabled={!hasPaidEntitlement} onChange={(event) => updateMemberDraft('cancelAtPeriodEnd', event.target.checked)} />Cancel at expiry</label>}
                  <span className="block text-[10px] text-earth-600">{item.renewalStatus === 'cancel_at_period_end' ? 'Ends at expiry' : item.renewalStatus === 'cancelled' ? 'Cancelled' : canUsePaidPlan ? 'Auto-renew unavailable' : 'Not applicable'}</span>
                </td>
                <td><button type="button" onClick={() => saveMembership(item)} className="rounded bg-maroon-800 px-3 py-1.5 font-semibold text-white">Save</button></td>
              </tr>;
            })}</tbody>
          </table>
        )}
      </div>
      <div>
        <h3 className="mb-3 font-sacred text-xl font-bold text-maroon-900">Recent membership admin audit</h3>
        {(data.audit || []).length ? <div className="max-h-60 space-y-2 overflow-y-auto">{data.audit.slice(0, 30).map((entry) => <div key={entry._id} className="rounded-lg border border-gold-500/20 bg-ivory-50 px-3 py-2 text-xs"><strong>{entry.action}</strong><span className="ml-2 text-earth-600">{entry.targetType} · {entry.targetId} · {entry.actorRole} · {new Date(entry.createdAt).toLocaleString()}</span><span className="ml-2 text-earth-600">Separate admin log; not a payment.</span></div>)}</div> : <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-700">No membership admin changes have been recorded.</p>}
      </div>
    </section>
  );
}
