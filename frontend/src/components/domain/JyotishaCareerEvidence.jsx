import React from 'react';
import { localizeReportText } from '../../utils/jyotisha-report-preview.js';

const copy = Object.freeze({
  title: { en: 'Career evidence · returned chart facts only', ne: 'करियरसम्बन्धी प्रमाण · प्राप्त कुण्डली तथ्य मात्र' },
  intro: { en: 'A navigation index for the requested career-related houses and grahas. This view connects returned facts; it does not interpret them or predict a profession, result, or event.', ne: 'अनुरोधित करियरसम्बन्धी भाव र ग्रहका लागि नेभिगेसन सूची। यसले प्राप्त तथ्यहरू जोड्छ; व्याख्या गर्दैन र पेशा, परिणाम वा घटना भविष्यवाणी गर्दैन।' },
  houses: { en: 'D1 houses and sign lords', ne: 'D1 भाव र राशि स्वामी' },
  focus: { en: 'Requested and chart-linked planets', ne: 'अनुरोधित तथा कुण्डलीसँग जोडिएका ग्रह' },
  karakas: { en: 'Atmakaraka and Amatyakaraka', ne: 'आत्मकारक र अमात्यकारक' },
  vargas: { en: 'Returned divisional charts', ne: 'प्राप्त वर्ग कुण्डलीहरू' },
  dasha: { en: 'Returned Vimshottari timing · not a career forecast', ne: 'प्राप्त विम्शोत्तरी समय · करियर भविष्यवाणी होइन' },
  transit: { en: 'Returned transit positions · snapshot only', ne: 'प्राप्त गोचर स्थिति · स्न्यापसट मात्र' },
  yogas: { en: 'Career Yogas', ne: 'करियर योग' },
  notReturned: { en: 'Not returned under the current server-side feature access.', ne: 'हालको सर्भर सुविधा-पहुँचअनुसार प्राप्त भएन।' },
  missingHouse: { en: 'D1 was not returned, so house evidence and house lords cannot be shown here.', ne: 'D1 प्राप्त नभएकाले यहाँ भाव प्रमाण र भाव स्वामी देखाउन सकिँदैन।' },
  missingKarakas: { en: 'A validated seven-graha numeric ranking is not available. No Atmakaraka or Amatyakaraka is assigned here.', ne: 'प्रमाणित सात-ग्रह संख्यात्मक क्रम उपलब्ध छैन। यहाँ आत्मकारक वा अमात्यकारक निर्धारण गरिएको छैन।' },
  noPlanetaryPositions: { en: 'Validated natal planetary details were not returned; chart-only placements remain available where a validated varga was returned.', ne: 'प्रमाणित जन्मकालीन ग्रह विवरण प्राप्त भएन; प्रमाणित वर्ग कुण्डली प्राप्त भएका ठाउँमा कुण्डलीका स्थिति मात्र उपलब्ध छन्।' },
  timingLimit: { en: 'The periods below are returned timing values only. They do not identify professional-development windows or life events. Exact boundaries are shown only when independent professional-ephemeris certification is recorded.', ne: 'तलका अवधि प्राप्त समय मान मात्र हुन्। यिनले व्यावसायिक विकासको समय वा जीवन घटना पहिचान गर्दैनन्। स्वतन्त्र व्यावसायिक इफेमेरिस प्रमाणीकरण अभिलेख हुँदा मात्र ठ्याक्कै सीमा देखाइन्छ।' },
  datesWithheld: { en: 'Exact Dasha date boundaries are hidden because this calculation is not independently ephemeris-certified.', ne: 'यो गणना स्वतन्त्र रूपमा इफेमेरिस प्रमाणित नभएकाले दशाका ठ्याक्कै मिति सीमाहरू लुकाइएका छन्।' },
  transitLimit: { en: 'Positions only: no transit-house placement, career relevance, event timing, or personal outcome is inferred.', ne: 'स्थिति मात्र: गोचर भाव स्थिति, करियरसँगको सम्बन्ध, घटना समय वा व्यक्तिगत परिणाम अनुमान गरिएको छैन।' },
  yogaLimit: { en: 'Not calculated: classical yoga rules and exceptions have not been independently validated. The app does not report whether a career yoga is present or absent.', ne: 'गणना गरिएको छैन: शास्त्रीय योगका नियम र अपवाद स्वतन्त्र रूपमा प्रमाणित छैनन्। एपले करियर योग छ वा छैन भनी बताउँदैन।' },
  chartButton: { en: 'Open in explorer', ne: 'एक्सप्लोररमा खोल्नुहोस्' },
  unavailable: { en: 'Unavailable', ne: 'उपलब्ध छैन' },
  degree: { en: 'degree', ne: 'अंश' },
  house: { en: 'House', ne: 'भाव' },
  lord: { en: 'Lord', ne: 'स्वामी' },
  planets: { en: 'Planets', ne: 'ग्रह' },
  nakshatra: { en: 'Nakshatra', ne: 'नक्षत्र' },
  timing: { en: 'Returned periods', ne: 'प्राप्त अवधि' },
  current: { en: 'Current returned periods', ne: 'हालका प्राप्त अवधि' },
  next: { en: 'Additional returned Mahadasha periods', ne: 'थप प्राप्त महादशा अवधि' },
  asOf: { en: 'Calculated at', ne: 'गणना समय' },
  openTimeline: { en: 'Open full age-indexed timeline below', ne: 'तलको पूर्ण उमेरअनुसार समयरेखा खोल्नुहोस्' },
  extraCharts: { en: 'Other returned vargas', ne: 'अन्य प्राप्त वर्गहरू' },
  chartLabelD1: { en: 'D1 Rashi', ne: 'D1 राशि' },
  chartLabelD9: { en: 'D9 Navamsha', ne: 'D9 नवांश' },
  chartLabelD10: { en: 'D10 Dashamsha', ne: 'D10 दशांश' },
  savedTransit: { en: 'Saved transit snapshot', ne: 'सुरक्षित गोचर स्न्यापसट' },
  currentTransit: { en: 'Current transit snapshot', ne: 'हालको गोचर स्न्यापसट' },
  evidenceLimit: { en: 'This evidence map respects the server response and its existing access gates. It does not generate AI analysis, classical career conclusions, yogas, strengths, remedies, or predictions.', ne: 'यो प्रमाण नक्साले सर्भरको नतिजा र विद्यमान पहुँच नियम पालना गर्छ। यसले AI विश्लेषण, शास्त्रीय करियर निष्कर्ष, योग, बल, उपाय वा भविष्यवाणी बनाउँदैन।' },
});

