import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from '../../i18n/index.js';
import { bookingService } from '../../services/bookingService.js';

const TOPICS = [
  'birth_chart_analysis', 'career', 'finance', 'marriage', 'dasha_transit',
  'muhurta', 'numerology', 'vastu', 'general_jyotisha',
];
const initialForm = (name = '', language = 'en') => ({
  fullName: name,
  dateOfBirth: '',
  exactBirthTime: '',
  placeOfBirth: '',
  timeZone: '',
  topics: [],
  concerns: '',
  questions: '',
  expectations: '',
  language,
  preferredTimeWindow: '',
  privacyAcknowledged: false,
});
const fieldClass = 'mt-1 w-full rounded-xl border border-gold-500/40 bg-white px-3 py-2.5 text-sm text-earth-900';

export default function ConsultationInquiryPanel() {
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const { t, language } = useTranslation();
  const [form, setForm] = useState(() => initialForm(user?.fullName || '', language));
  const [history, setHistory] = useState([]);
  const [adminItems, setAdminItems] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewingId, setReviewingId] = useState('');
  const userId = String(user?._id || user?.id || '');

  useEffect(() => {
    setHistory([]);
    setAdminItems([]);
    setLoadError('');
    setForm(initialForm(user?.fullName || '', language));
    setFormError('');
    setSuccess('');
    setReviewNotes({});
    if (!isAuthenticated) {
      setLoadingHistory(false);
      setAdminLoading(false);
      return undefined;
    }
    let active = true;
    setLoadingHistory(true);
    bookingService.getMyConsultationInquiries()
      .then((response) => active && setHistory(response.data || []))
      .catch((reason) => active && setLoadError(reason.message || t('inquiry.loadFailed')))
      .finally(() => active && setLoadingHistory(false));
    if (user?.role === 'super_admin') {
      setAdminLoading(true);
      bookingService.getAdminConsultationInquiries()
        .then((response) => active && setAdminItems(response.data || []))
        .catch((reason) => active && setLoadError(reason.message || t('inquiry.adminLoadFailed')))
        .finally(() => active && setAdminLoading(false));
    }
    return () => { active = false; };
  }, [isAuthenticated, user?.role, userId]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleTopic = (topic) => setForm((current) => ({
    ...current,
    topics: current.topics.includes(topic)
      ? current.topics.filter((item) => item !== topic)
      : [...current.topics, topic],
  }));

  const submit = async (event) => {
    event.preventDefault();
    setFormError('');
    setSuccess('');
    if (!form.topics.length) return setFormError(t('inquiry.topicRequired'));
    const questions = form.questions.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    if (!questions.length) return setFormError(t('inquiry.questionRequired'));
    if (!form.privacyAcknowledged) return setFormError(t('inquiry.privacyRequired'));
    setSaving(true);
    try {
      const response = await bookingService.createConsultationInquiry({
        birthInformation: {
          fullName: form.fullName.trim(),
          dateOfBirth: form.dateOfBirth,
          exactBirthTime: form.exactBirthTime,
          placeOfBirth: form.placeOfBirth.trim(),
          timeZone: form.timeZone.trim(),
        },
        topics: form.topics,
        concerns: form.concerns.trim(),
        questions,
        expectations: form.expectations.trim(),
        preferences: { language: form.language, preferredTimeWindow: form.preferredTimeWindow.trim() },
        privacyAcknowledged: true,
      });
      const item = response.data;
      setHistory((items) => [item, ...items]);
      setForm(initialForm(user?.fullName || '', language));
      setSuccess(`${t('inquiry.saved')} ${item.requestCode}. ${t('inquiry.pendingOnly')}`);
    } catch (reason) {
      setFormError(reason.message || t('inquiry.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const addReview = async (item) => {
    const note = String(reviewNotes[item._id] || '').trim();
    if (!note) return;
    setReviewingId(item._id);
    setLoadError('');
    try {
      const response = await bookingService.reviewConsultationInquiry(item._id, { note });
      setAdminItems((items) => items.map((record) => String(record._id) === String(item._id) ? response.data : record));
      setReviewNotes((notes) => ({ ...notes, [item._id]: '' }));
    } catch (reason) {
      setLoadError(reason.message || t('inquiry.reviewFailed'));
    } finally {
      setReviewingId('');
    }
  };

  const inputLabel = 'mb-3 block text-xs font-semibold text-earth-800';
  const isMasterAdmin = user?.role === 'super_admin';

  return (
    <section className="mb-10 space-y-6" aria-labelledby="consultation-inquiry-heading">
      <div className="sacred-manuscript-card rounded-2xl border border-gold-500/35 p-5 sm:p-7">
        <h2 id="consultation-inquiry-heading" className="font-sacred text-2xl font-bold text-maroon-900">{t('inquiry.title')}</h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-earth-700">{t('inquiry.description')}</p>
        <div role="status" className="mt-4 rounded-xl border border-amber-500/40 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
          <strong>{t('inquiry.statusLabel')}:</strong> {t('inquiry.pending')} · {t('inquiry.awaitingPayment')} · {t('inquiry.providerNotConfigured')} · {t('inquiry.unassigned')}. {t('inquiry.notBooked')}
        </div>

        {!isAuthenticated ? (
          <p className="mt-4 text-sm text-earth-700"><Link to="/login" className="font-semibold text-maroon-800 underline">{t('inquiry.signIn')}</Link> {t('inquiry.signInToCreate')}</p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-5">
            <fieldset className="rounded-xl border border-gold-500/30 p-4">
              <legend className="px-2 font-semibold text-maroon-900">{t('inquiry.birthSection')}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={inputLabel}>{t('inquiry.fullName')}<input required maxLength={120} value={form.fullName} onChange={(event) => update('fullName', event.target.value)} className={fieldClass} /></label>
                <label className={inputLabel}>{t('inquiry.dateOfBirth')}<input required type="date" max={new Date().toISOString().slice(0, 10)} value={form.dateOfBirth} onChange={(event) => update('dateOfBirth', event.target.value)} className={fieldClass} /></label>
                <label className={inputLabel}>{t('inquiry.birthTime')}<input type="time" value={form.exactBirthTime} onChange={(event) => update('exactBirthTime', event.target.value)} className={fieldClass} /></label>
                <label className={inputLabel}>{t('inquiry.birthPlace')}<input required minLength={2} maxLength={160} value={form.placeOfBirth} onChange={(event) => update('placeOfBirth', event.target.value)} className={fieldClass} /></label>
                <label className={inputLabel}>{t('inquiry.timeZone')}<input maxLength={80} placeholder="Asia/Kathmandu" value={form.timeZone} onChange={(event) => update('timeZone', event.target.value)} className={fieldClass} /></label>
              </div>
            </fieldset>

            <fieldset className="rounded-xl border border-gold-500/30 p-4">
              <legend className="px-2 font-semibold text-maroon-900">{t('inquiry.topicsLabel')}</legend>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{TOPICS.map((topic) => (
                <label key={topic} className="flex items-center gap-2 rounded-lg bg-ivory-50 p-2 text-sm text-earth-800">
                  <input type="checkbox" checked={form.topics.includes(topic)} onChange={() => toggleTopic(topic)} />{t(`inquiry.topics.${topic}`)}
                </label>
              ))}</div>
            </fieldset>

            <label className={inputLabel}>{t('inquiry.concerns')}<textarea required maxLength={4000} rows={3} value={form.concerns} onChange={(event) => update('concerns', event.target.value)} className={fieldClass} /></label>
            <label className={inputLabel}>{t('inquiry.questions')}<textarea required maxLength={12000} rows={4} placeholder={t('inquiry.questionsHint')} value={form.questions} onChange={(event) => update('questions', event.target.value)} className={fieldClass} /></label>
            <label className={inputLabel}>{t('inquiry.expectations')}<textarea maxLength={2000} rows={2} value={form.expectations} onChange={(event) => update('expectations', event.target.value)} className={fieldClass} /></label>

            <fieldset className="grid gap-3 rounded-xl border border-gold-500/30 p-4 sm:grid-cols-2">
              <legend className="px-2 font-semibold text-maroon-900">{t('inquiry.preferences')}</legend>
              <label className={inputLabel}>{t('inquiry.preferredLanguage')}<select value={form.language} onChange={(event) => update('language', event.target.value)} className={fieldClass}><option value="en">English</option><option value="ne">नेपाली</option><option value="hi">हिन्दी</option><option value="sa">संस्कृतम्</option></select></label>
              <label className={inputLabel}>{t('inquiry.preferredTime')}<input maxLength={160} value={form.preferredTimeWindow} onChange={(event) => update('preferredTimeWindow', event.target.value)} className={fieldClass} /></label>
            </fieldset>

            <label className="flex items-start gap-3 text-xs leading-relaxed text-earth-700"><input required type="checkbox" checked={form.privacyAcknowledged} onChange={(event) => update('privacyAcknowledged', event.target.checked)} className="mt-0.5" /><span>{t('inquiry.privacy')}</span></label>
            {formError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{formError}</p>}
            {success && <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{success}</p>}
            <button type="submit" disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{saving ? t('inquiry.saving') : t('inquiry.submit')}</button>
          </form>
        )}
      </div>

      {isAuthenticated && <section className="sacred-manuscript-card rounded-2xl p-5 sm:p-6" aria-labelledby="my-inquiries-heading">
        <h3 id="my-inquiries-heading" className="font-sacred text-xl font-bold text-maroon-900">{t('inquiry.myRequests')}</h3>
        {loadingHistory ? <p className="mt-3 text-sm text-earth-700">{t('inquiry.loading')}</p> : history.length ? (
          <ul className="mt-3 divide-y divide-gold-500/20">{history.map((item) => <li key={item._id} className="py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-maroon-900">{item.requestCode}</strong><span className="text-xs text-earth-600">{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</span></div>
            <p className="mt-1 text-xs text-earth-700">{t('inquiry.pending')} · {t('inquiry.awaitingPayment')} · {t('inquiry.providerNotConfigured')} · {t('inquiry.unassigned')} · {t('inquiry.notBooked')}</p>
          </li>)}</ul>
        ) : <p className="mt-3 text-sm text-earth-700">{t('inquiry.noRequests')}</p>}
      </section>}

      {isMasterAdmin && <section className="sacred-manuscript-card rounded-2xl border border-maroon-800/20 p-5 sm:p-6" aria-labelledby="admin-inquiries-heading">
        <h3 id="admin-inquiries-heading" className="font-sacred text-xl font-bold text-maroon-900">{t('inquiry.adminReview')}</h3>
        <p className="mt-1 text-sm text-earth-700">{t('inquiry.adminBoundary')}</p>
        {adminLoading ? <p className="mt-3 text-sm text-earth-700">{t('inquiry.loading')}</p> : adminItems.length ? <div className="mt-4 space-y-4">{adminItems.map((item) => (
          <article key={item._id} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
            <div className="flex flex-wrap justify-between gap-2"><h4 className="font-semibold text-maroon-900">{item.requestCode} · {item.seekerName}</h4><span className="text-xs text-earth-600">{item.seekerEmail}</span></div>
            <p className="mt-1 text-xs text-earth-700">{t('inquiry.pending')} · {t('inquiry.awaitingPayment')} · {t('inquiry.providerNotConfigured')} · {t('inquiry.unassigned')}</p>
            <div className="mt-3 grid gap-3 text-sm text-earth-800 sm:grid-cols-2">
              <p><strong>{t('inquiry.birthSection')}:</strong> {item.birthInformation?.fullName}; {item.birthInformation?.dateOfBirth} {item.birthInformation?.exactBirthTime}; {item.birthInformation?.placeOfBirth} ({item.birthInformation?.timeZone || '—'})</p>
              <p><strong>{t('inquiry.topicsLabel')}:</strong> {(item.topics || []).map((topic) => t(`inquiry.topics.${topic}`)).join(', ')}</p>
              <p><strong>{t('inquiry.concerns')}:</strong> {item.concerns}</p>
              <p><strong>{t('inquiry.questions')}:</strong> {(item.questions || []).join(' · ')}</p>
              <p><strong>{t('inquiry.expectations')}:</strong> {item.expectations || '—'}</p>
              <p><strong>{t('inquiry.preferences')}:</strong> {item.preferences?.language} · {item.preferences?.preferredTimeWindow || '—'}</p>
            </div>
            {item.reviewHistory?.length > 0 && <div className="mt-3 border-t border-gold-500/20 pt-3"><strong className="text-xs text-maroon-900">{t('inquiry.reviewHistory')}</strong><ul className="mt-1 space-y-1 text-xs text-earth-700">{item.reviewHistory.map((review, index) => <li key={`${review.reviewerId}-${review.reviewedAt}-${index}`}>{review.reviewerName} · {new Date(review.reviewedAt).toLocaleString()}: {review.note}</li>)}</ul></div>}
            <label className={`${inputLabel} mt-4`}>{t('inquiry.reviewNote')}<textarea maxLength={2000} rows={2} value={reviewNotes[item._id] || ''} onChange={(event) => setReviewNotes((notes) => ({ ...notes, [item._id]: event.target.value }))} className={fieldClass} /></label>
            <button type="button" disabled={reviewingId === item._id || !String(reviewNotes[item._id] || '').trim()} onClick={() => addReview(item)} className="rounded-lg border border-maroon-700 px-4 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">{reviewingId === item._id ? t('inquiry.saving') : t('inquiry.saveReview')}</button>
          </article>
        ))}</div> : <p className="mt-3 text-sm text-earth-700">{t('inquiry.noRequests')}</p>}
      </section>}

      {loadError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{loadError}</p>}
    </section>
  );
}
