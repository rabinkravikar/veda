import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarCheck, Compass, Bell, BookMarked } from 'lucide-react';
import { fetchMyBookings } from '../../features/booking/bookingSlice.js';
import { authService } from '../../services/authService.js';
import { useTranslation } from '../../i18n/index.js';

export default function UserDashboardPage() {
  const dispatch = useDispatch();
  const { l } = useTranslation();
  const { user } = useSelector((state) => state.auth);
  const { myBookings, myConsultations } = useSelector((state) => state.booking);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    dispatch(fetchMyBookings());
    authService
      .getNotifications()
      .then((res) => setNotifications(res.data || []))
      .catch(() => {});
  }, [dispatch]);

  return (
    <div className="space-y-8">
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <h1 className="font-sacred text-3xl font-bold text-maroon-900">
          Namaste, {user?.fullName}
        </h1>
        <p className="mt-1 text-sm text-earth-600">
          Manage your Sankalpa Puja bookings, Jyotisha consultations, birth profile, and sacred
          bookmarks.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <CalendarCheck className="h-5 w-5 text-maroon-800" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {myBookings.length}
            </p>
            <span className="text-xs text-earth-600">Puja Bookings</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <Compass className="h-5 w-5 text-saffron-600" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {myConsultations.length}
            </p>
            <span className="text-xs text-earth-600">Consultations</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <BookMarked className="h-5 w-5 text-maroon-800" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {(user?.bookmarks?.scriptures?.length || 0) +
                (user?.bookmarks?.mantras?.length || 0)}
            </p>
            <span className="text-xs text-earth-600">Saved Texts</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <Bell className="h-5 w-5 text-saffron-600" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {notifications.length}
            </p>
            <span className="text-xs text-earth-600">Sacred Alerts</span>
          </div>
        </div>
      </div>

      {/* My Puja Bookings */}
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-sacred text-2xl font-bold text-maroon-900">
            My Puja & Samskara Bookings
          </h2>
          <Link to="/pandits" className="text-xs font-semibold text-saffron-600 hover:underline">
            + Book Pandit
          </Link>
        </div>
        {myBookings.length === 0 ? (
          <p className="mt-4 text-sm text-earth-600">No Puja bookings yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {myBookings.map((b) => (
              <div
                key={b._id || b.bookingCode}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-maroon-900">
                    {b.ritualName}{' '}
                    <span className="text-xs font-normal text-earth-600">
                      ({b.bookingCode})
                    </span>
                  </p>
                  <p className="text-xs text-earth-600">
                    Acharya: {b.panditName} • {b.scheduledDate} ({b.timeSlot}) • {b.mode}
                  </p>
                </div>
                <span className="rounded-full bg-maroon-800/10 px-3 py-1 text-xs font-semibold uppercase text-maroon-800">
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* My Consultations */}
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-sacred text-2xl font-bold text-maroon-900">
            My Jyotisha & Numerology Consultations
          </h2>
          <Link
            to="/consultations"
            className="text-xs font-semibold text-saffron-600 hover:underline"
          >
            + New Consultation
          </Link>
        </div>
        {myConsultations.length === 0 ? (
          <p className="mt-4 text-sm text-earth-600">No consultations scheduled yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {myConsultations.map((c) => (
              <div
                key={c._id || c.consultationCode}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-maroon-900">
                    {c.domain.toUpperCase()} — {c.practitionerName}{' '}
                    <span className="text-xs font-normal text-earth-600">
                      ({c.consultationCode})
                    </span>
                  </p>
                  <p className="text-xs text-earth-600">Slot: {c.scheduledAt}</p>
                </div>
                <span className="rounded-full bg-saffron-500/15 px-3 py-1 text-xs font-semibold uppercase text-saffron-600">
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sacred Notifications */}
      {notifications.length > 0 && (
        <div className="sacred-manuscript-card rounded-2xl p-6">
          <h2 className="font-sacred text-2xl font-bold text-maroon-900">
            Panchanga & Sanctuary Reminders
          </h2>
          <div className="mt-3 space-y-2">
            {notifications.map((n) => (
              <div key={n._id} className="rounded-xl bg-ivory-200/50 p-3.5 text-sm">
                <p className="font-semibold text-maroon-900">{l(n.title)}</p>
                <p className="text-xs text-earth-600">{l(n.message)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
