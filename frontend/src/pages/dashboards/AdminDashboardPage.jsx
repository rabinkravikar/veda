import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Users, Calendar, FileText, Database, MessageCircle } from 'lucide-react';
import { bookingService } from '../../services/bookingService.js';
import { apiClient } from '../../services/api.js';
import { chatService } from '../../services/chatService.js';
import { showToast } from '../../features/ui/uiSlice.js';
import { useTranslation } from '../../i18n/index.js';
import AdminGovernancePanel from './AdminGovernancePanel.jsx';
import AdminAccessControlPanel from './AdminAccessControlPanel.jsx';
import AdminMembershipPanel from './AdminMembershipPanel.jsx';
import AdminNumerologyPanel from './AdminNumerologyPanel.jsx';
import AdminJyotishaPanel from './AdminJyotishaPanel.jsx';
import AdminAIInterpretationPanel from './AdminAIInterpretationPanel.jsx';
import AdminContentPanel from './AdminContentPanel.jsx';
import AdminTaxonomyPanel from './AdminTaxonomyPanel.jsx';
import AdminCalendarEventsPanel from './AdminCalendarEventsPanel.jsx';
import AdminContentEntitlementPanel from './AdminContentEntitlementPanel.jsx';
import AdminMantraPujaPanel from './AdminMantraPujaPanel.jsx';
import AdminPractitionerManager from './AdminPractitionerManager.jsx';
import AdminConsultationPanel from './AdminConsultationPanel.jsx';
import AdminAnalyticsPanel from './AdminAnalyticsPanel.jsx';
import AdminActivityHistoryPanel from './AdminActivityHistoryPanel.jsx';
import AdminContactInquiriesPanel from './AdminContactInquiriesPanel.jsx';
import AdminHomepageModuleOrderPanel from './AdminHomepageModuleOrderPanel.jsx';
import AdminNavigationConfigPanel from './AdminNavigationConfigPanel.jsx';
import AdminAssociatedPersonsPanel from './AdminAssociatedPersonsPanel.jsx';
import { canManageAstrologyTaxonomy as canManageAstrologyTaxonomyWorkspace, canReadAnyArticleWorkspace, getAdminDashboardNavigation, hasAdminPermission, hasAdminSacredContentAction } from './adminDashboardNavigation.js';
import { hasAssignedAdminWorkspace } from '../../utils/dashboardAccess.js';

