import React from 'react';
import { localizeReportText } from '../../utils/jyotisha-report-preview.js';
import { JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY } from '../../../../shared/jyotisha-disclosures.js';

const copy = Object.freeze({
  title: { en: 'Marriage & relationships · returned chart evidence only', ne: 'विवाह र सम्बन्ध · प्राप्त कुण्डली प्रमाण मात्र' },
  intro: { en: 'A navigation index for the requested houses and chart-linked grahas. It connects returned facts only; it does not interpret relationships or predict events.', ne: 'अनुरोधित भाव र कुण्डलीसँग जोडिएका ग्रहका लागि नेभिगेसन सूची। यसले प्राप्त तथ्य मात्र जोड्छ; सम्बन्धको व्याख्या वा घटना भविष्यवाणी गर्दैन।' },
  houses: { en: 'D1 houses and sign lords', ne: 'D1 भाव र राशि स्वामी' },
  planets: { en: 'Venus, Jupiter, and returned house-linked grahas', ne: 'शुक्र, बृहस्पति र प्राप्त भावसँग जोडिएका ग्रह' },
  charts: { en: 'Requested returned divisional charts', ne: 'अनुरोधित प्राप्त वर्ग कुण्डली' },
  chartLimit: { en: 'D1/D9 layouts are shown only when validated charts were returned. Their placements are numeric chart facts, not a divisional interpretation.', ne: 'प्रमाणित D1/D9 कुण्डली प्राप्त हुँदा मात्र तिनका विन्यास देखाइन्छ। स्थिति संख्यात्मक कुण्डली तथ्य मात्र हुन्, वर्ग कुण्डली व्याख्या होइनन्।' },
  karaka: { en: 'Darakaraka · numeric role only', ne: 'दारकारक · संख्यात्मक भूमिका मात्र' },
  upapada: { en: 'Upapada Lagna', ne: 'उपपद लग्न' },
  upapadaReason: { en: 'This build does not return or calculate Upapada Lagna.', ne: 'यस संस्करणले उपपद लग्न प्राप्त वा गणना गर्दैन।' },
  dasha: { en: 'Returned Vimshottari periods · not relationship timing', ne: 'प्राप्त विम्शोत्तरी अवधि · सम्बन्ध समय होइन' },
  transit: { en: 'Returned transit positions · snapshot only', ne: 'प्राप्त गोचर स्थिति · स्न्यापसट मात्र' },
  yogas: { en: 'Marriage-related Yogas', ne: 'विवाहसम्बन्धी योग' },
  timing: { en: 'Marriage-related timing', ne: 'विवाहसम्बन्धी समय' },
  unavailable: { en: 'Unavailable', ne: 'उपलब्ध छैन' },
  notReturned: { en: 'Not returned under the current server-side feature access.', ne: 'हालको सर्भर सुविधा-पहुँचअनुसार प्राप्त भएन।' },
  missingHouses: { en: 'D1 was not returned, so house evidence and sign lords cannot be shown.', ne: 'D1 प्राप्त नभएकाले भाव प्रमाण र राशि स्वामी देखाउन सकिँदैन।' },
  natalMissing: { en: 'Validated natal planetary details were not returned. Returned D1/D9 chart placements remain available where those charts were validated.', ne: 'प्रमाणित जन्मकालीन ग्रह विवरण प्राप्त भएन। प्रमाणित D1/D9 कुण्डली प्राप्त भएको ठाउँमा तिनका स्थिति उपलब्ध छन्।' },
  noKarakas: { en: 'A complete, validated seven-graha numeric ranking was not returned. No Darakaraka is assigned here.', ne: 'पूर्ण प्रमाणित सात-ग्रह संख्यात्मक क्रम प्राप्त भएन। यहाँ दारकारक निर्धारण गरिएको छैन।' },
  karakaLimit: { en: 'Seven-graha ranking from returned within-sign longitudes; Rahu and Ketu are excluded. This is a numeric role only, not a relationship interpretation.', ne: 'प्राप्त राशिभित्रका देशान्तरबाट सात ग्रहको क्रम; राहु र केतु समावेश छैनन्। यो संख्यात्मक भूमिका मात्र हो, सम्बन्धको व्याख्या होइन।' },
  dashaLimit: { en: 'Periods below are returned timing values only. They do not identify marriage windows or relationship events. Exact boundaries are shown only when independent professional-ephemeris certification is recorded.', ne: 'तलका अवधि प्राप्त समय मान मात्र हुन्। यिनले विवाहको समय वा सम्बन्ध घटना पहिचान गर्दैनन्। स्वतन्त्र व्यावसायिक इफेमेरिस प्रमाणीकरण अभिलेख हुँदा मात्र ठ्याक्कै सीमा देखाइन्छ।' },
  datesWithheld: { en: 'Exact Dasha date boundaries are hidden because this calculation is not independently ephemeris-certified.', ne: 'यो गणना स्वतन्त्र रूपमा इफेमेरिस प्रमाणित नभएकाले दशाका ठ्याक्कै मिति सीमाहरू लुकाइएका छन्।' },
  noCurrentPeriod: { en: 'No current Vimshottari period was returned.', ne: 'हालको विम्शोत्तरी अवधि प्राप्त भएन।' },
  current: { en: 'Current returned periods', ne: 'हालका प्राप्त अवधि' },
  additional: { en: 'Additional returned Mahadasha periods', ne: 'थप प्राप्त महादशा अवधि' },
  transitLimit: { en: 'Positions and timestamp only: no transit-house placement, relationship relevance, event timing, or personal outcome is inferred.', ne: 'स्थिति र समयचिह्न मात्र: गोचर भाव, सम्बन्धसँगको सान्दर्भिकता, घटना समय वा व्यक्तिगत परिणाम अनुमान गरिएको छैन।' },
  yogaLimit: { en: 'Not calculated: classical yoga rules and exceptions have not been independently validated. No yoga is reported as present or absent.', ne: 'गणना गरिएको छैन: शास्त्रीय योगका नियम र अपवाद स्वतन्त्र रूपमा प्रमाणित छैनन्। कुनै योग छ वा छैन भनिएको छैन।' },
  timingLimit: { en: 'Relationship-specific timing is unavailable. The returned Dasha periods above are not marriage predictions or event windows.', ne: 'सम्बन्धविशेष समय उपलब्ध छैन। माथिका प्राप्त दशा अवधि विवाह भविष्यवाणी वा घटना समयसीमा होइनन्।' },
  chartButton: { en: 'Open in explorer', ne: 'एक्सप्लोररमा खोल्नुहोस्' },
  house: { en: 'House', ne: 'भाव' },
  lord: { en: 'Sign lord', ne: 'राशि स्वामी' },
  occupants: { en: 'Returned planets', ne: 'प्राप्त ग्रह' },
  noneReturned: { en: 'None returned in this house.', ne: 'यस भावमा कुनै ग्रह प्राप्त भएन।' },
  degree: { en: 'degree', ne: 'अंश' },
  d1: { en: 'D1 Rashi', ne: 'D1 राशि' },
  d9: { en: 'D9 Navamsha', ne: 'D9 नवांश' },
  darakarakaLine: { en: 'Returned Darakaraka', ne: 'प्राप्त दारकारक' },
  asOf: { en: 'Calculated at', ne: 'गणना समय' },
  savedTransit: { en: 'Saved transit snapshot', ne: 'सुरक्षित गोचर स्न्यापसट' },
  currentTransit: { en: 'Current transit snapshot', ne: 'हालको गोचर स्न्यापसट' },
  evidenceLimit: { en: 'This view uses only chart facts already returned under current server-side access gates. It does not generate AI analysis, classical marriage conclusions, Yogas, Upapada Lagna, remedies, relationship claims, or event predictions.', ne: 'यो दृश्यले हालका सर्भर-पक्षीय पहुँच नियमअन्तर्गत प्राप्त कुण्डली तथ्य मात्र प्रयोग गर्छ। यसले AI विश्लेषण, शास्त्रीय विवाह निष्कर्ष, योग, उपपद लग्न, उपाय, सम्बन्ध दाबी वा घटना भविष्यवाणी बनाउँदैन।' },
});

