import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Hash, LockKeyhole, ShieldCheck, Sparkles, Save, FolderOpen, Trash2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { hasVerifiedNumerologySettings } from '../services/configurationGuards.js';
import { isRealGregorianDate } from '../services/numerology-validation.js';
import { getNumerologyConventionDisplay } from '../services/numerology-presentation.js';

const schema = z.object({
  fullName: z.string().max(80, 'Name must be 80 characters or fewer').refine(
    (value) => {
      if (!value.trim()) return true;
      const normalized = value.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase();
      const letters = [...normalized].filter((character) => /\p{L}/u.test(character));
      return letters.length > 0 && letters.every((character) => /^[A-Z]$/.test(character));
    },
    'Use one consistent Latin-script spelling for Namank; mixed or non-Latin letters are not transliterated automatically, or leave the name blank.'
  ),
  dateOfBirth: z.string().refine(isRealGregorianDate, 'Enter a real Gregorian date of birth on or before today.'),
  comparisonDateOfBirth: z.string().refine(
    (value) => !value || isRealGregorianDate(value),
    'Enter a real Gregorian comparison date on or before today.'
  ),
  methodId: z.enum(['site_default', 'fixed_chaldean_v1', 'pythagorean_v1']),
});

const fieldClass = 'mt-1.5 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-4 py-2.5 text-sm focus:border-maroon-800 focus:outline-none';
const labelClass = 'block text-xs font-semibold uppercase tracking-wider text-earth-800';

