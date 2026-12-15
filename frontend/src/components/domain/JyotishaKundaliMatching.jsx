import React, { useEffect, useMemo, useState } from 'react';
import { contentService } from '../../services/contentService.js';
import { buildJyotishaKundaliComparison } from '../../utils/jyotisha-kundali-matching.js';

const EMPTY_PARTNER = Object.freeze({
  gender: '', birthCountry: '', birthCity: '', latitude: '', longitude: '', elevationMeters: '0', timeZone: '',
  birthDateCalendar: 'ad', dateOfBirth: '', exactBirthTime: '',
});
const MATCH_TIME_ZONES = typeof Intl !== 'undefined' && Intl.supportedValuesOf
  ? Intl.supportedValuesOf('timeZone')
  : ['Asia/Kathmandu', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'];
const fieldClass = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm text-earth-900';
const genderOptions = [
  ['', 'Not specified / उल्लेख छैन'],
  ['female', 'Female / महिला'],
  ['male', 'Male / पुरुष'],
  ['non_binary', 'Non-binary / नन-बाइनरी'],
  ['another_identity', 'Another identity / अन्य पहिचान'],
  ['prefer_not_to_say', 'Prefer not to say / भन्न चाहन्नँ'],
];
const genderLabel = (value) => genderOptions.find(([key]) => key === value)?.[1] || genderOptions[0][1];

const copy = Object.freeze({
  title: { en: 'Kundali matching · returned chart comparison', ne: 'कुण्डली मिलान · प्राप्त कुण्डली तुलना' },
  intro: { en: 'Compare two server-returned chart fact sets. “Same” and “different” refer only to exact returned labels; they are not compatibility judgments.', ne: 'सर्भरबाट प्राप्त दुई कुण्डली तथ्य तुलना गर्नुहोस्। “उही” र “फरक” प्राप्त लेबलको अक्षरशः तुलना मात्र हुन्; अनुकूलताको निर्णय होइनन्।' },
  people: { en: 'Second person’s birth details', ne: 'दोस्रो व्यक्तिको जन्म विवरण' },
  privacy: { en: 'The second chart is calculated through the same server endpoint and current access rules, then held only in this page session; it is not saved as a Kundali. Gender is optional, is not used in calculation or comparison, and is included in your own saved chart only if you choose to save it.', ne: 'दोस्रो कुण्डली उही सर्भर र हालका पहुँच नियमबाट गणना हुन्छ र यो पृष्ठ सत्रमा मात्र राखिन्छ; सुरक्षित कुण्डलीका रूपमा बचत हुँदैन। लिङ्ग वैकल्पिक हो, गणना वा तुलनामा प्रयोग हुँदैन, र तपाईंले आफ्नो कुण्डली बचत रोजेमा मात्र त्यसमा समावेश हुन्छ।' },
  gender: { en: 'Gender (optional)', ne: 'लिङ्ग (वैकल्पिक)' },
  country: { en: 'Birth country', ne: 'जन्म देश' },
  city: { en: 'Birth place / city', ne: 'जन्म स्थान / सहर' },
  latitude: { en: 'Latitude', ne: 'अक्षांश' },
  longitude: { en: 'Longitude', ne: 'देशान्तर' },
  elevation: { en: 'Elevation (metres)', ne: 'उचाइ (मिटर)' },
  timezone: { en: 'IANA timezone', ne: 'IANA समय क्षेत्र' },
  calendar: { en: 'Birth-date calendar', ne: 'जन्म मिति पात्रो' },
  date: { en: 'Date of birth', ne: 'जन्म मिति' },
  time: { en: 'Exact local birth time', ne: 'ठ्याक्कै स्थानीय जन्म समय' },
  calculate: { en: 'Calculate and compare', ne: 'गणना गरी तुलना गर्नुहोस्' },
  calculating: { en: 'Calculating second chart…', ne: 'दोस्रो कुण्डली गणना हुँदैछ…' },
  noPrimary: { en: 'A returned primary chart summary is unavailable, so matching cannot be shown.', ne: 'मुख्य प्राप्त कुण्डली सारांश उपलब्ध छैन, त्यसैले मिलान देखाउन सकिँदैन।' },
  results: { en: 'Returned chart facts', ne: 'प्राप्त कुण्डली तथ्य' },
  primary: { en: 'Your chart', ne: 'तपाईंको कुण्डली' },
  second: { en: 'Comparison chart', ne: 'तुलना कुण्डली' },
  genderUsed: { en: 'Gender supplied (not used in comparison)', ne: 'दिइएको लिङ्ग (तुलनामा प्रयोग हुँदैन)' },
  fact: { en: 'Chart fact', ne: 'कुण्डली तथ्य' },
  returned: { en: 'Returned', ne: 'प्राप्त' },
  status: { en: 'Exact label comparison', ne: 'लेबलको अक्षरशः तुलना' },
  same: { en: 'Same returned label', ne: 'प्राप्त लेबल उही' },
  different: { en: 'Different returned labels', ne: 'प्राप्त लेबल फरक' },
  comparisonScope: { en: 'Only returned facts are compared: Moon Rashi; Janma Nakshatra and Pada; D1/D9 Lagna signs; and each D1 and D9 planet’s returned Rashi and house. Missing or conflicting placements stay unavailable; none are graded or interpreted.', ne: 'प्राप्त तथ्य मात्र तुलना गरिन्छ: चन्द्र राशि; जन्म नक्षत्र र पाद; D1/D9 लग्न राशि; र D1 तथा D9 का प्रत्येक ग्रहको प्राप्त राशि र भाव। नआएका वा असंगत स्थिति उपलब्ध छैनन्; कुनैलाई अंक वा व्याख्या दिइँदैन।' },
  unavailable: { en: 'Unavailable', ne: 'उपलब्ध छैन' },
  unsupported: { en: 'Not calculated in this build', ne: 'यस संस्करणमा गणना गरिएको छैन' },
  comparisonLimit: { en: 'Same/different indicates only exact equality of returned labels; it is not a compatibility assessment, relationship outcome, or guarantee.', ne: 'उही/फरकले प्राप्त लेबलको अक्षरशः समानता मात्र जनाउँछ; यो अनुकूलता मूल्याङ्कन, सम्बन्धको परिणाम वा ग्यारेन्टी होइन।' },
  ashtakootaUnavailable: { en: 'Ashtakoota / 36-guna scoring is not implemented or independently validated.', ne: 'अष्टकूट / ३६ गुण अंक प्रणाली कार्यान्वयन वा स्वतन्त्र रूपमा प्रमाणित छैन।' },
  otherMethodsUnavailable: { en: 'Manglik dosha and other traditional koota, dosha, cancellation, and exception rules are not calculated or independently validated.', ne: 'माङ्गलिक दोष र अन्य परम्परागत कूट, दोष, दोष-भङ्ग तथा अपवादका नियम गणना वा स्वतन्त्र रूपमा प्रमाणित छैनन्।' },
  disclosure: { en: 'No 36-guna score, Manglik dosha assessment, compatibility conclusion, guarantee, or relationship prediction is produced. Ashtakoota scoring and traditional koota/dosha, cancellation, and exception rules are not implemented or independently validated. The local Drik-style chart engine is approximate and not ephemeris-certified.', ne: '३६ गुण अंक, माङ्गलिक दोष मूल्याङ्कन, अनुकूलता निष्कर्ष, ग्यारेन्टी वा सम्बन्ध भविष्यवाणी दिइँदैन। अष्टकूट अंक तथा परम्परागत कूट/दोष, दोष-भङ्ग र अपवादका नियम कार्यान्वयन वा स्वतन्त्र रूपमा प्रमाणित छैनन्। स्थानीय द्रिक-शैली कुण्डली गणना अनुमानित छ र प्रमाणित इफेमेरिस होइन।' },
});
const t = (key, language) => language === 'ne' ? copy[key].ne : language === 'en' ? copy[key].en : `${copy[key].en} / ${copy[key].ne}`;
const rowLabels = Object.freeze({
  moonRashi: { en: 'Moon Rashi', ne: 'चन्द्र राशि' },
  moonNakshatra: { en: 'Janma Nakshatra · Pada', ne: 'जन्म नक्षत्र · पाद' },
  d1Lagna: { en: 'D1 Lagna sign', ne: 'D1 लग्न राशि' },
  d9Lagna: { en: 'D9 Lagna sign', ne: 'D9 लग्न राशि' },
});
const planetLabels = Object.freeze({
  Sun: { en: 'D1 Sun placement', ne: 'D1 सूर्य स्थिति' },
  Moon: { en: 'D1 Moon placement', ne: 'D1 चन्द्र स्थिति' },
  Mercury: { en: 'D1 Mercury placement', ne: 'D1 बुध स्थिति' },
  Venus: { en: 'D1 Venus placement', ne: 'D1 शुक्र स्थिति' },
  Mars: { en: 'D1 Mars placement', ne: 'D1 मंगल स्थिति' },
  Jupiter: { en: 'D1 Jupiter placement', ne: 'D1 बृहस्पति स्थिति' },
  Saturn: { en: 'D1 Saturn placement', ne: 'D1 शनि स्थिति' },
  Rahu: { en: 'D1 Rahu placement', ne: 'D1 राहु स्थिति' },
  Ketu: { en: 'D1 Ketu placement', ne: 'D1 केतु स्थिति' },
});
const rowLabel = (row, language) => {
  const labels = row.planet ? planetLabels[row.planet] : rowLabels[row.key];
  if (!labels) return row.label || row.key;
  if (row.planet) {
    const division = row.division || 'D1';
    const english = labels.en.replace(/^D1/, division);
    const nepali = labels.ne.replace(/^D1/, division);
    return language === 'ne' ? nepali : language === 'en' ? english : `${english} / ${nepali}`;
  }
  return language === 'ne' ? labels.ne : language === 'en' ? labels.en : `${labels.en} / ${labels.ne}`;
};

export default function JyotishaKundaliMatching({ primaryFeatureData, primaryGender = '', language = 'en_ne' }) {
  const [partnerBirth, setPartnerBirth] = useState({ ...EMPTY_PARTNER });
  const [partnerResult, setPartnerResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const comparison = useMemo(() => partnerResult?.featureData
    ? buildJyotishaKundaliComparison(primaryFeatureData, partnerResult.featureData)
    : null, [primaryFeatureData, partnerResult]);
  const comparisonGender = partnerBirth.gender;
  const updatePartner = (key, value) => {
    setPartnerBirth((current) => ({ ...current, [key]: value }));
    if (key !== 'gender') setPartnerResult(null);
    setError('');
  };

  useEffect(() => {
    setPartnerResult(null);
    setError('');
  }, [primaryFeatureData]);

  const calculateAndCompare = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setPartnerResult(null);
    try {
      const { gender: _gender, ...chartFields } = partnerBirth;
      const payload = {
        ...chartFields,
        latitude: Number(chartFields.latitude),
        longitude: Number(chartFields.longitude),
        elevationMeters: Number(chartFields.elevationMeters || 0),
        chartLayout: 'north_indian',
      };
      const response = await contentService.calculateJyotisha(payload);
      setPartnerResult(response.data || null);
    } catch (requestError) {
      setError(requestError.message || 'The second chart could not be calculated.');
    } finally {
      setLoading(false);
    }
  };

  const statusLabel = (status) => status === 'same' ? t('same', language) : status === 'different' ? t('different', language) : t('unavailable', language);
  const noPrimary = !primaryFeatureData?.birthSummary;

  return <section className="sacred-manuscript-card space-y-4 rounded-2xl p-5 sm:p-6" aria-label={t('title', language)}>
    <div><h2 className="font-sacred text-xl font-bold text-maroon-900">{t('title', language)}</h2><p className="mt-1 text-xs leading-relaxed text-earth-700">{t('intro', language)}</p><p className="mt-2 text-[10px] leading-relaxed text-earth-600">{t('privacy', language)}</p></div>
    {noPrimary && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('noPrimary', language)}</p>}

    <form onSubmit={calculateAndCompare} className="space-y-3 border-t border-gold-500/20 pt-4">
      <h3 className="font-semibold text-maroon-900">{t('people', language)}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-earth-800">{t('gender', language)}<select value={partnerBirth.gender} onChange={(event) => updatePartner('gender', event.target.value)} className={fieldClass}>{genderOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-earth-800">{t('country', language)}<input required maxLength={80} value={partnerBirth.birthCountry} onChange={(event) => updatePartner('birthCountry', event.target.value)} className={fieldClass} /></label>
        <label className="text-xs font-semibold text-earth-800">{t('city', language)}<input required maxLength={100} value={partnerBirth.birthCity} onChange={(event) => updatePartner('birthCity', event.target.value)} className={fieldClass} /></label>
        <label className="text-xs font-semibold text-earth-800">{t('latitude', language)}<input required type="number" step="any" min="-90" max="90" value={partnerBirth.latitude} onChange={(event) => updatePartner('latitude', event.target.value)} className={fieldClass} /></label>
        <label className="text-xs font-semibold text-earth-800">{t('longitude', language)}<input required type="number" step="any" min="-180" max="180" value={partnerBirth.longitude} onChange={(event) => updatePartner('longitude', event.target.value)} className={fieldClass} /></label>
        <label className="text-xs font-semibold text-earth-800">{t('elevation', language)}<input type="number" step="1" min="-500" max="9000" value={partnerBirth.elevationMeters} onChange={(event) => updatePartner('elevationMeters', event.target.value)} className={fieldClass} /></label>
        <label className="text-xs font-semibold text-earth-800">{t('timezone', language)}<input required list="matching-timezones" value={partnerBirth.timeZone} onChange={(event) => updatePartner('timeZone', event.target.value)} placeholder="Asia/Kathmandu" className={fieldClass} /><datalist id="matching-timezones">{MATCH_TIME_ZONES.map((zone) => <option key={zone} value={zone} />)}</datalist></label>
        <label className="text-xs font-semibold text-earth-800">{t('calendar', language)}<select value={partnerBirth.birthDateCalendar} onChange={(event) => { updatePartner('birthDateCalendar', event.target.value); updatePartner('dateOfBirth', ''); }} className={fieldClass}><option value="ad">Gregorian / AD</option><option value="bs">Bikram Sambat / BS</option></select></label>
        <label className="text-xs font-semibold text-earth-800">{t('date', language)}<input required type={partnerBirth.birthDateCalendar === 'bs' ? 'text' : 'date'} inputMode={partnerBirth.birthDateCalendar === 'bs' ? 'numeric' : undefined} pattern={partnerBirth.birthDateCalendar === 'bs' ? '\\d{4}-\\d{2}-\\d{2}' : undefined} max={partnerBirth.birthDateCalendar === 'ad' ? new Date().toISOString().slice(0, 10) : undefined} maxLength={partnerBirth.birthDateCalendar === 'bs' ? 10 : undefined} value={partnerBirth.dateOfBirth} onChange={(event) => updatePartner('dateOfBirth', event.target.value)} className={fieldClass} /></label>
        <label className="text-xs font-semibold text-earth-800">{t('time', language)}<input required type="time" step="60" value={partnerBirth.exactBirthTime} onChange={(event) => updatePartner('exactBirthTime', event.target.value)} className={fieldClass} /></label>
      </div>
      <button type="submit" disabled={loading || noPrimary} className="rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:opacity-60">{loading ? t('calculating', language) : t('calculate', language)}</button>
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</p>}
    </form>

    {comparison && <section aria-labelledby="kundali-matching-results" className="border-t border-gold-500/20 pt-4">
      <h3 id="kundali-matching-results" className="font-semibold text-maroon-900">{t('results', language)}</h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-2"><article className="rounded-lg bg-ivory-100 p-3 text-xs"><h4 className="font-bold text-maroon-900">{t('primary', language)}</h4><p className="mt-1 text-earth-700">D1: {comparison.primary.d1Available ? t('returned', language) : t('unavailable', language)} · D9: {comparison.primary.d9Available ? t('returned', language) : t('unavailable', language)}</p><p className="mt-1 text-earth-700">{t('genderUsed', language)}: {genderLabel(primaryGender)}</p></article><article className="rounded-lg bg-ivory-100 p-3 text-xs"><h4 className="font-bold text-maroon-900">{t('second', language)}</h4><p className="mt-1 text-earth-700">D1: {comparison.comparison.d1Available ? t('returned', language) : t('unavailable', language)} · D9: {comparison.comparison.d9Available ? t('returned', language) : t('unavailable', language)}</p><p className="mt-1 text-earth-700">{t('genderUsed', language)}: {genderLabel(comparisonGender)}</p></article></div>
      <p className="mt-3 text-xs text-earth-700">{t('comparisonScope', language)}</p>
      <div className="mt-3 overflow-x-auto rounded-lg border border-gold-500/20"><table className="w-full min-w-[36rem] text-left text-xs"><thead className="bg-ivory-100"><tr><th className="p-2">{t('fact', language)}</th><th className="p-2">{t('primary', language)}</th><th className="p-2">{t('second', language)}</th><th className="p-2">{t('status', language)}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{comparison.rows.map((row) => <tr key={row.key}><th className="p-2 font-semibold">{rowLabel(row, language)}</th><td className="p-2">{row.primary || t('unavailable', language)}</td><td className="p-2">{row.comparison || t('unavailable', language)}</td><td className="p-2">{statusLabel(row.status)}</td></tr>)}</tbody></table></div>
      <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-950"><p>{t('comparisonLimit', language)}</p><p className="mt-2 font-semibold">{t('unsupported', language)}</p><ul className="mt-1 list-inside list-disc">{comparison.unavailableMethods.map((method) => <li key={method}>{method.startsWith('Ashtakoota') ? t('ashtakootaUnavailable', language) : t('otherMethodsUnavailable', language)}</li>)}</ul><p className="mt-2">{t('disclosure', language)}</p></div>
    </section>}
  </section>;
}