const t = (key, language) => localizeReportText(copy[key] || '', language);
const chartLabels = { D1: 'd1', D9: 'd9' };
const buttonClass = 'rounded-md border border-gold-500/40 bg-white px-2.5 py-1.5 text-left text-xs font-semibold text-maroon-800 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700';

function EvidenceLink({ children, label, onClick, selected = false }) {
  return <button type="button" aria-label={label} aria-pressed={selected} onClick={onClick} className={`${buttonClass} ${selected ? 'bg-gold-100 font-bold text-maroon-900' : ''}`}>{children}</button>;
}

function ChartLink({ division, available, onOpen, language }) {
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ivory-100 p-3">
    <div><p className="text-xs font-semibold text-maroon-900">{t(chartLabels[division], language)}</p><p className="mt-0.5 text-[10px] text-earth-600">{available ? division : t('notReturned', language)}</p></div>
    {available && <EvidenceLink label={`Open ${division} in interactive chart explorer`} onClick={() => onOpen(division)}>{t('chartButton', language)}</EvidenceLink>}
  </div>;
}

function PeriodCard({ label, period, onOpenPlanet, canNavigate, exactDashaDatesAvailable = false, language }) {
  if (!period) return null;
  return <article className="rounded-lg bg-ivory-100 p-3"><p className="text-[10px] text-earth-600">{label}</p>
    {canNavigate ? <EvidenceLink label={`Open ${period.lord} chart placements from ${label}`} onClick={() => onOpenPlanet(period.lord, 'D1')}>{period.lord}</EvidenceLink> : <span className="text-xs font-semibold text-maroon-900">{period.lord}</span>}
    {exactDashaDatesAvailable ? <p className="mt-1 break-words text-[10px] leading-relaxed text-earth-700">{period.start} – {period.end} UTC</p> : <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{t('datesWithheld', language)}</p>}
  </article>;
}

