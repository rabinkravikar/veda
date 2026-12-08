import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleDollarSign, ShieldCheck } from 'lucide-react';
import { useSelector } from 'react-redux';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { membershipService } from '../services/membershipService.js';

const formatPrice = (plan) => {
  if (plan.amount === null || plan.amount === undefined) return 'Price not set';
  if (Number(plan.amount) === 0) return 'Free';
  return `${plan.currency} ${Number(plan.amount).toLocaleString()}`;
};

export default function MembershipPage() {
  const { isAuthenticated } = useSelector((state) => state.auth);
  const [plans, setPlans] = useState([]);
  const [membership, setMembership] = useState(null);
  const [checkout, setCheckout] = useState(null);
  const [error, setError] = useState('');
  const visiblePlans = plans.filter((plan) => plan.planType === 'free' || plan.isActive);

  useEffect(() => {
    let active = true;
    membershipService.getPlans()
      .then((response) => {
        if (!active) return;
        setPlans(response.data?.plans || []);
        setCheckout(response.data?.checkout || null);
      })
      .catch((reason) => active && setError(reason.message || 'Membership plans are unavailable.'));

    if (isAuthenticated) {
      membershipService.getMine()
        .then((response) => active && setMembership(response.data?.current || null))
        .catch((reason) => active && setError(reason.message || 'Your membership could not be loaded.'));
    } else {
      setMembership(null);
    }
    return () => { active = false; };
  }, [isAuthenticated]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Veda Dharma Sangha"
        title="Membership & Access"
        subtitle="Public study resources remain open. Paid Sangha access will appear only after a real payment provider is onboarded and verified."
      />

      {error && <p role="alert" className="mb-6 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}

      <div className="mb-8 flex items-start gap-3 rounded-2xl border border-gold-500/40 bg-ivory-100 p-5 text-sm text-earth-800">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-maroon-800" />
        <div>
          <p className="font-semibold text-maroon-900">Checkout status: {checkout?.status || 'checking'}</p>
          <p className="mt-1">{checkout?.message || 'Loading the payment configuration status.'} No payment is collected on this page; any listed amount or currency is display-only and does not imply gateway support.</p>
          {isAuthenticated && membership && <p className="mt-2">Your current access: <strong>{membership.planSlug}</strong> — {membership.status}.</p>}
          {!isAuthenticated && <p className="mt-2"><Link className="font-semibold text-maroon-800 underline" to="/login">Sign in</Link> to view your membership.</p>}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {visiblePlans.map((plan) => {
          const isFree = plan.planType === 'free';
          return (
            <article key={plan.slug} className="sacred-manuscript-card flex flex-col rounded-2xl p-6">
              <div className="flex items-center gap-2 text-saffron-700"><CircleDollarSign className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-wide">{plan.planType}</span></div>
              <h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">{plan.name}</h2>
              {plan.description && <p className="mt-2 text-sm leading-relaxed text-earth-700">{plan.description}</p>}
              <p className="mt-3 text-2xl font-bold text-maroon-800">{formatPrice(plan)}{plan.billingInterval !== 'none' && <span className="ml-1 text-xs font-medium text-earth-600">/ {plan.billingInterval}</span>}</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-earth-700">
                {(plan.benefits || []).length ? plan.benefits.map((benefit) => (
                  <li key={benefit} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-emerald-700" />{benefit}</li>
                )) : <li className="text-earth-600">Benefits will be published by the Master Admin.</li>}
              </ul>
              <div className="mt-6 rounded-xl bg-ivory-100 p-3 text-xs text-earth-700">
                {isFree ? 'Free membership is available without payment.' : plan.isActive ? 'Plan configured; checkout is still disabled.' : 'Plan is not yet configured for enrollment.'}
              </div>
              {!isFree && <button type="button" disabled className="mt-3 cursor-not-allowed rounded-xl bg-earth-400 px-4 py-3 text-sm font-semibold text-white opacity-70">Checkout unavailable</button>}
            </article>
          );
        })}
        {!plans.length && !error && <p className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700">Loading membership options…</p>}
      </div>
      {plans.some((plan) => plan.planType !== 'free' && !plan.isActive) && <p className="mt-5 text-center text-xs text-earth-600">Some paid membership plans are currently hidden by the Master Admin.</p>}
    </div>
  );
}
