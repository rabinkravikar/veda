import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CheckCircle, Clock } from 'lucide-react';
import { fetchMyBookings } from '../../features/booking/bookingSlice.js';
import { bookingService } from '../../services/bookingService.js';
import { showToast } from '../../features/ui/uiSlice.js';

export default function PanditDashboardPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { myBookings, myConsultations } = useSelector((state) => state.booking);

  useEffect(() => {
    dispatch(fetchMyBookings());
  }, [dispatch]);

  const handleStatusChange = async (kind, id, status) => {
    try {
      await bookingService.updateStatus(kind, id, { status });
      dispatch(showToast({ type: 'success', message: `Marked ${kind} as ${status}` }));
      dispatch(fetchMyBookings());
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message }));
    }
  };

  return (
    <div className="space-y-8">
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <span className="rounded-full bg-maroon-800 px-3 py-0.5 text-xs font-semibold uppercase text-gold-400">
          Practitioner & Scholar Desk ({user?.role})
        </span>
        <h1 className="mt-2 font-sacred text-3xl font-bold text-maroon-900">
          Acharya & Jyotishi Seva Workspace
        </h1>
        <p className="mt-1 text-sm text-earth-600">
          Review incoming Sankalpa Puja requests, confirm consultation slots, and guide global
          seekers.
        </p>
      </div>

      {/* Ritual Bookings Queue */}
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">
          Incoming Puja & Ritual Sankalpas ({myBookings.length})
        </h2>
        <div className="mt-4 space-y-3">
          {myBookings.map((b) => (
            <div
              key={b._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm"
            >
              <div>
                <p className="font-semibold text-maroon-900">
                  {b.ritualName} — Seeker: {b.seekerName}
                </p>
                <p className="text-xs text-earth-600">
                  {b.scheduledDate} • {b.timeSlot} • Mode: {b.mode} • Status:{' '}
                  <strong>{b.status}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleStatusChange('puja', b._id, 'confirmed')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  <CheckCircle className="h-3.5 w-3.5" /> Confirm
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('puja', b._id, 'completed')}
                  className="inline-flex items-center gap-1 rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5" /> Complete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Consultations Queue */}
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">
          Jyotisha & Numerology Consultations ({myConsultations.length})
        </h2>
        <div className="mt-4 space-y-3">
          {myConsultations.map((c) => (
            <div
              key={c._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm"
            >
              <div>
                <p className="font-semibold text-maroon-900">
                  {c.domain.toUpperCase()} — {c.seekerName}
                </p>
                <p className="text-xs text-earth-600">
                  DOB: {c.birthData?.dateOfBirth} ({c.birthData?.placeOfBirth}) • Slot:{' '}
                  {c.scheduledAt} • Status: <strong>{c.status}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleStatusChange('consultation', c._id, 'scheduled')}
                  className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm Slot
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('consultation', c._id, 'completed')}
                  className="rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-ivory-50 cursor-pointer"
                >
                  Complete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