export default function JyotishaRelationshipEvidence({ evidence, selection, onOpenHouse, onOpenPlanet, onOpenDivision, savedSnapshot = false, exactDashaDatesAvailable = false, language = 'en_ne' }) {
  const availableDivisions = new Set(evidence.charts.map((chart) => chart.division));
  const canNavigate = availableDivisions.has('D1');
  const current = evidence.dasha?.current;
  const currentPeriods = current ? [['Mahadasha', current.mahadasha], ['Antardasha', current.antardasha], ['Pratyantardasha', current.pratyantardasha]] : [];
  const karaka = evidence.darakaraka;

  return <section id="jyotisha-relationship-evidence" className="rounded-xl border border-maroon-800/20 bg-ivory-50/80 p-4 sm:p-5" aria-label={t('title', language)}>
    <div className="mb-4"><h3 className="font-sacred text-xl font-bold text-maroon-900">{t('title', language)}</h3><p className="mt-1 text-xs leading-relaxed text-earth-700">{t('intro', language)}</p></div>

    <section aria-labelledby="relationship-evidence-houses" className="border-t border-gold-500/20 pt-4">
      <h4 id="relationship-evidence-houses" className="font-semibold text-maroon-900">{t('houses', language)} · 2, 5, 7, 8, 11</h4>
      {evidence.houses.length ? <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{evidence.houses.map((house) => <article key={house.house} className="rounded-lg border border-gold-500/20 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><EvidenceLink label={`Open D1 House ${house.house} in explorer`} selected={selection?.type === 'house' && selection.house === house.house && selection.division === 'D1'} onClick={() => onOpenHouse(house.house, 'D1')}>{t('house', language)} {house.house} · {house.sign}</EvidenceLink><span className="text-[10px] text-earth-600">D1</span></div>
        <p className="mt-2 text-xs text-earth-700">{t('lord', language)}: <EvidenceLink label={`Open house ${house.house} sign lord ${house.lord}`} selected={selection?.type === 'planet' && selection.planet === house.lord} onClick={() => onOpenPlanet(house.lord, 'D1')}>{house.lord}</EvidenceLink></p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-[10px] text-earth-600">{t('occupants', language)}:</span>{house.planets.length ? house.planets.map((planet) => <EvidenceLink key={planet} label={`Open ${planet} from D1 House ${house.house}`} selected={selection?.type === 'planet' && selection.planet === planet} onClick={() => onOpenPlanet(planet, 'D1')}>{planet}</EvidenceLink>) : <span className="text-[10px] text-earth-600">{t('noneReturned', language)}</span>}</div>
      </article>)}</div> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('missingHouses', language)} {t('notReturned', language)}</p>}
    </section>

    <section aria-labelledby="relationship-evidence-planets" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="relationship-evidence-planets" className="font-semibold text-maroon-900">{t('planets', language)}</h4>
      {!evidence.planetaryPositionsAvailable && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950">{t('natalMissing', language)}</p>}
      <div className="mt-2 grid gap-2 sm:grid-cols-2">{evidence.planets.map((item) => <article key={item.planet} className="rounded-lg border border-gold-500/20 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">{canNavigate ? <EvidenceLink label={`Open ${item.planet} chart details`} selected={selection?.type === 'planet' && selection.planet === item.planet} onClick={() => onOpenPlanet(item.planet, 'D1')}>{item.planet}</EvidenceLink> : <span className="text-xs font-semibold text-maroon-900">{item.planet}</span>}{item.natal && <span className="text-[10px] text-earth-600">{item.natal.sign} · {item.natal.degreeInSign.toFixed(3)}° · H{item.natal.house ?? '—'}</span>}</div>
        <div className="mt-2 flex flex-wrap gap-1.5">{item.placements.length ? item.placements.map((placement) => <EvidenceLink key={`${item.planet}-${placement.division}`} label={`Open ${item.planet} in ${placement.division}, house ${placement.house}, ${placement.sign}`} onClick={() => onOpenPlanet(item.planet, placement.division)}>{placement.division} · H{placement.house} · {placement.sign}</EvidenceLink>) : <span className="text-[10px] text-earth-600">{t('notReturned', language)}</span>}</div>
      </article>)}</div>
    </section>

    <section aria-labelledby="relationship-evidence-vargas" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="relationship-evidence-vargas" className="font-semibold text-maroon-900">{t('charts', language)}</h4>
      <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{t('chartLimit', language)}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">{['D1', 'D9'].map((division) => <ChartLink key={division} division={division} available={availableDivisions.has(division)} onOpen={onOpenDivision} language={language} />)}</div>
    </section>

    <section aria-labelledby="relationship-evidence-karaka" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="relationship-evidence-karaka" className="font-semibold text-maroon-900">{t('karaka', language)}</h4>
      <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{t('karakaLimit', language)}</p>
      {karaka ? <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-xs"><span className="font-semibold text-earth-800">{t('darakarakaLine', language)}</span><div className="flex flex-wrap items-center gap-2"><span>{karaka.sign} · {karaka.degreeInSign.toFixed(3)}°{karaka.house == null ? '' : ` · ${t('house', language)} ${karaka.house}`}</span>{canNavigate ? <EvidenceLink label={`Open Darakaraka ${karaka.planet}`} selected={selection?.type === 'planet' && selection.planet === karaka.planet} onClick={() => onOpenPlanet(karaka.planet, 'D1')}>{karaka.planet}</EvidenceLink> : <span className="font-semibold text-maroon-900">{karaka.planet}</span>}</div></div> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('noKarakas', language)} {t('notReturned', language)}</p>}
    </section>

    <section aria-labelledby="relationship-evidence-upapada" className="mt-4 border-t border-gold-500/20 pt-4"><h4 id="relationship-evidence-upapada" className="font-semibold text-maroon-900">{t('upapada', language)}</h4><p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('unavailable', language)} — {t('upapadaReason', language)} {t('notReturned', language)}</p></section>

    <section aria-labelledby="relationship-evidence-dasha" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 className="font-semibold text-maroon-900">{t('dasha', language)}</h4><p className="mt-1 text-[10px] leading-relaxed text-earth-600">{t('dashaLimit', language)}</p>
      {evidence.dasha ? <>
        <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{localizeReportText(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY, language)}</p>
        {currentPeriods.length ? <><p className="mt-2 text-xs font-semibold text-earth-800">{t('current', language)}</p><div className="mt-2 grid gap-2 sm:grid-cols-3">{currentPeriods.map(([label, period]) => <PeriodCard key={label} label={label} period={period} onOpenPlanet={onOpenPlanet} canNavigate={canNavigate} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} />)}</div></> : <p className="mt-2 text-xs text-earth-700">{t('noCurrentPeriod', language)}</p>}
        {evidence.dasha.upcomingMahadashas.length > 0 && <><p className="mt-3 text-xs font-semibold text-earth-800">{t('additional', language)}</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{evidence.dasha.upcomingMahadashas.map((period) => <PeriodCard key={`${period.lord}-${period.start}`} label="Mahadasha" period={period} onOpenPlanet={onOpenPlanet} canNavigate={canNavigate} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} />)}</div></>}
      </> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('notReturned', language)}</p>}
    </section>

    <section aria-labelledby="relationship-evidence-transit" className="mt-4 border-t border-gold-500/20 pt-4">
      <h4 id="relationship-evidence-transit" className="font-semibold text-maroon-900">{savedSnapshot ? t('savedTransit', language) : t('currentTransit', language)} · {t('transit', language)}</h4>
      {evidence.currentTransitSnapshot ? <><p className="mt-1 text-[10px] text-earth-600">{t('asOf', language)}: <time dateTime={evidence.currentTransitSnapshot.calculatedAt}>{evidence.currentTransitSnapshot.calculatedAt}</time></p><p className="mt-1 text-[10px] leading-relaxed text-earth-600">{t('transitLimit', language)}</p>
        {evidence.currentTransitSnapshot.positions.length ? <div className="mt-2 flex flex-wrap gap-2">{evidence.currentTransitSnapshot.positions.map((position) => canNavigate ? <EvidenceLink key={position.name} label={`Open ${position.name} natal chart and transit details`} selected={selection?.type === 'planet' && selection.planet === position.name} onClick={() => onOpenPlanet(position.name, 'D1')}>{position.name} · {position.sign} · {position.degreeInSign.toFixed(3)}°</EvidenceLink> : <span key={position.name} className="rounded-md border border-gold-500/20 bg-white px-2.5 py-1.5 text-xs">{position.name} · {position.sign} · {position.degreeInSign.toFixed(3)}°</span>)}</div> : <p className="mt-2 text-xs text-earth-700">{t('notReturned', language)}</p>}
      </> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{t('notReturned', language)}</p>}
    </section>

    <section aria-labelledby="relationship-evidence-yogas" className="mt-4 border-t border-gold-500/20 pt-4"><h4 id="relationship-evidence-yogas" className="font-semibold text-maroon-900">{t('yogas', language)}</h4><p className="mt-1 text-xs leading-relaxed text-earth-700">{t('yogaLimit', language)}</p></section>
    <section aria-labelledby="relationship-evidence-timing" className="mt-4 border-t border-gold-500/20 pt-4"><h4 id="relationship-evidence-timing" className="font-semibold text-maroon-900">{t('timing', language)}</h4><p className="mt-1 text-xs leading-relaxed text-earth-700">{t('timingLimit', language)}</p></section>
    <p className="mt-4 border-t border-gold-500/20 pt-3 text-[10px] leading-relaxed text-earth-600">{t('evidenceLimit', language)}</p>
  </section>;
}