export default function NumerologyPage() {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const userId = useSelector((state) => String(state.auth.user?._id || state.auth.user?.id || ''));
  const authStorageRevision = useSelector((state) => state.auth.authStorageRevision || 0);
  const identityKey = JSON.stringify([Boolean(isAuthenticated), userId, authStorageRevision]);
  const privateDataGenerationRef = useRef(0);
  const calculationRequestRef = useRef(0);
  const advancedRequestRef = useRef(0);
  const reportSelectionGenerationRef = useRef(0);
  const saveRequestRef = useRef(0);
  const savedReportsRequestRef = useRef(0);
  const [report, setReport] = useState(null);
  const [activeReportInput, setActiveReportInput] = useState(null);
  const [advancedReport, setAdvancedReport] = useState(null);
  const [access, setAccess] = useState(null);
  const [settings, setSettings] = useState(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [savedReports, setSavedReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportActionMessage, setReportActionMessage] = useState('');
  const [accessError, setAccessError] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [error, setError] = useState('');
  const [advancedError, setAdvancedError] = useState('');
  const [loading, setLoading] = useState(false);
  const [advancedLoading, setAdvancedLoading] = useState(false);
  const [configurationAttempt, setConfigurationAttempt] = useState(0);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', dateOfBirth: '', comparisonDateOfBirth: '', methodId: 'site_default' },
  });

  useLayoutEffect(() => {
    privateDataGenerationRef.current += 1;
    reportSelectionGenerationRef.current += 1;
    calculationRequestRef.current += 1;
    advancedRequestRef.current += 1;
    saveRequestRef.current += 1;
    savedReportsRequestRef.current += 1;
    setReport(null);
    setActiveReportInput(null);
    setAdvancedReport(null);
    setAccess(null);
    setSettings(null);
    setSettingsLoaded(false);
    setSavedReports([]);
    setReportsLoading(false);
    setReportActionMessage('');
    setAccessError('');
    setSettingsError('');
    setError('');
    setAdvancedError('');
    setLoading(false);
    setAdvancedLoading(false);
    reset({ fullName: '', dateOfBirth: '', comparisonDateOfBirth: '', methodId: 'site_default' });
    return () => {
      privateDataGenerationRef.current += 1;
      reportSelectionGenerationRef.current += 1;
      calculationRequestRef.current += 1;
      advancedRequestRef.current += 1;
      saveRequestRef.current += 1;
      savedReportsRequestRef.current += 1;
    };
  }, [identityKey, reset]);

  useEffect(() => {
    let active = true;
    const identityGeneration = privateDataGenerationRef.current;
    const isCurrentIdentity = () => active && privateDataGenerationRef.current === identityGeneration;
    setAccess(null);
    setSettings(null);
    setSettingsLoaded(false);
    setSettingsError('');
    setAccessError('');
    contentService.getNumerologyAccess()
      .then((response) => {
        if (!isCurrentIdentity()) return;
        setAccess(response.data || null);
        if (!response.data) setAccessError('Numerology access could not be checked; paid features remain blocked until the server returns access details.');
      })
      .catch((reason) => { if (isCurrentIdentity()) setAccessError(reason.message || 'Feature access could not be checked.'); });
    contentService.getNumerologySettings()
      .then((response) => {
        if (!isCurrentIdentity()) return;
        const responseSettings = response.data;
        const validSettings = hasVerifiedNumerologySettings(responseSettings);
        setSettings(validSettings ? responseSettings : null);
        setSettingsLoaded(Boolean(validSettings));
        if (!validSettings) setSettingsError('Numerology settings were missing or incomplete. Visibility and advanced-feature configuration cannot be verified.');
      })
      .catch((reason) => {
        if (!isCurrentIdentity()) return;
        setSettings(null);
        setSettingsLoaded(false);
        setSettingsError(reason.message || 'Numerology settings could not be loaded. Visibility and advanced-feature configuration cannot be verified.');
      });
    if (isAuthenticated) {
      setReportsLoading(true);
      const listRequest = ++savedReportsRequestRef.current;
      contentService.getMyNumerologyReports()
        .then((response) => {
          if (isCurrentIdentity() && savedReportsRequestRef.current === listRequest) setSavedReports(response.data || []);
        })
        .catch((reason) => {
          if (isCurrentIdentity() && savedReportsRequestRef.current === listRequest) setReportActionMessage(reason.message || 'Saved reports could not be loaded.');
        })
        .finally(() => {
          if (isCurrentIdentity() && savedReportsRequestRef.current === listRequest) setReportsLoading(false);
        });
    } else {
      setSavedReports([]);
      setReportsLoading(false);
    }
    return () => { active = false; };
  }, [isAuthenticated, userId, authStorageRevision, configurationAttempt]);

  const onSubmit = async (values) => {
    const identityGeneration = privateDataGenerationRef.current;
    const requestGeneration = ++calculationRequestRef.current;
    const selectionGeneration = ++reportSelectionGenerationRef.current;
    advancedRequestRef.current += 1;
    setAdvancedLoading(false);
    const isCurrentRequest = () => privateDataGenerationRef.current === identityGeneration
      && calculationRequestRef.current === requestGeneration
      && reportSelectionGenerationRef.current === selectionGeneration;
    setLoading(true);
    setError('');
    setAdvancedError('');
    setAdvancedReport(null);
    try {
      const payload = {
        fullName: values.fullName.trim(),
        dateOfBirth: values.dateOfBirth,
        methodId: values.methodId,
        ...(values.comparisonDateOfBirth ? { comparisonDateOfBirth: values.comparisonDateOfBirth } : {}),
      };
      const response = await contentService.calculateNumerology(payload);
      if (!isCurrentRequest()) return;
      setReport(response.data || null);
      setActiveReportInput(payload);
    } catch (reason) {
      if (!isCurrentRequest()) return;
      setReport(null);
      setActiveReportInput(null);
      setError(reason.message || 'The calculation could not be completed. Check the date and try again.');
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  };

  const onAdvanced = async () => {
    if (!report) return;
    const identityGeneration = privateDataGenerationRef.current;
    const requestGeneration = ++advancedRequestRef.current;
    const selectionGeneration = reportSelectionGenerationRef.current;
    const isCurrentRequest = () => privateDataGenerationRef.current === identityGeneration
      && advancedRequestRef.current === requestGeneration
      && reportSelectionGenerationRef.current === selectionGeneration;
    setAdvancedLoading(true);
    setAdvancedError('');
    try {
      const payload = activeReportInput || currentInput();
      const response = await contentService.calculateAdvancedNumerology(payload);
      if (!isCurrentRequest()) return;
      setAdvancedReport(response.data?.advanced || null);
    } catch (reason) {
      if (!isCurrentRequest()) return;
      setAdvancedReport(null);
      setAdvancedError(reason.message || 'The advanced report is not available for this account.');
    } finally {
      if (isCurrentRequest()) setAdvancedLoading(false);
    }
  };

  const currentInput = () => {
    const values = getValues();
    return {
      fullName: values.fullName.trim(),
      dateOfBirth: values.dateOfBirth,
      methodId: values.methodId,
      ...(values.comparisonDateOfBirth ? { comparisonDateOfBirth: values.comparisonDateOfBirth } : {}),
    };
  };

  const saveReport = async (reportType) => {
    if (!isAuthenticated || !activeReportInput || (reportType === 'advanced' && !advancedReport)) return;
    const identityGeneration = privateDataGenerationRef.current;
    const requestGeneration = ++saveRequestRef.current;
    const selectionGeneration = reportSelectionGenerationRef.current;
    const isCurrentIdentity = () => privateDataGenerationRef.current === identityGeneration;
    const isCurrentSelection = () => isCurrentIdentity()
      && saveRequestRef.current === requestGeneration
      && reportSelectionGenerationRef.current === selectionGeneration;
    setReportActionMessage('');
    try {
      const response = await contentService.createMyNumerologyReport({ ...activeReportInput, reportType });
      if (!isCurrentIdentity()) return;
      const saved = response.data;
      savedReportsRequestRef.current += 1;
      setReportsLoading(false);
      setSavedReports((items) => [saved, ...items.filter((item) => String(item._id) !== String(saved._id))]);
      if (!isCurrentSelection()) return;
      setReport(saved.basic || null);
      setAdvancedReport(saved.advanced || null);
      setActiveReportInput(saved.input);
      setValue('fullName', saved.input?.fullName || '');
      setValue('dateOfBirth', saved.input?.dateOfBirth || '');
      setValue('comparisonDateOfBirth', saved.input?.comparisonDateOfBirth || '');
      setValue('methodId', saved.input?.methodId || 'site_default');
      setReportActionMessage(`${reportType === 'advanced' ? 'Advanced' : 'Basic'} report saved to your account.`);
    } catch (reason) {
      if (isCurrentSelection()) setReportActionMessage(reason.message || 'The report could not be saved.');
    }
  };

  const openSavedReport = async (id) => {
    const identityGeneration = privateDataGenerationRef.current;
    const selectionGeneration = ++reportSelectionGenerationRef.current;
    advancedRequestRef.current += 1;
    setAdvancedLoading(false);
    const isCurrentRequest = () => privateDataGenerationRef.current === identityGeneration
      && reportSelectionGenerationRef.current === selectionGeneration;
    try {
      const response = await contentService.getMyNumerologyReport(id);
      if (!isCurrentRequest()) return;
      const saved = response.data;
      setValue('fullName', saved.input?.fullName || '');
      setValue('dateOfBirth', saved.input?.dateOfBirth || '');
      setValue('comparisonDateOfBirth', saved.input?.comparisonDateOfBirth || '');
      setValue('methodId', saved.input?.methodId || 'site_default');
      setReport(saved.basic || null);
      setActiveReportInput(saved.input || null);
      setAdvancedReport(saved.advanced || null);
      setError('');
      setAdvancedError('');
      setReportActionMessage(`Opened “${saved.title}”.`);
    } catch (reason) {
      if (isCurrentRequest()) setReportActionMessage(reason.message || 'The saved report could not be opened.');
    }
  };

  const deleteSavedReport = async (item) => {
    if (!window.confirm(`Delete saved report “${item.title}”?`)) return;
    const identityGeneration = privateDataGenerationRef.current;
    try {
      await contentService.deleteMyNumerologyReport(item._id);
      if (privateDataGenerationRef.current !== identityGeneration) return;
      savedReportsRequestRef.current += 1;
      setReportsLoading(false);
      setSavedReports((items) => items.filter((reportItem) => String(reportItem._id) !== String(item._id)));
      setReportActionMessage('Saved report deleted.');
    } catch (reason) {
      if (privateDataGenerationRef.current === identityGeneration) setReportActionMessage(reason.message || 'The saved report could not be deleted.');
    }
  };

  const numberCards = report ? [report.mulank, report.bhagyank, report.namank].filter(Boolean) : [];
  const conventionDisplay = getNumerologyConventionDisplay(report?.conventions);
  const letterValueEntries = Object.entries(conventionDisplay.letterValues);
  const advancedAccess = access?.advanced;
  const checkoutMessage = advancedAccess?.paymentProvider?.message;

  if (settings && settings.isVisible === false) {
    return <div className="mx-auto max-w-3xl px-4 py-16"><div className="sacred-manuscript-card rounded-2xl p-8 text-center"><h1 className="font-sacred text-3xl font-bold text-maroon-900">Numerology is currently hidden</h1><p className="mt-3 text-sm text-earth-700">The Master Admin has temporarily hidden this module from display.</p></div></div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Vedic Numerology • Transparent number conventions"
        title="Vedic Numerology"
        subtitle="Choose a clearly labeled calculation convention, calculate Mulank and Destiny / Life Path, optionally explore name-based numbers, and compare birth-number pairs. The advanced report is checked against your active membership on the server."
      />

      <div className="mb-7 rounded-2xl border border-gold-500/40 bg-ivory-100 p-5 text-sm leading-relaxed text-earth-800">
        <p className="font-semibold text-maroon-900">How to read this module</p>
        <p className="mt-1">This app uses a clearly labeled calculation convention—not a claim of a single universally canonical Vedic system. The associations are symbolic reflection prompts, not scientific predictions or professional advice. Reports are saved only when you sign in and choose to save them.</p>
        {settings?.displayPrice !== null && settings?.displayPrice !== undefined && <p className="mt-2 font-semibold">Indicative display price: {settings.currency} {Number(settings.displayPrice).toFixed(2)}. This is informational only; checkout is not configured and the displayed price does not grant premium access.</p>}
      </div>

      {settingsError && <div role="alert" className="mb-5 rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950"><p>{settingsError} No demo settings are substituted; advanced features remain hidden until configuration loads.</p><button type="button" onClick={() => setConfigurationAttempt((attempt) => attempt + 1)} className="mt-2 font-semibold underline">Retry configuration</button></div>}
      {accessError && <p role="status" className="mb-5 rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">{accessError}</p>}

      {isAuthenticated && (
        <section className="mb-7 sacred-manuscript-card rounded-2xl p-5" aria-labelledby="saved-numerology-heading">
          <div className="flex items-center gap-2"><FolderOpen className="h-5 w-5 text-maroon-800" /><h2 id="saved-numerology-heading" className="font-sacred text-xl font-bold text-maroon-900">My saved Numerology reports</h2></div>
          {reportsLoading ? <p className="mt-3 text-sm text-earth-600">Loading saved reports…</p> : savedReports.length ? (
            <div className="mt-3 space-y-2">{savedReports.map((item) => (
              <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/25 bg-ivory-50 p-3 text-sm">
                <div><p className="font-semibold text-maroon-900">{item.title}</p><p className="text-xs text-earth-600">{item.reportType} report · {item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Saved'}</p></div>
                <div className="flex gap-2"><button type="button" onClick={() => openSavedReport(item._id)} className="inline-flex items-center gap-1 rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800"><FolderOpen className="h-3.5 w-3.5" />Open</button><button type="button" onClick={() => deleteSavedReport(item)} aria-label={`Delete ${item.title}`} className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800"><Trash2 className="h-3.5 w-3.5" />Delete</button></div>
              </div>
            ))}</div>
          ) : <p className="mt-3 text-sm text-earth-600">No reports saved yet. Saving is optional; only reports you choose to save are stored on your account.</p>}
          {reportActionMessage && <p role="status" className="mt-3 text-xs text-earth-700">{reportActionMessage}</p>}
        </section>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="sacred-manuscript-card space-y-5 rounded-2xl p-6 self-start lg:col-span-5 sm:p-7"
        >
          <h2 className="font-sacred text-2xl font-bold text-maroon-900">Free number calculation</h2>
          <div>
            <label htmlFor="numerology-name" className={labelClass}>Name for Namank <span className="font-normal normal-case tracking-normal">(optional)</span></label>
            <input id="numerology-name" type="text" maxLength={80} autoComplete="name" {...register('fullName')} className={fieldClass} placeholder="Use the Latin spelling you normally use" />
            <p className="mt-1 text-xs text-earth-600">Accents are normalized; spaces, punctuation, and digits are ignored. Mixed-script letters are rejected rather than silently discarded. Devanagari and other scripts are not automatically transliterated.</p>
            {errors.fullName && <p role="alert" className="mt-1 text-xs text-red-700">{errors.fullName.message}</p>}
          </div>

          <div>
            <label htmlFor="numerology-method" className={labelClass}>Calculation method</label>
            <select id="numerology-method" {...register('methodId')} className={fieldClass}>
              <option value="site_default">Site default (uses the Master Admin selection)</option>
              <option value="fixed_chaldean_v1">Fixed Chaldean-style letter map</option>
              <option value="pythagorean_v1">Pythagorean-style repeating 1–9 map</option>
            </select>
            <p className="mt-1 text-xs leading-relaxed text-earth-600">The selected method changes the A–Z map used for names and the reduction rule for dates. Only the Pythagorean-style option preserves 11, 22, or 33; other methods reduce to 1–9. This is the app’s convention, not a universal rule.</p>
          </div>

          <div>
            <label htmlFor="numerology-dob" className={labelClass}>Date of birth <span className="font-normal normal-case tracking-normal">(Gregorian / AD)</span></label>
            <input id="numerology-dob" type="date" max={new Date().toISOString().slice(0, 10)} {...register('dateOfBirth')} className={fieldClass} />
            {errors.dateOfBirth && <p role="alert" className="mt-1 text-xs text-red-700">{errors.dateOfBirth.message}</p>}
          </div>

          <div>
            <label htmlFor="numerology-compare-dob" className={labelClass}>Second birth date <span className="font-normal normal-case tracking-normal">(optional compatibility indicator)</span></label>
            <input id="numerology-compare-dob" type="date" max={new Date().toISOString().slice(0, 10)} {...register('comparisonDateOfBirth')} className={fieldClass} />
            <p className="mt-1 text-xs text-earth-600">The comparison uses only Mulank and Bhagyank matches; it does not predict relationship compatibility.</p>
            {errors.comparisonDateOfBirth && <p role="alert" className="mt-1 text-xs text-red-700">{errors.comparisonDateOfBirth.message}</p>}
          </div>

          <button type="submit" disabled={loading} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-800 py-3 text-sm font-semibold text-ivory-50 hover:bg-maroon-900 disabled:cursor-wait disabled:opacity-60">
            <Hash className="h-4 w-4" />
            {loading ? 'Calculating…' : 'Calculate free numbers'}
          </button>
          {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
        </form>

        <div className="space-y-5 lg:col-span-7">
          {report ? (
            <>
              <div className="sacred-manuscript-card sacred-double-border rounded-2xl p-6">
                <span className="text-xs font-bold uppercase tracking-wider text-saffron-700">Free basic interpretation</span>
                <h2 className="mt-1 font-sacred text-xl font-bold text-maroon-900">{report.fullName ? `Number profile for ${report.fullName}` : 'Birth-number profile'}</h2>
                <p className="mt-2 text-sm leading-relaxed text-earth-800">{report.harmonySummary}</p>
                {report.compatibility && (
                  <div className="mt-4 rounded-xl bg-ivory-200/70 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-maroon-800">{report.compatibility.label}</p>
                    <p className="mt-1 font-sacred text-2xl font-bold text-maroon-900">{report.compatibility.score}/100</p>
                    <p className="mt-1 text-sm text-earth-700">{report.compatibility.explanation}</p>
                  </div>
                )}
                {isAuthenticated && <button type="button" onClick={() => saveReport('basic')} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-maroon-700 px-4 py-2 text-sm font-semibold text-maroon-800 hover:bg-ivory-100"><Save className="h-4 w-4" />Save basic report</button>}
              </div>

              {numberCards.map((item) => (
                <article key={item.label} className="sacred-manuscript-card rounded-2xl p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-saffron-700">{item.label}</span>
                      <h3 className="mt-1 font-sacred text-2xl font-bold text-maroon-900">{item.graha || 'App-defined preserved master number'}</h3>
                      <p lang="sa" className="font-devanagari text-sm text-earth-600">{item.sanskritTitle} · {item.element}</p>
                    </div>
                    <span aria-label={`Number ${item.number}`} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-maroon-800 font-sacred text-3xl font-bold text-gold-400">{item.number}</span>
                  </div>
                  <p className="mt-3 text-xs text-earth-600">Calculation: <span className="font-mono">{item.calculation}</span></p>
                  <p className="mt-3 text-sm leading-relaxed text-earth-800">{item.qualities}</p>
                  {item.compoundNumber !== undefined && <p className="mt-2 text-xs text-earth-600">Name-letter total: {item.compoundNumber} → {item.number}</p>}
                  {item.soulUrge && <div className="mt-3 rounded-xl bg-ivory-100 p-3"><p className="text-sm font-semibold text-maroon-900">Soul Urge: {item.soulUrge.number} {item.soulUrge.graha ? `· ${item.soulUrge.graha}` : ''}</p><p className="mt-1 text-xs text-earth-600">{item.soulUrge.calculation}</p>{item.soulUrge.qualities && <p className="mt-2 text-sm leading-relaxed text-earth-800">{item.soulUrge.qualities}</p>}<details className="mt-2 text-xs text-earth-700"><summary className="cursor-pointer font-semibold">Further reflection</summary>{item.soulUrge.sadhanaAdvice && <p className="mt-2"><strong>Practice:</strong> {item.soulUrge.sadhanaAdvice}</p>}{item.soulUrge.careerReflection && <p className="mt-1"><strong>Career:</strong> {item.soulUrge.careerReflection}</p>}{item.soulUrge.financialReflection && <p className="mt-1"><strong>Financial:</strong> {item.soulUrge.financialReflection}</p>}</details></div>}
                  {item.personality && <div className="mt-2 rounded-xl bg-ivory-100 p-3"><p className="text-sm font-semibold text-maroon-900">Personality: {item.personality.number} {item.personality.graha ? `· ${item.personality.graha}` : ''}</p><p className="mt-1 text-xs text-earth-600">{item.personality.calculation}</p>{item.personality.qualities && <p className="mt-2 text-sm leading-relaxed text-earth-800">{item.personality.qualities}</p>}<details className="mt-2 text-xs text-earth-700"><summary className="cursor-pointer font-semibold">Further reflection</summary>{item.personality.sadhanaAdvice && <p className="mt-2"><strong>Practice:</strong> {item.personality.sadhanaAdvice}</p>}{item.personality.careerReflection && <p className="mt-1"><strong>Career:</strong> {item.personality.careerReflection}</p>}{item.personality.financialReflection && <p className="mt-1"><strong>Financial:</strong> {item.personality.financialReflection}</p>}</details></div>}
                  {item.isMasterNumber && <p className="mt-2 text-xs font-semibold text-saffron-800">Preserved master number under the selected method; the app does not assign it a Graha profile.</p>}
                </article>
              ))}

              <section className="sacred-manuscript-card rounded-2xl p-5 sm:p-6">
                <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-maroon-800" /><h3 className="font-sacred text-xl font-bold text-maroon-900">Calculation conventions</h3></div>
                <p className="mt-2 text-xs font-semibold text-saffron-700">{conventionDisplay.title}</p>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-earth-700">
                  <li><strong>Mulank:</strong> {conventionDisplay.mulank}</li>
                  <li><strong>Bhagyank:</strong> {conventionDisplay.bhagyank}</li>
                  <li><strong>Namank:</strong> {conventionDisplay.namank}</li>
                  <li><strong>Name components:</strong> {conventionDisplay.nameComponents}</li>
                  <li><strong>Master numbers:</strong> {conventionDisplay.masterNumbers}</li>
                  <li><strong>Graha-Anka:</strong> {conventionDisplay.grahaAnka}</li>
                  <li><strong>Alignment:</strong> {conventionDisplay.compatibility}</li>
                </ul>
                <div className="mt-4 flex flex-wrap gap-2" aria-label={`${conventionDisplay.title} letter values`}>
                  {letterValueEntries.length ? letterValueEntries.map(([letter, value]) => (
                    <span key={letter} className="rounded-lg border border-gold-500/30 bg-ivory-50 px-2 py-1 text-xs text-earth-700">{letter}={value}</span>
                  )) : <p className="text-xs text-earth-600">The letter-value table was not saved with this report.</p>}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-earth-600">{conventionDisplay.interpretation}</p>
              </section>

              {settingsLoaded && settings?.advancedVisible !== false && <section className="rounded-2xl border border-maroon-800/15 bg-ivory-100 p-5 sm:p-6">
                <div className="flex items-center gap-2"><LockKeyhole className="h-5 w-5 text-maroon-800" /><h3 className="font-sacred text-xl font-bold text-maroon-900">Advanced report</h3></div>
                <p className="mt-2 text-sm leading-relaxed text-earth-700">Detailed symbolic number analysis, expanded name analysis, one-letter spelling experiments, and career/financial reflection prompts are reserved for an active, payment-verified membership with the <strong>premium</strong> access tag.</p>
                {advancedAccess?.available ? (
                  <button type="button" onClick={onAdvanced} disabled={advancedLoading} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:opacity-60">
                    <Sparkles className="h-4 w-4" />{advancedLoading ? 'Preparing report…' : 'Generate advanced report'}
                  </button>
                ) : !isAuthenticated ? (
                  <p className="mt-3 text-sm"><Link to="/login" className="font-semibold text-maroon-800 underline">Sign in</Link> to check your paid entitlement. {checkoutMessage}</p>
                ) : (
                  <p className="mt-3 text-sm text-earth-700">This account does not currently have the required premium entitlement. <Link to="/membership" className="font-semibold text-maroon-800 underline">View membership status</Link>. {checkoutMessage || 'Paid checkout is not configured.'}</p>
                )}
                {advancedError && <p role="alert" className="mt-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{advancedError}</p>}
              </section>}

              {settingsLoaded && settings?.advancedVisible !== false && advancedReport && (
                <section className="space-y-4 rounded-2xl border border-gold-500/50 bg-ivory-100 p-5 sm:p-6">
                  <div><span className="text-xs font-bold uppercase tracking-wide text-saffron-700">Premium report</span><h3 className="font-sacred text-2xl font-bold text-maroon-900">Expanded symbolic analysis</h3></div>
                  {advancedReport.detailedNumberAnalysis.map((item) => (
                    <article key={item.label} className="rounded-xl bg-white/70 p-4">
                      <h4 className="font-semibold text-maroon-900">{item.label}: {item.number} · {item.graha}</h4>
                      <p className="mt-1 text-sm text-earth-700">{item.interpretation}</p>
                      <p className="mt-2 text-xs text-earth-600">Reflection: {item.reflection}</p>
                    </article>
                  ))}
                  {advancedReport.nameAnalysis && (
                    <article className="rounded-xl bg-white/70 p-4">
                      <h4 className="font-semibold text-maroon-900">Name analysis</h4>
                      <p className="mt-1 text-sm text-earth-700">Name number {advancedReport.nameAnalysis.number} ({advancedReport.nameAnalysis.graha}); compound total {advancedReport.nameAnalysis.compoundNumber}.</p>
                      <p className="mt-1 text-sm text-earth-700">{advancedReport.nameAnalysis.relationshipToBhagyank}</p>
                      <p className="mt-2 break-words font-mono text-xs text-earth-600">{advancedReport.nameAnalysis.letterBreakdown.map((item) => `${item.letter}(${item.value})`).join(' + ')}</p>
                    </article>
                  )}
                  <article className="rounded-xl bg-white/70 p-4">
                    <h4 className="font-semibold text-maroon-900">Exploratory name-spelling exercise</h4>
                    {advancedReport.nameCorrectionSuggestions.alreadyMatches ? (
                      <p className="mt-1 text-sm text-earth-700">The current Namank already matches the selected target (Bhagyank) under this convention.</p>
                    ) : advancedReport.nameCorrectionSuggestions.candidates?.length ? (
                      <>
                        <p className="mt-1 text-sm text-earth-700">Target number: {advancedReport.nameCorrectionSuggestions.targetNumber}. Mechanical one-letter alternatives (normalized Latin letters only):</p>
                        <ul className="mt-2 space-y-1 text-sm text-earth-700">{advancedReport.nameCorrectionSuggestions.candidates.map((item) => <li key={`${item.variant}-${item.changedLetter.position}`}>{item.variant} → {item.number} (change {item.changedLetter.from} to {item.changedLetter.to} at letter {item.changedLetter.position})</li>)}</ul>
                      </>
                    ) : <p className="mt-1 text-sm text-earth-700">{advancedReport.nameCorrectionSuggestions.reason || 'No one-letter spelling experiment reached the selected target.'}</p>}
                    {advancedReport.nameCorrectionSuggestions.caution && <p className="mt-2 text-xs text-amber-900">{advancedReport.nameCorrectionSuggestions.caution}</p>}
                  </article>
                  <article className="rounded-xl bg-white/70 p-4">
                    <h4 className="font-semibold text-maroon-900">Career and financial reflection</h4>
                    <p className="mt-2 text-sm text-earth-700"><strong>{advancedReport.careerAndFinancialReflection.career.basedOn}:</strong> {advancedReport.careerAndFinancialReflection.career.text}</p>
                    <p className="mt-2 text-sm text-earth-700"><strong>{advancedReport.careerAndFinancialReflection.finance.basedOn}:</strong> {advancedReport.careerAndFinancialReflection.finance.text}</p>
                    <p className="mt-3 text-xs text-earth-600">{advancedReport.careerAndFinancialReflection.disclaimer}</p>
                  </article>
                  {isAuthenticated && <button type="button" onClick={() => saveReport('advanced')} className="inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-4 py-2 text-sm font-semibold text-white hover:bg-maroon-900"><Save className="h-4 w-4" />Save advanced report</button>}
                </section>
              )}
            </>
          ) : (
            <div className="sacred-manuscript-card flex min-h-72 flex-col items-center justify-center rounded-2xl p-8 text-center">
              <Hash className="h-10 w-10 text-maroon-800/60" />
              <h2 className="mt-4 font-sacred text-2xl font-bold text-maroon-900">Your free numbers will appear here</h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-earth-600">Enter a Gregorian birth date. A name is optional and used only for the Namank calculation. Nothing is saved to your account unless you explicitly save a report while signed in.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
