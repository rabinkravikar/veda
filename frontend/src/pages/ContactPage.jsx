import React, { useState } from 'react';
import { Mail, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { apiClient } from '../services/api.js';

const initialForm = { name: '', email: '', subject: 'general_support', message: '' };
const fieldClass = 'mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm';

export default function ContactPage() {
  const [form, setForm] = useState(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiClient.post('/contact', form);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || 'Your inquiry could not be saved. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader eyebrow="Seva & Support Desk" title="Contact & Temple Partnerships" subtitle="Connect with our team for Pandit booking assistance, temple onboarding, Sanskrit manuscript contributions, or technical support." />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="sacred-manuscript-card rounded-2xl p-6"><MapPin className="h-5 w-5 text-saffron-600" /><h3 className="mt-2 font-sacred text-xl font-bold text-maroon-900">Pashupatinath & Kashi Coordination Hubs</h3><p className="mt-1 text-sm text-earth-600">Gaushala-Deopatan, Kathmandu, Nepal • Assi Ghat, Varanasi, India</p></div>
          <div className="sacred-manuscript-card rounded-2xl p-6"><Mail className="h-5 w-5 text-saffron-600" /><h3 className="mt-2 font-sacred text-xl font-bold text-maroon-900">Editorial & Seva Inquiries</h3><a className="mt-1 block text-sm text-maroon-800 underline" href="mailto:seva@vedadharma.org">seva@vedadharma.org</a></div>
          <div className="sacred-manuscript-card rounded-2xl p-6"><Phone className="h-5 w-5 text-saffron-600" /><h3 className="mt-2 font-sacred text-xl font-bold text-maroon-900">Sankalpa Helpline</h3><p className="mt-1 text-sm text-earth-600">+977-1-4482108 (06:00 AM – 08:00 PM NPT)</p></div>
        </div>
        <div className="lg:col-span-7"><div className="sacred-manuscript-card rounded-2xl p-7">
          {submitted ? <div className="py-10 text-center"><CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" /><h3 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">Dhanyavada! Inquiry Recorded</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-earth-700">Your message has been saved for administrator review. Email notifications are not configured, so an immediate response cannot be guaranteed. For urgent help, please use the published contact details.</p></div> : <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label htmlFor="contact-name" className="block text-xs font-semibold uppercase text-earth-800">Your Name<input id="contact-name" required minLength={2} maxLength={120} autoComplete="name" value={form.name} onChange={(event) => setField('name', event.target.value)} className={fieldClass} /></label>
              <label htmlFor="contact-email" className="block text-xs font-semibold uppercase text-earth-800">Email<input id="contact-email" required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={(event) => setField('email', event.target.value)} className={fieldClass} /></label>
            </div>
            <label htmlFor="contact-subject" className="block text-xs font-semibold uppercase text-earth-800">Subject<select id="contact-subject" value={form.subject} onChange={(event) => setField('subject', event.target.value)} className={fieldClass}><option value="pandit_booking">Pandit / Puja Booking Assistance</option><option value="temple_partnership">Temple or Ashram Partnership</option><option value="scholarly_contribution">Scholarly Manuscript / Translation Contribution</option><option value="general_support">General Support</option></select></label>
            <label htmlFor="contact-message" className="block text-xs font-semibold uppercase text-earth-800">Message<textarea id="contact-message" required minLength={10} maxLength={5000} rows={4} value={form.message} onChange={(event) => setField('message', event.target.value)} className={fieldClass} /></label>
            <button type="submit" disabled={submitting} className="rounded-xl bg-maroon-800 px-6 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600 disabled:cursor-wait disabled:opacity-60">{submitting ? 'Submitting…' : 'Send Sacred Inquiry'}</button>
          </form>}
        </div></div>
      </div>
    </div>
  );
}
