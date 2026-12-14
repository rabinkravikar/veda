import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Compass, FolderOpen, Info, Sparkles } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import MandalaDivider from '../components/common/MandalaDivider.jsx';
import JyotishaInteractiveExplorer from '../components/domain/JyotishaInteractiveExplorer.jsx';
import JyotishaKundaliMatching from '../components/domain/JyotishaKundaliMatching.jsx';
import { contentService } from '../services/contentService.js';
import { authService, GUEST_SESSION_STORAGE_KEY, getStoredGuestSession } from '../services/authService.js';
import { hasVerifiedJyotishaSettings } from '../services/configurationGuards.js';
import { getNorthIndianChartCells, getSouthIndianChartCells } from '../utils/kundali-chart-layout.js';
import { buildJyotishaReportPreview, getJyotishaReportCopy, JYOTISHA_REPORT_LANGUAGES, localizeReportText } from '../utils/jyotisha-report-preview.js';
import { buildAssignedBirthSummaryModel, canDownloadReport, canViewPremiumPredictionOutlooks, canViewReport, hasVerifiedPremiumPredictionAccess, isAssignedReport, selectAllowedReportLanguage, shouldShowJyotishaReportDownload, shouldShowJyotishaReportPrint, shouldShowJyotishaReportView } from '../utils/jyotisha-report-access.js';
import { openJyotishaPdfForPrinting } from '../utils/jyotisha-pdf-actions.js';
import { hasProfessionalEphemerisCertification } from '../utils/jyotisha-certification.js';
import { PARASHARI_DIGNITY_CATEGORY_LABELS } from '../../../shared/jyotisha-planetary-dignity.js';
import { getKundaliGenderLabel } from '../../../shared/jyotisha-gender.js';

