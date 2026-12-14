import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Bell, BookMarked, BookOpen, CalendarCheck, Clock3, Compass,
  CreditCard, FileText, History, KeyRound, MessageCircle, Save, UserRound,
} from 'lucide-react';
import NotificationList from '../../components/common/NotificationList.jsx';
import AssociatedPersonManager from '../../components/user/AssociatedPersonManager.jsx';
import ActivityHistoryPanel from './ActivityHistoryPanel.jsx';
import { fetchMyBookings } from '../../features/booking/bookingSlice.js';
import { logout, setUserState } from '../../features/auth/authSlice.js';
import { setLanguage } from '../../features/ui/uiSlice.js';
import { authService } from '../../services/authService.js';
import { membershipService } from '../../services/membershipService.js';
import { chatService } from '../../services/chatService.js';
import { showToast } from '../../features/ui/uiSlice.js';
import { useTranslation } from '../../i18n/index.js';
import { openJyotishaPdfForPrinting } from '../../utils/jyotisha-pdf-actions.js';

const REPORT_LANGUAGES = [
  { value: 'en_ne', label: 'English + नेपाली' },
  { value: 'en', label: 'English only' },
  { value: 'ne', label: 'नेपाली मात्र' },
];
const isAssignedReport = (report) => Boolean(report?.access && typeof report.access === 'object');
const reportLanguages = (report) => {
  if (!Array.isArray(report?.access?.languages) || !report.access.languages.length) return REPORT_LANGUAGES;
  return REPORT_LANGUAGES.filter((option) => report.access.languages.includes(option.value));
};
const reportLocation = (report) => {
  const summary = report?.featureData?.birthSummary || {};
  if (summary.city || summary.country) return [summary.city, summary.country].filter(Boolean).join(', ');
  if (!isAssignedReport(report)) return [report?.input?.birthCity, report?.input?.birthCountry].filter(Boolean).join(', ');
  return 'Location not included';
};

const EMPTY_PROFILE = {
  fullName: '', phone: '', preferredLanguage: 'en', dateOfBirth: '', timeOfBirth: '',
  placeOfBirth: '', timezone: '', gotra: '',
};

const displayDate = (value, language = 'en') => {
  if (!value) return '';
  const date = new Date(value);
  const locale = { en: 'en-US', ne: 'ne-NP', hi: 'hi-IN', sa: 'sa-IN' }[language] || 'en-US';
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString(locale);
};

const bookmarkTypes = [
  { key: 'scriptures', label: 'Scriptures', href: '/scriptures' },
  { key: 'shlokas', label: 'Shlokas', href: '/scriptures' },
  { key: 'mantras', label: 'Mantras', href: '/mantras' },
  { key: 'articles', label: 'Articles', href: '/articles' },
];

