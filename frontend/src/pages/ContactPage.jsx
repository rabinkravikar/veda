import React, { useState } from 'react';
import { Mail, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Seva & Support Desk"
        title="Contact & Temple Partnerships"
        subtitle="Connect with our team for Pandit booking assistance, temple onboarding, Sanskrit manuscript contributions, or technical support."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="sacred-manuscript-card rounded-2xl p-6">
            <MapPin className="h-5 w-5 text-saffron-600" />
            <h3 className="mt-2 font-sacred text-xl font-bold text-maroon-900">
              Pashupatinath & Kashi Coordination Hubs
            </h3>
            <p className="mt-1 text-sm text-earth-600">
              Gaushala-Deopatan, Kathmandu, Nepal • Assi Ghat, Varanasi, India
            </p>
          </div>
          <div className="sacred-manuscript-card rounded-2xl p-6">
            <Mail className="h-5 w-5 text-saffron-600" />
            <h3 className="mt-2 font-sacred text-xl font-bold text-maroon-900">
              Editorial & Seva Inquiries
            </h3>
            <p className="mt-1 text-sm text-earth-600">seva@vedadharma.org</p>
          </div>
          <div className="sacred-manuscript-card rounded-2xl p-6">
            <Phone className="h-5 w-5 text-saffron-600" />
            <h3 className="mt-2 font-sacred text-xl font-bold text-maroon-900">
              Sankalpa Helpline
            </h3>
            <p className="mt-1 text-sm text-earth-600">+977-1-4482108 (06:00 AM – 08:00 PM NPT)</p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="sacred-manuscript-card rounded-2xl p-7">
            {submitted ? (
              <div className="py-10 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" />
                <h3 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">
                  Dhanyavada! Message Received
                </h3>
                <p className="mt-1 text-sm text-earth-600">
                  Our Seva desk will respond within 24 hours.
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSubmitted(true);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase text-earth-800">
                      Your Name
                    </label>
                    <input
                      required
                      type="text"
                      className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-earth-800">
                      Email
                    </label>
                    <input
                      required
                      type="email"
                      className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">
                    Subject
                  </label>
                  <select className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm">
                    <option>Pandit / Puja Booking Assistance</option>
                    <option>Temple or Ashram Partnership</option>
                    <option>Scholarly Manuscript / Translation Contribution</option>
                    <option>General Support</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">
                    Message
                  </label>
                  <textarea
                    required
                    rows={4}
                    className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-maroon-800 px-6 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
                >
                  Send Sacred Inquiry
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