const TIME_ZONES = typeof Intl !== 'undefined' && Intl.supportedValuesOf
  ? Intl.supportedValuesOf('timeZone')
  : ['Asia/Kathmandu', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'];
const EMPTY_BIRTH = {
  name: '', gender: '', dateOfBirth: '', birthDateCalendar: 'ad', exactBirthTime: '', birthCountry: 'Nepal', birthCountryCode: 'NP', birthCity: 'Kathmandu',
  birthRegion: '', birthSubregion: '', birthLocationMode: 'manual', birthLocationToken: '',
  latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu',
};
const planetaryOrder = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'];
const fieldClass = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm text-earth-900';
const KUNDALI_GENDER_OPTIONS = [
  ['', 'Not specified / उल्लेख छैन'],
  ['female', 'Female / महिला'],
  ['male', 'Male / पुरुष'],
  ['non_binary', 'Non-binary / नन-बाइनरी'],
  ['another_identity', 'Another identity / अन्य पहिचान'],
  ['prefer_not_to_say', 'Prefer not to say / भन्न चाहन्नँ'],
];
const GUEST_ACTIVITY_LABELS = {
  session_created: 'Guest session started / अतिथि सत्र सुरु भयो',
  kundali_saved: 'Kundali saved / कुण्डली सुरक्षित भयो',
  kundali_list_viewed: 'Saved Kundalis viewed / सुरक्षित कुण्डली हेरियो',
  kundali_opened: 'Kundali opened / कुण्डली खोलियो',
  kundali_deleted: 'Kundali deleted / कुण्डली मेटाइयो',
  report_pdf_downloaded: 'Assigned report PDF downloaded / तोकिएको प्रतिवेदन PDF डाउनलोड भयो',
  guest_records_transferred: 'Guest records transferred to your account / अतिथि विवरण खातामा सारियो',
};

const splitPlanetLines = (planets) => {
  const values = Array.isArray(planets) && planets.length ? planets : ['—'];
  return Array.from({ length: Math.ceil(values.length / 2) }, (_, index) => values.slice(index * 2, index * 2 + 2).join(' '));
};

function ChartGrid({ chart, layout }) {
  if (!chart) return null;
  if (layout === 'south_indian') {
    const cells = getSouthIndianChartCells(chart);
    return (
      <div role="img" aria-label={`${chart.division || 'D1'} South Indian fixed-rashi chart`} className="mx-auto grid aspect-square w-full max-w-[34rem] grid-cols-4 grid-rows-4 overflow-hidden rounded-xl border-2 border-maroon-800 bg-ivory-50">
        {cells.map((cell) => <div key={cell.rashiNumber} style={{ gridRow: cell.row, gridColumn: cell.column }} className="flex min-h-0 flex-col justify-between border border-maroon-800/50 p-1 text-[9px] leading-tight sm:p-2 sm:text-xs"><span className="font-bold text-maroon-800">Rashi {cell.rashiNumber}</span><span className="text-earth-700">{cell.sign || 'Unavailable'}</span><span className="font-semibold text-earth-700">{cell.house ? `House ${cell.house}${cell.isLagna ? ' · Lagna' : ''}` : 'House unavailable'}</span><span className="break-words font-semibold text-saffron-800">{cell.planets.join(', ') || '—'}</span></div>)}
        <div aria-hidden="true" style={{ gridRow: '2 / 4', gridColumn: '2 / 4' }} className="pointer-events-none flex flex-col items-center justify-center bg-gold-100/50 text-center text-xs font-semibold text-earth-700"><span>South Indian</span><span>{chart.division || 'D1'} · Whole-sign</span></div>
      </div>
    );
  }

  const cells = getNorthIndianChartCells(chart);
  return (
    <svg role="img" aria-label={`${chart.division || 'D1'} North Indian diamond chart`} viewBox="0 0 400 400" className="mx-auto block aspect-square w-full max-w-[34rem] rounded-xl" xmlns="http://www.w3.org/2000/svg">
      <title>{chart.division || 'D1'} North Indian diamond chart · whole-sign houses</title>
      {cells.map((cell) => <polygon key={`cell-${cell.house}`} points={cell.points} fill="#fffdf7" stroke="#6f2c27" strokeWidth="1.6" />)}
      {cells.map((cell) => {
        const planets = splitPlanetLines(cell.planets);
        return <text key={`label-${cell.house}`} x={cell.center.x} textAnchor="middle" fontFamily="system-ui, sans-serif" fill="#54221e"><tspan x={cell.center.x} y={cell.center.y - 17} fontSize="10" fontWeight="700">H{cell.house}{cell.isLagna ? ' · Lagna' : ''}</tspan><tspan x={cell.center.x} y={cell.center.y - 2} fontSize="11">{cell.sign || 'Unavailable'}</tspan>{planets.map((line, index) => <tspan key={`${cell.house}-${index}`} x={cell.center.x} y={cell.center.y + 14 + index * 12} fontSize="9" fontWeight="600">{line}</tspan>)}</text>;
      })}
    </svg>
  );
}

function AccessBadge({ item }) {
  if (!item) return null;
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.available ? 'bg-emerald-100 text-emerald-900' : item.assignment === 'disabled' ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-950'}`}>{item.available ? 'Available' : item.assignment === 'disabled' ? 'Disabled' : 'Membership required'}</span>;
}

const reportLanguages = (report) => {
  const allowed = report?.access?.languages;
  if (!isAssignedReport(report)) return JYOTISHA_REPORT_LANGUAGES;
  if (!Array.isArray(allowed)) return [];
  return JYOTISHA_REPORT_LANGUAGES.filter((option) => allowed.includes(option.value));
};
const reportListLabel = (report) => {
  const summary = report?.featureData?.birthSummary || {};
  const location = [summary.city, summary.country].filter(Boolean).join(', ');
  return location || (isAssignedReport(report) ? 'Assigned Jyotisha report' : [report?.input?.birthCity, report?.input?.birthCountry].filter(Boolean).join(', '));
};

const formatDashaDateRange = (period, timeZone, language) => {
  const formatter = new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP' : 'en-GB', {
    timeZone: timeZone || 'UTC', year: 'numeric', month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
  return `${formatter.format(new Date(period.start))} – ${formatter.format(new Date(period.end))}`;
};

function JyotishaReportPreview({ report, language, languageOptions = JYOTISHA_REPORT_LANGUAGES, onLanguageChange, layout, showDashaTimelineLink = false }) {
  const [selectedVargaDivision, setSelectedVargaDivision] = useState('D1');
  const copy = getJyotishaReportCopy(language);
  const t = (value) => localizeReportText(value, language);
  const birth = report.birth;
  const divisionalCharts = report.divisionalCharts || [];
  const showCharaDignity = report.charaKarakas?.length === 7
    && report.charaKarakas.every(({ dignityCategory }) => Object.hasOwn(PARASHARI_DIGNITY_CATEGORY_LABELS, dignityCategory));
  const selectedVarga = divisionalCharts.find((chart) => chart.division === selectedVargaDivision) || divisionalCharts[0];
  const dateValue = (value) => value || copy.notProvided;
  const coordinates = birth.coordinates ? `${birth.coordinates.latitude}, ${birth.coordinates.longitude}` : copy.notReturned;
  const ayanamsha = birth.ayanamsha
    ? `${birth.ayanamsha.name || copy.notReturned}${birth.ayanamsha.degrees == null ? '' : ` · ${birth.ayanamsha.degrees}°`}`
    : copy.notReturned;
  const lagna = birth.lagna
    ? `${birth.lagna.sign || copy.notReturned}${birth.lagna.degreeInSign == null ? '' : ` · ${birth.lagna.degreeInSign}°`} · ${birth.lagna.nakshatra || copy.notReturned}${birth.lagna.pada == null ? '' : `, Pada ${birth.lagna.pada}`}`
    : copy.notReturned;
  const moonNakshatra = birth.moonNakshatra
    ? `${birth.moonNakshatra.name || copy.notReturned}${birth.moonNakshatra.pada == null ? '' : ` · Pada ${birth.moonNakshatra.pada}`}`
    : copy.notReturned;
  const generatedDate = Number.isNaN(new Date(report.generatedAt).getTime())
    ? copy.notReturned
    : new Date(report.generatedAt).toLocaleDateString(language === 'ne' ? 'ne-NP' : 'en-GB');
  const transitTimestamp = report.currentTransitSnapshot
    ? new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP' : 'en-GB', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZoneName: 'short' }).format(new Date(report.currentTransitSnapshot.calculatedAt))
    : '';
  const transitHouseByPlanet = new Map((report.currentTransitSnapshot?.wholeSignHousePlacements || []).map((placement) => [placement.name, placement]));
  const rows = [
    [copy.name, dateValue(birth.name)],
    ...(birth.gender ? [[copy.gender, getKundaliGenderLabel(birth.gender, language)]] : []),
    [copy.selectedBirthDate, birth.originalDate ? `${birth.originalDate} (${birth.calendar?.toUpperCase() || 'AD'})` : copy.notProvided],
    [copy.adDate, dateValue(birth.gregorianDate)],
    [copy.bsDate, birth.bikramSambatDate || (birth.conversionStatus ? copy.outsideConverterRange : copy.notReturned)],
    [copy.dateConversion, [birth.conversionStatus, birth.conversionSource].filter(Boolean).join(' · ') || copy.notReturned],
    [copy.birthTime, dateValue(birth.localBirthTime)],
    [copy.birthplace, [birth.city, birth.country].filter(Boolean).join(', ') || copy.notProvided],
    [copy.coordinates, coordinates],
    [copy.timezone, dateValue(birth.timeZone)],
    [copy.method, report.calculationMethod || copy.notReturned],
    [copy.ayanamsha, ayanamsha],
    [copy.reportDate, generatedDate],
    [copy.lagna, lagna],
    [copy.moonSign, dateValue(birth.moonRashi)],
    [copy.nakshatra, moonNakshatra],
    [copy.d1Chart, report.hasD1Chart ? copy.includedInChartPreview : copy.notReturned],
  ];

  return (
    <section className="sacred-manuscript-card space-y-5 rounded-2xl p-5 sm:p-6" aria-label={copy.title}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-sacred text-2xl font-bold text-maroon-900">{copy.title}</h2><p className="mt-1 text-xs font-semibold text-amber-900">{copy.partial}</p></div>
        {languageOptions.length > 0 ? <label className="text-xs font-semibold text-earth-800">{copy.reportLanguage}<select aria-label={copy.reportLanguage} value={language} onChange={(event) => onLanguageChange(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{languageOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label> : <p className="text-xs text-earth-600">No report language is assigned.</p>}
      </div>
      <div>
        <h3 className="font-semibold text-maroon-900">{copy.section1}</h3>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="rounded-lg bg-ivory-200/50 p-3"><dt className="text-[11px] font-medium text-earth-600">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-earth-900">{value}</dd></div>)}</dl>
      </div>
      {divisionalCharts.length > 0 && <div>
        <div className="flex flex-wrap items-end justify-between gap-2"><h3 className="font-semibold text-maroon-900">{copy.section2}</h3><span className="text-xs text-earth-600">{report.divisionalChartAvailability.count}/16 {copy.vargaCount}</span></div>
        <p className="mt-2 text-xs leading-relaxed text-earth-700">{copy.vargaLimitation}</p>
        <label className="mt-3 block max-w-sm text-xs font-semibold text-earth-800">{copy.selectVarga}<select aria-label={copy.selectVarga} value={selectedVarga?.division || ''} onChange={(event) => setSelectedVargaDivision(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{divisionalCharts.map((chart) => <option key={chart.division} value={chart.division}>{chart.division}</option>)}</select></label>
        <div className="mt-3"><ChartGrid chart={selectedVarga} layout={layout} /></div>
      </div>}
      <div>
        <h3 className="font-semibold text-maroon-900">{copy.planetaryPositions}</h3>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">{copy.planetaryCalculationDisclosure}</p>
        {report.planetaryPositions.length ? <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[35rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">{copy.graha}</th><th>{copy.longitude}</th><th>{copy.rashi}</th><th>{copy.degree}</th><th>{copy.nakshatra}</th><th>{copy.house}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{[...report.planetaryPositions].sort((a, b) => planetaryOrder.indexOf(a.name) - planetaryOrder.indexOf(b.name)).map((planet, index) => <tr key={`${planet.name || 'graha'}-${index}`}><td className="py-2 font-semibold">{planet.name || copy.notReturned}</td><td>{planet.longitude == null ? copy.notReturned : `${planet.longitude}°`}</td><td>{planet.sign || copy.notReturned}</td><td>{planet.degreeInSign == null ? copy.notReturned : `${planet.degreeInSign}°`}</td><td>{planet.nakshatra || copy.notReturned}{planet.pada == null ? '' : ` · ${planet.pada}`}</td><td>{planet.house == null ? copy.notReturned : planet.house}</td></tr>)}</tbody></table></div> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{copy.noPositions}</p>}
        {report.planetaryPositions.some((planet) => planet.motionDirection || Number.isFinite(planet.dailyMotionDegPerDay)) && <div className="mt-3 rounded-lg bg-ivory-100 p-3"><p className="text-[11px] font-semibold text-earth-700">{copy.motionDirection} · {copy.dailyMotion}</p><div className="mt-2 flex flex-wrap gap-2">{report.planetaryPositions.filter((planet) => planet.motionDirection || Number.isFinite(planet.dailyMotionDegPerDay)).map((planet) => <span key={`motion-${planet.name}`} className="rounded-lg bg-white px-2.5 py-1 text-xs text-earth-800">{planet.name} · {planet.motionDirection ? copy[planet.motionDirection] : copy.notReturned} · {Number.isFinite(planet.dailyMotionDegPerDay) ? `${planet.dailyMotionDegPerDay}${copy.dailyMotionUnit}` : copy.notReturned}</span>)}</div></div>}
        {report.planetaryPositions.some((planet) => typeof planet.vargottama === 'boolean') && <div className="mt-3 rounded-lg bg-ivory-100 p-3"><p className="text-[11px] font-semibold text-earth-700">{copy.vargottama}</p><div className="mt-2 flex flex-wrap gap-2">{report.planetaryPositions.filter((planet) => typeof planet.vargottama === 'boolean').map((planet, index) => <span key={`vargottama-${planet.name}-${index}`} className="rounded-full bg-white px-2.5 py-1 text-xs text-earth-800">{planet.name} · {planet.vargottama ? copy.yes : copy.no}</span>)}</div></div>}
      </div>
      {report.planetaryDignity?.length === 7 && <section className="rounded-xl border border-gold-500/20 bg-white/70 p-4" aria-label={copy.planetaryDignityTitle}>
        <h3 className="font-semibold text-maroon-900">{copy.planetaryDignityTitle}</h3>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">{copy.planetaryDignityDisclosure}</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{report.planetaryDignity.map(({ name, category }) => {
          const categoryLabel = PARASHARI_DIGNITY_CATEGORY_LABELS[category];
          return <div key={name} className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{name}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{categoryLabel ? localizeReportText({ en: categoryLabel[0], ne: categoryLabel[1] }, language) : copy.notReturned}</dd></div>;
        })}</dl>
      </section>}
      {report.planetaryCombustion?.facts?.length === 6 && <section className="rounded-xl border border-gold-500/20 bg-white/70 p-4" aria-label={copy.planetaryCombustionTitle}>
        <h3 className="font-semibold text-maroon-900">{copy.planetaryCombustionTitle}</h3>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">{copy.planetaryCombustionDisclosure}</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{report.planetaryCombustion.facts.map((fact) => <div key={fact.name} className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{fact.name}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{fact.status === 'combust' ? copy.combust : copy.notCombust}</dd><dd className="mt-1 text-xs text-earth-700">{copy.combustionSeparation}: {fact.separationDegrees}° · {copy.combustionOrb}: {fact.orbDegrees}°</dd></div>)}</dl>
      </section>}
      {report.ashtakavarga && <section className="rounded-xl border border-gold-500/20 bg-white/70 p-4">
        <h3 className="font-semibold text-maroon-900">{copy.ashtakavarga}</h3>
        <p className="mt-1 text-xs text-earth-700">{copy.bhinna} · {copy.sarva}. {localizeReportText(report.ashtakavarga.variantDisclosure, language)}</p>
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[55rem] text-left text-[10px]"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="sticky left-0 bg-white py-2">{copy.graha}</th>{report.ashtakavarga.signOrder.map((sign) => <th key={sign} className="px-1 py-2">{sign}</th>)}<th className="px-1 py-2">{copy.total}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{Object.entries(report.ashtakavarga.bhinnaAshtakavarga).map(([planet, values]) => <tr key={planet}><th className="sticky left-0 bg-white py-2 font-semibold">{planet} BAV</th>{values.map((value, index) => <td key={`${planet}-${index}`} className="px-1 py-2 text-center">{value}</td>)}<td className="px-1 py-2 text-center font-semibold">{report.ashtakavarga.bhinnaTotals[planet]}</td></tr>)}<tr className="bg-ivory-100"><th className="sticky left-0 bg-ivory-100 py-2 font-semibold">{copy.sarva}</th>{report.ashtakavarga.sarvashtakavarga.map((value, index) => <td key={`sav-${index}`} className="px-1 py-2 text-center">{value}</td>)}<td className="px-1 py-2 text-center font-semibold">{report.ashtakavarga.sarvashtakavargaTotal}</td></tr></tbody></table></div>
      </section>}
      {report.vimshottariDasha && <section id="jyotisha-report-vimshottari" className="rounded-xl border border-gold-500/20 bg-white/70 p-4">
        <h3 className="font-semibold text-maroon-900">{copy.section4}</h3>
        <p className="mt-1 text-xs font-semibold text-earth-800">{copy.dashaTitle}</p>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">{copy.dashaDisclosure} {copy.spiritualityDisclosure} {birth.timeZone || 'UTC'}</p>
        <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{copy.dashaAccuracyDisclosure}</p>
        {!report.dashaDatesAvailable && <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{copy.dashaDatesWithheld}</p>}
        {report.vimshottariDasha.asOf && <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{copy.dashaAsOf}: {report.vimshottariDasha.asOf}. {copy.dashaTimestampDisclosure}</p>}
        {report.vimshottariDasha.currentSnapshotStatus !== 'valid' && <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{report.vimshottariDasha.currentSnapshotStatus === 'stale' ? copy.dashaSnapshotStale : report.vimshottariDasha.currentSnapshotStatus === 'unavailable' ? copy.dashaSnapshotUnavailable : copy.dashaSnapshotUnverifiable}</p>}
        {report.vimshottariDasha.ageIndexedTimelineAvailable && showDashaTimelineLink && <a href="#age-indexed-vimshottari" className="mt-3 inline-flex min-h-[44px] items-center rounded-lg border border-gold-500/35 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 underline decoration-dotted underline-offset-2 hover:bg-gold-100">{copy.dashaTimelineLink}</a>}
        <dl className="mt-3 grid gap-2 sm:grid-cols-2"><div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.dashaBirthLord}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.vimshottariDasha.birthMahadashaLord}</dd></div><div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.dashaBirthBalance}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.vimshottariDasha.birthMahadashaBalanceYears}</dd></div></dl>
        {[[copy.dashaAtBirth, report.vimshottariDasha.atBirth], ...(report.vimshottariDasha.current ? [[copy.dashaCurrent, report.vimshottariDasha.current]] : [])].map(([title, stack]) => <div key={title} className="mt-3"><h4 className="text-xs font-semibold text-maroon-900">{title}</h4><div className="mt-2 grid gap-2 sm:grid-cols-3">{[[copy.dashaMaha, stack.mahadasha], [copy.dashaAntar, stack.antardasha], [copy.dashaPratyantar, stack.pratyantardasha]].map(([label, period]) => <div key={label} className="rounded-lg bg-ivory-100 p-3"><span className="text-[11px] text-earth-600">{label}</span><p className="mt-1 text-sm font-semibold text-earth-900">{period.lord}</p>{report.dashaDatesAvailable && <p className="mt-1 text-[10px] leading-relaxed text-earth-700">{formatDashaDateRange(period, birth.timeZone, language)}</p>}</div>)}</div></div>)}
        {report.vimshottariDasha.upcomingMahadashas.length > 0 && <div className="mt-3"><h4 className="text-xs font-semibold text-maroon-900">{copy.dashaUpcoming}</h4><ol className="mt-2 space-y-2">{report.vimshottariDasha.upcomingMahadashas.map((period, index) => <li key={`${period.lord}-${index}`} className="flex flex-wrap justify-between gap-2 rounded-lg bg-ivory-100 p-3 text-xs"><strong className="text-earth-900">{index + 1}. {period.lord}</strong>{report.dashaDatesAvailable && <span className="text-earth-700">{formatDashaDateRange(period, birth.timeZone, language)}</span>}</li>)}</ol></div>}
        {report.yoginiDasha && <div id="jyotisha-report-yogini" className="mt-4 border-t border-gold-500/20 pt-4">
          <h4 className="text-sm font-semibold text-maroon-900">{copy.yoginiTitle}</h4>
          <p className="mt-1 text-xs leading-relaxed text-earth-700">{copy.yoginiDisclosure}</p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.yoginiNakshatra}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.yoginiDasha.birthNakshatraName} · {report.yoginiDasha.birthNakshatraNumber}</dd></div>
            <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.yoginiBirthLord}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.yoginiDasha.birthMahadashaLord} · {report.yoginiDasha.birthMahadashaYears} {copy.yoginiYears}</dd></div>
            <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.yoginiElapsed} · {copy.yoginiBalance}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.yoginiDasha.birthMahadashaElapsedYears} · {report.yoginiDasha.birthMahadashaBalanceYears}</dd></div>
          </dl>
          <div className="mt-3"><h5 className="text-xs font-semibold text-maroon-900">{copy.yoginiSequence}</h5><ol className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{report.yoginiDasha.mahadashaSequence.map((period, index) => <li key={period.lord} className="rounded-lg bg-ivory-100 p-3 text-xs"><strong className="text-earth-900">{index + 1}. {period.lord}</strong><span className="ml-2 text-earth-700">{period.years} {copy.yoginiYears}</span></li>)}</ol></div>
          <div className="mt-3"><h5 className="text-xs font-semibold text-maroon-900">{copy.yoginiAntardashas}</h5><p className="mt-1 text-[11px] leading-relaxed text-earth-700">{copy.yoginiFormula}</p><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[24rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">{copy.dashaAntar}</th><th>{copy.yoginiYears}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{report.yoginiDasha.birthMahadashaAntardashas.map((period) => <tr key={period.lord}><th className="py-2 font-semibold">{period.lord}</th><td>{period.durationYears}</td></tr>)}</tbody></table></div></div>
        </div>}
      </section>}
      {report.ashtottariDasha && <section className="rounded-xl border border-gold-500/20 bg-white/70 p-4" aria-label={copy.ashtottariTitle}>
        <h3 className="font-semibold text-maroon-900">{copy.ashtottariTitle}</h3>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">{report.ashtottariDasha.status === 'available' ? copy.ashtottariDisclosure : copy.ashtottariEligibilityUnavailable}</p>
        {report.ashtottariDasha.legacyBalanceScope === 'birth_nakshatra_share_only' && <p className="mt-2 text-xs leading-relaxed text-earth-700">{copy.ashtottariLegacyBalanceDisclosure}</p>}
        {report.ashtottariDasha.status === 'available' && <>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.ashtottariNakshatra}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.ashtottariDasha.birthNakshatraName}</dd></div>
            <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.ashtottariBirthLord}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.ashtottariDasha.birthMahadashaLord} · {report.ashtottariDasha.birthMahadashaYears} {copy.ashtottariYears}</dd></div>
            <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.ashtottariElapsed}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.ashtottariDasha.birthMahadashaElapsedYears}</dd></div>
            <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[11px] text-earth-600">{copy.ashtottariBalance}</dt><dd className="mt-1 text-sm font-semibold text-earth-900">{report.ashtottariDasha.birthMahadashaBalanceYears}</dd></div>
          </dl>
          <div className="mt-3"><h4 className="text-xs font-semibold text-maroon-900">{copy.ashtottariSequence}</h4><ol className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{report.ashtottariDasha.mahadashaSequence.map((period, index) => <li key={period.lord} className="rounded-lg bg-ivory-100 p-3 text-xs"><strong className="text-earth-900">{index + 1}. {period.lord}</strong><span className="ml-2 text-earth-700">{period.years} {copy.ashtottariYears}</span></li>)}</ol></div>
          <div className="mt-3"><h4 className="text-xs font-semibold text-maroon-900">{copy.ashtottariAntardashas}</h4><p className="mt-1 text-[11px] leading-relaxed text-earth-700">{copy.ashtottariFormula}</p><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[24rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">{copy.dashaAntar}</th><th>{copy.ashtottariYears}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{report.ashtottariDasha.birthMahadashaAntardashas.map((period) => <tr key={period.lord}><th className="py-2 font-semibold">{period.lord}</th><td>{period.durationYears}</td></tr>)}</tbody></table></div></div>
          <div className="mt-3"><h4 className="text-xs font-semibold text-maroon-900">{copy.ashtottariPratyantardashas}</h4><p className="mt-1 text-[11px] leading-relaxed text-earth-700">{copy.ashtottariPratyantardashaFormula}</p><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[32rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">{copy.dashaAntar}</th><th>{copy.dashaPratyantar}</th><th>{copy.ashtottariYears}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{report.ashtottariDasha.birthMahadashaPratyantardashas.flatMap((group) => group.pratyantardashas.map((period) => <tr key={`${group.antardashaLord}-${period.lord}`}><th className="py-2 font-semibold">{group.antardashaLord}</th><td>{period.lord}</td><td>{period.durationYears}</td></tr>))}</tbody></table></div></div>
        </>}
      </section>}
      {report.currentTransitSnapshot && <section className="rounded-xl border border-gold-500/20 bg-white/70 p-4">
        <h3 className="font-semibold text-maroon-900">{copy.section7}</h3>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">{copy.transitDisclosure}</p>
        <p className="mt-2 text-xs text-earth-700"><span className="font-semibold">{copy.transitAsOf}:</span> <time dateTime={report.currentTransitSnapshot.calculatedAt}>{transitTimestamp}</time></p>
        <div className="mt-3 rounded-lg bg-ivory-100 p-3">
          <h4 className="text-xs font-semibold text-maroon-900">{copy.saturnMoonClassificationTitle}</h4>
          <p className="mt-1 text-sm font-semibold text-earth-900">{report.currentTransitSnapshot.saturnMoonClassification?.label ? t(report.currentTransitSnapshot.saturnMoonClassification.label) : copy.saturnMoonClassificationUnavailable}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-earth-700">{copy.saturnMoonClassificationDisclosure}</p>
        </div>
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[48rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">{copy.graha}</th><th>{copy.longitude}</th><th>{copy.rashi}</th><th>{copy.degree}</th><th>{copy.transitHouseFromLagna}</th><th>{copy.transitHouseFromMoon}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{report.currentTransitSnapshot.positions.map((planet) => {
          const house = transitHouseByPlanet.get(planet.name);
          return (
            <tr key={planet.name}>
              <td className="py-2 font-semibold">{planet.name}</td><td>{planet.longitude.toFixed(5)}°</td><td>{planet.sign}</td><td>{planet.degreeInSign.toFixed(3)}°</td>
              <td>{house?.fromLagna ?? copy.notReturned}</td><td>{house?.fromMoon ?? copy.notReturned}</td>
            </tr>
          );
        })}</tbody></table></div>
        {!report.currentTransitSnapshot.wholeSignHousePlacements && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{copy.transitHouseUnavailable}</p>}
      </section>}
      {report.charaKarakas?.length === 7 && <section className="rounded-xl border border-gold-500/20 bg-white/70 p-4">
        <h3 className="font-semibold text-maroon-900">{copy.section10}</h3>
        <p className="mt-1 text-xs font-semibold text-earth-800">{copy.charaKarakasTitle}</p>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">{copy.charaLimitation}</p>
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[32rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">{copy.charaRole}</th><th>{copy.graha}</th><th>{copy.rashi}</th><th>{copy.degree}</th><th>{copy.house}</th>{showCharaDignity && <th>{copy.charaDignity}</th>}</tr></thead><tbody className="divide-y divide-gold-500/15">{report.charaKarakas.map((karaka) => {
          const category = PARASHARI_DIGNITY_CATEGORY_LABELS[karaka.dignityCategory];
          return <tr key={karaka.role.key}><td className="py-2 font-semibold">{localizeReportText(karaka.role, language)}</td><td>{karaka.planet}</td><td>{karaka.sign}</td><td>{karaka.degreeInSign}°</td><td>{karaka.house == null ? copy.notReturned : karaka.house}</td>{showCharaDignity && <td>{category ? localizeReportText({ en: category[0], ne: category[1] }, language) : copy.notReturned}</td>}</tr>;
        })}</tbody></table></div>
      </section>}
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4"><h3 className="text-sm font-semibold text-amber-950">{copy.unavailableFields}</h3><p className="mt-1 text-xs leading-relaxed text-amber-950">{t(report.unavailableFields)}</p></div>
      <div>
        <h3 className="font-semibold text-maroon-900">{copy.unavailableSections}</h3>
        <div className="mt-2 space-y-2">{report.unavailableSections.map((section) => <article key={section.number} className="rounded-lg border border-gold-500/20 bg-white/70 p-3"><h4 className="text-xs font-semibold text-earth-900">{t({ en: `Section ${section.number} · ${section.title.en}`, ne: `खण्ड ${section.number} · ${section.title.ne}` })} <span className="font-normal text-amber-800">— {section.status === 'not_returned' ? copy.notReturned : section.status === 'invalid_data' ? copy.invalidTransitData : copy.sectionUnavailable}</span></h4><p className="mt-1 text-xs leading-relaxed text-earth-700">{t(section.reason)}</p></article>)}</div>
      </div>
      <p className="border-t border-gold-500/20 pt-3 text-[11px] leading-relaxed text-earth-600">{copy.disclaimer}</p>
    </section>
  );
}

