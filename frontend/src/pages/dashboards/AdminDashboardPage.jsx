import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { ShieldCheck, Users, Calendar, FileText, Database } from 'lucide-react';
import { bookingService } from '../../services/bookingService.js';
import { showToast } from '../../features/ui/uiSlice.js';

export default function AdminDashboardPage() {
  const dispatch = useDispatch();
  const [overview, setOverview] = useState(null);

  const loadOverview = () => {
    bookingService
      .getAdminOverview()
      .then((res) => setOverview(res.data))
      .catch(() => {});
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleVerify = async (id, status) => {
    try {
      await bookingService.verifyPractitioner(id, status);
      dispatch(showToast({ type: 'success', message: `Practitioner ${status}` }));
      loadOverview();
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message }));
    }
  };

  if (!overview) {
    return (
      <div className="sacred-manuscript-card rounded-2xl p-8 text-sm text-earth-600">
        Loading Admin Governance Metrics...
      </div>
    );
  }

  const m = overview.metrics;

  return (
    <div className="space-y-8">
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-sacred text-3xl font-bold text-maroon-900">
              Admin & Dharmic Governance Console
            </h1>
            <p className="text-xs text-earth-600">
              Monitor platform users, verify Pandits/Astrologers, and oversee sacred bookings.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-3.5 py-1 text-xs font-semibold text-gold-400">
            <Database className="h-3.5 w-3.5" /> DB Mode: {overview.dbStatus?.mode}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <Users className="h-5 w-5 text-maroon-800" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {m.totalUsers}
            </p>
            <span className="text-xs text-earth-600">Registered Users</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <ShieldCheck className="h-5 w-5 text-saffron-600" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {m.totalPractitioners} ({m.pendingVerifications} Pending)
            </p>
            <span className="text-xs text-earth-600">Practitioners</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <Calendar className="h-5 w-5 text-maroon-800" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {m.totalBookings + m.totalConsultations}
            </p>
            <span className="text-xs text-earth-600">Total Bookings</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <FileText className="h-5 w-5 text-saffron-600" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
              {m.totalArticles}
            </p>
            <span className="text-xs text-earth-600">Published Articles</span>
          </div>
        </div>
      </div>

      {/* Practitioner Credential Verification Queue */}
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">
          Acharya, Pandit & Jyotishi Verification Registry
        </h2>
        <div className="mt-4 space-y-3">
          {overview.practitioners?.map((p) => (
            <div
              key={p._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm"
            >
              <div>
                <p className="font-semibold text-maroon-900">
                  {p.displayName}{' '}
                  <span className="rounded-full bg-saffron-500/15 px-2 py-0.5 text-[11px] uppercase text-saffron-600">
                    {p.practitionerType}
                  </span>
                </p>
                <p className="text-xs text-earth-600">
                  {p.sampradaya} • Status: <strong>{p.verificationStatus}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                {p.verificationStatus !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => handleVerify(p._id, 'verified')}
                    className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Approve & Verify
                  </button>
                )}
                {p.verificationStatus !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => handleVerify(p._id, 'rejected')}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 cursor-pointer"
                  >
                    Suspend
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Role Directory */}
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">
          8-Role Sangha Directory
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gold-500/30 text-maroon-900 uppercase">
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Language</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gold-500/15">
              {overview.users?.map((u) => (
                <tr key={u._id}>
                  <td className="py-2.5 font-medium text-earth-900">{u.fullName}</td>
                  <td className="py-2.5 text-earth-600">{u.email}</td>
                  <td className="py-2.5">
                    <span className="rounded-full bg-maroon-800/10 px-2.5 py-0.5 font-semibold text-maroon-800">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 uppercase text-earth-600">{u.preferredLanguage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