export default function UserDashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { l, t, language } = useTranslation();
  const { user } = useSelector((state) => state.auth);
  const userId = String(user?._id || user?.id || '');
  const privateDataGenerationRef = useRef(0);
  const { myBookings = [], myConsultations = [] } = useSelector((state) => state.booking);
  const [notifications, setNotifications] = useState([]);
  const [readingHistory, setReadingHistory] = useState([]);
  const [membershipData, setMembershipData] = useState(null);
  const [savedKundalis, setSavedKundalis] = useState([]);
  const [savedKundalisLoading, setSavedKundalisLoading] = useState(true);
  const [savedKundalisError, setSavedKundalisError] = useState('');
  const [reportDownloadState, setReportDownloadState] = useState({});
  const [reportPrintState, setReportPrintState] = useState({});
  const [reportDownloadLanguage, setReportDownloadLanguage] = useState({});
  const [reportPrintLanguage, setReportPrintLanguage] = useState({});
  const [numerologyReports, setNumerologyReports] = useState([]);
  const [profileDraft, setProfileDraft] = useState(EMPTY_PROFILE);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);

  useLayoutEffect(() => {
    privateDataGenerationRef.current += 1;
    setNotifications([]);
    setReadingHistory([]);
    setMembershipData(null);
    setSavedKundalis([]);
    setSavedKundalisLoading(Boolean(userId));
    setSavedKundalisError('');
    setReportDownloadState({});
    setReportPrintState({});
    setReportDownloadLanguage({});
    setReportPrintLanguage({});
    setNumerologyReports([]);
    setProfileDraft(EMPTY_PROFILE);
    setProfileSaving(false);
    setPasswordDraft({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPasswordSaving(false);
  }, [userId]);

  useEffect(() => {
    if (['en', 'ne', 'hi', 'sa'].includes(user?.preferredLanguage)) dispatch(setLanguage(user.preferredLanguage));
  }, [dispatch, user?.preferredLanguage]);

  useLayoutEffect(() => {
    const birth = user?.birthDetails || {};
    setProfileDraft({
      fullName: user?.fullName || '',
      phone: user?.phone || '',
      preferredLanguage: user?.preferredLanguage || 'en',
      dateOfBirth: birth.dateOfBirth || '',
      timeOfBirth: birth.timeOfBirth || '',
      placeOfBirth: birth.placeOfBirth || '',
      timezone: birth.timezone || '',
      gotra: birth.gotra || '',
    });
  }, [userId, user?.fullName, user?.phone, user?.birthDetails?.dateOfBirth, user?.birthDetails?.timeOfBirth, user?.birthDetails?.placeOfBirth, user?.birthDetails?.timezone, user?.birthDetails?.gotra]);

  useEffect(() => {
    if (['en', 'ne', 'hi', 'sa'].includes(user?.preferredLanguage)) {
      setProfileDraft((current) => ({ ...current, preferredLanguage: user.preferredLanguage }));
    }
  }, [user?.preferredLanguage]);

  useEffect(() => {
    let active = true;
    const requestOwnerGeneration = privateDataGenerationRef.current;
    const isCurrent = () => active && requestOwnerGeneration === privateDataGenerationRef.current;
    dispatch(fetchMyBookings());
    authService.getNotifications().then((res) => { if (isCurrent()) setNotifications(res.data || []); }).catch(() => {});
    authService.getReadingHistory().then((res) => { if (isCurrent()) setReadingHistory(res.data || []); }).catch(() => {});
    membershipService.getMine().then((res) => { if (isCurrent()) setMembershipData(res.data || null); }).catch(() => {});
    setSavedKundalisLoading(true);
    setSavedKundalisError('');
    authService.getMyJyotishaReports().then((res) => { if (isCurrent()) setSavedKundalis(res.data || []); }).catch((error) => { if (isCurrent()) { setSavedKundalis([]); setSavedKundalisError(error.message || 'Saved and assigned Jyotisha reports could not be loaded.'); } }).finally(() => { if (isCurrent()) setSavedKundalisLoading(false); });
    authService.getMyNumerologyReports().then((res) => { if (isCurrent()) setNumerologyReports(res.data || []); }).catch(() => { if (isCurrent()) setNumerologyReports([]); });
    return () => { active = false; };
  }, [dispatch, userId]);

  const openChat = async (kind, id) => {
    try {
      const result = kind === 'booking'
        ? await chatService.openBooking(id)
        : await chatService.openConsultation(id);
      navigate(`/dashboard/chat/${encodeURIComponent(result.data.conversation.id)}`);
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || t('dashboard.chatUnavailable') }));
    }
  };

  const submitProfile = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    try {
      const existingBirthDetails = user?.birthDetails || {};
      const candidateBirthDetails = {
        dateOfBirth: profileDraft.dateOfBirth,
        timeOfBirth: profileDraft.timeOfBirth,
        placeOfBirth: profileDraft.placeOfBirth.trim(),
        timezone: profileDraft.timezone.trim(),
        gotra: profileDraft.gotra.trim(),
      };
      const changedBirthDetails = Object.fromEntries(Object.entries(candidateBirthDetails).filter(
        ([key, value]) => String(value ?? '') !== String(existingBirthDetails[key] ?? '')
      ));
      const payload = {
        fullName: profileDraft.fullName.trim(),
        phone: profileDraft.phone.trim(),
        preferredLanguage: profileDraft.preferredLanguage,
      };
      if (Object.keys(changedBirthDetails).length) payload.birthDetails = changedBirthDetails;
      const response = await authService.updateProfile(payload);
      dispatch(setUserState(response.data));
      dispatch(setLanguage(profileDraft.preferredLanguage));
      dispatch(showToast({ type: 'success', message: t('dashboard.profileSaved') }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || t('dashboard.profileSaveFailed') }));
    } finally {
      setProfileSaving(false);
    }
  };

  const submitPasswordChange = async (event) => {
    event.preventDefault();
    if (passwordDraft.newPassword !== passwordDraft.confirmPassword) {
      dispatch(showToast({ type: 'error', message: t('dashboard.passwordMismatch') }));
      return;
    }
    setPasswordSaving(true);
    try {
      await authService.changePassword({
        currentPassword: passwordDraft.currentPassword,
        newPassword: passwordDraft.newPassword,
      });
      setPasswordDraft({ currentPassword: '', newPassword: '', confirmPassword: '' });
      dispatch(logout());
      dispatch(showToast({ type: 'success', message: t('dashboard.passwordChanged') }));
      navigate('/login', { replace: true });
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || t('dashboard.passwordChangeFailed') }));
    } finally {
      setPasswordSaving(false);
    }
  };

  const markRead = async (notification) => {
    try {
      const response = await authService.markNotificationRead(notification._id);
      setNotifications((items) => items.map((item) => String(item._id) === String(notification._id) ? response.data : item));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || t('dashboard.notificationFailed') }));
    }
  };

  const deleteSavedKundali = async (report) => {
    if (!window.confirm(`${t('dashboard.deleteKundaliConfirm')} “${report.title}”?`)) return;
    try {
      await authService.deleteMyJyotishaReport(report._id);
      setSavedKundalis((items) => items.filter((item) => String(item._id) !== String(report._id)));
      dispatch(showToast({ type: 'success', message: t('dashboard.kundaliDeleted') }));
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || t('dashboard.kundaliDeleteFailed') }));
    }
  };

  const downloadReport = async (report) => {
    if (!report?.access?.canDownload) return;
    const requestOwnerGeneration = privateDataGenerationRef.current;
    const id = String(report._id || '');
    const languages = reportLanguages(report);
    const language = reportDownloadLanguage[id] || languages[0]?.value || 'en_ne';
    setReportDownloadState((current) => ({ ...current, [id]: 'loading' }));
    try {
      const blob = await authService.downloadMyJyotishaReportPdf(id, language);
      if (requestOwnerGeneration !== privateDataGenerationRef.current) return;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `veda-dharma-kundali-${id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'assigned'}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      dispatch(showToast({ type: 'success', message: 'The report PDF was downloaded using its assigned language.' }));
    } catch (error) {
      if (requestOwnerGeneration !== privateDataGenerationRef.current) return;
      dispatch(showToast({ type: 'error', message: error.message || 'The report PDF could not be downloaded.' }));
    } finally {
      if (requestOwnerGeneration === privateDataGenerationRef.current) setReportDownloadState((current) => ({ ...current, [id]: '' }));
    }
  };

  const printReport = async (report) => {
    if (report?.access?.canPrint !== true) return;
    const requestOwnerGeneration = privateDataGenerationRef.current;
    const id = String(report._id || '');
    const languages = reportLanguages(report);
    const language = reportPrintLanguage[id] || languages[0]?.value;
    if (!id || !language || !languages.some((option) => option.value === language)) return;
    setReportPrintState((current) => ({ ...current, [id]: 'loading' }));
    try {
      await openJyotishaPdfForPrinting(async () => {
        const blob = await authService.printMyJyotishaReportPdf(id, language);
        if (requestOwnerGeneration !== privateDataGenerationRef.current) throw new Error('The account changed before this report could be printed.');
        return blob;
      });
      if (requestOwnerGeneration !== privateDataGenerationRef.current) return;
      dispatch(showToast({ type: 'success', message: 'A print-ready report PDF opened in a new tab.' }));
    } catch (error) {
      if (requestOwnerGeneration !== privateDataGenerationRef.current) return;
      dispatch(showToast({ type: 'error', message: error.message || 'The report PDF could not be opened for printing.' }));
    } finally {
      if (requestOwnerGeneration === privateDataGenerationRef.current) setReportPrintState((current) => ({ ...current, [id]: '' }));
    }
  };

  const bookmarkGroups = useMemo(() => {
    const bookmarks = user?.bookmarks || {};
    return bookmarkTypes.map((type) => ({ ...type, label: t(`dashboard.${type.key}`), items: Array.isArray(bookmarks[type.key]) ? bookmarks[type.key] : [] }));
  }, [user?.bookmarks, t]);
  const savedCount = bookmarkGroups.reduce((total, group) => total + group.items.length, 0);
  const unreadCount = notifications.filter((item) => !item.isRead).length;
  const currentMembership = membershipData?.current;

  return (
    <div className="space-y-8">
      <div className="sacred-manuscript-card rounded-2xl p-6">
        <h1 className="font-sacred text-3xl font-bold text-maroon-900">{t('dashboard.greeting')} {user?.fullName}</h1>
        <p className="mt-1 text-sm text-earth-600">{t('dashboard.intro')}</p>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <CalendarCheck className="h-5 w-5 text-maroon-800" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{myBookings.length}</p>
            <span className="text-xs text-earth-600">{t('dashboard.pujaRequests')}</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <Compass className="h-5 w-5 text-saffron-600" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{myConsultations.length}</p>
            <span className="text-xs text-earth-600">{t('dashboard.consultations')}</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <BookMarked className="h-5 w-5 text-maroon-800" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{savedCount}</p>
            <span className="text-xs text-earth-600">{t('dashboard.savedItems')}</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <History className="h-5 w-5 text-maroon-800" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{readingHistory.length}</p>
            <span className="text-xs text-earth-600">{t('dashboard.readingRecords')}</span>
          </div>
          <div className="rounded-xl bg-ivory-200/60 p-4">
            <Bell className="h-5 w-5 text-saffron-600" />
            <p className="mt-2 font-sacred text-2xl font-bold text-maroon-900">{unreadCount}</p>
            <span className="text-xs text-earth-600">{t('dashboard.unreadAlerts')}</span>
          </div>
        </div>
      </div>

      <section className="sacred-manuscript-card rounded-2xl p-6" aria-labelledby="membership-heading">
        <div className="flex items-start gap-3">
          <CreditCard className="mt-1 h-5 w-5 text-maroon-800" />
          <div className="min-w-0 flex-1">
            <h2 id="membership-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.membershipPayments')}</h2>
            {currentMembership ? (
              <div className="mt-3 grid gap-3 text-sm text-earth-700 sm:grid-cols-3">
                <p><span className="font-semibold">{t('dashboard.currentPlan')}</span> {String(currentMembership.planSlug || t('dashboard.unknown')).replaceAll('-', ' ')}</p>
                <p><span className="font-semibold">{t('dashboard.status')}</span> {currentMembership.status || t('dashboard.notRecorded')}</p>
                <p><span className="font-semibold">{t('dashboard.expiry')}</span> {currentMembership.expiresAt ? displayDate(currentMembership.expiresAt, language) : currentMembership.planSlug === 'free' ? t('dashboard.noExpiry') : t('dashboard.notRecorded')}</p>
              </div>
            ) : <p className="mt-3 text-sm text-earth-600">{t('dashboard.membershipUnavailable')}</p>}
            <p className="mt-3 text-xs leading-relaxed text-earth-600">
              {membershipData?.history?.length || 0} {t('dashboard.membershipRecords')}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-earth-600">{t('dashboard.paymentHistory')}</p>
            {membershipData?.paymentHistory?.length ? <div className="mt-3 space-y-2">{membershipData.paymentHistory.slice(0, 8).map((payment) => <div key={payment._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ivory-100 px-3 py-2 text-xs"><span>{payment.referenceType || t('dashboard.payment')} · {payment.status || t('dashboard.unknown')}</span><span className="font-semibold text-maroon-900">{payment.currency || ''} {Number(payment.amount || 0).toFixed(2)}</span></div>)}</div> : <p className="mt-2 text-xs text-earth-500">{t('dashboard.noPayments')}</p>}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="sacred-manuscript-card rounded-2xl p-6" aria-labelledby="saved-heading">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-maroon-800" />
            <h2 id="saved-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.savedTexts')}</h2>
          </div>
          <div className="mt-4 space-y-3">
            {bookmarkGroups.map((group) => (
              <div key={group.key} className="rounded-xl border border-gold-500/25 bg-ivory-50 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-maroon-900">{group.label}</span>
                  <Link to={group.href} className="text-xs font-semibold text-saffron-700 hover:underline">{t('dashboard.openLibrary')}</Link>
                </div>
                {group.items.length ? <p className="mt-1 break-words text-xs text-earth-600">{t('dashboard.savedReferences')} {group.items.slice(0, 8).join(', ')}{group.items.length > 8 ? `, and ${group.items.length - 8} more` : ''}</p> : <p className="mt-1 text-xs text-earth-500">{t('dashboard.noSaved')} {group.label.toLowerCase()}.</p>}
              </div>
            ))}
          </div>
        </section>

        <section className="sacred-manuscript-card rounded-2xl p-6" aria-labelledby="history-heading">
          <div className="flex items-center gap-2">
            <Clock3 className="h-5 w-5 text-maroon-800" />
            <h2 id="history-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.readingProgress')}</h2>
          </div>
          {readingHistory.length ? (
            <div className="mt-4 space-y-2">
              {readingHistory.slice(0, 10).map((entry, index) => (
                <div key={`${entry.scriptureSlug}-${entry.chapterNumber}-${entry.verseNumber || 0}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ivory-100 p-3 text-sm">
                  <span className="text-maroon-900"><BookOpen className="mr-1 inline h-4 w-4" />{entry.scriptureSlug} · {t('dashboard.chapter')} {entry.chapterNumber}{entry.verseNumber ? `, ${t('dashboard.verse')} ${entry.verseNumber}` : ''}</span>
                  <span className="text-xs text-earth-500">{displayDate(entry.visitedAt, language)}</span>
                </div>
              ))}
              <Link to="/scriptures" className="inline-block pt-1 text-xs font-semibold text-saffron-700 hover:underline">{t('dashboard.continueScriptures')}</Link>
            </div>
          ) : <p className="mt-4 text-sm text-earth-600">{t('dashboard.noReading')}</p>}
        </section>
      </div>

      <ActivityHistoryPanel accountId={user?._id || user?.id} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="sacred-manuscript-card rounded-2xl p-6" aria-labelledby="purchases-heading">
          <div className="flex items-center gap-2"><CreditCard className="h-5 w-5 text-maroon-800" /><h2 id="purchases-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.purchasesReports')}</h2></div>
          <p className="mt-3 text-sm leading-relaxed text-earth-600">{t('dashboard.paidHistoryUnavailable')}</p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <Link to="/numerology" className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1.5 font-semibold text-emerald-900"><FileText className="h-3.5 w-3.5" /> {t('dashboard.openNumerology')}</Link>
            <Link to="/membership" className="rounded-full border border-gold-500/50 px-3 py-1.5 font-semibold text-maroon-800 hover:bg-ivory-100">{t('dashboard.viewMembership')}</Link>
          </div>
          <div className="mt-5 border-t border-gold-500/20 pt-4"><h3 className="font-semibold text-maroon-900">{t('dashboard.savedKundalis')} ({savedKundalis.length})</h3>{savedKundalisLoading ? <p role="status" className="mt-2 text-xs text-earth-600">Loading saved and assigned reports…</p> : savedKundalisError ? <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-950">{savedKundalisError}</p> : savedKundalis.length ? <div className="mt-2 space-y-2">{savedKundalis.slice(0, 8).map((report) => { const assigned = isAssignedReport(report); const languages = reportLanguages(report); const id = String(report._id); return <div key={report._id} className="rounded-lg bg-ivory-100 p-3 text-xs"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-semibold text-maroon-900">{report.title || 'Jyotisha report'}</p><p className="mt-1 text-earth-600">{report.featureData?.birthSummary?.lagna?.sign ? `${t('dashboard.lagna')} ${report.featureData.birthSummary.lagna.sign} · ` : ''}{reportLocation(report)} · {report.chartLayout?.replaceAll('_', ' ') || 'chart'}</p><p className="mt-1 text-earth-500">{t('dashboard.saved')} {displayDate(report.createdAt, language)}</p>{assigned && <p className="mt-1 text-[11px] text-earth-700">Assigned template: {report.access.templateName || 'Unnamed'} · version {report.access.templateVersion ?? '—'} · fields: {report.access.viewFields?.length ? report.access.viewFields.join(', ') : 'download-only'}</p>}</div><div className="flex flex-wrap items-center gap-2">{assigned && report.access.canView === true && <Link to={`/astrology?report=${encodeURIComponent(id)}`} className="rounded-lg border border-maroon-700 px-2.5 py-1.5 font-semibold text-maroon-800">Open in Jyotisha</Link>}{assigned && report.access.canDownload === true && <><label className="sr-only" htmlFor={`dashboard-report-language-${id}`}>Download language for {report.title || 'report'}</label><select id={`dashboard-report-language-${id}`} value={reportDownloadLanguage[id] || languages[0]?.value || 'en_ne'} onChange={(event) => setReportDownloadLanguage((current) => ({ ...current, [id]: event.target.value }))} className="rounded-lg border border-gold-500/40 bg-white px-2 py-1.5"><option value="" disabled>Language</option>{languages.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><button type="button" disabled={reportDownloadState[id] === 'loading'} onClick={() => downloadReport(report)} className="rounded-lg bg-maroon-800 px-2.5 py-1.5 font-semibold text-white disabled:opacity-50">{reportDownloadState[id] === 'loading' ? 'Downloading…' : 'Download PDF'}</button></>}{assigned && report.access.canPrint === true && <><label className="sr-only" htmlFor={`dashboard-report-print-language-${id}`}>Print language for {report.title || 'report'}</label><select id={`dashboard-report-print-language-${id}`} value={reportPrintLanguage[id] || languages[0]?.value || 'en_ne'} onChange={(event) => setReportPrintLanguage((current) => ({ ...current, [id]: event.target.value }))} className="rounded-lg border border-gold-500/40 bg-white px-2 py-1.5"><option value="" disabled>Language</option>{languages.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><button type="button" disabled={reportPrintState[id] === 'loading'} onClick={() => printReport(report)} className="rounded-lg border border-maroon-700 px-2.5 py-1.5 font-semibold text-maroon-800 disabled:opacity-50">{reportPrintState[id] === 'loading' ? 'Opening…' : 'Print PDF'}</button></>}{!assigned && <button type="button" onClick={() => deleteSavedKundali(report)} className="rounded-lg border border-red-300 px-2.5 py-1.5 font-semibold text-red-800">{t('dashboard.delete')}</button>}</div></div></div>; })}</div> : <p className="mt-2 text-xs text-earth-600">{t('dashboard.noKundalis')}</p>}</div>
          <div className="mt-5 border-t border-gold-500/20 pt-4"><h3 className="font-semibold text-maroon-900">{t('dashboard.savedNumerology')} ({numerologyReports.length})</h3>{numerologyReports.length ? <div className="mt-2 space-y-2">{numerologyReports.slice(0, 8).map((report) => <div key={report._id} className="rounded-lg bg-ivory-100 p-3 text-xs"><p className="font-semibold text-maroon-900">{report.title}</p><p className="mt-1 text-earth-600">{report.reportType || 'basic'} report{report.basic?.mulank?.number !== undefined ? ` · Mulank ${report.basic.mulank.number}` : ''}{report.basic?.bhagyank?.number !== undefined ? ` · Bhagyank ${report.basic.bhagyank.number}` : ''}</p><p className="mt-1 text-earth-500">{t('dashboard.saved')} {displayDate(report.createdAt, language)}</p></div>)}</div> : <p className="mt-2 text-xs text-earth-600">{t('dashboard.noNumerology')}</p>}</div>
        </section>

        <section className="sacred-manuscript-card rounded-2xl p-6" aria-labelledby="profile-heading">
          <div className="flex items-center gap-2"><UserRound className="h-5 w-5 text-maroon-800" /><h2 id="profile-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.profileSettings')}</h2></div>
          <form onSubmit={submitProfile} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.fullName')}<input required minLength={2} maxLength={120} value={profileDraft.fullName} onChange={(event) => setProfileDraft((current) => ({ ...current, fullName: event.target.value }))} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.phone')}<input value={profileDraft.phone} onChange={(event) => setProfileDraft((current) => ({ ...current, phone: event.target.value }))} maxLength={40} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.preferredLanguage')}<select value={profileDraft.preferredLanguage} onChange={(event) => setProfileDraft((current) => ({ ...current, preferredLanguage: event.target.value }))} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm"><option value="en">English</option><option value="ne">नेपाली</option><option value="hi">हिन्दी</option><option value="sa">संस्कृतम्</option></select></label>
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.dateOfBirth')}<input type="date" value={profileDraft.dateOfBirth} onChange={(event) => setProfileDraft((current) => ({ ...current, dateOfBirth: event.target.value }))} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.birthTime')}<input type="time" value={profileDraft.timeOfBirth} onChange={(event) => setProfileDraft((current) => ({ ...current, timeOfBirth: event.target.value }))} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.birthPlace')}<input value={profileDraft.placeOfBirth} onChange={(event) => setProfileDraft((current) => ({ ...current, placeOfBirth: event.target.value }))} maxLength={120} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.timezone')}<input value={profileDraft.timezone} onChange={(event) => setProfileDraft((current) => ({ ...current, timezone: event.target.value }))} maxLength={80} placeholder="Asia/Kathmandu" className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
              <label className="text-xs font-semibold text-earth-800">{t('dashboard.gotra')}<input value={profileDraft.gotra} onChange={(event) => setProfileDraft((current) => ({ ...current, gotra: event.target.value }))} maxLength={100} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
            </div>
            <p className="text-[11px] leading-relaxed text-earth-500">{t('dashboard.birthDataNote')}</p>
            <button type="submit" disabled={profileSaving} className="inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:cursor-wait disabled:opacity-60"><Save className="h-4 w-4" />{profileSaving ? t('dashboard.saving') : t('dashboard.saveProfile')}</button>
          </form>
          <div className="mt-6 border-t border-gold-500/25 pt-5">
            <div className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-maroon-800" /><h3 className="font-sacred text-xl font-bold text-maroon-900">{t('dashboard.changePassword')}</h3></div>
            <p className="mt-1 text-xs text-earth-600">{t('dashboard.passwordPolicy')}</p>
            <form onSubmit={submitPasswordChange} className="mt-3 space-y-3">
              <label className="block text-xs font-semibold text-earth-800">{t('dashboard.currentPassword')}<input required type="password" autoComplete="current-password" value={passwordDraft.currentPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, currentPassword: event.target.value }))} maxLength={72} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-earth-800">{t('dashboard.newPassword')}<input required type="password" autoComplete="new-password" minLength={6} maxLength={20} value={passwordDraft.newPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, newPassword: event.target.value }))} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
                <label className="block text-xs font-semibold text-earth-800">{t('dashboard.confirmNewPassword')}<input required type="password" autoComplete="new-password" minLength={6} maxLength={20} value={passwordDraft.confirmPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, confirmPassword: event.target.value }))} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm" /></label>
              </div>
              <button type="submit" disabled={passwordSaving} className="inline-flex items-center gap-2 rounded-xl border border-maroon-800 px-4 py-2.5 text-sm font-semibold text-maroon-900 hover:bg-maroon-800/5 disabled:cursor-wait disabled:opacity-60"><KeyRound className="h-4 w-4" />{passwordSaving ? t('dashboard.passwordChanging') : t('dashboard.savePassword')}</button>
            </form>
          </div>
        </section>
      </div>

      <AssociatedPersonManager />

      <section className="sacred-manuscript-card rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.pujaHeading')}</h2>
          <Link to="/pandits" className="text-xs font-semibold text-saffron-700 hover:underline">{t('dashboard.findPandit')}</Link>
        </div>
        {myBookings.length === 0 ? <p className="mt-4 text-sm text-earth-600">{t('dashboard.noPuja')}</p> : (
          <div className="mt-4 space-y-3">{myBookings.map((booking) => (
            <div key={booking._id || booking.bookingCode} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm">
              <div><p className="font-semibold text-maroon-900">{booking.ritualName} <span className="text-xs font-normal text-earth-600">({booking.bookingCode})</span></p><p className="text-xs text-earth-600">{t('dashboard.acharya')} {booking.panditName} · {booking.scheduledDate} ({booking.timeSlot}) · {booking.mode}</p></div>
              <div className="flex items-center gap-2"><span className="rounded-full bg-maroon-800/10 px-3 py-1 text-xs font-semibold uppercase text-maroon-800">{booking.status}</span>{booking.paymentStatus === 'paid' && ['confirmed', 'in_progress', 'completed'].includes(booking.status) ? <button type="button" onClick={() => openChat('booking', booking._id)} className="inline-flex items-center gap-1 rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-maroon-900"><MessageCircle className="h-3.5 w-3.5" /> {t('dashboard.chat')}</button> : <span className="text-[11px] text-earth-500">{t('dashboard.chatRequiresPayment')}</span>}</div>
            </div>
          ))}</div>
        )}
      </section>

      <section className="sacred-manuscript-card rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4"><h2 className="font-sacred text-2xl font-bold text-maroon-900">{t('dashboard.consultationHeading')}</h2><Link to="/consultations" className="text-xs font-semibold text-saffron-700 hover:underline">{t('dashboard.browseSpecialists')}</Link></div>
        {myConsultations.length === 0 ? <p className="mt-4 text-sm text-earth-600">{t('dashboard.noConsultations')}</p> : (
          <div className="mt-4 space-y-3">{myConsultations.map((consultation) => (
            <div key={consultation._id || consultation.consultationCode} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 text-sm">
              <div className="min-w-0 flex-1"><p className="font-semibold text-maroon-900">{String(consultation.category || consultation.domain || 'general_jyotisha').replaceAll('_', ' ').toUpperCase()} — {consultation.practitionerName} <span className="text-xs font-normal text-earth-600">({consultation.consultationCode})</span></p><p className="text-xs text-earth-600">{t('dashboard.slot')} {consultation.scheduledAt}</p>{consultation.summaryReport && <div className="mt-2 rounded-lg border border-gold-500/30 bg-white p-3"><p className="text-xs font-semibold text-maroon-900">{t('dashboard.practitionerReport')}</p><p className="mt-1 whitespace-pre-wrap text-sm text-earth-800">{consultation.summaryReport}</p></div>}</div>
              <div className="flex items-center gap-2"><span className="rounded-full bg-saffron-500/15 px-3 py-1 text-xs font-semibold uppercase text-saffron-700">{consultation.status}</span>{consultation.paymentVerified && ['scheduled', 'completed'].includes(consultation.status) && <button type="button" onClick={() => openChat('consultation', consultation._id)} className="inline-flex items-center gap-1 rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-maroon-900"><MessageCircle className="h-3.5 w-3.5" /> {t('dashboard.chat')}</button>}</div>
            </div>
          ))}</div>
        )}
      </section>

      <NotificationList notifications={notifications} onMarkRead={markRead} />
    </div>
  );
}
