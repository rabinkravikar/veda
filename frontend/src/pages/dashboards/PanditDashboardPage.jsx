import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Clock, MessageCircle, XCircle } from 'lucide-react';
import NotificationList from '../../components/common/NotificationList.jsx';
import { authService } from '../../services/authService.js';
import { fetchMyBookings } from '../../features/booking/bookingSlice.js';
import { bookingService } from '../../services/bookingService.js';
import { chatService } from '../../services/chatService.js';
import { showToast } from '../../features/ui/uiSlice.js';
import { getPujaBookingActions } from '../../utils/bookingActions.js';
import EditorialDraftsPanel from './EditorialDraftsPanel.jsx';

export default function PanditDashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { myBookings, myConsultations } = useSelector((state) => state.booking);
  const [notifications, setNotifications] = useState([]);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [reportDrafts, setReportDrafts] = useState({});
  const [savingNoteId, setSavingNoteId] = useState('');
  const [savingReportId, setSavingReportId] = useState('');
  const isEditorialOnly = ['content_editor', 'vedic_scholar'].includes(user?.role);

  useEffect(() => {
    if (!isEditorialOnly) dispatch(fetchMyBookings());
  }, [dispatch, isEditorialOnly]);

  useEffect(() => {
    let active = true;
    authService.getNotifications()
      .then((response) => { if (active) setNotifications(response.data || []); })
      .catch(() => { if (active) setNotifications([]); });
    return () => { active = false; };
  }, [user?._id]);

  const markRead = async (notification) => {
    try {
      const response = await authService.markNotificationRead(notification._id);
      setNotifications((items) => items.map((item) => String(item._id) === String(notification._id) ? response.data : item));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Notification could not be marked as read.' }));
    }
  };

  const handleStatusChange = async (kind, id, status) => {
    try {
      await bookingService.updateStatus(kind, id, { status });
      dispatch(showToast({ type: 'success', message: `Marked ${kind} as ${status}` }));
      dispatch(fetchMyBookings());
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message }));
    }
  };

  const openChat = async (kind, id) => {
    try {
      const result = kind === 'puja'
        ? await chatService.openBooking(id)
        : await chatService.openConsultation(id);
      navigate(`/dashboard/chat/${encodeURIComponent(result.data.conversation.id)}`);
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message || 'Chat is not available for this case yet.' }));
    }
  };

  const savePrivateNote = async (consultation) => {
    const id = String(consultation._id);
    setSavingNoteId(id);
    try {
      await bookingService.updateStatus('consultation', id, {
        privateNotes: noteDrafts[id] ?? consultation.privateNotes ?? '',
      });
      dispatch(showToast({ type: 'success', message: 'Private consultation note saved for the assigned specialist team.' }));
      dispatch(fetchMyBookings());
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message || 'Private note could not be saved.' }));
    } finally {
      setSavingNoteId('');
    }
  };

  const saveTextReport = async (consultation) => {
    const id = String(consultation._id);
    setSavingReportId(id);
    try {
      await bookingService.updateStatus('consultation', id, {
        summaryReport: reportDrafts[id] ?? consultation.summaryReport ?? '',
      });
      dispatch(showToast({ type: 'success', message: 'Consultation text report saved for the customer.' }));
      dispatch(fetchMyBookings());
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message || 'Consultation report could not be saved.' }));
    } finally {
      setSavingReportId('');
    }
  };

  if (isEditorialOnly) return <div className="space-y-8"><div className="sacred-manuscript-card rounded-2xl p-6"><span className="rounded-full bg-maroon-800 px-3 py-0.5 text-xs font-semibold uppercase text-gold-400">Editorial workspace ({user?.role})</span><h1 className="mt-2 font-sacred text-3xl font-bold text-maroon-900">Scholar & Content Editor Desk</h1><p className="mt-1 text-sm text-earth-600">Create and maintain your own private drafts. Publication remains an administrator review decision.</p></div><NotificationList notifications={notifications} onMarkRead={markRead} /><EditorialDraftsPanel /></div>;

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
        <a href="#astrology-consultation" className="mt-4 inline-flex items-center rounded-lg border border-maroon-700 px-3 py-2 text-sm font-semibold text-maroon-800 hover:bg-gold-200/40">
          Astrology Consultation
        </a>
        <p className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">Consultation chat and text reports require a verified payment. File intake and PDF delivery remain disabled until private encrypted storage, reliable payment verification, case-level access, and retention/backup controls are in place. Voice/video calls are not configured.</p>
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
              <div className="flex flex-wrap items-center gap-2">
                {b.paymentStatus === 'paid' && ['confirmed', 'in_progress', 'completed'].includes(b.status) && (
                  <button type="button" onClick={() => openChat('puja', b._id)} className="inline-flex items-center gap-1 rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800">
                    <MessageCircle className="h-3.5 w-3.5" /> Chat
                  </button>
                )}
                {getPujaBookingActions(b).map((status) => {
                  const action = {
                    confirmed: { label: 'Confirm', icon: CheckCircle, style: 'bg-emerald-800 text-white hover:bg-emerald-900' },
                    in_progress: { label: 'Start service', icon: Clock, style: 'bg-maroon-800 text-ivory-50 hover:bg-saffron-600' },
                    completed: { label: 'Complete', icon: CheckCircle, style: 'bg-maroon-800 text-ivory-50 hover:bg-saffron-600' },
                    cancelled: { label: 'Cancel request', icon: XCircle, style: 'border border-red-700 text-red-800 hover:bg-red-50' },
                  }[status];
                  const Icon = action.icon;
                  return (
                    <button key={status} type="button" aria-label={`${action.label} ${b.ritualName || 'booking'}`} onClick={() => handleStatusChange('puja', b._id, status)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${action.style}`}>
                      <Icon className="h-3.5 w-3.5" /> {action.label}
                    </button>
                  );
                })}
                {b.status === 'requested' && b.paymentStatus !== 'paid' && (
                  <span className="text-xs text-earth-600">Confirmation is locked until a real payment is verified.</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Consultations Queue */}
      <div id="astrology-consultation" className="sacred-manuscript-card scroll-mt-6 rounded-2xl p-6">
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">
          Astrology Consultation & Numerology Queue ({myConsultations.length})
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
                  {String(c.category || c.domain || 'general_jyotisha').replaceAll('_', ' ')} • DOB: {c.birthData?.dateOfBirth} ({c.birthData?.placeOfBirth}) • Slot:{' '}
                  {c.scheduledAt} • Status: <strong>{c.status}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.paymentVerified && ['scheduled', 'completed'].includes(c.status) && (
                  <button type="button" onClick={() => openChat('consultation', c._id)} className="inline-flex items-center gap-1 rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800">
                    <MessageCircle className="h-3.5 w-3.5" /> Chat
                  </button>
                )}
                {c.paymentVerified && c.status === 'requested' && <button type="button" onClick={() => handleStatusChange('consultation', c._id, 'scheduled')} className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white">Confirm slot</button>}
                {c.paymentVerified && c.status === 'scheduled' && <button type="button" onClick={() => handleStatusChange('consultation', c._id, 'completed')} className="rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-ivory-50">Complete</button>}
                {!c.paymentVerified && <span className="text-xs text-earth-600">Actions are locked until payment is verified.</span>}
              </div>
              {c.paymentVerified && <div className="w-full border-t border-gold-500/20 pt-3">
                <label className="block text-xs font-semibold text-earth-800">Customer-facing text report
                  <textarea maxLength={20000} rows={4} value={reportDrafts[String(c._id)] ?? c.summaryReport ?? ''} onChange={(event) => setReportDrafts((drafts) => ({ ...drafts, [String(c._id)]: event.target.value }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm font-normal" placeholder="Write the consultation summary for the customer. PDF/file delivery is not available yet." />
                </label>
                <button type="button" disabled={savingReportId === String(c._id)} onClick={() => saveTextReport(c)} className="mt-2 rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{savingReportId === String(c._id) ? 'Saving…' : 'Save customer report'}</button>
              </div>}
              {c.paymentVerified && <div className="w-full border-t border-gold-500/20 pt-3">
                <label className="block text-xs font-semibold text-earth-800">Private internal notes <span className="font-normal text-earth-600">(visible to assigned specialist and authorized admins only)</span>
                  <textarea maxLength={10000} rows={3} value={noteDrafts[String(c._id)] ?? c.privateNotes ?? ''} onChange={(event) => setNoteDrafts((drafts) => ({ ...drafts, [String(c._id)]: event.target.value }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm font-normal" placeholder="Record internal observations; these are not sent to the customer." />
                </label>
                <button type="button" disabled={savingNoteId === String(c._id)} onClick={() => savePrivateNote(c)} className="mt-2 rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800 disabled:opacity-50">{savingNoteId === String(c._id) ? 'Saving…' : 'Save private note'}</button>
              </div>}
            </div>
          ))}
        </div>
      </div>
      <NotificationList notifications={notifications} onMarkRead={markRead} />
    </div>
  );
}
