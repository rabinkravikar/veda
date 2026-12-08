import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { CheckCircle2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import PanditCard from '../components/domain/PanditCard.jsx';
import { bookingService } from '../services/bookingService.js';
import { showToast } from '../features/ui/uiSlice.js';

export default function PanditBookingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);

  const [pandits, setPandits] = useState([]);
  const [selectedPandit, setSelectedPandit] = useState(null);
  const [confirmation, setConfirmation] = useState(null);

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      ritualName: 'Sri Satyanarayana Vrata Puja',
      scheduledDate: '2026-12-23',
      timeSlot: '08:00 AM - 10:00 AM',
      mode: 'online',
      gotra: '',
      nakshatra: '',
      notes: '',
    },
  });

  useEffect(() => {
    bookingService.getPandits().then((res) => {
      const priests = (res.data || []).filter((p) =>
        ['pandit', 'acharya'].includes(p.practitionerType)
      );
      setPandits(priests);
      const preselect = searchParams.get('select');
      if (preselect) {
        const found = priests.find((p) => String(p._id) === preselect);
        if (found) setSelectedPandit(found);
      }
    });
  }, [searchParams]);

  const onBookSubmit = async (values) => {
    if (!isAuthenticated) {
      dispatch(showToast({ type: 'info', message: 'Please sign in to confirm your Sankalpa booking.' }));
      navigate('/login');
      return;
    }

    try {
      const res = await bookingService.bookPuja({
        panditId: selectedPandit._id,
        ritualName: values.ritualName,
        scheduledDate: values.scheduledDate,
        timeSlot: values.timeSlot,
        mode: values.mode,
        sankalpaDetails: {
          gotra: values.gotra,
          nakshatra: values.nakshatra,
        },
        amount: selectedPandit.servicesOffered?.[0]?.baseDakshina || 51,
        notes: values.notes,
      });
      setConfirmation(res.data.booking);
      dispatch(showToast({ type: 'success', message: 'Sankalpa Puja booking requested!' }));
      reset();
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Global Vaidika Sangha"
        title="Book Verified Pandits & Acharyas"
        subtitle="Schedule authentic Vedic Pujas, Homas, Griha Pravesha, and family Samskaras online or in person."
      />

      {confirmation && (
        <div className="mb-8 flex items-start gap-3 rounded-2xl border border-emerald-700/40 bg-emerald-50 p-6 text-emerald-950">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
          <div>
            <h4 className="font-sacred text-2xl font-bold">
              Booking Confirmed — Code: {confirmation.bookingCode}
            </h4>
            <p className="mt-1 text-sm">
              Ritual: <strong>{confirmation.ritualName}</strong> with{' '}
              <strong>{confirmation.panditName}</strong> on {confirmation.scheduledDate} (
              {confirmation.timeSlot}). Track status in your User Dashboard.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:col-span-7">
          {pandits.map((p) => (
            <PanditCard
              key={p._id}
              pandit={p}
              onSelect={(chosen) => setSelectedPandit(chosen)}
            />
          ))}
        </div>

        {/* Sankalpa Booking Form */}
        <div className="lg:col-span-5">
          <div className="sacred-manuscript-card sticky top-24 rounded-2xl p-6">
            <h3 className="font-sacred text-2xl font-bold text-maroon-900">
              {selectedPandit
                ? `Sankalpa Booking: ${selectedPandit.displayName}`
                : 'Select an Acharya to Book'}
            </h3>
            <p className="mt-1 text-xs text-earth-600">
              Provide ritual date, mode, and optional Gotra/Nakshatra for Sankalpa.
            </p>

            <form onSubmit={handleSubmit(onBookSubmit)} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Puja / Samskara Ritual
                </label>
                <input
                  type="text"
                  {...register('ritualName', { required: true })}
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">
                    Date
                  </label>
                  <input
                    type="date"
                    {...register('scheduledDate', { required: true })}
                    className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">
                    Mode
                  </label>
                  <select
                    {...register('mode')}
                    className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                  >
                    <option value="online">Live Online Sankalpa</option>
                    <option value="in_person">In-Person Home/Temple</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">
                    Gotra (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kashyapa"
                    {...register('gotra')}
                    className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">
                    Janma Nakshatra
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rohini"
                    {...register('nakshatra')}
                    className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">
                  Special Sankalpa Notes
                </label>
                <textarea
                  rows={2}
                  {...register('notes')}
                  placeholder="Family names or specific occasion..."
                  className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={!selectedPandit}
                className="w-full rounded-xl bg-maroon-800 py-3 text-sm font-semibold text-ivory-50 transition hover:bg-saffron-600 disabled:opacity-50 cursor-pointer"
              >
                {selectedPandit
                  ? `Confirm Booking ($${selectedPandit.servicesOffered?.[0]?.baseDakshina || 51})`
                  : 'Click "Request Sankalpa Booking" on a Pandit Card'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