const t = (key, language) => localizeReportText(copy[key] || '', language);
const display = (value, fallback) => value === undefined || value === null || value === '' ? fallback : String(value);
const chartLabels = { D1: 'chartLabelD1', D9: 'chartLabelD9', D10: 'chartLabelD10' };
const buttonClass = 'rounded-md border border-gold-500/40 bg-white px-2.5 py-1.5 text-left text-xs font-semibold text-maroon-800 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700';

function EvidenceLink({ children, label, onClick, selected = false }) {
  return <button type="button" aria-label={label} aria-pressed={selected} onClick={onClick} className={`${buttonClass} ${selected ? 'bg-gold-100 font-bold text-maroon-900' : ''}`}>{children}</button>;
}

function ChartLink({ division, available, onOpen, language }) {
  const label = chartLabels[division];
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ivory-100 p-3">
    <div><p className="text-xs font-semibold text-maroon-900">{label ? t(label, language) : division}</p><p className="mt-0.5 text-[10px] text-earth-600">{available ? division : t('notReturned', language)}</p></div>
    {available && <EvidenceLink label={`Open ${division} in interactive chart explorer`} onClick={() => onOpen(division)}>{t('chartButton', language)}</EvidenceLink>}
  </div>;
}

function PeriodCard({ label, period, onOpenPlanet, canNavigate, exactDashaDatesAvailable = false, language, ageStartYears = null, ageEndYears = null }) {
  if (!period) return null;
  const hasAgeRange = Number.isFinite(ageStartYears) && Number.isFinite(ageEndYears);
  return <article className="rounded-lg bg-ivory-100 p-3">
    <p className="text-[10px] text-earth-600">{label}</p>
    {canNavigate ? <EvidenceLink label={`Open ${period.lord} chart placements from ${label}`} onClick={() => onOpenPlanet(period.lord, 'D1')}>{period.lord}</EvidenceLink> : <span className="text-xs font-semibold text-maroon-900">{period.lord}</span>}
    {exactDashaDatesAvailable ? <p className="mt-1 break-words text-[10px] leading-relaxed text-earth-700">{period.start} – {period.end} UTC</p> : <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{t('datesWithheld', language)}</p>}
    {hasAgeRange && <p className="mt-1 text-[10px] text-earth-600">Age {ageStartYears.toFixed(2)}–{ageEndYears.toFixed(2)} years</p>}
  </article>;
}