export default function AdminDashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user, adminAccessStatus } = useSelector((state) => state.auth);
  const [overview, setOverview] = useState(null);
  const [queues, setQueues] = useState({ bookings: [], consultations: [] });
  const [queueKind, setQueueKind] = useState('all');
  const [queueStatus, setQueueStatus] = useState('');
  const [queueSearch, setQueueSearch] = useState('');
  const [queueBusy, setQueueBusy] = useState(false);
  const effectiveAdminAccess = user?.adminAccess ?? null;
  const accessLoaded = user?.role === 'super_admin' || ['succeeded', 'failed'].includes(adminAccessStatus);
  const [overviewError, setOverviewError] = useState('');

  const canViewOverview = hasAdminPermission(user?.role, effectiveAdminAccess, 'admin.overview.read', 'overview');
  const canViewQueues = hasAdminPermission(user?.role, effectiveAdminAccess, 'admin.queues.read', 'queues');
  const canManageQueues = hasAdminPermission(user?.role, effectiveAdminAccess, 'admin.queues.manage', 'queues');
  const canViewArticles = canReadAnyArticleWorkspace(user?.role, effectiveAdminAccess);
  const canManageAstrologyTaxonomy = canManageAstrologyTaxonomyWorkspace(user?.role, effectiveAdminAccess);

  const loadOverview = () => {
    setOverviewError('');
    bookingService.getAdminOverview().then((res) => setOverview(res.data)).catch((error) => setOverviewError(error.message || 'Admin overview could not be loaded.'));
  };
  const loadQueues = () => {
    if (!accessLoaded || !canViewQueues) return;
    apiClient.get('/admin/queues', { params: { kind: queueKind, status: queueStatus || undefined, search: queueSearch || undefined } })
      .then((res) => setQueues({ bookings: res.data?.bookings || [], consultations: res.data?.consultations || [] }))
      .catch(() => {});
  };

  useEffect(() => {
    if (!accessLoaded) return;
    if (canViewOverview) loadOverview();
    else setOverview(null);
  }, [accessLoaded, canViewOverview]);
  useEffect(() => { if (accessLoaded && canViewQueues) loadQueues(); }, [accessLoaded, canViewQueues, queueKind, queueStatus, queueSearch]);

  const handleVerify = async (id, status) => {
    try {
      await bookingService.verifyPractitioner(id, status);
      dispatch(showToast({ type: 'success', message: status === 'verified' ? 'Practitioner profile approved.' : `Practitioner profile marked ${status}.` }));
      loadOverview();
    } catch (err) { dispatch(showToast({ type: 'error', message: err.message })); }
  };
  const updateQueue = async (kind, id, payload) => {
    setQueueBusy(true);
    try {
      await apiClient.patch(`/admin/queues/${kind}/${id}`, payload);
      dispatch(showToast({ type: 'success', message: 'Queue record updated. Payment state was not changed.' }));
      loadQueues();
      loadOverview();
    } catch (err) { dispatch(showToast({ type: 'error', message: err.message })); }
    finally { setQueueBusy(false); }
  };
  const openQueueChat = async (kind, id) => {
    try {
      const result = kind === 'booking'
        ? await chatService.openBooking(id)
        : await chatService.openConsultation(id);
      navigate(`/dashboard/chat/${encodeURIComponent(result.data.conversation.id)}`);
    } catch (err) {
      dispatch(showToast({ type: 'error', message: err.message || 'Conversation is not available for this record.' }));
    }
  };

  if (!accessLoaded || (canViewOverview && !overview && !overviewError)) return <div className="sacred-manuscript-card rounded-2xl p-8 text-sm text-earth-600">Loading Admin Governance Metrics...</div>;
  const m = overview?.metrics || { totalUsers: 0, totalPractitioners: 0, pendingVerifications: 0, totalBookings: 0, totalConsultations: 0, totalArticles: 0 };
  const verifiedPractitioners = (overview?.practitioners || []).filter((profile) => profile.verificationStatus === 'verified');
  const consoleNavigation = getAdminDashboardNavigation(user?.role, effectiveAdminAccess);
  if (user?.role !== 'super_admin' && !hasAssignedAdminWorkspace(effectiveAdminAccess)) {
    return <section className="sacred-manuscript-card rounded-2xl p-6 sm:p-8" role="status">
      <h1 className="font-sacred text-2xl font-bold text-maroon-900">{t('shell.dashboard.noAssignedWorkspaceTitle')}</h1>
      <p className="mt-2 max-w-2xl text-sm text-earth-700">{t('shell.dashboard.noAssignedWorkspaceText')}</p>
    </section>;
  }

  return (
    <div className="space-y-8">
      {canViewOverview && <div id="admin-overview" className="sacred-manuscript-card scroll-mt-6 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h1 className="font-sacred text-3xl font-bold text-maroon-900">Admin & Dharmic Governance Console</h1><p className="text-xs text-earth-600">Monitor platform users, approve practitioner profiles, and oversee sacred booking requests.</p></div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-3.5 py-1 text-xs font-semibold text-gold-400"><Database className="h-3.5 w-3.5" /> DB Mode: {overview?.dbStatus?.mode || '—'}</span>
        </div>
        {overviewError && <p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{overviewError}</p>}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-ivory-200/60 p-4"><Users className="h-5 w-5 text-maroon-800" /><p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{m.totalUsers}</p><span className="text-xs text-earth-600">Registered Users</span></div>
          <div className="rounded-xl bg-ivory-200/60 p-4"><ShieldCheck className="h-5 w-5 text-saffron-600" /><p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{m.totalPractitioners} ({m.pendingVerifications} pending review)</p><span className="text-xs text-earth-600">Practitioners</span></div>
          <div className="rounded-xl bg-ivory-200/60 p-4"><Calendar className="h-5 w-5 text-maroon-800" /><p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{m.totalBookings + m.totalConsultations}</p><span className="text-xs text-earth-600">Total Bookings</span></div>
          <div className="rounded-xl bg-ivory-200/60 p-4"><FileText className="h-5 w-5 text-saffron-600" /><p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{m.totalArticles}</p><span className="text-xs text-earth-600">Published Articles</span></div>
        </div>
      </div>}

      {consoleNavigation.length > 0 && <nav aria-label="Admin Console sections" className="sacred-manuscript-card scroll-mt-6 rounded-2xl p-5">
        <h2 className="font-sacred text-xl font-bold text-maroon-900">Admin Console sections</h2>
        <p className="mt-1 text-xs text-earth-600">Jump to a section available to your current admin role. The full console remains below.</p>
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {consoleNavigation.map((item) => <li key={item.id}>
            <a href={`#${item.id}`} className="block rounded-lg border border-gold-500/25 bg-ivory-50 px-3 py-2 text-sm font-medium text-maroon-800 hover:bg-gold-200/40 focus:outline-none focus:ring-2 focus:ring-maroon-700">{item.label}</a>
          </li>)}
        </ul>
      </nav>}

      {canViewQueues && <div id="admin-queues" className="sacred-manuscript-card scroll-mt-6 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-sacred text-2xl font-bold text-maroon-900">Booking & Consultation Queues</h2><p className="mt-1 text-xs text-earth-600">Full records are shown for operational review. Payment fields are informational only.</p></div><div className="flex flex-wrap gap-2">
          <select aria-label="Queue type" value={queueKind} onChange={(e) => setQueueKind(e.target.value)} className="rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-1.5 text-xs"><option value="all">All queues</option><option value="booking">Bookings</option><option value="consultation">Consultations</option></select>
          <select aria-label="Queue status" value={queueStatus} onChange={(e) => setQueueStatus(e.target.value)} className="rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-1.5 text-xs"><option value="">All statuses</option><option value="requested">Requested</option><option value="confirmed">Confirmed</option><option value="scheduled">Scheduled</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>
          <input aria-label="Search queues" value={queueSearch} onChange={(e) => setQueueSearch(e.target.value)} placeholder="Search seeker or code" className="w-44 rounded-lg border border-gold-500/40 bg-ivory-50 px-2 py-1.5 text-xs" />
        </div></div>
        <div className="mt-5 grid gap-5 lg:grid-cols-2">{[['booking', queues.bookings, 'Puja bookings'], ['consultation', queues.consultations, 'Consultations']].map(([kind, records, label]) => (
          <div key={kind} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4"><h3 className="font-semibold text-maroon-900">{label} ({records.length})</h3><div className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto">
            {!records.length && <p className="text-xs text-earth-600">No records match the current filters.</p>}
            {records.map((record) => {
              const isBooking = kind === 'booking';
              const nextStatus = isBooking
                ? (record.status === 'requested' ? 'confirmed' : record.status === 'confirmed' ? 'in_progress' : record.status === 'in_progress' ? 'completed' : '')
                : (record.status === 'requested' ? 'scheduled' : record.status === 'scheduled' ? 'completed' : '');
              const candidates = isBooking
                ? verifiedPractitioners.filter((profile) => ['pandit', 'acharya'].includes(profile.practitionerType))
                : verifiedPractitioners.filter((profile) => profile.practitionerType === (record.category === 'numerology' ? 'numerologist' : 'astrologer'));
              return (
                <div key={record._id} className="rounded-lg border border-gold-500/20 bg-white/60 p-3 text-xs">
                  <div className="flex flex-wrap justify-between gap-2"><p className="font-semibold text-maroon-900">{isBooking ? record.ritualName : String(record.category || record.domain || 'general_jyotisha').replaceAll('_', ' ')} — {record.seekerName}</p><span className="rounded-full bg-maroon-800/10 px-2 py-0.5 font-semibold text-maroon-800">{record.status}</span></div>
                  <p className="mt-1 text-earth-600">{record.bookingCode || record.consultationCode} • {record.seekerEmail}</p>
                  <p className="text-earth-600">{isBooking ? `${record.scheduledDate} • ${record.timeSlot} • ${record.mode}` : `${record.scheduledAt} • ${record.durationMinutes} min`}</p>
                  <p className="text-earth-600">Practitioner: {record.panditName || record.practitionerName || 'Unassigned'} • Payment: {isBooking ? record.paymentStatus || 'not recorded' : record.paymentVerified ? 'verified' : 'not verified'}</p>
                  {!isBooking && <>
                    <p className="mt-1 text-earth-700"><strong>Question:</strong> {record.question || record.birthData?.questionFocus || 'Not provided'}</p>
                    <p className="text-earth-700"><strong>Birth details:</strong> {record.birthData?.fullName || record.seekerName}; {record.birthData?.dateOfBirth || 'date not recorded'} {record.birthData?.timeOfBirth ? `at ${record.birthData.timeOfBirth}` : ''}; {record.birthData?.placeOfBirth || 'place not recorded'}{record.birthData?.timezone ? ` (${record.birthData.timezone})` : ''}</p>
                    {record.summaryReport && <p className="mt-1 whitespace-pre-wrap rounded bg-ivory-100 p-2 text-earth-700"><strong>Customer report:</strong> {record.summaryReport}</p>}
                    {user?.role === 'super_admin' && record.privateNotes && <p className="mt-1 whitespace-pre-wrap rounded bg-amber-50 p-2 text-amber-950"><strong>Private internal notes:</strong> {record.privateNotes}</p>}
                  </>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {canManageQueues && <select aria-label={`Assign practitioner for ${record.bookingCode || record.consultationCode}`} defaultValue={record.panditProfile?._id || record.panditProfile || record.practitioner?._id || record.practitioner || ''} onChange={(e) => e.target.value && updateQueue(kind, record._id, { practitionerId: e.target.value })} disabled={queueBusy} className="max-w-52 rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-[11px] disabled:opacity-50"><option value="">Assign verified practitioner</option>{candidates.map((candidate) => <option key={candidate._id} value={candidate._id}>{candidate.displayName} ({candidate.practitionerType})</option>)}</select>}
                    {((isBooking && record.paymentStatus === 'paid' && ['confirmed', 'in_progress', 'completed'].includes(record.status)) || (!isBooking && record.paymentVerified && ['scheduled', 'completed'].includes(record.status))) && <button type="button" onClick={() => openQueueChat(kind, record._id)} className="inline-flex items-center gap-1 rounded-lg border border-maroon-700 px-2.5 py-1.5 font-semibold text-maroon-800"><MessageCircle className="h-3.5 w-3.5" /> Messages</button>}
                    {canManageQueues && nextStatus && !(isBooking && nextStatus === 'confirmed' && record.paymentStatus !== 'paid') && <button type="button" disabled={queueBusy} onClick={() => updateQueue(kind, record._id, { status: nextStatus })} className="rounded-lg bg-emerald-800 px-2.5 py-1.5 font-semibold text-white disabled:opacity-50">Mark {nextStatus}</button>}
                    {canManageQueues && record.status !== 'cancelled' && record.status !== 'completed' && <button type="button" disabled={queueBusy} onClick={() => updateQueue(kind, record._id, { status: 'cancelled' })} className="rounded-lg border border-red-300 px-2.5 py-1.5 font-semibold text-red-800 disabled:opacity-50">Cancel</button>}
                  </div>
                </div>
              );
            })}
          </div></div>))}</div>
      </div>}

      {canViewOverview && <div id="admin-practitioner-reviews" className="sacred-manuscript-card scroll-mt-6 rounded-2xl p-6"><h2 className="font-sacred text-2xl font-bold text-maroon-900">Practitioner Profile Review Queue</h2><div className="mt-4 space-y-3">{overview?.practitioners?.map((p) => <div key={p._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm"><div><p className="font-semibold text-maroon-900">{p.displayName} <span className="rounded-full bg-saffron-500/15 px-2 py-0.5 text-[11px] uppercase text-saffron-600">{p.practitionerType}</span></p><p className="text-xs text-earth-600">{p.sampradaya ? `${p.sampradaya} • ` : ''}Status: <strong>{p.verificationStatus === 'verified' ? 'admin-approved' : p.verificationStatus}</strong></p></div>{user?.role === 'super_admin' && <div className="flex gap-2">{p.verificationStatus !== 'verified' && <button type="button" onClick={() => handleVerify(p._id, 'verified')} className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">Approve profile</button>}{p.verificationStatus !== 'rejected' && <button type="button" onClick={() => handleVerify(p._id, 'rejected')} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 cursor-pointer">Reject profile</button>}</div>}</div>)}</div></div>}

      {user?.role === 'super_admin' && <div id="admin-practitioner-profiles" className="scroll-mt-6"><AdminPractitionerManager practitioners={overview.practitioners || []} onRefresh={loadOverview} /></div>}
      {user?.role === 'super_admin' && <div id="admin-consultation-settings" className="scroll-mt-6"><AdminConsultationPanel practitioners={overview.practitioners || []} /></div>}

      {canViewOverview && <div id="admin-user-directory" className="sacred-manuscript-card scroll-mt-6 rounded-2xl p-6"><h2 className="font-sacred text-2xl font-bold text-maroon-900">8-Role Sangha Directory</h2><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900 uppercase"><th className="py-2">Name</th><th className="py-2">Email</th><th className="py-2">Role</th><th className="py-2">Language</th></tr></thead><tbody className="divide-y divide-gold-500/15">{overview?.users?.map((u) => <tr key={u._id}><td className="py-2.5 font-medium text-earth-900">{u.fullName}</td><td className="py-2.5 text-earth-600">{u.email}</td><td className="py-2.5"><span className="rounded-full bg-maroon-800/10 px-2.5 py-0.5 font-semibold text-maroon-800">{u.role}</span></td><td className="py-2.5 uppercase text-earth-600">{u.preferredLanguage}</td></tr>)}</tbody></table></div></div>}
      {canViewOverview && <div id="admin-governance" className="scroll-mt-6"><AdminGovernancePanel users={overview?.users || []} onRefresh={loadOverview} isMasterAdmin={user?.role === 'super_admin'} currentUserId={user?._id || user?.id} /></div>}
      {user?.role === 'super_admin' && <div id="admin-associated-persons" className="scroll-mt-6"><AdminAssociatedPersonsPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-access-control" className="scroll-mt-6"><AdminAccessControlPanel currentMasterAdminId={user?._id || user?.id || ''} /></div>}
      {user?.role === 'super_admin' && <div id="admin-memberships" className="scroll-mt-6"><AdminMembershipPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-numerology" className="scroll-mt-6"><AdminNumerologyPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-jyotisha" className="scroll-mt-6"><AdminJyotishaPanel /></div>}
      {user?.role === 'super_admin' && <AdminCalendarEventsPanel />}
      {user?.role === 'super_admin' && <div id="admin-ai-interpretation" className="scroll-mt-6"><AdminAIInterpretationPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-analytics" className="scroll-mt-6"><AdminAnalyticsPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-activity-history" className="scroll-mt-6"><AdminActivityHistoryPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-contact-inquiries" className="scroll-mt-6"><AdminContactInquiriesPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-content-entitlements" className="scroll-mt-6"><AdminContentEntitlementPanel currentUserId={user?._id || user?.id} /></div>}
      {hasAdminSacredContentAction(user?.role, effectiveAdminAccess, 'read') && <div id="admin-sacred-content" className="scroll-mt-6"><AdminMantraPujaPanel role={user?.role} adminAccess={effectiveAdminAccess} isMasterAdmin={user?.role === 'super_admin'} /></div>}
      {canManageAstrologyTaxonomy && <div id="admin-astrology-taxonomy" className="scroll-mt-6"><AdminTaxonomyPanel scope="astrology" /></div>}
      {user?.role === 'super_admin' && <div id="admin-taxonomy" className="scroll-mt-6"><AdminTaxonomyPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-homepage-order" className="scroll-mt-6"><AdminHomepageModuleOrderPanel /></div>}
      {user?.role === 'super_admin' && <div id="admin-navigation-structure" className="scroll-mt-6"><AdminNavigationConfigPanel /></div>}
      {canViewArticles && <div id="admin-articles" className="scroll-mt-6"><AdminContentPanel adminAccess={effectiveAdminAccess} isMasterAdmin={user?.role === 'super_admin'} /></div>}
    </div>
  );
}
