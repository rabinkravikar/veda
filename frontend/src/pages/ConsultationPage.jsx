import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { CheckCircle2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import PanditCard from '../components/domain/PanditCard.jsx';
import { bookingService } from '../services/bookingService.js';
import { showToast } from '../features/ui/uiSlice.js';

export default function ConsultationPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  const [practitioners, setPractitioners] = useState([]);
  const [selected, setSelected] = useState(null);
  const [createdSession, setCreatedSession] = useState(null);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      domain: 'jyotisha',
      fullName: user?.fullName || '',
      dateOfBirth: '1996-04-14',
      timeOfBirth: '06:15',
      placeOfBirth: 'Kathmandu, Nepal',
      scheduledAt: '2026-12-15 05:00 PM',
      questionFocus: '',
    },
  });

  useEffect(() => {
    bookingService.getPandits().then((res) => {
      const list = (res.data || []).filter((p) =>
        ['astrologer', 'numerologist'].includes(p.practitionerType)
      );
      setPractitioners(list);
      if (list[0]) setSelected(list[0]);
    });
  }, []);

  const onSubmit = async (values) => {
    if (!isAuthenticated) {
      dispatch(showToast({ type: 'info', message: 'Please sign in to schedule your consultation.' }));
      navigate('/login');
      return;
    }

    try {
      const res = await bookingService.bookConsultation({
        practitionerId: selected._id,
        domain: values.domain,
        birthData: {
          fullName: values.fullName,
          dateOfBirth: values.dateOfBirth,
          timeOfBirth: values.timeOfBirth,
          placeOfBirth: values.placeOfBirth,
          questionFocus: values.questionFocus,
        },
        scheduledAt: values.scheduledAt,
        amount: selected.servicesOffered?.[0]?.baseDakshina || 55,
      });
      setCreatedSession(res.data.consultation);
      dispatch(showToast({ type: 'success', message: 'Jyotisha consultation scheduled!' }));
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Janma Kundali • Dasha • Vivaha Melapak"
        title="Personal Astrology & Numerology Consultations"
        subtitle="Consult verified Jyotishacharyas and Ankavids with accurate birth-data intake and sattvic remedial counsel."
      />

      {createdSession && (
        <div className="mb-8 flex items-start gap-3 rounded-2xl border border-emerald-700/40 bg-emerald-50 p-6 text-emerald-950">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
          <div>
            <h4 className="font-sacred text-2xl font-bold">
              Consultation Scheduled — {createdSession.consultationCode}
            </h4>
            <p className="mt-1 text-sm">
              Practitioner: <strong>{createdSession.practitionerName}</strong> • Scheduled:{' '}
              {createdSession.scheduledAt}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:col-span-7">
          {practitioners.map((p) => (
            <PanditCard key={p._id} pandit={p} onSelect={(item) => setSelected(item)} />
          ))}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="sacred-manuscript-card space-y-4 rounded-2xl p-6"
          >
            <h3 className="font-sacred text-2xl font-bold text-maroon-900">
              Janma Vivarana (Birth Details)
            </h3>
            <p className="text-xs text-earth-600">
              Selected Specialist: <strong>{selected?.displayName || 'Choose specialist'}</strong>
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Consultation Type
                </label>
                <select
                  {...register('domain')}
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                >
                  <option value="jyotisha">Janma Kundali & Dasha</option>
                  <option value="kundali_matching">Vivaha Kundali Matching</option>
                  <option value="numerology">Vedic Numerology</option>
                  <option value="vastu">Vastu Shastra Review</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Native Full Name
                </label>
                <input
                  type="text"
                  {...register('fullName', { required: true })}
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Birth Date
                </label>
                <input
                  type="date"
                  {...register('dateOfBirth', { required: true })}
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Birth Time
                </label>
                <input
                  type="time"
                  {...register('timeOfBirth')}
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Birth City & Country
                </label>
                <input
                  type="text"
                  {...register('placeOfBirth', { required: true })}
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Preferred Session Slot
                </label>
                <input
                  type="text"
                  {...register('scheduledAt', { required: true })}
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-earth-800">
                Key Life / Spiritual Questions
              </label>
              <textarea
                rows={2}
                {...register('questionFocus')}
                placeholder="Dharma, career transition, marriage timing, or sadhana..."
                className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={!selected}
              className="w-full rounded-xl bg-maroon-800 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
            >
              Schedule Consultation (${selected?.servicesOffered?.[0]?.baseDakshina || 55})
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
