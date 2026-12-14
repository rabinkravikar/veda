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
import ActivityHistoryPanel from './ActivityHistoryPanel.jsx';
import EditorialDraftsPanel from './EditorialDraftsPanel.jsx';
import { openJyotishaPdfForPrinting } from '../../utils/jyotisha-pdf-actions.js';

const REPORT_LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'ne', label: 'नेपाली' },
  { value: 'en_ne', label: 'English + नेपाली' },
];

export default function PanditDashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { myBookings, myConsultations } = useSelector((state) => state.booking);
  const [notifications, setNotifications] = useState([]);
  const [assignedReports, setAssignedReports] = useState([]);
  const [assignedReportsLoading, setAssignedReportsLoading] = useState(false);
  const [assignedReportsError, setAssignedReportsError] = useState('');
  const [assignedReportDownloadState, setAssignedReportDownloadState] = useState({});
  const [assignedReportPrintState, setAssignedReportPrintState] = useState({});
  const [assignedReportLanguage, setAssignedReportLanguage] = useState({});
  const [assignedReportPrintLanguage, setAssignedReportPrintLanguage] = useState({});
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

  useEffect(() => {
    if (user?.role !== 'astrologer') {
      setAssignedReports([]);
      setAssignedReportsLoading(false);
      setAssignedReportsError('');
      return undefined;
    }
    let active = true;
    setAssignedReportsLoading(true);
    setAssignedReportsError('');
    authService.getMyJyotishaReports()
      .then((response) => { if (active) setAssignedReports(response.data || []); })
      .catch((error) => {
        if (!active) return;
        setAssignedReports([]);
        setAssignedReportsError(error.message || 'Assigned Jyotisha reports could not be loaded.');
      })
      .finally(() => { if (active) setAssignedReportsLoading(false); });
    return () => { active = false; };
  }, [user?._id, user?.role]);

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

  const downloadAssignedReport = async (report) => {
    const id = String(report?._id || '');
    if (!id || report?.access?.canDownload !== true) return;
    const languages = REPORT_LANGUAGE_OPTIONS.filter((option) => report.access.languages?.includes(option.value));
    const language = assignedReportLanguage[id] || languages[0]?.value;
    if (!language) return;
    setAssignedReportDownloadState((current) => ({ ...current, [id]: 'loading' }));
    try {
      const blob = await authService.downloadMyJyotishaReportPdf(id, language);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `veda-dharma-kundali-${id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'assigned'}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      dispatch(showToast({ type: 'success', message: 'The assigned Jyotisha report PDF was downloaded.' }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'The assigned report PDF could not be downloaded.' }));
    } finally {
      setAssignedReportDownloadState((current) => ({ ...current, [id]: '' }));
    }
  };

  const printAssignedReport = async (report) => {
    const id = String(report?._id || '');
    if (!id || report?.access?.canPrint !== true) return;
    const languages = REPORT_LANGUAGE_OPTIONS.filter((option) => report.access.languages?.includes(option.value));
    const language = assignedReportPrintLanguage[id] || languages[0]?.value;
    if (!language || !languages.some((option) => option.value === language)) return;
    setAssignedReportPrintState((current) => ({ ...current, [id]: 'loading' }));
    try {
      await openJyotishaPdfForPrinting(() => authService.printMyJyotishaReportPdf(id, language));
      dispatch(showToast({ type: 'success', message: 'A print-ready assigned report opened in a new tab.' }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'The assigned report PDF could not be opened for printing.' }));
    } finally {
      setAssignedReportPrintState((current) => ({ ...current, [id]: '' }));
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

      <ActivityHistoryPanel accountId={user?._id || user?.id} />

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
      {user?.role === 'astrologer' && <section className="sacred-manuscript-card rounded-2xl p-6" aria-label="Assigned Jyotisha reports">
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">Assigned Jyotisha reports ({assignedReports.length})</h2>
        <p className="mt-1 text-xs text-earth-600">Reports and actions below follow the Master Admin’s recipient-specific permissions.</p>
        {assignedReportsLoading ? <p role="status" className="mt-3 text-sm text-earth-600">Loading assigned reports…</p>
          : assignedReportsError ? <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{assignedReportsError}</p>
            : assignedReports.length ? <div className="mt-4 space-y-3">{assignedReports.map((report) => {
              const id = String(report._id);
              const access = report.access || {};
              const languages = REPORT_LANGUAGE_OPTIONS.filter((option) => access.languages?.includes(option.value));
              return <article key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm">
                <div className="min-w-0"><p className="break-words font-semibold text-maroon-900">{report.title || 'Jyotisha report'}</p><p className="mt-1 text-xs text-earth-600">{access.templateName || 'Assigned template'} · version {access.templateVersion ?? '—'} · {access.canView ? 'Viewing assigned' : access.canPrint ? 'Print only' : 'Download only'}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  {access.canView === true && <button type="button" onClick={() => navigate(`/astrology?report=${encodeURIComponent(id)}`)} className="rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800">Open in Jyotisha</button>}
                  {access.canDownload === true && <><label className="sr-only" htmlFor={`astrologer-report-language-${id}`}>Download language for {report.title || 'report'}</label><select id={`astrologer-report-language-${id}`} value={assignedReportLanguage[id] || languages[0]?.value || ''} onChange={(event) => setAssignedReportLanguage((current) => ({ ...current, [id]: event.target.value }))} className="rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-xs">{languages.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><button type="button" disabled={assignedReportDownloadState[id] === 'loading' || !languages.length} onClick={() => downloadAssignedReport(report)} className="rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{assignedReportDownloadState[id] === 'loading' ? 'Downloading…' : 'Download PDF'}</button></>}{access.canPrint === true && <><label className="sr-only" htmlFor={`astrologer-report-print-language-${id}`}>Print language for {report.title || 'report'}</label><select id={`astrologer-report-print-language-${id}`} value={assignedReportPrintLanguage[id] || languages[0]?.value || ''} onChange={(event) => setAssignedReportPrintLanguage((current) => ({ ...current, [id]: event.target.value }))} className="rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-xs">{languages.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><button type="button" disabled={assignedReportPrintState[id] === 'loading' || !languages.length} onClick={() => printAssignedReport(report)} className="rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800 disabled:opacity-50">{assignedReportPrintState[id] === 'loading' ? 'Opening…' : 'Print PDF'}</button></>}
                </div>
              </article>;
            })}</div> : <p className="mt-3 text-sm text-earth-600">No active report assignments.</p>}
      </section>}
      <NotificationList notifications={notifications} onMarkRead={markRead} />
    </div>
  );
}