function AssignedBirthSummaryCard({ summary }) {
  const { details, lagnaDetails, moonDetails, ayanamshaDetails } = buildAssignedBirthSummaryModel(summary);

  return <section className="sacred-manuscript-card rounded-2xl p-5 sm:p-6" aria-label="Janma Kundali summary">
    <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-sacred text-2xl font-bold text-maroon-900">Janma Kundali summary</h2><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">Server-calculated</span></div>
    {details.length > 0 && <dl className="mt-4 grid gap-3 sm:grid-cols-2">{details.map(([label, value]) => <div key={label} className="rounded-xl bg-ivory-200/50 p-3"><dt className="text-xs text-earth-600">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-maroon-900">{value}</dd></div>)}</dl>}
    {(lagnaDetails.length > 0 || moonDetails.length > 0 || ayanamshaDetails.length > 0) && <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {lagnaDetails.length > 0 && <div className="rounded-xl bg-ivory-200/50 p-3"><h3 className="text-xs text-earth-600">Lagna</h3><p className="mt-1 font-semibold text-maroon-900">{lagnaDetails.join(' · ')}</p></div>}
      {moonDetails.length > 0 && <div className="rounded-xl bg-ivory-200/50 p-3"><h3 className="text-xs text-earth-600">Moon Rashi & Janma Nakshatra</h3><p className="mt-1 font-semibold text-maroon-900">{moonDetails.join(' · ')}</p></div>}
      {ayanamshaDetails.length > 0 && <div className="rounded-xl bg-ivory-200/50 p-3"><h3 className="text-xs text-earth-600">Ayanamsha</h3><p className="mt-1 font-semibold text-maroon-900">{ayanamshaDetails.join(' · ')}</p></div>}
    </div>}
  </section>;
}

export default function AstrologyPage() {
  const location = useLocation();
  const user = useSelector((state) => state.auth.user);
  const userId = user?._id || user?.id || '';
  const requestedReportId = new URLSearchParams(location.search).get('report') || '';
  const requestedReportHandled = useRef('');
  const layoutUpdateQueue = useRef(Promise.resolve());
  const chartSelectionGenerationRef = useRef(0);
  const ownerGenerationRef = useRef(0);
  const saveRequestRef = useRef(0);
  const [birth, setBirth] = useState(EMPTY_BIRTH);
  const [countries, setCountries] = useState([]);
  const [countryListVersion, setCountryListVersion] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [countryLoadError, setCountryLoadError] = useState('');
  const [locationProviderStatus, setLocationProviderStatus] = useState(null);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
  const [placeSearchStatus, setPlaceSearchStatus] = useState('idle');
  const [placeError, setPlaceError] = useState('');
  const [resolvingPlaceId, setResolvingPlaceId] = useState('');
  const [layout, setLayout] = useState('north_indian');
  const [access, setAccess] = useState(null);
  const [settings, setSettings] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [accessError, setAccessError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingAccess, setLoadingAccess] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [configurationAttempt, setConfigurationAttempt] = useState(0);
  const [calculationInput, setCalculationInput] = useState(null);
  const [savingChart, setSavingChart] = useState(false);
  const [savedChartId, setSavedChartId] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [savedKundalis, setSavedKundalis] = useState([]);
  const [loadingSavedKundalis, setLoadingSavedKundalis] = useState(true);
  const [openingSavedKundaliId, setOpeningSavedKundaliId] = useState('');
  const [reportLanguage, setReportLanguage] = useState('en_ne');
  const [reportPdfLanguage, setReportPdfLanguage] = useState('en_ne');
  const [reportPrintPdfLanguage, setReportPrintPdfLanguage] = useState('en_ne');
  const [pdfMessage, setPdfMessage] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [reportDownloadState, setReportDownloadState] = useState({});
  const [reportPrintState, setReportPrintState] = useState({});
  const [reportDownloadLanguage, setReportDownloadLanguage] = useState({});
  const [reportPrintLanguage, setReportPrintLanguage] = useState({});
  const [savedReport, setSavedReport] = useState(null);
  const [guestSession, setGuestSession] = useState(null);
  const [guestActivity, setGuestActivity] = useState([]);
  const [loadingGuestActivity, setLoadingGuestActivity] = useState(false);

  const refreshGuestActivity = async (credential) => {
    const requestOwnerGeneration = ownerGenerationRef.current;
    if (!credential) {
      if (requestOwnerGeneration === ownerGenerationRef.current) setGuestActivity([]);
      return;
    }
    try {
      const response = await authService.getMyGuestActivity(credential);
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      setGuestActivity(response.data?.items || []);
    } catch {
      if (requestOwnerGeneration === ownerGenerationRef.current) setGuestActivity([]);
    }
  };

  useEffect(() => {
    let active = true;
    contentService.getJyotishaCountries()
      .then((response) => {
        if (!active) return;
        setCountries(response.data?.items || []);
        setCountryListVersion(response.data?.countryListVersion || '');
        setLocationProviderStatus(response.data?.placeLookup || null);
        setCountryLoadError('');
      })
      .catch((requestError) => {
        if (!active) return;
        setCountryLoadError(requestError.message || 'The ISO country list could not be loaded.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const requestOwnerGeneration = ownerGenerationRef.current;
    const query = placeQuery.trim();
    if (locationProviderStatus?.status !== 'configured' || birth.birthLocationMode === 'verified' || !birth.birthCountryCode || query.length < 2) {
      setPlaceSuggestions([]);
      setPlaceSearchStatus('idle');
      return () => { active = false; };
    }
    const timeout = window.setTimeout(() => {
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      setPlaceSearchStatus('searching');
      setPlaceError('');
      contentService.searchJyotishaPlaces({ countryCode: birth.birthCountryCode, query })
        .then((response) => {
          if (!active || requestOwnerGeneration !== ownerGenerationRef.current) return;
          const resultData = response.data || {};
          setPlaceSuggestions(resultData.items || []);
          setPlaceSearchStatus(resultData.status === 'ok' ? 'complete' : resultData.status || 'unavailable');
          if (resultData.status === 'not_configured') setPlaceError('GeoNames lookup needs a configured username. Enter the location manually; it will remain unverified.');
        })
        .catch((requestError) => {
          if (!active || requestOwnerGeneration !== ownerGenerationRef.current) return;
          setPlaceSuggestions([]);
          setPlaceSearchStatus('unavailable');
          setPlaceError(requestError.message || 'Place suggestions are unavailable. Enter the location manually.');
        });
    }, 500);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [birth.birthCountryCode, birth.birthLocationMode, locationProviderStatus, placeQuery]);

  useEffect(() => {
    let active = true;
    const requestOwnerGeneration = ownerGenerationRef.current;
    setLoadingAccess(true);
    setSettingsError('');
    setAccessError('');
    setSettingsLoaded(false);
    Promise.allSettled([contentService.getJyotishaSettings(), contentService.getJyotishaAccess()]).then(([settingsResult, accessResult]) => {
      if (!active || requestOwnerGeneration !== ownerGenerationRef.current) return;
      if (settingsResult.status === 'fulfilled') {
        const responseSettings = settingsResult.value.data;
        const validSettings = hasVerifiedJyotishaSettings(responseSettings);
        setSettings(validSettings ? responseSettings : null);
        setSettingsLoaded(Boolean(validSettings));
        if (!validSettings) {
          setResult(null);
          setCalculationInput(null);
          setSettingsError('Jyotisha visibility settings were missing or incomplete. Calculation is disabled until the setting can be verified.');
        }
      } else {
        setSettings(null);
        setResult(null);
        setCalculationInput(null);
        setSettingsError(settingsResult.reason?.message || 'Jyotisha visibility settings could not be reached.');
      }
      if (accessResult.status === 'fulfilled') setAccess(accessResult.value.data || null);
      else setAccessError(accessResult.reason?.message || 'Jyotisha feature access could not be checked.');
      setLoadingAccess(false);
    });
    return () => { active = false; };
  }, [configurationAttempt, userId]);

  React.useLayoutEffect(() => {
    let active = true;
    ownerGenerationRef.current += 1;
    chartSelectionGenerationRef.current += 1;
    saveRequestRef.current += 1;
    requestedReportHandled.current = '';
    setBirth(EMPTY_BIRTH);
    setCountrySearch('');
    setPlaceQuery('');
    setPlaceSuggestions([]);
    setPlaceSearchStatus('idle');
    setPlaceError('');
    setResolvingPlaceId('');
    setLayout('north_indian');
    setResult(null);
    setError('');
    setSettings(null);
    setSettingsLoaded(false);
    setSettingsError('');
    setAccess(null);
    setAccessError('');
    setLoadingAccess(true);
    setCalculationInput(null);
    setSavingChart(false);
    setSavedChartId('');
    setSaveMessage('');
    setSavedKundalis([]);
    setLoadingSavedKundalis(true);
    setOpeningSavedKundaliId('');
    setLoading(false);
    setReportLanguage('en_ne');
    setReportPdfLanguage('en_ne');
    setReportPrintPdfLanguage('en_ne');
    setPdfMessage('');
    setDownloadingPdf(false);
    setPrintingPdf(false);
    setReportDownloadState({});
    setReportPrintState({});
    setReportDownloadLanguage({});
    setReportPrintLanguage({});
    setSavedReport(null);
    setGuestSession(null);
    setGuestActivity([]);
    setLoadingGuestActivity(false);
    if (!userId) {
      const storedGuestSession = getStoredGuestSession();
      setGuestSession(storedGuestSession);
      if (!storedGuestSession?.credential) {
        setSavedKundalis([]);
        setGuestActivity([]);
        setLoadingGuestActivity(false);
        setLoadingSavedKundalis(false);
        return () => { active = false; };
      }
      if (storedGuestSession.expiresAt && new Date(storedGuestSession.expiresAt).getTime() <= Date.now()) {
        setSavedKundalis([]);
        setGuestActivity([]);
        setLoadingGuestActivity(false);
        setSaveMessage('This guest session has expired. Saved Kundalis remain stored; create an account here to transfer them using this browser credential.');
        setLoadingSavedKundalis(false);
        return () => { active = false; };
      }
      setLoadingSavedKundalis(true);
      setLoadingGuestActivity(true);
      const requestOwnerGeneration = ownerGenerationRef.current;
      authService.getMyGuestJyotishaReports(storedGuestSession.credential)
        .then((response) => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setSavedKundalis(response.data || []); })
        .catch((reason) => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setSaveMessage(reason.message || 'Guest Kundalis could not be loaded.'); })
        .finally(() => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setLoadingSavedKundalis(false); });
      authService.getMyGuestActivity(storedGuestSession.credential)
        .then((response) => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setGuestActivity(response.data?.items || []); })
        .catch(() => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setGuestActivity([]); })
        .finally(() => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setLoadingGuestActivity(false); });
      return () => { active = false; };
    }
    // Keep the stored guest credential: registration uses it to transfer guest reports into the account.
    setGuestSession(null);
    setGuestActivity([]);
    setLoadingGuestActivity(false);
    setLoadingSavedKundalis(true);
    const requestOwnerGeneration = ownerGenerationRef.current;
    authService.getMyJyotishaReports()
      .then((response) => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setSavedKundalis(response.data || []); })
      .catch((reason) => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setSaveMessage(reason.message || 'Saved Kundalis could not be loaded.'); })
      .finally(() => { if (active && requestOwnerGeneration === ownerGenerationRef.current) setLoadingSavedKundalis(false); });
    return () => { active = false; };
  }, [userId]);

  const accessItems = useMemo(() => result?.featureAccess || access?.features || {}, [result, access]);
  const filteredCountries = useMemo(() => {
    const query = countrySearch.trim().toLocaleLowerCase('en');
    const matches = countries.filter((country) => !query || `${country.name} ${country.code}`.toLocaleLowerCase('en').includes(query));
    const selected = countries.find((country) => country.code === birth.birthCountryCode);
    return selected && !matches.some((country) => country.code === selected.code) ? [selected, ...matches] : matches;
  }, [countries, countrySearch, birth.birthCountryCode]);
  const updateBirth = (key, value) => setBirth((current) => ({ ...current, [key]: value }));
  const updateManualLocation = (key, value) => setBirth((current) => ({ ...current, [key]: value, birthLocationMode: 'manual', birthLocationToken: '' }));
  const chooseCountry = (code) => {
    const country = countries.find((item) => item.code === code);
    if (!country) return;
    setBirth((current) => ({
      ...current,
      birthCountryCode: country.code,
      birthCountry: country.name,
      birthCity: '',
      birthRegion: '',
      birthSubregion: '',
      latitude: '',
      longitude: '',
      elevationMeters: 0,
      timeZone: '',
      birthLocationMode: 'manual',
      birthLocationToken: '',
    }));
    setCountrySearch('');
    setPlaceQuery('');
    setPlaceSuggestions([]);
    setPlaceError('');
  };
  const editLocationManually = () => setBirth((current) => ({ ...current, birthLocationMode: 'manual', birthLocationToken: '' }));
  const updatePlaceQuery = (value) => {
    setPlaceQuery(value);
    setPlaceError('');
    if (birth.birthLocationMode === 'verified') editLocationManually();
  };
  const choosePlace = async (suggestion) => {
    const requestOwnerGeneration = ownerGenerationRef.current;
    setResolvingPlaceId(suggestion.id);
    setPlaceError('');
    try {
      const response = await contentService.resolveJyotishaPlace({ selectionToken: suggestion.selectionToken });
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      const selected = response.data?.item;
      if (response.data?.status !== 'ok' || !selected?.selectionToken) throw new Error('The place could not be resolved. Choose another suggestion or enter it manually.');
      setBirth((current) => ({
        ...current,
        birthCountryCode: selected.countryCode,
        birthCountry: selected.countryName,
        birthCity: selected.name,
        birthRegion: selected.administrativeRegion || '',
        birthSubregion: selected.administrativeSubregion || '',
        latitude: selected.latitude,
        longitude: selected.longitude,
        elevationMeters: selected.elevationMeters ?? 0,
        timeZone: selected.timeZone,
        birthLocationMode: 'verified',
        birthLocationToken: selected.selectionToken,
      }));
      setPlaceQuery(selected.name);
      setPlaceSuggestions([]);
      setPlaceSearchStatus('selected');
    } catch (requestError) {
      if (requestOwnerGeneration === ownerGenerationRef.current) {
        setPlaceError(requestError.message || 'The place could not be resolved. Enter it manually.');
        setPlaceSearchStatus('unavailable');
      }
    } finally {
      if (requestOwnerGeneration === ownerGenerationRef.current) setResolvingPlaceId('');
    }
  };

  const calculate = async (event) => {
    event.preventDefault();
    const requestGeneration = ++chartSelectionGenerationRef.current;
    setLoading(true);
    setOpeningSavedKundaliId('');
    setError('');
    setSaveMessage('');
    setSavedChartId('');
    setSavedReport(null);
    setResult(null);
    try {
      const input = { ...birth, latitude: Number(birth.latitude), longitude: Number(birth.longitude), elevationMeters: Number(birth.elevationMeters || 0), chartLayout: layout };
      const response = await contentService.calculateJyotisha(input);
      if (requestGeneration !== chartSelectionGenerationRef.current) return;
      setCalculationInput(input);
      setResult({ ...response.data, reportGeneratedAt: new Date().toISOString() });
    } catch (requestError) {
      if (requestGeneration === chartSelectionGenerationRef.current) setError(requestError.message || 'The server could not calculate this chart.');
    } finally {
      if (requestGeneration === chartSelectionGenerationRef.current) setLoading(false);
    }
  };

  const saveKundali = async () => {
    if (!calculationInput || !d1) return;
    const chartGeneration = chartSelectionGenerationRef.current;
    const ownerGeneration = ownerGenerationRef.current;
    const saveRequestId = ++saveRequestRef.current;
    const isCurrentSaveSelection = () => chartGeneration === chartSelectionGenerationRef.current
      && ownerGeneration === ownerGenerationRef.current
      && saveRequestId === saveRequestRef.current;
    setSavingChart(true);
    setSaveMessage('');
    try {
      let response;
      if (user) {
        response = await authService.createMyJyotishaReport({ ...calculationInput, gender: birth.gender, chartLayout: layout });
      } else {
        let activeGuestSession = getStoredGuestSession();
        if (!activeGuestSession?.credential) {
          const sessionResponse = await authService.createGuestSession();
          if (ownerGeneration !== ownerGenerationRef.current) return;
          const issued = sessionResponse.data;
          activeGuestSession = { guestId: issued.guestId, credential: issued.credential, expiresAt: issued.expiresAt };
          localStorage.setItem(GUEST_SESSION_STORAGE_KEY, JSON.stringify(activeGuestSession));
          setGuestSession(activeGuestSession);
        }
        if (activeGuestSession.expiresAt && new Date(activeGuestSession.expiresAt).getTime() <= Date.now()) {
          throw new Error('This guest session has expired. Register with this browser credential to transfer saved Kundalis.');
        }
        response = await authService.createGuestJyotishaReport(activeGuestSession.credential, { ...calculationInput, gender: birth.gender, chartLayout: layout });
      }
      const saved = response.data || null;
      if (ownerGeneration === ownerGenerationRef.current && saved) {
        setSavedKundalis((items) => [saved, ...items.filter((item) => String(item._id) !== String(saved._id))]);
      }
      if (isCurrentSaveSelection()) {
        setSavedChartId(String(saved?._id || ''));
        setSavedReport(saved);
        setSaveMessage(user
          ? 'Saved to your private account. Your date, exact time, birthplace, coordinates, optional gender label, and chart snapshot are stored for you.'
          : 'Saved to this browser’s private guest session. Register from this browser to transfer the saved Kundali into your account.');
        if (!user) await refreshGuestActivity(getStoredGuestSession()?.credential);
      }
    } catch (requestError) {
      if (isCurrentSaveSelection()) setSaveMessage(requestError.message || 'Kundali could not be saved.');
    } finally {
      if (saveRequestId === saveRequestRef.current) setSavingChart(false);
    }
  };

  const handleChartLayoutChange = (nextLayout) => {
    if (!['north_indian', 'south_indian'].includes(nextLayout)) return;
    const requestOwnerGeneration = ownerGenerationRef.current;
    setLayout(nextLayout);
    if (!savedReport?._id) return;
    if (isAssignedReport(savedReport)) {
      setSaveMessage('Assigned report layout changed for this view only; the assigned report remains read-only.');
      return;
    }
    const reportId = String(savedReport._id);
    const guestCredential = guestSession?.credential || getStoredGuestSession()?.credential;
    if (!user && !guestCredential) {
      setSaveMessage('An active guest credential is required to save this layout change.');
      return;
    }
    setSaveMessage('Saving the chart display layout…');
    const update = async () => {
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      if (user) await authService.updateMyJyotishaReportLayout(reportId, nextLayout);
      else await authService.updateMyGuestJyotishaReportLayout(guestCredential, reportId, nextLayout);
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      setSavedReport((current) => current && String(current._id) === reportId
        ? { ...current, chartLayout: nextLayout, input: { ...(current.input || {}), chartLayout: nextLayout } }
        : current);
      setSavedKundalis((current) => current.map((item) => String(item._id) === reportId
        ? { ...item, chartLayout: nextLayout, input: { ...(item.input || {}), chartLayout: nextLayout } }
        : item));
      setSaveMessage(`Saved ${nextLayout === 'south_indian' ? 'South Indian' : 'North Indian'} layout with this Kundali.`);
    };
    const queuedUpdate = layoutUpdateQueue.current.catch(() => undefined).then(update);
    layoutUpdateQueue.current = queuedUpdate;
    void queuedUpdate.catch((requestError) => {
      if (requestOwnerGeneration === ownerGenerationRef.current) {
        setSaveMessage(`The layout changed for this view but could not be saved. ${requestError.message || ''}`.trim());
      }
    });
  };

  const openSavedKundali = async (id) => {
    const listed = savedKundalis.find((item) => String(item._id) === String(id));
    if (listed && !canViewReport(listed)) {
      setSaveMessage('This report is download-only; viewing was not included in the assignment.');
      return;
    }
    const requestGeneration = ++chartSelectionGenerationRef.current;
    setLoading(false);
    setOpeningSavedKundaliId(String(id));
    setSaveMessage('');
    try {
      const response = user
        ? await authService.getMyJyotishaReport(id)
        : await authService.getMyGuestJyotishaReport(guestSession?.credential || getStoredGuestSession()?.credential, id);
      if (requestGeneration !== chartSelectionGenerationRef.current) return;
      const saved = response.data;
      const savedInput = saved?.input || {};
      const restoredCountryCode = savedInput.birthCountryCode || savedInput.birthLocation?.countryCode
        || countries.find((country) => country.name.toLocaleLowerCase('en') === String(savedInput.birthCountry || '').toLocaleLowerCase('en'))?.code
        || '';
      const restoredBirth = {
        name: savedInput.name || '',
        gender: savedInput.gender || '',
        dateOfBirth: savedInput.birthDateOriginal || savedInput.dateOfBirth || '',
        birthDateCalendar: savedInput.birthDateCalendar || 'ad',
        exactBirthTime: savedInput.exactBirthTime || '',
        birthCountry: savedInput.birthCountry || '',
        birthCountryCode: restoredCountryCode,
        birthCity: savedInput.birthCity || '',
        birthRegion: savedInput.birthRegion || savedInput.birthLocation?.administrativeRegion || '',
        birthSubregion: savedInput.birthSubregion || savedInput.birthLocation?.administrativeSubregion || '',
        birthLocationMode: savedInput.birthLocationMode || (savedInput.birthLocation?.verified && savedInput.birthLocationToken ? 'verified' : 'manual'),
        birthLocationToken: savedInput.birthLocationToken || '',
        latitude: savedInput.latitude ?? '',
        longitude: savedInput.longitude ?? '',
        elevationMeters: savedInput.elevationMeters ?? 0,
        timeZone: savedInput.timeZone || '',
      };
      setBirth(restoredBirth);
      setCountrySearch('');
      setPlaceQuery(restoredBirth.birthCity);
      setPlaceSuggestions([]);
      setLayout(saved.chartLayout || savedInput.chartLayout || 'north_indian');
      setCalculationInput(savedInput);
      setResult({
        featureData: saved.featureData || {},
        engine: saved.engine || {},
        birthLocationProvenance: savedInput.birthLocation || null,
        reportCapabilitySnapshot: saved.reportCapabilitySnapshot || settings?.reportCapabilitySnapshot,
        reportGeneratedAt: saved.createdAt || new Date().toISOString(),
      });
      setReportLanguage((current) => selectAllowedReportLanguage(current, reportLanguages(saved), isAssignedReport(saved) ? 'en' : 'en_ne'));
      setSavedReport(saved);
      setSavedChartId(String(saved._id || ''));
      setSaveMessage(`Opened “${saved.title}” from your ${user ? 'private account' : 'guest session'}.`);
      if (!user) await refreshGuestActivity(guestSession?.credential || getStoredGuestSession()?.credential);
    } catch (requestError) {
      if (requestGeneration === chartSelectionGenerationRef.current) setSaveMessage(requestError.message || 'The saved Kundali could not be opened.');
    } finally {
      if (requestGeneration === chartSelectionGenerationRef.current) setOpeningSavedKundaliId('');
    }
  };

  useEffect(() => {
    if (!requestedReportId) {
      requestedReportHandled.current = '';
      return;
    }
    if (requestedReportHandled.current === requestedReportId || loadingSavedKundalis || (!user && !guestSession?.credential)) return;
    const selectedReport = savedKundalis.find((item) => String(item._id) === String(requestedReportId));
    requestedReportHandled.current = requestedReportId;
    if (!selectedReport) {
      setSaveMessage('The requested report is not available in this account or active guest session.');
      return;
    }
    void openSavedKundali(requestedReportId);
  }, [guestSession?.credential, loadingSavedKundalis, openSavedKundali, requestedReportId, savedKundalis, user]);

  const downloadListedReport = async (report) => {
    const id = String(report?._id || '');
    const requestOwnerGeneration = ownerGenerationRef.current;
    const guestCredential = guestSession?.credential || getStoredGuestSession()?.credential;
    const languages = reportLanguages(report);
    const language = selectAllowedReportLanguage(reportDownloadLanguage[id], languages, 'en_ne');
    if (!id || !canDownloadReport(report) || languages.length === 0) return;
    if (!user && !guestCredential) {
      setSaveMessage('An active guest credential is required to download this report.');
      return;
    }
    setReportDownloadState((current) => ({ ...current, [id]: 'loading' }));
    setSaveMessage('');
    try {
      const blob = user
        ? await authService.downloadMyJyotishaReportPdf(id, language)
        : await authService.downloadMyGuestJyotishaReportPdf(guestCredential, id, language);
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `veda-dharma-kundali-${id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'assigned'}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setSaveMessage('The report PDF was downloaded using its assigned fields and language.');
    } catch (requestError) {
      if (requestOwnerGeneration === ownerGenerationRef.current) setSaveMessage(requestError.message || 'The assigned report PDF could not be downloaded.');
    } finally {
      if (requestOwnerGeneration === ownerGenerationRef.current) setReportDownloadState((current) => ({ ...current, [id]: '' }));
    }
  };

  const printListedReport = async (report) => {
    const id = String(report?._id || '');
    const requestOwnerGeneration = ownerGenerationRef.current;
    const guestCredential = guestSession?.credential || getStoredGuestSession()?.credential;
    const languages = reportLanguages(report);
    const language = selectAllowedReportLanguage(reportPrintLanguage[id], languages, 'en_ne');
    const printAllowed = shouldShowJyotishaReportPrint(report, settings?.publicVisibility?.pdfDownload !== false);
    if (!id || !printAllowed || languages.length === 0) return;
    if (!user && !guestCredential) {
      setSaveMessage('An active guest credential is required to print this report.');
      return;
    }
    setReportPrintState((current) => ({ ...current, [id]: 'loading' }));
    setSaveMessage('');
    try {
      await openJyotishaPdfForPrinting(async () => {
        const response = user
          ? await authService.printMyJyotishaReportPdf(id, language)
          : await authService.printMyGuestJyotishaReportPdf(guestCredential, id, language);
        if (requestOwnerGeneration !== ownerGenerationRef.current) throw new Error('The account changed while the report PDF was loading.');
        return response;
      });
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      setSaveMessage('A print-ready PDF opened in a new tab using its assigned fields and language.');
    } catch (requestError) {
      if (requestOwnerGeneration === ownerGenerationRef.current) setSaveMessage(requestError.message || 'The assigned report PDF could not be opened for printing.');
    } finally {
      if (requestOwnerGeneration === ownerGenerationRef.current) setReportPrintState((current) => ({ ...current, [id]: '' }));
    }
  };

  const data = result?.featureData || {};
  const reportData = savedReport ? (savedReport.featureData || {}) : data;
  const calculationManifest = savedReport?.calculationManifest || result?.calculationManifest || null;
  const exactDashaDatesAvailable = hasProfessionalEphemerisCertification(calculationManifest);
  const featureLabels = settings?.featureLabels || {};
  const reportCapabilitySnapshot = savedReport?.reportCapabilitySnapshot || result?.reportCapabilitySnapshot || settings?.reportCapabilitySnapshot;
  const premiumPredictionsAvailable = canViewPremiumPredictionOutlooks(access);
  const premiumPredictionAccessChecked = hasVerifiedPremiumPredictionAccess(access);
  const reportPreview = useMemo(() => result ? buildJyotishaReportPreview(reportData, savedReport?.engine || result.engine, savedReport?.createdAt || result.reportGeneratedAt, reportCapabilitySnapshot, calculationManifest) : null, [reportData, result, savedReport, reportCapabilitySnapshot, calculationManifest]);
  const reportCopy = getJyotishaReportCopy(reportLanguage);
  const downloadServerPdf = async () => {
    const requestOwnerGeneration = ownerGenerationRef.current;
    const guestCredential = guestSession?.credential || getStoredGuestSession()?.credential;
    const languages = reportLanguages(savedReport);
    const language = selectAllowedReportLanguage(reportPdfLanguage, languages, 'en_ne');
    if (!user && !guestCredential) {
      setPdfMessage('An active guest credential or signed-in account is required to download this private report.');
      return;
    }
    if (!savedChartId) {
      setPdfMessage('Save this chart first; the server generates PDFs only from owner-verified saved reports.');
      return;
    }
    if (!languages.some((option) => option.value === language)) {
      setPdfMessage('This language is not included in the assigned report.');
      return;
    }
    setDownloadingPdf(true);
    setPdfMessage('');
    try {
      const blob = user
        ? await authService.downloadMyJyotishaReportPdf(savedChartId, language)
        : await authService.downloadMyGuestJyotishaReportPdf(guestCredential, savedChartId, language);
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const safeId = savedChartId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'saved';
      anchor.href = objectUrl;
      anchor.download = `veda-dharma-kundali-${safeId}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setPdfMessage(user
        ? 'Server-generated PDF downloaded using current Master Admin field settings and your current access.'
        : 'Server-generated PDF downloaded using the fields assigned to this guest session.');
    } catch (requestError) {
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      const message = requestError.statusCode === 401
        ? (user ? 'Sign in again to download this private report.' : 'This guest credential is invalid or has been converted.')
        : requestError.statusCode === 410
          ? 'This guest session has expired; register with this browser credential to transfer saved Kundalis.'
        : requestError.statusCode === 403
          ? (user ? 'PDF downloads are disabled by the Master Admin.' : 'PDF access has not been assigned to this guest, has expired, or has reached its download limit.')
          : requestError.statusCode === 404
            ? 'This saved report is not available to this account or guest session.'
            : requestError.statusCode === 409
              ? 'No PDF fields are currently both enabled and available for this report.'
              : requestError.message || 'The server could not generate this PDF.';
      setPdfMessage(message);
    } finally {
      if (requestOwnerGeneration === ownerGenerationRef.current) setDownloadingPdf(false);
    }
  };
  const printServerPdf = async () => {
    const requestOwnerGeneration = ownerGenerationRef.current;
    const guestCredential = guestSession?.credential || getStoredGuestSession()?.credential;
    const languages = reportLanguages(savedReport);
    const language = selectAllowedReportLanguage(reportPrintPdfLanguage, languages, 'en_ne');
    if (!savedChartId) {
      setPdfMessage('Save this chart first; the server generates PDFs only from owner-verified saved reports.');
      return;
    }
    if (!shouldShowJyotishaReportPrint(savedReport, settings?.publicVisibility?.pdfDownload !== false)) {
      setPdfMessage('Printing is not enabled for this report assignment.');
      return;
    }
    if (!languages.some((option) => option.value === language)) {
      setPdfMessage('This language is not included in the assigned report.');
      return;
    }
    if (!user && !guestCredential) {
      setPdfMessage('An active guest credential is required to print this private report.');
      return;
    }
    setPrintingPdf(true);
    setPdfMessage('');
    try {
      await openJyotishaPdfForPrinting(async () => {
        const response = user
          ? await authService.printMyJyotishaReportPdf(savedChartId, language)
          : await authService.printMyGuestJyotishaReportPdf(guestCredential, savedChartId, language);
        if (requestOwnerGeneration !== ownerGenerationRef.current) throw new Error('The account changed while the report PDF was loading.');
        return response;
      });
      if (requestOwnerGeneration !== ownerGenerationRef.current) return;
      setPdfMessage('A print-ready PDF opened in a new tab using the fields assigned to this report.');
    } catch (requestError) {
      if (requestOwnerGeneration === ownerGenerationRef.current) setPdfMessage(requestError.message || 'The server could not open this report for printing.');
    } finally {
      if (requestOwnerGeneration === ownerGenerationRef.current) setPrintingPdf(false);
    }
  };
  const d1 = data.d1Chart;
  const planetaryPositions = data.planetaryPositions || [];
  const dashaPreview = reportPreview?.vimshottariDasha;

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Vedic Jyotisha · server calculation"
        title="Vedic Birth Chart & Jyotisha"
        subtitle="Enter accurate local birth details to calculate a basic sidereal Kundali. The engine, ayanamsha convention, free/paid access, and unconfigured areas are disclosed with the result."
      />

      {(user || guestSession) && <section className="mb-7 sacred-manuscript-card rounded-2xl p-5" aria-labelledby="saved-kundalis-heading">
        <div className="flex items-center gap-2"><FolderOpen className="h-5 w-5 text-maroon-800" /><h2 id="saved-kundalis-heading" className="font-sacred text-xl font-bold text-maroon-900">{user ? 'My saved Kundalis' : 'Guest saved Kundalis'}</h2></div>
        <p className="mt-1 text-xs text-earth-600">{user ? 'Saved birth details and chart snapshots are private to your account.' : 'Saved birth details and chart snapshots are private to this guest credential in this browser. Register here to transfer them into your account.'}</p>
        {loadingSavedKundalis ? <p role="status" className="mt-3 text-sm text-earth-600">Loading your saved Kundalis and assigned reports…</p> : savedKundalis.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{savedKundalis.map((item) => {
          const assigned = isAssignedReport(item);
          const languages = reportLanguages(item);
          const id = String(item._id);
          const listDownloadAllowed = shouldShowJyotishaReportDownload(item, settings?.publicVisibility?.pdfDownload !== false);
          const listPrintAllowed = shouldShowJyotishaReportPrint(item, settings?.publicVisibility?.pdfDownload !== false);
          return <article key={item._id} className="rounded-xl border border-gold-500/25 bg-ivory-50 p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="break-words text-sm font-semibold text-maroon-900">{item.title || 'Jyotisha report'}</p><p className="mt-1 text-xs text-earth-600">{reportListLabel(item) || 'Location not included'} · {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Saved'}</p>{assigned && <p className="mt-1 text-[11px] text-earth-700">Assigned template: {item.access.templateName || 'Unnamed'} · version {item.access.templateVersion ?? '—'}</p>}{assigned && <p className="mt-1 text-[11px] text-earth-700">Granted fields: {item.access.viewFields?.length ? item.access.viewFields.join(', ') : 'No view fields'} · languages: {languages.map((language) => language.value).join(', ') || 'none'}</p>}</div><div className="flex flex-wrap items-center justify-end gap-2"><button type="button" disabled={Boolean(openingSavedKundaliId) || !canViewReport(item)} onClick={() => openSavedKundali(item._id)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800 disabled:cursor-not-allowed disabled:opacity-50"><FolderOpen className="h-3.5 w-3.5" />{!canViewReport(item) ? 'View not granted' : openingSavedKundaliId === String(item._id) ? 'Opening…' : 'Open / Load'}</button>{listDownloadAllowed && languages.length > 0 && <><label className="sr-only" htmlFor={`report-download-language-${id}`}>Download language for {item.title || 'report'}</label><select id={`report-download-language-${id}`} value={selectAllowedReportLanguage(reportDownloadLanguage[id], languages, '')} onChange={(event) => setReportDownloadLanguage((current) => ({ ...current, [id]: event.target.value }))} className="rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-xs">{languages.map((language) => <option key={language.value} value={language.value}>{language.label}</option>)}</select><button type="button" disabled={reportDownloadState[id] === 'loading'} onClick={() => downloadListedReport(item)} className="rounded-lg bg-maroon-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{reportDownloadState[id] === 'loading' ? 'Downloading…' : 'Download PDF'}</button></>}{listPrintAllowed && languages.length > 0 && <><label className="sr-only" htmlFor={`report-print-language-${id}`}>Print language for {item.title || 'report'}</label><select id={`report-print-language-${id}`} value={selectAllowedReportLanguage(reportPrintLanguage[id], languages, '')} onChange={(event) => setReportPrintLanguage((current) => ({ ...current, [id]: event.target.value }))} className="rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 text-xs">{languages.map((language) => <option key={language.value} value={language.value}>{language.label}</option>)}</select><button type="button" disabled={reportPrintState[id] === 'loading'} onClick={() => printListedReport(item)} className="rounded-lg border border-maroon-700 px-3 py-1.5 text-xs font-semibold text-maroon-800 disabled:opacity-50">{reportPrintState[id] === 'loading' ? 'Opening…' : 'Print PDF'}</button></>}</div></div></article>;
        })}</div> : <p className="mt-3 text-sm text-earth-600">No saved Kundalis or assigned reports yet. Calculate a chart and choose “Save” to keep it here.</p>}
        {!user && guestSession?.guestId && <p className="mt-2 text-[11px] text-earth-600">Guest ID for Admin access assignments: <code className="select-all break-all font-mono">{guestSession.guestId}</code> · this ID is not the guest credential.</p>}
        {!user && guestSession?.expiresAt && <p className="mt-2 text-[11px] text-earth-600">Guest access expires {new Date(guestSession.expiresAt).toLocaleDateString()}.</p>}
        {!user && <Link to="/register" className="mt-3 inline-block text-xs font-semibold text-maroon-800 hover:underline">Create a free account and transfer these Kundalis</Link>}
        {!user && <div className="mt-4 border-t border-gold-500/25 pt-4" aria-labelledby="guest-activity-heading"><h3 id="guest-activity-heading" className="text-sm font-semibold text-maroon-900">Guest activity history / अतिथि गतिविधि इतिहास</h3>{loadingGuestActivity ? <p className="mt-2 text-xs text-earth-600">Loading guest activity… / अतिथि गतिविधि लोड हुँदैछ…</p> : guestActivity.length ? <ol className="mt-2 space-y-1.5">{guestActivity.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-2 text-xs text-earth-700"><span>{GUEST_ACTIVITY_LABELS[item.action] || String(item.action || 'Activity').replaceAll('_', ' ')}</span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time></li>)}</ol> : <p className="mt-2 text-xs text-earth-600">No guest activity has been recorded yet. / अहिलेसम्म अतिथि गतिविधि अभिलेख गरिएको छैन।</p>}<p className="mt-2 text-[10px] text-earth-500">Guest activity is retained for up to 90 days. Birth details and the guest credential are not included in this history. / अतिथि गतिविधि बढीमा ९० दिन राखिन्छ। जन्म विवरण र अतिथि प्रमाण-पत्र यस इतिहासमा समावेश हुँदैनन्।</p></div>}
        {saveMessage && <p role="status" className="mt-3 text-xs text-earth-700">{saveMessage}</p>}
      </section>}

      <div className="grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <form onSubmit={calculate} className="sacred-manuscript-card space-y-4 rounded-2xl p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-sacred text-2xl font-bold text-maroon-900"><Compass className="h-5 w-5" /> Birth information</h2>
            <p className="text-xs leading-relaxed text-earth-700">Enter Country, Place, Date, then Time. Birth details go to the Veda Dharma server for calculation. If GeoNames is configured, it receives only the typed public place query and ISO country code—not the name, birth date, or birth time. Manual coordinates and timezones are format-checked but not geocoded. Calculation uses the disclosed Drik-style approximation.</p>
            <label className="block text-xs font-semibold text-earth-800">Search countries<input type="search" value={countrySearch} onChange={(event) => setCountrySearch(event.target.value)} placeholder="Type a country name or ISO code" autoComplete="off" className={fieldClass} /></label>
            <label className="block text-xs font-semibold text-earth-800">1. Country (ISO 3166-1 alpha-2)
              <select required value={birth.birthCountryCode || ''} onChange={(event) => chooseCountry(event.target.value)} className={fieldClass}>
                <option value="">Choose a country</option>
                {filteredCountries.map((country) => <option key={country.code} value={country.code}>{country.name} ({country.code})</option>)}
              </select>
            </label>
            {countryListVersion && <p className="-mt-2 text-[10px] text-earth-600">Country list: {countryListVersion}</p>}
            {countryLoadError && <p role="alert" className="rounded-lg bg-amber-50 p-2 text-xs text-amber-950">{countryLoadError}</p>}
            {!countryLoadError && countries.length === 0 && <p role="status" className="text-xs text-earth-600">Loading the ISO country list…</p>}

            <label className="block text-xs font-semibold text-earth-800">2. Place search · city, town, village, district, state/province, or region
              <input type="search" value={placeQuery} onChange={(event) => updatePlaceQuery(event.target.value)} disabled={!birth.birthCountryCode || locationProviderStatus?.status !== 'configured'} placeholder={locationProviderStatus?.status === 'configured' ? 'Type at least 2 characters' : 'Place lookup setup is required'} autoComplete="off" className={fieldClass} />
            </label>
            {locationProviderStatus?.status === 'not_configured' && <p role="status" className="-mt-2 rounded-lg bg-amber-50 p-2 text-xs leading-relaxed text-amber-950">GeoNames suggestions need an optional GeoNames username in server configuration. Manual entry remains available and is marked unverified.</p>}
            {locationProviderStatus?.status === 'configured' && <p className="-mt-2 text-[10px] text-earth-600">Place results use GeoNames data under CC BY 4.0. <a href="https://www.geonames.org/" target="_blank" rel="noreferrer" className="font-semibold underline">GeoNames attribution</a>. Suggestions are filtered to the selected country.</p>}
            {placeSearchStatus === 'searching' && <p role="status" className="text-xs text-earth-600">Searching places in {birth.birthCountry}…</p>}
            {placeError && <p role="alert" className="rounded-lg bg-amber-50 p-2 text-xs text-amber-950">{placeError}</p>}
            {placeSuggestions.length > 0 && <ul role="listbox" aria-label="Place suggestions" className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-gold-500/30 bg-white p-2">{placeSuggestions.map((item) => <li key={item.id}><button type="button" disabled={Boolean(resolvingPlaceId)} onClick={() => choosePlace(item)} className="flex min-h-[44px] w-full items-start justify-between gap-3 rounded-md px-3 py-2 text-left text-sm text-earth-900 hover:bg-ivory-100 disabled:opacity-60"><span className="min-w-0 break-words font-semibold">{item.displayName}</span><span className="shrink-0 text-[10px] text-earth-600">{resolvingPlaceId === item.id ? 'Resolving timezone…' : item.featureLabel}</span></button></li>)}</ul>}
            {placeSearchStatus === 'complete' && placeSuggestions.length === 0 && placeQuery.trim().length >= 2 && <p role="status" className="text-xs text-earth-600">No matching place found in this country. Enter it manually if needed.</p>}

            {birth.birthLocationMode === 'verified' ? <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
              <p role="status" className="font-semibold">GeoNames place selected and server-verified.</p>
              <p className="mt-1">{birth.birthCity}{birth.birthRegion ? ` · ${birth.birthRegion}` : ''}{birth.birthSubregion ? ` · ${birth.birthSubregion}` : ''} · {birth.birthCountry} ({birth.birthCountryCode})</p>
              <p className="mt-1 break-words">{birth.latitude}, {birth.longitude} · {birth.timeZone} · Elevation {birth.elevationMeters} m{birth.elevationMeters === 0 ? ' (0 is used when the place record has no elevation)' : ''}</p>
              <button type="button" onClick={editLocationManually} className="mt-2 min-h-[44px] font-semibold underline">Edit manually (will be unverified)</button>
            </div> : <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
              <p role="status" className="text-xs font-semibold text-amber-950">Manual location · unverified</p>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-950">These values are user-entered or legacy defaults. The server checks their formats and ranges, but does not confirm that the place, coordinates, or timezone correspond.</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="col-span-2 text-xs font-semibold text-earth-800">Birth place / locality<input required maxLength="100" value={birth.birthCity} onChange={(event) => updateManualLocation('birthCity', event.target.value)} className={fieldClass} /></label>
                <label className="text-xs font-semibold text-earth-800">State / province / region<input maxLength="120" value={birth.birthRegion} onChange={(event) => updateManualLocation('birthRegion', event.target.value)} className={fieldClass} /></label>
                <label className="text-xs font-semibold text-earth-800">District / subregion<input maxLength="120" value={birth.birthSubregion} onChange={(event) => updateManualLocation('birthSubregion', event.target.value)} className={fieldClass} /></label>
                <label className="text-xs font-semibold text-earth-800">Latitude<input required type="number" step="any" min="-90" max="90" value={birth.latitude} onChange={(event) => updateManualLocation('latitude', event.target.value)} className={fieldClass} /></label>
                <label className="text-xs font-semibold text-earth-800">Longitude<input required type="number" step="any" min="-180" max="180" value={birth.longitude} onChange={(event) => updateManualLocation('longitude', event.target.value)} className={fieldClass} /></label>
                <label className="text-xs font-semibold text-earth-800">Elevation (metres)<input type="number" step="1" min="-500" max="9000" value={birth.elevationMeters} onChange={(event) => updateManualLocation('elevationMeters', event.target.value)} className={fieldClass} /></label>
                <label className="text-xs font-semibold text-earth-800">IANA timezone<input required list="jyotisha-timezones" value={birth.timeZone} onChange={(event) => updateManualLocation('timeZone', event.target.value)} placeholder="Asia/Kathmandu" className={fieldClass} /><datalist id="jyotisha-timezones">{TIME_ZONES.map((zone) => <option key={zone} value={zone} />)}</datalist></label>
              </div>
            </div>}

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-earth-800">Birth-date calendar<select value={birth.birthDateCalendar} onChange={(event) => setBirth((current) => ({ ...current, birthDateCalendar: event.target.value, dateOfBirth: '' }))} className={fieldClass}><option value="ad">Gregorian / AD</option><option value="bs">Bikram Sambat / BS</option></select></label>
              <label className="text-xs font-semibold text-earth-800">Date of birth ({birth.birthDateCalendar.toUpperCase()})<input required type={birth.birthDateCalendar === 'bs' ? 'text' : 'date'} inputMode={birth.birthDateCalendar === 'bs' ? 'numeric' : undefined} pattern={birth.birthDateCalendar === 'bs' ? '\\d{4}-\\d{2}-\\d{2}' : undefined} placeholder={birth.birthDateCalendar === 'bs' ? 'YYYY-MM-DD' : undefined} max={birth.birthDateCalendar === 'ad' ? new Date().toISOString().slice(0, 10) : undefined} maxLength={birth.birthDateCalendar === 'bs' ? 10 : undefined} value={birth.dateOfBirth} onChange={(event) => updateBirth('dateOfBirth', event.target.value)} className={fieldClass} /></label>
              <label className="col-span-2 text-xs font-semibold text-earth-800">Exact local birth time<input required type="time" step="60" value={birth.exactBirthTime} onChange={(event) => updateBirth('exactBirthTime', event.target.value)} className={fieldClass} /></label>
            </div>
            <label className="block text-xs font-semibold text-earth-800">Name (optional)<input maxLength="80" value={birth.name} onChange={(event) => updateBirth('name', event.target.value)} className={fieldClass} /></label>
            <label className="block text-xs font-semibold text-earth-800">Gender (optional; not used in chart calculation or interpretation)<select value={birth.gender} onChange={(event) => updateBirth('gender', event.target.value)} className={fieldClass}>{KUNDALI_GENDER_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <p className="text-[11px] leading-relaxed text-earth-600">AD↔BS conversion uses @sbmdkl/nepali-date-converter 2.0.5 (MIT): AD conversion table 1921-04-13–2040-12-31; BS input 1978-01-01–2099-12-31. AD dates outside the BS table can still be calculated, but no BS equivalent is shown.</p>
            <p className="text-[11px] leading-relaxed text-earth-600">Calculation method: Drik-style local astronomical approximation only. Surya Siddhanta is not implemented or selectable; this engine is not independently ephemeris-certified.</p>
            <button type="submit" disabled={loading || loadingAccess || !settingsLoaded || !birth.birthCountryCode || Boolean(countryLoadError) || settings?.isVisible === false} className="w-full rounded-xl bg-maroon-800 px-5 py-3 text-sm font-semibold text-white hover:bg-maroon-900 disabled:opacity-60">{loading ? 'Calculating on server…' : 'Calculate Kundali'}</button>
            {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
            {settingsError && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"><p>{settingsError} Calculation remains disabled until the visibility setting can be verified.</p><button type="button" onClick={() => setConfigurationAttempt((attempt) => attempt + 1)} className="mt-2 font-semibold underline">Retry connection</button></div>}
            {settingsLoaded && settings?.isVisible === false && <p role="status" className="text-xs text-amber-900">The Jyotisha module is currently hidden by its administrator.</p>}
            {accessError && <p role="status" className="text-xs text-amber-900">{accessError} Paid features remain unavailable unless the server confirms access.</p>}
          </form>

          <div className="sacred-manuscript-card mt-5 rounded-2xl p-5">
            <h3 className="font-semibold text-maroon-900">Feature access</h3>
            <p className="mt-1 text-xs text-earth-700">The basic chart is public by default. Paid assignments need existing verified premium membership; checkout is not configured.</p>
            <div className="mt-3 space-y-2">{Object.entries(accessItems).map(([key, item]) => <div key={key} className="flex items-start justify-between gap-2 border-b border-gold-500/15 pb-2 text-xs"><span className="text-earth-800">{featureLabels[key] || item.label || key}</span><AccessBadge item={item} /></div>)}</div>
            {access?.checkoutEnabled === false && <p className="mt-3 text-[11px] text-earth-600">Checkout: not configured.</p>}
          </div>
        </section>

        <section className="space-y-6 lg:col-span-7">
          {!result && <div className="sacred-manuscript-card rounded-2xl p-6 text-sm leading-relaxed text-earth-700"><h2 className="font-sacred text-2xl font-bold text-maroon-900">What the local calculator supports</h2><p className="mt-2">The local engine maps all 16 Shodashavarga charts: D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, and D60. D27 uses element-based starts, D30 uses unequal segments, and D60 maps half-degree sections from within-sign degrees. D9/D10, extended vargas, Vimshottari periods, current transit positions, and whole-sign aspects appear only when current server-side feature access allows them. Chart mappings alone do not generate interpretations or personalized predictions.</p><p className="mt-3">North and South chart previews use the same calculated data; changing layout changes only presentation. All divisional charts inherit the unverified local astronomical approximation; higher divisions are especially sensitive to exact birth time. Results are not a substitute for an ephemeris-certified professional chart.</p></div>}

          {result && <>
            {data.birthSummary && <AssignedBirthSummaryCard summary={data.birthSummary} />}

            {isAssignedReport(savedReport) && <section className="sacred-manuscript-card rounded-2xl border border-saffron-300 p-4" aria-label="Assigned report access"><h2 className="font-semibold text-maroon-900">Assigned report access</h2><p className="mt-1 text-xs text-earth-700">Template: {savedReport.access.templateName || 'Unnamed'} · version {savedReport.access.templateVersion ?? '—'}</p><p className="mt-1 text-xs text-earth-700">Granted fields: {savedReport.access.viewFields?.length ? savedReport.access.viewFields.join(', ') : 'No additional fields listed'} · languages: {reportLanguages(savedReport).map((option) => option.value).join(', ') || 'none'}</p><p className="mt-2 text-[11px] text-earth-600">Only fields projected by this assignment are shown. Optional gender is user-provided metadata; it appears only when explicitly granted and does not affect chart calculations or matching.</p></section>}

            {shouldShowJyotishaReportView(savedReport, settings?.publicVisibility?.interactiveExplorer !== false) && <>
              <JyotishaInteractiveExplorer featureData={reportData} engine={savedReport?.engine || result.engine} calculationManifest={calculationManifest} chartLayout={layout} onChartLayoutChange={handleChartLayoutChange} savedSnapshot={Boolean(savedReport)} language={reportLanguage} premiumPredictionsAvailable={premiumPredictionsAvailable} premiumPredictionAccessChecked={premiumPredictionAccessChecked} />
              {settings?.publicVisibility?.interactiveExplorer !== false && <JyotishaKundaliMatching primaryFeatureData={reportData} primaryGender={birth.gender} language={reportLanguage} />}
            </>}

            {planetaryPositions.length > 0 && <section className="sacred-manuscript-card overflow-hidden rounded-2xl p-5 sm:p-6">
              <h2 className="font-sacred text-2xl font-bold text-maroon-900">Planetary positions</h2>
              <p className="mt-1 text-xs leading-relaxed text-earth-700">{reportCopy.planetaryCalculationDisclosure}</p>
              <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-xs"><thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">Graha</th><th>Sidereal longitude</th><th>Rashi</th><th>Degree</th><th>Nakshatra / Pada</th><th>House</th></tr></thead><tbody className="divide-y divide-gold-500/15">{[...planetaryPositions].sort((a, b) => planetaryOrder.indexOf(a.name) - planetaryOrder.indexOf(b.name)).map((planet) => <tr key={planet.name}><td className="py-2 font-semibold">{planet.name}</td><td>{planet.longitude}°</td><td>{planet.sign}</td><td>{planet.degreeInSign}°</td><td>{planet.nakshatra} · {planet.pada}</td><td>{planet.house}</td></tr>)}</tbody></table></div>
            </section>}

            {shouldShowJyotishaReportView(savedReport, settings?.publicVisibility?.reportPreview !== false) && reportPreview && (reportData.birthSummary || savedReport) && <JyotishaReportPreview report={reportPreview} language={reportLanguage} languageOptions={reportLanguages(savedReport)} onLanguageChange={setReportLanguage} layout={layout} showDashaTimelineLink={shouldShowJyotishaReportView(savedReport, settings?.publicVisibility?.interactiveExplorer !== false)} />}
            {result && (shouldShowJyotishaReportDownload(savedReport, settings?.publicVisibility?.pdfDownload !== false) || shouldShowJyotishaReportPrint(savedReport, settings?.publicVisibility?.pdfDownload !== false)) && reportLanguages(savedReport).length > 0 && (
              <section className="sacred-manuscript-card rounded-2xl p-4">
                <h2 className="font-semibold text-maroon-900">Server-generated PDF</h2>
                <p className="mt-1 text-xs text-earth-700">The server applies the report’s current or assigned fields and rechecks access. Printing opens an inline PDF; downloading remains a separate action.</p>
                {!savedChartId && <p className="mt-2 text-xs text-earth-700">Save this chart before printing or downloading.</p>}
                {!user && !guestSession?.credential && <p className="mt-2 text-xs text-amber-900">An active guest session and its assigned PDF permission are required.</p>}
                {shouldShowJyotishaReportDownload(savedReport, settings?.publicVisibility?.pdfDownload !== false) && <label htmlFor="report-download-pdf-language" className="mt-3 block text-xs font-semibold text-earth-800">Download language
                  <select id="report-download-pdf-language" value={selectAllowedReportLanguage(reportPdfLanguage, reportLanguages(savedReport), 'en_ne')} onChange={(event) => setReportPdfLanguage(event.target.value)} className="mt-1 block rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
                    {reportLanguages(savedReport).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>}
                {shouldShowJyotishaReportPrint(savedReport, settings?.publicVisibility?.pdfDownload !== false) && <label htmlFor="report-print-pdf-language" className="mt-3 block text-xs font-semibold text-earth-800">Print language
                  <select id="report-print-pdf-language" value={selectAllowedReportLanguage(reportPrintPdfLanguage, reportLanguages(savedReport), 'en_ne')} onChange={(event) => setReportPrintPdfLanguage(event.target.value)} className="mt-1 block rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
                    {reportLanguages(savedReport).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {shouldShowJyotishaReportDownload(savedReport, settings?.publicVisibility?.pdfDownload !== false) && <button type="button" disabled={downloadingPdf || !savedChartId || (!user && !guestSession?.credential)} onClick={downloadServerPdf} className="rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900 disabled:cursor-not-allowed disabled:opacity-50">{downloadingPdf ? 'Downloading…' : 'Download PDF'}</button>}
                  {shouldShowJyotishaReportPrint(savedReport, settings?.publicVisibility?.pdfDownload !== false) && <button type="button" disabled={printingPdf || !savedChartId || (!user && !guestSession?.credential)} onClick={printServerPdf} className="rounded-xl border border-maroon-700 px-4 py-2.5 text-sm font-semibold text-maroon-800 disabled:cursor-not-allowed disabled:opacity-50">{printingPdf ? 'Opening…' : 'Open printable PDF'}</button>}
                </div>
                {pdfMessage && <p role="status" className="mt-2 text-xs text-earth-700">{pdfMessage}</p>}
              </section>
            )}

            {dashaPreview && <section className="sacred-manuscript-card rounded-2xl p-5">
              <h2 className="font-sacred text-2xl font-bold text-maroon-900">Vimshottari Dasha</h2>
              <p className="mt-1 text-xs text-earth-700">Birth Mahadasha: {dashaPreview.birthMahadashaLord} · balance {dashaPreview.birthMahadashaBalanceYears} years</p>
              <p className="mt-2 text-[10px] leading-relaxed text-amber-900">{reportCopy.dashaAccuracyDisclosure} {!exactDashaDatesAvailable && reportCopy.dashaDatesWithheld}</p>
              {dashaPreview.asOf && <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{reportCopy.dashaAsOf}: {dashaPreview.asOf}. {reportCopy.dashaTimestampDisclosure}</p>}
              {dashaPreview.current ? <div className="mt-3 grid gap-2 sm:grid-cols-3">{[[reportCopy.dashaMaha, dashaPreview.current.mahadasha], [reportCopy.dashaAntar, dashaPreview.current.antardasha], [reportCopy.dashaPratyantar, dashaPreview.current.pratyantardasha]].map(([label, period]) => <div key={label} className="rounded-xl bg-ivory-200/50 p-3"><span className="text-xs text-earth-600">{reportCopy.dashaCurrent} · {label}</span><p className="font-semibold text-maroon-900">{period.lord}</p>{exactDashaDatesAvailable && <p className="text-[10px] text-earth-600">{formatDashaDateRange(period, birth.timeZone, reportLanguage)}</p>}</div>)}</div>
                : <p className="mt-2 text-sm text-earth-700">{dashaPreview.currentSnapshotStatus === 'stale' ? reportCopy.dashaSnapshotStale : dashaPreview.currentSnapshotStatus === 'unavailable' ? reportCopy.dashaSnapshotUnavailable : reportCopy.dashaSnapshotUnverifiable}</p>}
            </section>}


            {data.bhavaAndGrahaDrishti && <section className="sacred-manuscript-card rounded-2xl p-5"><h2 className="font-sacred text-2xl font-bold text-maroon-900">Bhava & Graha Drishti</h2><p className="mt-1 text-xs text-earth-600">{data.bhavaAndGrahaDrishti.houseSystem}</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{data.bhavaAndGrahaDrishti.aspects.map((aspect, index) => <p key={`${aspect.planet}-${aspect.aspect}-${index}`} className="rounded-lg bg-ivory-50 p-2 text-xs text-earth-800">{aspect.planet} {aspect.aspect} aspect → {aspect.targetSign} · House {aspect.targetHouse}</p>)}</div></section>}

            {data.introductoryInterpretation && <section className="sacred-manuscript-card rounded-2xl p-5"><h2 className="flex items-center gap-2 font-sacred text-xl font-bold text-maroon-900"><Info className="h-4 w-4" /> Calculated chart facts · non-AI</h2><p className="mt-2 text-sm leading-relaxed text-earth-800">{data.introductoryInterpretation.text}</p><p className="mt-2 text-xs text-earth-600">Server-returned chart labels only; no AI-generated interpretation, prediction, or advice.</p></section>}

            {d1 && <section className="sacred-manuscript-card rounded-2xl p-5"><h2 className="font-semibold text-maroon-900">Save this Kundali</h2><p className="mt-1 text-xs leading-relaxed text-earth-600">Saving stores the birth date, exact time, birthplace, coordinates, optional gender label, and this chart snapshot. Signed-in charts stay in your private account; guest charts stay linked to this browser’s guest credential and can be transferred during registration. The local chart remains approximate as noted below.</p><button type="button" disabled={savingChart || Boolean(savedChartId)} onClick={saveKundali} className="mt-3 rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{savingChart ? 'Saving…' : savedChartId ? (user ? 'Saved to account' : 'Saved to guest session') : (user ? 'Save to my account' : 'Save in guest session')}</button>{!user && <p className="mt-2 text-xs text-earth-700"><Link to="/login" className="font-semibold text-saffron-700 hover:underline">Sign in</Link> or <Link to="/register" className="font-semibold text-saffron-700 hover:underline">create a free account</Link>; registration from this browser transfers saved guest Kundalis.</p>}{saveMessage && <p role="status" className="mt-2 text-xs text-earth-700">{saveMessage}</p>}</section>}

            {!isAssignedReport(savedReport) && <section className="sacred-manuscript-card rounded-2xl p-5"><h2 className="font-semibold text-maroon-900">Not configured in this local build</h2><div className="mt-2 space-y-2">{result.notConfigured?.map((item) => <p key={item.feature} className="text-xs text-earth-700"><strong>{item.feature}:</strong> {item.reason}</p>)}</div><p className="mt-3 border-t border-gold-500/20 pt-3 text-xs leading-relaxed text-earth-700">Method: {result.engine.calculationMethod} Engine: {result.engine.astronomy}. {result.engine.siderealConvention} {result.engine.validation}</p></section>}
            {calculationManifest && !isAssignedReport(savedReport) && <details className="sacred-manuscript-card rounded-2xl p-5"><summary className="cursor-pointer font-semibold text-maroon-900">Calculation provenance · manifest v{calculationManifest.schemaVersion}</summary><dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2"><div className="rounded-lg bg-ivory-100 p-3"><dt className="font-semibold text-earth-700">Algorithm version</dt><dd className="mt-1">{calculationManifest.algorithmVersion || 'Not recorded'}</dd></div><div className="rounded-lg bg-ivory-100 p-3"><dt className="font-semibold text-earth-700">Astronomy library</dt><dd className="mt-1">{calculationManifest.astronomyProvider?.package || 'Not recorded'} {calculationManifest.astronomyProvider?.version || ''}</dd></div><div className="rounded-lg bg-ivory-100 p-3"><dt className="font-semibold text-earth-700">AD/BS converter</dt><dd className="mt-1">{calculationManifest.dateConverter?.source || 'Not recorded'}</dd><dd className="mt-1">BS {calculationManifest.dateConverter?.supportedRanges?.bs?.start || '—'} to {calculationManifest.dateConverter?.supportedRanges?.bs?.end || '—'} · AD {calculationManifest.dateConverter?.supportedRanges?.ad?.start || '—'} to {calculationManifest.dateConverter?.supportedRanges?.ad?.end || '—'}</dd></div><div className="rounded-lg bg-ivory-100 p-3"><dt className="font-semibold text-earth-700">Ayanamsha</dt><dd className="mt-1">{calculationManifest.conventions?.ayanamsha || 'Not recorded'}</dd></div></dl><p className="mt-3 text-xs leading-relaxed text-amber-950">{calculationManifest.status || 'Local calculation'}. This manifest records the implemented conventions; it does not certify the astronomical values. Independent professional-ephemeris certification: {calculationManifest.validation?.professionalEphemerisCertified ? 'yes' : 'no'}.</p></details>}
          </>}
        </section>
      </div>

      <MandalaDivider />
      <div className="flex flex-wrap justify-center gap-3">{settings?.publicVisibility?.astrologerOption !== false && <><Link to="/pandits" className="rounded-xl border border-gold-500/50 bg-ivory-50 px-5 py-3 text-sm font-semibold text-maroon-900 hover:bg-gold-200/40">Find an astrologer</Link><Link to="/consultations" className="rounded-xl bg-maroon-800 px-5 py-3 text-sm font-semibold text-white hover:bg-maroon-900"><Sparkles className="mr-2 inline h-4 w-4" />Request practitioner consultation</Link></>}<Link to="/numerology" className="rounded-xl border border-gold-500/50 bg-ivory-50 px-5 py-3 text-sm font-semibold text-maroon-900 hover:bg-gold-200/40">Try free Vedic numerology</Link></div>
    </div>
  );
}