export default function JyotishaCareerEvidence({ evidence, selection, onOpenHouse, onOpenPlanet, onOpenNakshatra, onOpenDivision, savedSnapshot = false, exactDashaDatesAvailable = false, language = 'en_ne' }) {
  const primaryCharts = ['D1', 'D9', 'D10'];
  const availableDivisions = new Set(evidence.charts.map((chart) => chart.division));
  const current = evidence.dasha?.current;
  const canNavigate = evidence.charts.length > 0;
  const currentPeriods = current ? [
    ['Mahadasha', current.mahadasha],
    ['Antardasha', current.antardasha],
    ['Pratyantardasha', current.pratyantardasha],
  ] : [];
  const karakasByRole = new Map(evidence.charaKarakas.map((item) => [item.role, item]));

  return <section id="jyotisha-career-evidence" className="rounded-xl border border-maroon-800/20 bg-ivory-50/80 p-4 sm:p-5" aria-label={t('title', language)}>
    <div className="mb-4"><h3 className="font-sacred text-xl font-bold text-maroon-900">{t('title', language)}</h3><p className="mt-1 text-xs leading-relaxed text-earth-700">{t('intro', language)}</p></div>

    <section aria-labelledby="career-evidence-houses" className="border-t border-gold-500/20 pt-4">
      <h4 id="career-evidence-houses" className="font-semibold text-maroon-900">{t('houses', language)} · 1, 2, 3, 6, 9, 10, 11</h4>
      {evidence.houses.length ? <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{evidence.houses.map((house) => <article key={house.house} className="rounded-lg border border-gold-500/20 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><EvidenceLink label={`Open D1 House ${house.house} in explorer`} selected={selection?.type === 'house' && selection.house === house.house && selection.division === 'D1'} onClick={() => onOpenHouse(house.house, 'D1')}>{t('house', language)} {house.house} · {house.sign}</EvidenceLink><span className="text-[10px] text-earth-600">D1</span></div>
        <p className="mt-2 text-xs text-earth-700">{t('lord', language)}: <EvidenceLink label={`Open house ${house.house} lord ${house.lord}`} selected={selection?.type === 'planet' && selection.planet === house.lord} onClick={() => onOpenPlanet(house.lord, 'D1')}>{house.lord}</EvidenceLink></p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-[10px] text-earth-600">{t('planets', language)}:</span>{house.planets.length ? house.planets.map((planet) => <EvidenceLink key={planet} label={`Open ${planet} from D1 House ${house.house}`} selected={selection?.type === 'planet' && selection.planet === planet} onClick={() => onOpenPlanet(planet, 'D1')}>{planet}</EvidenceLink>) : <span className="text-[10px] text-earth-600">None returned</span>}</div>
      </article>)}</div> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('missingHouse', language)} {t('notReturned', language)}</p>}
    </section>

    <section aria-labelledby="career-evidence-planets" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="career-evidence-planets" className="font-semibold text-maroon-900">{t('focus', language)} · Saturn, Sun, Mercury, Jupiter, and planets linked by returned houses/Karakas</h4>
      {!evidence.planetaryPositionsAvailable && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950">{t('noPlanetaryPositions', language)}</p>}
      <div className="mt-2 grid gap-2 sm:grid-cols-2">{evidence.planets.map((item) => <article key={item.planet} className="rounded-lg border border-gold-500/20 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">{canNavigate ? <EvidenceLink label={`Open ${item.planet} chart details`} selected={selection?.type === 'planet' && selection.planet === item.planet} onClick={() => onOpenPlanet(item.planet, 'D1')}>{item.planet}</EvidenceLink> : <span className="text-xs font-semibold text-maroon-900">{item.planet}</span>}{item.natal && <span className="text-[10px] text-earth-600">{item.natal.sign} · {item.natal.degreeInSign.toFixed(3)}°</span>}</div>
        <p className="mt-1 text-xs text-earth-700">D1: {item.d1Placement ? `${t('house', language)} ${item.d1Placement.house} · ${item.d1Placement.sign}` : t('notReturned', language)}</p>
        {item.natal?.nakshatra && <p className="mt-1 text-xs text-earth-700">{t('nakshatra', language)}: <EvidenceLink label={`Explore ${item.natal.nakshatra} Nakshatra for ${item.planet}`} selected={selection?.type === 'nakshatra' && selection.nakshatra === item.natal.nakshatra} onClick={() => onOpenNakshatra(item.natal.nakshatra)}>{item.natal.nakshatra} · Pada {item.natal.pada}</EvidenceLink></p>}
        <div className="mt-2 flex flex-wrap gap-1.5">{primaryCharts.map((division) => {
          const placement = item.placements.find((candidate) => candidate.division === division);
          if (!placement) return null;
          return <EvidenceLink key={`${item.planet}-${division}`} label={`Open ${item.planet} in ${division}, house ${placement.house}, ${placement.sign}`} onClick={() => onOpenPlanet(item.planet, division)}>{division} · H{placement.house} · {placement.sign}</EvidenceLink>;
        })}</div>
        {!item.natal && <p className="mt-1 text-[10px] text-earth-600">Nakshatra and degree details: {t('notReturned', language)}</p>}
      </article>)}</div>
    </section>

    <section aria-labelledby="career-evidence-karakas" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="career-evidence-karakas" className="font-semibold text-maroon-900">{t('karakas', language)}</h4>
      <p className="mt-1 text-[10px] leading-relaxed text-earth-600">Seven-graha numeric ranking from returned within-sign longitudes only; Rahu and Ketu are excluded. No dignity or interpretation is added.</p>
      {['Atmakaraka', 'Amatyakaraka'].map((role) => {
        const item = karakasByRole.get(role);
        return <div key={role} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-xs"><span className="font-semibold text-earth-800">{role}</span>{item ? <div className="flex flex-wrap items-center gap-2"><span>{item.sign} · {item.degreeInSign.toFixed(3)}°{item.house == null ? '' : ` · ${t('house', language)} ${item.house}`}</span>{canNavigate ? <EvidenceLink label={`Open ${role} planet ${item.planet}`} selected={selection?.type === 'planet' && selection.planet === item.planet} onClick={() => onOpenPlanet(item.planet, 'D1')}>{item.planet}</EvidenceLink> : <span className="font-semibold text-maroon-900">{item.planet}</span>}</div> : <span className="text-[10px] text-amber-900">{t('unavailable', language)}</span>}</div>;
      })}
      {!evidence.charaKarakas.length && <p className="mt-2 text-[10px] leading-relaxed text-earth-600">{t('missingKarakas', language)}</p>}
    </section>

    <section aria-labelledby="career-evidence-vargas" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="career-evidence-vargas" className="font-semibold text-maroon-900">{t('vargas', language)}</h4>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">{primaryCharts.map((division) => <ChartLink key={division} division={division} available={availableDivisions.has(division)} onOpen={onOpenDivision} language={language} />)}</div>
      {evidence.otherCharts.length > 0 && <div className="mt-3"><h5 className="text-xs font-semibold text-earth-800">{t('extraCharts', language)}</h5><div className="mt-2 flex flex-wrap gap-2">{evidence.otherCharts.map((division) => <EvidenceLink key={division} label={`Open returned ${division} chart in explorer`} onClick={() => onOpenDivision(division)}>{division}</EvidenceLink>)}</div></div>}
    </section>

    <section aria-labelledby="career-evidence-dasha" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="career-evidence-dasha" className="font-semibold text-maroon-900">{t('dasha', language)}</h4>
      <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{t('timingLimit', language)}</p>
      {evidence.dasha ? <>
        {currentPeriods.length > 0 ? <><p className="mt-2 text-xs font-semibold text-earth-800">{t('current', language)}</p><div className="mt-2 grid gap-2 sm:grid-cols-3">{currentPeriods.map(([label, period]) => <PeriodCard key={label} label={label} period={period} onOpenPlanet={onOpenPlanet} canNavigate={canNavigate} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} />)}</div></> : <p className="mt-2 text-xs text-earth-700">No current Vimshottari period was returned.</p>}
        {evidence.dasha.upcomingMahadashas.length > 0 && <><p className="mt-3 text-xs font-semibold text-earth-800">{t('next', language)}</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{evidence.dasha.upcomingMahadashas.map((period) => <PeriodCard key={`${period.lord}-${period.start}`} label="Mahadasha" period={period} onOpenPlanet={onOpenPlanet} canNavigate={canNavigate} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} ageStartYears={period.ageStartYears} ageEndYears={period.ageEndYears} />)}</div></>}
        {evidence.dasha.ageIndexedTimelineAvailable && evidence.charts.length > 0 && <a href="#age-indexed-vimshottari" className="mt-3 inline-block text-xs font-semibold text-maroon-800 underline decoration-dotted underline-offset-2">{t('openTimeline', language)}</a>}
      </> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('notReturned', language)}</p>}
    </section>

    <section aria-labelledby="career-evidence-transit" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="career-evidence-transit" className="font-semibold text-maroon-900">{savedSnapshot ? t('savedTransit', language) : t('currentTransit', language)} · {t('transit', language)}</h4>
      {evidence.currentTransitSnapshot ? <>
        <p className="mt-1 text-[10px] text-earth-600">{t('asOf', language)}: <time dateTime={evidence.currentTransitSnapshot.calculatedAt}>{evidence.currentTransitSnapshot.calculatedAt}</time></p>
        <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{t('transitLimit', language)}</p>
        {evidence.currentTransitSnapshot.positions.length ? <div className="mt-2 flex flex-wrap gap-2">{evidence.currentTransitSnapshot.positions.map((position) => canNavigate ? <EvidenceLink key={position.name} label={`Open ${position.name} natal chart and transit details`} selected={selection?.type === 'planet' && selection.planet === position.name} onClick={() => onOpenPlanet(position.name, 'D1')}>{position.name} · {position.sign} · {position.degreeInSign.toFixed(3)}°</EvidenceLink> : <span key={position.name} className="rounded-md border border-gold-500/20 bg-white px-2.5 py-1.5 text-xs">{position.name} · {position.sign} · {position.degreeInSign.toFixed(3)}°</span>)}</div> : <p className="mt-2 text-xs text-earth-700">{t('notReturned', language)}</p>}
      </> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('notReturned', language)}</p>}
    </section>

    <section aria-labelledby="career-evidence-yogas" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="career-evidence-yogas" className="font-semibold text-maroon-900">{t('yogas', language)}</h4>
      <p className="mt-1 text-xs leading-relaxed text-earth-700">{t('yogaLimit', language)}</p>
    </section>

    <p className="mt-4 border-t border-gold-500/20 pt-3 text-[10px] leading-relaxed text-earth-600">{t('evidenceLimit', language)}</p>
  </section>;
}
