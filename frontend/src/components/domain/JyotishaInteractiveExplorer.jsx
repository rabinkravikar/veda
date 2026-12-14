import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNorthIndianChartCells, getSouthIndianChartCells } from '../../utils/kundali-chart-layout.js';
import { contentService } from '../../services/contentService.js';
import { getJyotishaKnowledgeLinkQueries } from '../../utils/jyotisha-knowledge-links.js';
import JyotishaCareerEvidence from './JyotishaCareerEvidence.jsx';
import JyotishaRelationshipEvidence from './JyotishaRelationshipEvidence.jsx';
import JyotishaTopicOutlooks from './JyotishaTopicOutlooks.jsx';
import { buildJyotishaCareerEvidence } from '../../utils/jyotisha-career-evidence.js';
import { buildJyotishaRelationshipEvidence } from '../../utils/jyotisha-relationship-evidence.js';
import { buildJyotishaTopicOutlooks } from '../../utils/jyotisha-topic-evidence.js';
import JyotishaClassicalQueryReference from './JyotishaClassicalQueryReference.jsx';
import { buildJyotishaQueryReference } from '../../utils/jyotisha-query-narratives.js';
import { buildValidatedCurrentTransitSnapshot } from '../../utils/jyotisha-transit-snapshot.js';
import { validateParashariCharaDashaSignOrder } from '../../../../shared/jyotisha-chara-dasha.js';
import { JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY } from '../../../../shared/jyotisha-disclosures.js';
import {
  getLinkedHouseData,
  getLinkedPlanetData,
  getLinkedSignData,
  getAgeIndexedDashaTimeline,
  getExplorerSelectorData,
  getReturnedChartSelection,
  getReturnedPlanetDivision,
  getReturnedPlanetChartCell,
  getReturnedNatalPlanetCell,
  getReturnedSignSelection,
  getReturnedHouseSelection,
  getTransitHouseProjection,
  getTransitNatalSameSignComparison,
  getNakshatraData,
} from '../../utils/jyotisha-explorer-data.js';
import { hasProfessionalEphemerisCertification } from '../../utils/jyotisha-certification.js';

const PLANET_ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'];
const displayValue = (value) => value === undefined || value === null || value === '' ? 'Not returned' : String(value);
const degrees = (value, digits = 5) => Number.isFinite(value) ? `${Number(value.toFixed(digits))}°` : 'Not returned';
const CHARA_DASHA_SIGNS = Object.freeze([
  ['Aries', 'मेष'], ['Taurus', 'वृषभ'], ['Gemini', 'मिथुन'], ['Cancer', 'कर्कट'],
  ['Leo', 'सिंह'], ['Virgo', 'कन्या'], ['Libra', 'तुला'], ['Scorpio', 'वृश्चिक'],
  ['Sagittarius', 'धनु'], ['Capricorn', 'मकर'], ['Aquarius', 'कुम्भ'], ['Pisces', 'मीन'],
]);
const CHARA_DASHA_COPY = Object.freeze({
  title: { en: 'BPHS Chara Dasha · 12-sign order only', ne: 'BPHS चर दशा · १२-राशि क्रम मात्र' },
  direction: { en: '9th-house sign', ne: '९औँ भावको राशि' },
  padaGroup: { en: 'pada group', ne: 'पाद समूह' },
  odd: { en: 'odd', ne: 'बिजोड' },
  even: { en: 'even', ne: 'जोड' },
  forward: { en: 'forward', ne: 'अगाडि' },
  reverse: { en: 'reverse', ne: 'उल्टो' },
  disclosure: { en: 'BPHS Chapter 46 verses 155–156 and 167. Direction follows the odd/even three-sign pada group of the 9th-house sign. Period years, dates, period results, and predictions are not calculated.', ne: 'BPHS अध्याय ४६ श्लोक १५५–१५६ र १६७। दिशा ९औँ भावको राशिको बिजोड/जोड तीन-राशि पाद समूहअनुसार हुन्छ। अवधि-वर्ष, मिति, अवधिफल वा भविष्यवाणी गणना गरिँदैन।' },
});

function SelectableLabel({ children, label, onClick, selected = false }) {
  return <button type="button" aria-label={label} aria-pressed={selected} onClick={onClick} className={`min-h-[44px] rounded-md px-2 py-2 text-left underline decoration-dotted underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700 ${selected ? 'bg-gold-100 font-bold text-maroon-900' : 'text-earth-800'}`}>{children}</button>;
}

function ReturnedPlanetChartLink({ featureData, planet, onOpenPlanet, selected = false, children }) {
  const targetDivision = getReturnedPlanetDivision(featureData, planet?.name);
  if (!targetDivision) return <span className="rounded-md bg-ivory-100 px-2 py-2 text-xs text-earth-600" aria-label={`${planet?.name || 'Planet'}: no returned chart placement`}>{children}<span className="ml-1">· No returned chart placement</span></span>;
  return <SelectableLabel label={`Open ${planet.name} in ${targetDivision} chart`} selected={selected} onClick={() => onOpenPlanet(planet.name, targetDivision)}>{children}</SelectableLabel>;
}

function ExplorerSelectorButton({ children, label, selected = false, onClick }) {
  return <button type="button" aria-label={label} aria-pressed={selected} onClick={onClick} className={`flex min-h-[44px] items-center rounded-lg border px-3 py-2 text-left text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700 ${selected ? 'border-maroon-800 bg-gold-100 text-maroon-900' : 'border-gold-500/35 bg-white text-earth-800 hover:bg-gold-100'}`}>{children}</button>;
}

function CharaDashaSignOrder({ featureData, language }) {
  const facts = validateParashariCharaDashaSignOrder(
    featureData?.charaDashaSequence,
    featureData?.birthSummary?.lagna?.signIndex ?? null,
  );
  if (!featureData?.vimshottariDasha || !facts) return null;
  const localize = ([en, ne]) => language === 'ne' ? ne : language === 'en' ? en : `${en} / ${ne}`;
  const ninthHouseSign = localize(CHARA_DASHA_SIGNS[facts.ninthHouseSignIndex]);
  const padaParity = localizedCopy(facts.ninthHousePadaNumber % 2 === 1 ? CHARA_DASHA_COPY.odd : CHARA_DASHA_COPY.even, language);
  const direction = localizedCopy(facts.direction === 'forward' ? CHARA_DASHA_COPY.forward : CHARA_DASHA_COPY.reverse, language);
  return <section className="rounded-xl border border-gold-500/25 bg-white/70 p-4" aria-label={localizedCopy(CHARA_DASHA_COPY.title, language)}>
    <h3 className="font-semibold text-maroon-900">{localizedCopy(CHARA_DASHA_COPY.title, language)}</h3>
    <p className="mt-1 text-xs text-earth-700">{localizedCopy(CHARA_DASHA_COPY.direction, language)}: {ninthHouseSign} · {localizedCopy(CHARA_DASHA_COPY.padaGroup, language)} {facts.ninthHousePadaNumber} ({padaParity}) · {direction}</p>
    <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">{facts.signIndexes.map((signIndex, index) => <li key={`${index}-${signIndex}`} className="rounded-md bg-ivory-100 px-3 py-2 text-xs text-earth-800">{index + 1}. {localize(CHARA_DASHA_SIGNS[signIndex])}</li>)}</ol>
    <p className="mt-3 border-t border-gold-500/20 pt-3 text-[10px] leading-relaxed text-earth-600">{localizedCopy(CHARA_DASHA_COPY.disclosure, language)}</p>
  </section>;
}

function InteractiveChart({ chart, layout, selection, onSelect }) {
  if (!chart) return <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-950">This chart layout was not returned by the server.</p>;

  if (layout === 'south_indian') {
    const cells = getSouthIndianChartCells(chart);
    return <div role="group" aria-label={`${chart.division} South Indian interactive chart`} className="mx-auto grid aspect-square w-full max-w-[36rem] grid-cols-4 grid-rows-4 overflow-hidden rounded-xl border-2 border-maroon-800 bg-ivory-50">
      {cells.map((cell) => <div key={cell.rashiNumber} style={{ gridRow: cell.row, gridColumn: cell.column }} className="flex min-h-0 flex-col justify-between overflow-hidden border border-maroon-800/50 p-1 text-[9px] leading-tight sm:p-2 sm:text-xs">
        <SelectableLabel label={`House ${cell.house ?? 'not returned'} in ${cell.division}`} selected={selection?.type === 'house' && selection.house === cell.house && selection.division === chart.division} onClick={() => cell.house && onSelect({ type: 'house', house: cell.house, division: chart.division })}>{cell.house ? `House ${cell.house}${cell.isLagna ? ' · Lagna' : ''}` : 'House not returned'}</SelectableLabel>
        <SelectableLabel label={`Sign ${cell.sign || 'not returned'} in ${cell.division}`} selected={selection?.type === 'sign' && selection.sign === cell.sign && selection.division === chart.division} onClick={() => cell.sign && onSelect({ type: 'sign', sign: cell.sign, division: chart.division })}>{cell.sign || 'Sign not returned'}</SelectableLabel>
        <div className="flex flex-wrap gap-0.5">{cell.planets.map((planet) => <SelectableLabel key={planet} label={`${planet} in house ${cell.house}, ${cell.sign}, ${chart.division}`} selected={selection?.type === 'planet' && selection.planet === planet} onClick={() => onSelect({ type: 'planet', planet, division: chart.division, house: cell.house })}>{planet}</SelectableLabel>)}</div>
      </div>)}
      <div aria-hidden="true" style={{ gridRow: '2 / 4', gridColumn: '2 / 4' }} className="pointer-events-none flex flex-col items-center justify-center bg-gold-100/50 p-2 text-center text-[10px] font-semibold text-earth-700 sm:text-xs"><span>South Indian</span><span>{chart.division} · Whole-sign</span></div>
    </div>;
  }

  const cells = getNorthIndianChartCells(chart);
  const activate = (event, action) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  };
  return <svg role="group" aria-label={`${chart.division} North Indian interactive diamond chart`} viewBox="0 0 400 400" className="mx-auto block aspect-square w-full max-w-[36rem] rounded-xl" xmlns="http://www.w3.org/2000/svg">
    <title>{chart.division} North Indian interactive diamond chart · select a house, sign or planet</title>
    {cells.map((cell) => <polygon key={`cell-${cell.house}`} points={cell.points} fill="#fffdf7" stroke="#6f2c27" strokeWidth="1.6" />)}
    {cells.map((cell) => <g key={`labels-${cell.house}`}>
      <text x={cell.center.x} y={cell.center.y - 17} textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="10" fontWeight="700" fill="#54221e" role="button" tabIndex="0" aria-label={`House ${cell.house} in ${chart.division}${cell.isLagna ? ', Lagna' : ''}`} aria-pressed={selection?.type === 'house' && selection.house === cell.house && selection.division === chart.division} onClick={() => onSelect({ type: 'house', house: cell.house, division: chart.division })} onKeyDown={(event) => activate(event, () => onSelect({ type: 'house', house: cell.house, division: chart.division }))} style={{ cursor: 'pointer' }}>H{cell.house}{cell.isLagna ? ' · Lagna' : ''}</text>
      <text x={cell.center.x} y={cell.center.y - 2} textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="11" fill="#54221e" role="button" tabIndex="0" aria-label={`Sign ${cell.sign || 'not returned'} in house ${cell.house}, ${chart.division}`} aria-pressed={selection?.type === 'sign' && selection.sign === cell.sign && selection.division === chart.division} onClick={() => cell.sign && onSelect({ type: 'sign', sign: cell.sign, division: chart.division })} onKeyDown={(event) => activate(event, () => cell.sign && onSelect({ type: 'sign', sign: cell.sign, division: chart.division }))} style={{ cursor: cell.sign ? 'pointer' : 'default' }}>{cell.sign || 'Not returned'}</text>
      {cell.planets.map((planet, index) => <text key={`${cell.house}-${planet}`} x={cell.center.x} y={cell.center.y + 14 + index * 12} textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="9" fontWeight={selection?.type === 'planet' && selection.planet === planet ? '800' : '600'} fill={selection?.type === 'planet' && selection.planet === planet ? '#9a4b00' : '#54221e'} role="button" tabIndex="0" aria-label={`${planet} in house ${cell.house}, ${cell.sign || 'sign not returned'}, ${chart.division}`} aria-pressed={selection?.type === 'planet' && selection.planet === planet} onClick={() => onSelect({ type: 'planet', planet, division: chart.division, house: cell.house })} onKeyDown={(event) => activate(event, () => onSelect({ type: 'planet', planet, division: chart.division, house: cell.house }))} style={{ cursor: 'pointer' }}>{planet}</text>)}
    </g>)}
  </svg>;
}

function PlanetDetails({ featureData, selection, onSelect, onOpenPlanet, onOpenSign, onOpenHouse, savedSnapshot, exactDashaDatesAvailable = false, language = 'en_ne' }) {
  const details = getLinkedPlanetData(featureData, selection.planet);
  if (!details) return <p className="text-xs text-earth-700">Select a planet from the returned chart to inspect its connected values.</p>;
  const natal = details.natal;
  const transitTimestamp = details.transit ? featureData?.currentTransits?.calculatedAt : null;
  return <div className="space-y-4">
    <div><h4 className="text-sm font-bold text-maroon-900">Natal / D1 values · {details.planetName}</h4>
      {natal ? <dl className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[10px] text-earth-600">Sidereal longitude</dt><dd className="mt-1 text-xs font-semibold">{degrees(natal.longitude)}</dd></div>
        <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[10px] text-earth-600">Rashi · degree · whole-sign house</dt><dd className="mt-1 text-xs font-semibold">{displayValue(natal.sign)} · {degrees(natal.degreeInSign, 3)} · {displayValue(natal.house)}</dd></div>
        <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[10px] text-earth-600">Natal Nakshatra · Pada</dt><dd className="mt-1 text-xs font-semibold"><SelectableLabel label={`Explore Nakshatra ${displayValue(natal.nakshatra)}`} onClick={() => natal.nakshatra && onSelect({ type: 'nakshatra', nakshatra: natal.nakshatra })}>{displayValue(natal.nakshatra)} · {displayValue(natal.pada)}</SelectableLabel></dd></div>
        <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[10px] text-earth-600">Rashi lord · Nakshatra lord</dt><dd className="mt-1 text-xs font-semibold">{displayValue(natal.signLord)} · {displayValue(natal.nakshatraLord)}</dd></div>
        <div className="rounded-lg bg-ivory-100 p-3"><dt className="text-[10px] text-earth-600">Motion · mean daily motion</dt><dd className="mt-1 text-xs font-semibold">{displayValue(natal.motionDirection)} · {Number.isFinite(natal.dailyMotionDegPerDay) ? `${natal.dailyMotionDegPerDay}°/day` : 'Not returned'}</dd></div>
      </dl> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">Natal planetary details were not returned under the current server-side feature access.</p>}
    </div>

    <div><h4 className="text-sm font-bold text-maroon-900">Same planet across returned divisional charts</h4>
      {details.chartPlacements.length ? <div className="mt-2 overflow-x-auto rounded-lg border border-gold-500/20"><table className="w-full min-w-[38rem] text-left text-xs"><thead className="bg-ivory-100"><tr><th className="p-2">Chart</th><th className="p-2">Returned sign</th><th className="p-2">Varga degree</th><th className="p-2">House</th><th className="p-2">Segment</th></tr></thead><tbody className="divide-y divide-gold-500/15">{details.chartPlacements.map(({ division, placement, house }) => {
        const returnedCell = getReturnedPlanetChartCell(featureData, details.planetName, division);
        const returnedSign = placement?.sign || house?.sign;
        return <tr key={division}>
          <td className="p-2 font-semibold"><SelectableLabel label={`Open ${details.planetName} in ${division} chart`} selected={selection?.type === 'planet' && selection.division === division} onClick={() => onOpenPlanet(details.planetName, division)}>{division}</SelectableLabel></td>
          <td className="p-2">{returnedCell ? <SelectableLabel label={`Open ${details.planetName} Rashi ${returnedCell.sign} in ${division} chart`} selected={selection?.type === 'sign' && selection.sign === returnedCell.sign && selection.division === division} onClick={() => onOpenSign(returnedCell.sign, division)}>{displayValue(returnedSign)}</SelectableLabel> : displayValue(returnedSign)}</td>
          <td className="p-2">{degrees(placement?.degreeInVarga, 6)}</td>
          <td className="p-2">{returnedCell ? <SelectableLabel label={`Open House ${returnedCell.house} containing ${details.planetName} in ${division} chart`} selected={selection?.type === 'house' && selection.house === returnedCell.house && selection.division === division} onClick={() => onOpenHouse(returnedCell.house, division)}>{displayValue(house?.house)}</SelectableLabel> : displayValue(house?.house)}</td>
          <td className="p-2">{placement?.vargaSegment ? `#${displayValue(placement.vargaSegment.number)} · ${displayValue(placement.vargaSegment.startDegree)}–${displayValue(placement.vargaSegment.endDegree)}°` : 'Not returned'}</td>
        </tr>;
      })}</tbody></table></div> : <p className="mt-2 text-xs text-earth-700">No divisional placements for this planet were returned.</p>}
    </div>

    <div><h4 className="text-sm font-bold text-maroon-900">{savedSnapshot ? 'Saved transit snapshot' : 'Current transit'} · same planet</h4>
      {details.transit ? <div className="mt-2 rounded-lg bg-ivory-100 p-3 text-xs">
        <p><strong>{details.planetName}:</strong> {degrees(details.transit.longitude)} · {displayValue(details.transit.sign)} · {degrees(details.transit.degreeInSign, 3)} · {displayValue(details.transit.motionDirection)} · {formatTransitDailyMotion(details.transit.dailyMotionDegPerDay, language)}</p>
        <p className="mt-1 text-[10px] text-earth-600">{savedSnapshot ? 'Saved calculation time' : 'Server snapshot time'}: {displayValue(transitTimestamp)}. {savedSnapshot ? 'This is the saved chart’s transit snapshot and may not reflect current positions.' : 'This is a current sky position only.'}</p>
        {details.transitHouse ? <div className="mt-2 rounded-md bg-white p-2">
          <p><strong>{localizedCopy(TRANSIT_HOUSE_COPY.fromLagna, language)}:</strong> {details.transitHouse.fromLagna} · <strong>{localizedCopy(TRANSIT_HOUSE_COPY.fromMoon, language)}:</strong> {details.transitHouse.fromMoon}</p>
          <p className="mt-1 text-[10px] text-earth-600">{localizedCopy(TRANSIT_HOUSE_COPY.disclosure, language)} {localizedCopy(TRANSIT_HOUSE_COPY.references, language)}: Lagna {details.transitHouseReferenceSigns.lagna} · Moon {details.transitHouseReferenceSigns.moon}.</p>
        </div> : <p className="mt-2 rounded-lg bg-amber-50 p-2 text-[10px] text-amber-950">{localizedCopy(TRANSIT_HOUSE_COPY.unavailable, language)}</p>}
      </div> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">A validated current transit position for this planet is unavailable because the snapshot is missing or failed validation.</p>}
    </div>

    {featureData?.vimshottariDasha && <div>
      <h4 className="text-sm font-bold text-maroon-900">{dashaText('currentSnapshotTitle', language)}{details.currentDashaRoles.length ? ` · ${details.planetName}` : ''}</h4>
      {details.currentDashaSnapshotStatus === 'valid' && <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{dashaText('currentSnapshotAsOf', language)}: {displayValue(details.currentDashaAsOf)}. {dashaText('currentSnapshotDisclosure', language)}</p>}
      {details.currentDashaSnapshotStatus === 'stale' && <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{dashaText('currentSnapshotStale', language)}</p>}
      {details.currentDashaSnapshotStatus === 'unverifiable' && <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{dashaText('currentSnapshotUnverifiable', language)}</p>}
      {details.currentDashaSnapshotStatus === 'unavailable' && <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{dashaText('currentSnapshotUnavailable', language)}</p>}
      {details.currentDashaRoles.length > 0 && <>
        <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{dashaText('accuracyUnverified', language)}</p>
        {!exactDashaDatesAvailable && <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{dashaText('datesWithheld', language)}</p>}
        <div className="mt-2 flex flex-wrap gap-2">{details.currentDashaRoles.map(({ level, period }) => <span key={level} className="rounded-lg bg-ivory-100 px-3 py-2 text-xs"><strong>{level}:</strong> {period.lord}{exactDashaDatesAvailable ? ` · ${displayValue(period.start)} – ${displayValue(period.end)}` : ''}</span>)}</div>
      </>}
    </div>}

    {details.planetsInSameNakshatra.length > 0 && <div><h4 className="text-sm font-bold text-maroon-900">Planets returned in {natal?.nakshatra || 'the same Nakshatra'}</h4><div className="mt-2 flex flex-wrap gap-2">{details.planetsInSameNakshatra.map((planet) => <ReturnedPlanetChartLink key={planet.name} featureData={featureData} planet={planet} onOpenPlanet={onOpenPlanet} selected={planet.name === details.planetName}>{planet.name} · Pada {displayValue(planet.pada)}</ReturnedPlanetChartLink>)}</div><p className="mt-1 text-[10px] text-earth-600">This lists equal Nakshatra labels returned by the server; it does not infer a relationship or interpretation.</p></div>}
  </div>;
}

function LinkedHouseDetails({ featureData, selection, onOpenPlanet, onOpenSign }) {
  const rows = getLinkedHouseData(featureData, selection.house);
  return <div className="space-y-3"><p className="text-xs text-earth-700">House {selection.house} selected in {selection.division}. Matching house indices are looked up only in charts returned by the server.</p>
    {rows.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({ division, house }) => <article key={division} className="rounded-lg bg-ivory-100 p-3"><h4 className="text-xs font-bold text-maroon-900">{division} · House {house.house}{house.isLagna ? ' · Lagna' : ''}</h4><p className="mt-1 text-xs text-earth-700">Sign: <SelectableLabel label={`Explore sign ${house.sign} in ${division}`} selected={selection.type === 'sign' && selection.sign === house.sign && selection.division === division} onClick={() => onOpenSign(house.sign, division)}>{displayValue(house.sign)}</SelectableLabel></p><div className="mt-2 flex flex-wrap gap-1">{(house.planets || []).length ? house.planets.map((planet) => <SelectableLabel key={planet} label={`Explore ${planet} in ${division}`} onClick={() => onOpenPlanet(planet, division)}>{planet}</SelectableLabel>) : <span className="text-[10px] text-earth-600">No planet names returned</span>}</div></article>)}</div> : <p className="text-xs text-earth-700">No matching house data was returned.</p>}
  </div>;
}

function LinkedSignDetails({ featureData, selection, onOpenPlanet, onOpenHouse }) {
  const rows = getLinkedSignData(featureData, selection.sign);
  return <div className="space-y-3"><p className="text-xs text-earth-700">Sign {selection.sign} selected in {selection.division}. The explorer shows where that exact returned sign occurs in each returned chart.</p>
    {rows.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({ division, house }) => <article key={division} className="rounded-lg bg-ivory-100 p-3"><h4 className="text-xs font-bold text-maroon-900"><SelectableLabel label={`Open House ${house.house} with sign ${selection.sign} in ${division} chart`} onClick={() => onOpenHouse(house.house, division)}>{division} · House {house.house}{house.isLagna ? ' · Lagna' : ''}</SelectableLabel></h4><div className="mt-2 flex flex-wrap gap-1">{(house.planets || []).length ? house.planets.map((planet) => <SelectableLabel key={planet} label={`Explore ${planet} in ${division}`} onClick={() => onOpenPlanet(planet, division)}>{planet}</SelectableLabel>) : <span className="text-[10px] text-earth-600">No planet names returned</span>}</div></article>)}</div> : <p className="text-xs text-earth-700">This sign was not returned in the available charts.</p>}
  </div>;
}

function NakshatraDetails({ featureData, selection, onOpenPlanet }) {
  const details = getNakshatraData(featureData, selection.nakshatra);
  return <div className="space-y-3"><p className="text-xs text-earth-700">Nakshatra: <strong>{details.nakshatra}</strong>{details.markers.length ? ` · also returned for ${details.markers.join(' and ')}` : ''}</p>
    {details.planets.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{details.planets.map((planet) => <article key={planet.name} className="rounded-lg bg-ivory-100 p-3"><ReturnedPlanetChartLink featureData={featureData} planet={planet} onOpenPlanet={onOpenPlanet}>{planet.name}</ReturnedPlanetChartLink><p className="mt-1 text-xs text-earth-700">{displayValue(planet.sign)} · {degrees(planet.degreeInSign, 3)} · Pada {displayValue(planet.pada)}</p></article>)}</div> : <p className="text-xs text-earth-700">No planets in this Nakshatra were returned under the current access settings.</p>}
  </div>;
}

const KNOWLEDGE_LINK_COPY = Object.freeze({
  title: { en: 'Reviewed Jyotisha topics', ne: 'समीक्षा गरिएका ज्योतिष विषयहरू' },
  description: { en: 'Exact matches from published Astrology Knowledge entries available to this account.', ne: 'यस खातामा उपलब्ध प्रकाशित ज्योतिष ज्ञान सामग्रीका ठ्याक्कै मिल्ने विषयहरू।' },
  loading: { en: 'Checking matching reviewed topics…', ne: 'मिल्ने समीक्षा गरिएका विषयहरू खोजिँदैछ…' },
  empty: { en: 'No matching reviewed topic is published yet.', ne: 'मिल्ने समीक्षा गरिएको विषय अझै प्रकाशित छैन।' },
  unavailable: { en: 'Reviewed topics could not be loaded. Chart details remain available above.', ne: 'समीक्षा गरिएका विषयहरू लोड भएनन्। कुण्डलीका विवरण माथि उपलब्ध छन्।' },
  partial: { en: 'Some matching topics could not be loaded.', ne: 'केही मिल्ने विषयहरू लोड भएनन्।' },
  open: { en: 'Open reviewed topic', ne: 'समीक्षा गरिएको विषय खोल्नुहोस्' },
});

const localizedCopy = (value, language) => language === 'ne' ? value.ne : language === 'en_ne' ? `${value.en} / ${value.ne}` : value.en;
const localizedArticleText = (value, language) => typeof value === 'string' ? value : language === 'ne' ? value?.ne || value?.en || '' : value?.en || value?.ne || '';

const TRANSIT_HOUSE_COPY = Object.freeze({
  fromLagna: { en: 'Whole-sign house from Lagna', ne: 'लग्नबाट समराशि भाव' },
  fromMoon: { en: 'Whole-sign house from Moon', ne: 'चन्द्रबाट समराशि भाव' },
  disclosure: {
    en: 'House numbers are sign counts from validated D1 Lagna/Moon signs to the validated transit sign. Numeric placements only; no aspects, timing windows, or outcomes are inferred.',
    ne: 'भाव संख्या मान्य D1 लग्न/चन्द्र राशिदेखि मान्य गोचर राशिसम्मको राशि गणना मात्र हो। संख्यात्मक स्थिति मात्र; दृष्टि, समय-अवधि वा परिणाम अनुमान गरिएको छैन।',
  },
  references: { en: 'Validated D1 reference signs', ne: 'मान्य D1 सन्दर्भ राशि' },
  unavailable: {
    en: 'Whole-sign house numbers are unavailable because a validated D1 chart with Lagna and Moon and a complete validated transit snapshot are not both available.',
    ne: 'लग्न र चन्द्र भएको मान्य D1 कुण्डली तथा पूर्ण मान्य गोचर स्न्यापसट दुवै उपलब्ध नभएकाले समराशि भाव संख्या उपलब्ध छैन।',
  },
  notReturned: { en: 'Not returned', ne: 'प्राप्त भएन' },
});

const TRANSIT_NATAL_COPY = Object.freeze({
  title: { en: 'Natal D1 and transit same-sign comparison', ne: 'जन्म D1 र गोचरको एउटै राशि तुलना' },
  sameSignLabel: { en: 'Natal D1 planets sharing this transit sign', ne: 'यस गोचर राशिमा रहेका D1 जन्म ग्रहहरू' },
  none: { en: 'No natal D1 planet shares this sign.', ne: 'यस राशिमा कुनै D1 जन्म ग्रह छैन।' },
  unavailable: { en: 'Needs a validated D1 chart and a complete validated transit snapshot.', ne: 'मान्य D1 कुण्डली र पूर्ण मान्य गोचर स्न्यापसट आवश्यक छ।' },
  disclosure: {
    en: 'Same-sign comparison only; it does not claim a degree-based conjunction, aspect, timing window, or outcome.',
    ne: 'राशि-समानताको तुलना मात्र; यसले अंश-आधारित युति, दृष्टि, समय-अवधि वा परिणाम दाबी गर्दैन।',
  },
});

const TRANSIT_MOTION_COPY = Object.freeze({
  heading: { en: 'Motion · direction + 24-hour mean (°/day)', ne: 'गति · दिशा र २४-घण्टे औसत (°/दिन)' },
  unit: { en: '°/day', ne: '°/दिन' },
  notReturned: { en: 'Not returned', ne: 'प्राप्त भएन' },
  disclosure: {
    en: 'Daily motion is a centered 24-hour difference of locally calculated sidereal longitudes. Rahu/Ketu use mean-node motion; estimates can blur near stations and are not ephemeris-certified. No station or event dates are inferred.',
    ne: 'दैनिक गति स्थानीय निरयन देशान्तरको केन्द्रित २४-घण्टे अन्तर हो। राहु/केतुमा औसत नोड गति प्रयोग हुन्छ; ग्रह स्थिर हुने समयनजिक अनुमान अस्पष्ट हुन सक्छ र प्रमाणित इफेमेरिस होइन। स्थिर हुने वा घटनाका मिति निकालिँदैनन्।',
  },
});
const formatTransitDailyMotion = (value, language) => Number.isFinite(value)
  ? `${Number(value.toFixed(8))}${localizedCopy(TRANSIT_MOTION_COPY.unit, language)}`
  : localizedCopy(TRANSIT_MOTION_COPY.notReturned, language);

function JyotishaKnowledgeLinks({ selection, featureData, currentChart, division, language }) {
  const queries = useMemo(() => getJyotishaKnowledgeLinkQueries({ selection, featureData, currentChart, division }), [selection, featureData, currentChart, division]);
  const queryKey = JSON.stringify(queries);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [partialFailure, setPartialFailure] = useState(false);

  useEffect(() => {
    let active = true;
    setArticles([]);
    setPartialFailure(false);
    setUnavailable(false);
    if (!queries.length) {
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    Promise.allSettled(queries.map((query) => contentService.getArticles(query)))
      .then((results) => {
        if (!active) return;
        const successful = results.filter((result) => result.status === 'fulfilled');
        const failed = successful.length !== results.length;
        const matchingArticles = successful.flatMap((result) => result.value?.data || []);
        const unique = new Map();
        for (const article of matchingArticles) {
          if (!article?.slug || article.moduleType !== 'astrology_knowledge') continue;
          if (article.reviewedBy !== true) continue;
          if (article.status && article.status !== 'published') continue;
          const details = article.jyotishaDetails || {};
          const matchesExactQuery = queries.some((query) => article.jyotishaType === query.jyotishaType
            && (!query.jyotishaSubjectName || String(details.subjectName || '').trim().toLocaleLowerCase() === query.jyotishaSubjectName.toLocaleLowerCase())
            && (query.jyotishaHouseNumber === undefined || Number(details.houseNumber) === query.jyotishaHouseNumber)
            && (query.jyotishaPadaNumber === undefined || Number(details.padaNumber) === query.jyotishaPadaNumber)
            && (query.jyotishaVargaNumber === undefined || Number(details.vargaNumber) === query.jyotishaVargaNumber));
          if (!matchesExactQuery) continue;
          unique.set(article.slug, article);
        }
        setArticles([...unique.values()]);
        setPartialFailure(failed && successful.length > 0);
        setUnavailable(failed && successful.length === 0);
      })
      .catch(() => { if (active) setUnavailable(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [queryKey]);

  const copy = (key) => localizedCopy(KNOWLEDGE_LINK_COPY[key], language);
  return <section aria-label="Reviewed Jyotisha knowledge links" className="mt-4 rounded-lg border border-gold-500/25 bg-ivory-50 p-3">
    <h4 className="text-sm font-bold text-maroon-900">{copy('title')}</h4>
    <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{copy('description')}</p>
    {loading ? <p role="status" className="mt-2 text-xs text-earth-700">{copy('loading')}</p>
      : unavailable ? <p role="status" className="mt-2 rounded-md bg-amber-50 p-2 text-xs text-amber-950">{copy('unavailable')}</p>
        : <>
          {partialFailure && <p role="status" className="mt-2 rounded-md bg-amber-50 p-2 text-xs text-amber-950">{copy('partial')}</p>}
          {articles.length ? <ul className="mt-2 grid gap-2 sm:grid-cols-2">{articles.map((article) => <li key={article.slug} className="min-w-0 rounded-md border border-gold-500/20 bg-white p-2">
            <Link to={`/articles/${encodeURIComponent(article.slug)}`} className="block min-h-[44px] rounded px-1 py-2 text-xs font-semibold leading-relaxed text-maroon-800 underline decoration-dotted underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700">{localizedArticleText(article.title, language) || article.slug}<span className="mt-0.5 block text-[10px] font-normal text-earth-600">{localizedCopy(KNOWLEDGE_LINK_COPY.open, language)}</span></Link>
          </li>)}</ul> : <p className="mt-2 text-xs text-earth-700">{copy('empty')}</p>}
        </>}
  </section>;
}

const DASHA_TIMELINE_COPY = Object.freeze({
  title: { en: 'Age-indexed Vimshottari timeline · birth to age 120', ne: 'उमेरअनुसार विम्शोत्तरी समयरेखा · जन्मदेखि १२० वर्षसम्म' },
  currentSnapshotTitle: { en: 'Vimshottari stack at calculation time', ne: 'गणना समयको विम्शोत्तरी क्रम' },
  currentSnapshotAsOf: { en: 'Calculated as of (UTC)', ne: 'गणना समय (UTC)' },
  currentSnapshotDisclosure: { en: 'This timestamp records when the local calculation selected the stack. It is not ephemeris validation and does not establish prediction eligibility.', ne: 'यो समयले स्थानीय गणनाले क्रम छानेको क्षण अभिलेख गर्छ। यसले इफेमेरिस प्रमाणीकरण गर्दैन र भविष्यवाणी योग्य बनाउँदैन।' },
  currentSnapshotStale: { en: 'The returned boundaries no longer contain this viewing time; current roles are withheld.', ne: 'प्राप्त अवधि सीमाभित्र हालको हेराइ समय नपरेकाले हालका भूमिका लुकाइएको छ।' },
  currentSnapshotUnverifiable: { en: 'The timestamp or period-boundary checks are missing, invalid, or inconsistent; current roles are withheld.', ne: 'समय वा अवधि-सीमा जाँच नभएको, अमान्य वा असंगत भएकाले हालका भूमिका लुकाइएको छ।' },
  currentSnapshotUnavailable: { en: 'No current-period stack was returned.', ne: 'हालको अवधि क्रम प्राप्त भएन।' },
  intro: { en: 'Expand a Mahadasha, Antardasha, or Pratyantardasha to see its calculated age range. Exact date boundaries appear only when professional-ephemeris certification is recorded. Select its lord to inspect only the chart placements returned by the server.', ne: 'महादशा, अन्तर्दशा वा प्रत्यन्तर्दशा खोल्दा गणना गरिएको उमेर-दायरा हेर्नुहोस्। व्यावसायिक इफेमेरिस प्रमाणीकरण अभिलेख भएमा मात्र ठ्याक्कै मिति सीमा देखाइन्छ। त्यसको स्वामी छान्दा सर्भरबाट प्राप्त कुण्डलीका स्थिति मात्र हेर्न सकिन्छ।' },
  ageBasis: { en: 'Age is elapsed time from the exact birth instant in 365.2425-day calculation years; it is not rounded to birthdays.', ne: 'उमेर जन्मको ठ्याक्कै समयदेखि ३६५.२४२५-दिनका गणना-वर्षमा बितेको समय हो; जन्मदिनअनुसार उमेर गोलाइ गरिएको होइन।' },
  levelMaha: { en: 'Mahadasha', ne: 'महादशा' },
  levelAntar: { en: 'Antardasha', ne: 'अन्तर्दशा' },
  levelPratyantar: { en: 'Pratyantardasha', ne: 'प्रत्यन्तर्दशा' },
  openChart: { en: 'Open this lord’s returned chart placements', ne: 'यस स्वामीका प्राप्त कुण्डली स्थिति खोल्नुहोस्' },
  years: { en: 'years', ne: 'वर्ष' },
  birthRunning: { en: 'Already running at birth', ne: 'जन्मअघि सुरु भई जन्ममा चलिरहेको' },
  beyondHorizon: { en: 'continues beyond age 120', ne: '१२० वर्षपछि पनि जारी' },
  unavailable: { en: 'No complete age-indexed timeline was returned for this chart. Older saved snapshots may need a new calculation.', ne: 'यस कुण्डलीका लागि पूर्ण उमेरअनुसारको समयरेखा प्राप्त भएन। पुराना सुरक्षित स्न्यापसटमा नयाँ गणना आवश्यक पर्न सक्छ।' },
  boundary: { en: 'Calculated period boundary', ne: 'गणना गरिएको अवधि सीमा' },
  accuracyUnverified: JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY,
  datesWithheld: { en: 'Exact Dasha date boundaries are hidden because this calculation is not independently ephemeris-certified.', ne: 'यो गणना स्वतन्त्र रूपमा इफेमेरिस प्रमाणित नभएकाले दशाका ठ्याक्कै मिति सीमाहरू लुकाइएका छन्।' },
  notPrediction: { en: 'Timing values only. No life-event, subject-specific outcome, or advice is inferred.', ne: 'अवधिको समय मात्र। जीवन-घटना, विषयगत परिणाम वा सल्लाह अनुमान गरिएको छैन।' },
});

const dashaText = (key, language) => {
  const value = DASHA_TIMELINE_COPY[key];
  if (!value) return '';
  if (language === 'ne') return value.ne;
  if (language === 'en_ne') return `${value.en} / ${value.ne}`;
  return value.en;
};

function DashaTimeline({ featureData, timeline, language, selection, onSelectLord, exactDashaDatesAvailable = false }) {
  const timezone = featureData?.birthSummary?.timeZone || 'UTC';
  const dateFormatter = useMemo(() => {
    const options = { timeZone: timezone, year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };
    try {
      return new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP' : 'en-GB', options);
    } catch {
      return new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP' : 'en-GB', { ...options, timeZone: 'UTC' });
    }
  }, [language, timezone]);
  if (!featureData?.vimshottariDasha) return null;
  if (!timeline) return <section id="age-indexed-vimshottari" className="rounded-xl border border-amber-300 bg-amber-50 p-4" aria-label="Age-indexed Vimshottari timeline"><h3 className="font-semibold text-amber-950">{dashaText('title', language)}</h3><p className="mt-2 text-xs text-amber-950">{dashaText('unavailable', language)}</p></section>;
  const ageRange = (period) => `${period.ageStartYears.toFixed(2)}–${period.ageEndYears.toFixed(2)} ${dashaText('years', language)}`;
  const dateRange = (period) => `${dateFormatter.format(new Date(period.start))} – ${dateFormatter.format(new Date(period.end))}`;
  const Boundary = ({ period, className }) => exactDashaDatesAvailable
    ? <span className={className}>{dashaText('boundary', language)}: {dateRange(period)}</span>
    : null;
  const LordButton = ({ lord }) => {
    const targetDivision = getReturnedPlanetDivision(featureData, lord);
    if (!targetDivision) return <span className="rounded-md bg-ivory-100 px-2.5 py-1.5 text-left text-xs text-earth-600" aria-label={`${lord}: no returned chart placement`}>{lord}<span className="ml-1">· No returned chart placement</span></span>;
    return <button type="button" aria-label={`Open ${lord} in ${targetDivision} chart`} onClick={() => onSelectLord(lord, targetDivision)} className={`min-h-[44px] rounded-md border px-2.5 py-1.5 text-left text-xs font-semibold ${selection?.type === 'planet' && selection.planet === lord && selection.division === targetDivision ? 'border-maroon-800 bg-gold-100 text-maroon-900' : 'border-gold-500/30 bg-white text-maroon-800 hover:bg-gold-100'}`}>{lord} · {dashaText('openChart', language)}</button>;
  };

  return <section id="age-indexed-vimshottari" className="rounded-xl border border-gold-500/25 bg-white/70 p-4" aria-label="Age-indexed Vimshottari timeline">
    <h3 className="font-semibold text-maroon-900">{dashaText('title', language)}</h3>
    <p className="mt-1 text-xs leading-relaxed text-earth-700">{dashaText('intro', language)}</p>
    <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{dashaText('accuracyUnverified', language)}</p>
    {!exactDashaDatesAvailable && <p className="mt-1 text-[10px] leading-relaxed text-amber-900">{dashaText('datesWithheld', language)}</p>}
    <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{dashaText('ageBasis', language)}</p>
    <div className="mt-3 space-y-2">
      {timeline.periods.map((period, index) => <details key={`${period.lord}-${period.start}`} className="rounded-lg border border-gold-500/20 bg-ivory-50 p-3">
        <summary className="cursor-pointer list-inside text-xs font-semibold text-maroon-900">{index + 1}. {dashaText('levelMaha', language)} · {period.lord} · {ageRange(period)}{period.startsBeforeBirth ? ` · ${dashaText('birthRunning', language)}` : ''}{period.endsAfterHorizon ? ` · ${dashaText('beyondHorizon', language)}` : ''}<Boundary period={period} className="mt-1 block pl-4 text-[10px] font-normal text-earth-700" /></summary>
        <div className="mt-3 space-y-2 pl-3">
          <LordButton lord={period.lord} />
          {period.antardashas.map((antar) => <details key={`${antar.lord}-${antar.start}`} className="rounded-lg border border-gold-500/20 bg-white p-3">
            <summary className="cursor-pointer list-inside text-xs font-semibold text-earth-900">{dashaText('levelAntar', language)} · {antar.lord} · {ageRange(antar)}<Boundary period={antar} className="mt-1 block pl-4 text-[10px] font-normal text-earth-600" /></summary>
            <div className="mt-2 space-y-2 pl-3"><LordButton lord={antar.lord} />
              <ul className="space-y-1">{antar.pratyantardashas.map((sub) => <li key={`${sub.lord}-${sub.start}`} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-ivory-100 p-2 text-[10px]"><span>{dashaText('levelPratyantar', language)} · {sub.lord} · {ageRange(sub)}<Boundary period={sub} className="mt-0.5 block text-earth-600" /></span><LordButton lord={sub.lord} /></li>)}</ul>
            </div>
          </details>)}
        </div>
      </details>)}
    </div>
    <p className="mt-3 border-t border-gold-500/20 pt-3 text-[10px] leading-relaxed text-earth-600">{dashaText('notPrediction', language)}</p>
  </section>;
}

export default function JyotishaInteractiveExplorer({ featureData, engine, calculationManifest = null, chartLayout, onChartLayoutChange, savedSnapshot = false, language = 'en_ne', premiumPredictionsAvailable = false, premiumPredictionAccessChecked = false }) {
  const selectorData = useMemo(() => getExplorerSelectorData(featureData), [featureData]);
  const charts = selectorData.charts;
  const [division, setDivision] = useState('D1');
  const [internalLayout, setInternalLayout] = useState('north_indian');
  const [selection, setSelection] = useState(null);
  const currentChart = charts.find((chart) => chart.division === division) || charts[0] || null;
  const d1Chart = charts.find((chart) => chart.division === 'D1') || null;
  const displayLayout = chartLayout || internalLayout;
  const planetNames = selectorData.planets.map((planet) => planet.name);

  useEffect(() => {
    if (!charts.some((chart) => chart.division === division) && charts[0]) setDivision(charts[0].division);
  }, [charts, division]);
  useEffect(() => {
    if (!selection && planetNames.length) setSelection({ type: 'planet', planet: planetNames[0] });
    if (selection?.type === 'planet' && !planetNames.includes(selection.planet) && planetNames.length) setSelection({ type: 'planet', planet: planetNames[0] });
  }, [planetNames, selection]);

  const selectPlanet = (planet, source = {}) => setSelection({ type: 'planet', planet, ...source });
  const selectLayout = (value) => onChartLayoutChange ? onChartLayoutChange(value) : setInternalLayout(value);
  const currentNakshatra = featureData?.birthSummary?.moonNakshatra?.name;
  const transit = buildValidatedCurrentTransitSnapshot(featureData?.currentTransits, { includeMotion: true });
  const transitHouseProjection = useMemo(() => getTransitHouseProjection(featureData), [featureData]);
  const transitHouseByPlanet = new Map((transitHouseProjection?.positions || []).map((placement) => [placement.name, placement]));
  const transitNatalSameSignComparison = useMemo(() => getTransitNatalSameSignComparison(featureData), [featureData]);
  const exactDashaDatesAvailable = hasProfessionalEphemerisCertification(calculationManifest);
  const dashaTimeline = useMemo(() => getAgeIndexedDashaTimeline(featureData), [featureData]);
  const careerEvidence = useMemo(() => buildJyotishaCareerEvidence(featureData, { includeDashaOutlook: premiumPredictionsAvailable }), [featureData, premiumPredictionsAvailable]);
  const relationshipEvidence = useMemo(() => buildJyotishaRelationshipEvidence(featureData), [featureData]);
  const topicOutlooks = useMemo(() => premiumPredictionsAvailable ? buildJyotishaTopicOutlooks(featureData) : null, [featureData, premiumPredictionsAvailable]);
  const routedMoonNakshatra = useMemo(() => {
    if (!premiumPredictionsAvailable || !charts.length) return null;
    const nakshatra = selectorData.nakshatras.find((item) => item.moon)?.name;
    if (!nakshatra) return null;
    const reference = buildJyotishaQueryReference(featureData, { type: 'nakshatra', nakshatra }, { premiumPredictionsAvailable });
    return reference?.type === 'nakshatra' && reference.subject === nakshatra ? nakshatra : null;
  }, [charts, featureData, premiumPredictionsAvailable, selectorData]);
  const displayOrder = useMemo(() => Array.isArray(featureData?.planetaryPositions)
    ? [...featureData.planetaryPositions].sort((left, right) => PLANET_ORDER.indexOf(left.name) - PLANET_ORDER.indexOf(right.name))
    : [], [featureData]);

  const openHouseInExplorer = (house, targetDivision = 'D1') => {
    setDivision(targetDivision);
    setSelection({ type: 'house', house, division: targetDivision });
  };
  const openSignInExplorer = (sign, targetDivision = 'D1') => {
    const chart = charts.find((item) => item.division === targetDivision);
    const targetSelection = getReturnedSignSelection(chart, sign);
    if (!targetSelection) return;
    setDivision(targetDivision);
    setSelection(targetSelection);
  };
  const openPlanetInExplorer = (planet, targetDivision = 'D1') => {
    const availableDivision = charts.find((chart) => chart.division === targetDivision)?.division || charts[0]?.division || targetDivision;
    setDivision(availableDivision);
    selectPlanet(planet, { division: availableDivision });
  };
  const openDivisionInExplorer = (targetDivision) => {
    const chart = charts.find((item) => item.division === targetDivision);
    if (!chart) return;
    setDivision(targetDivision);
    setSelection(getReturnedChartSelection(chart));
  };

  if (!charts.length) return <div className="space-y-4">
    <section className="sacred-manuscript-card rounded-2xl p-5"><h2 className="font-sacred text-xl font-bold text-maroon-900">Interactive chart exploration</h2><p className="mt-2 text-xs text-earth-700">No divisional chart layout was returned under the current server-side feature access. No chart has been inferred.</p></section>
    <JyotishaCareerEvidence evidence={careerEvidence} selection={selection} onOpenHouse={openHouseInExplorer} onOpenPlanet={openPlanetInExplorer} onOpenNakshatra={(nakshatra) => setSelection({ type: 'nakshatra', nakshatra })} onOpenDivision={openDivisionInExplorer} savedSnapshot={savedSnapshot} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} premiumPredictionsAvailable={premiumPredictionsAvailable} premiumPredictionAccessChecked={premiumPredictionAccessChecked} />
    <JyotishaTopicOutlooks outlooks={topicOutlooks} language={language} premiumPredictionsAvailable={premiumPredictionsAvailable} premiumPredictionAccessChecked={premiumPredictionAccessChecked} careerEvidence={careerEvidence} onOpenDivision={openDivisionInExplorer} />
    <JyotishaRelationshipEvidence evidence={relationshipEvidence} selection={selection} onOpenHouse={openHouseInExplorer} onOpenPlanet={openPlanetInExplorer} onOpenDivision={openDivisionInExplorer} savedSnapshot={savedSnapshot} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} />
  </div>;

  return <section id="jyotisha-interactive-explorer" className="sacred-manuscript-card space-y-5 rounded-2xl p-5 sm:p-6" aria-label="Interactive Jyotisha chart exploration">
    <div><h2 className="font-sacred text-2xl font-bold text-maroon-900">Interactive chart exploration</h2><p className="mt-1 text-xs leading-relaxed text-earth-700">{localizedCopy({ en: 'Select a house, sign, planet or Nakshatra to follow returned links across available divisional charts and transit snapshots. Career, family/home, travel, education, wealth, and relationship sections show limited, source-linked, non-AI Dasha themes only with server-confirmed premium access and validated inputs. Travel uses current-lord D1 House 3/7/9/10 links and Rashi/Nakshatra/Pada facts only; no varga, specific trip, date, or destination is forecast. Family/home uses only D1 House 2/4 links; the relationship theme uses D1 House 7/seventh-from-Venus links and D9 context only. No family status, parent health, property transaction, relationship status, marriage timing, event, result, or date is forecast.', ne: 'भाव, राशि, ग्रह वा नक्षत्र छानेर उपलब्ध वर्ग कुण्डली र गोचर स्न्यापसटमा प्राप्त सम्बन्धित तथ्य हेर्नुहोस्। करियर, परिवार/घर, यात्रा, शिक्षा, धन र सम्बन्धका खण्डमा सर्भरले प्रिमियम पहुँच पुष्टि गरेपछि र इनपुट मान्य हुँदा मात्र सीमित, स्रोत-सन्दर्भित, AI-विहीन दशा विषय देखिन्छन्। यात्रामा हालका स्वामीका D1 भाव ३/७/९/१० सम्बन्ध र राशि/नक्षत्र/पाद तथ्य मात्र प्रयोग हुन्छन्; कुनै वर्ग कुण्डली, विशेष यात्रा, मिति वा गन्तव्य भविष्यवाणी हुँदैन। परिवार/घरमा D1 भाव २/४ मात्र प्रयोग हुन्छ; सम्बन्ध विषयमा D1 भाव ७/शुक्रबाट सातौँ भावका सम्बन्ध र D9 सन्दर्भ मात्र प्रयोग हुन्छ। परिवारको अवस्था, अभिभावकको स्वास्थ्य, सम्पत्ति कारोबार, सम्बन्धको अवस्था, विवाह समय, घटना, नतिजा वा मिति भविष्यवाणी गरिँदैन।' }, language)}</p></div>
    <nav aria-label="Quick links to Jyotisha evidence" className="flex flex-wrap gap-2">
      <a href="#jyotisha-career-evidence" className="flex min-h-[44px] items-center rounded-lg border border-gold-500/35 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700">Career evidence &amp; Dasha outlook</a>
      <a href="#jyotisha-topic-outlooks" className="flex min-h-[44px] items-center rounded-lg border border-gold-500/35 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700">{localizedCopy({ en: 'Family, travel, dharma/spirituality, relationship, education & wealth outlooks', ne: 'परिवार, यात्रा, धर्म/आध्यात्मिकता, सम्बन्ध, शिक्षा र धनका पठनहरू' }, language)}</a>
      {featureData?.vimshottariDasha && <a href="#age-indexed-vimshottari" className="flex min-h-[44px] items-center rounded-lg border border-gold-500/35 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700">Age / Dasha</a>}
      <a href="#jyotisha-relationship-evidence" className="flex min-h-[44px] items-center rounded-lg border border-gold-500/35 bg-white px-3 py-2 text-xs font-semibold text-maroon-800 underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700">Relationship evidence</a>
    </nav>
    <p className="text-xs leading-relaxed text-earth-700">{localizedCopy({ en: 'Dharma/spiritual-practice uses current-lord D1 House 5 (yantra/mantra) and House 9 (dharma/pilgrimage) links only; no varga, faith, initiation, spiritual attainment, specific practice, event, or outcome is inferred.', ne: 'धर्म/आध्यात्मिक अभ्यासमा हालका स्वामीका D1 भाव ५ (यन्त्र/मन्त्र) र ९ (धर्म/तीर्थयात्रा) का सम्बन्ध मात्र प्रयोग हुन्छन्; कुनै वर्ग कुण्डली, आस्था, दीक्षा, आध्यात्मिक उपलब्धि, विशेष अभ्यास, घटना वा परिणाम अनुमान गरिँदैन।' }, language)}</p>
    <div aria-label="Direct selectors for returned Jyotisha data" className="space-y-4 rounded-xl border border-gold-500/25 bg-white/60 p-3 sm:p-4">
      <h3 className="font-semibold text-maroon-900">Tap to open returned chart items</h3>
      <div><h4 className="text-xs font-semibold text-earth-800">Returned divisional charts</h4><div className="mt-2 flex flex-wrap gap-2">{selectorData.charts.map((chart) => <ExplorerSelectorButton key={chart.division} label={`Open returned ${chart.division} chart`} selected={currentChart?.division === chart.division} onClick={() => openDivisionInExplorer(chart.division)}>{chart.division}</ExplorerSelectorButton>)}</div></div>
      {selectorData.planets.length > 0 && <div><h4 className="text-xs font-semibold text-earth-800">Planet</h4><div className="mt-2 flex flex-wrap gap-2">{selectorData.planets.map((planet) => planet.division
        ? <ExplorerSelectorButton key={planet.name} label={`Explore returned ${planet.name} in ${planet.division}`} selected={selection?.type === 'planet' && selection.planet === planet.name} onClick={() => openPlanetInExplorer(planet.name, planet.division)}>{planet.name}</ExplorerSelectorButton>
        : <span key={planet.name} className="rounded-md bg-ivory-100 px-3 py-2 text-xs text-earth-600" aria-label={`${planet.name}: no returned chart placement`}>{planet.name} · No returned chart placement</span>)}</div></div>}
      {selectorData.signs.length > 0 && <div><h4 className="text-xs font-semibold text-earth-800">Rashi / sign</h4><div className="mt-2 flex flex-wrap gap-2">{selectorData.signs.map((sign) => <ExplorerSelectorButton key={sign.sign} label={`Explore returned Rashi ${sign.sign} in ${sign.division}`} selected={selection?.type === 'sign' && selection.sign === sign.sign} onClick={() => { setDivision(sign.division); setSelection({ type: 'sign', sign: sign.sign, division: sign.division }); }}>{sign.sign}</ExplorerSelectorButton>)}</div></div>}
      {selectorData.houses.length > 0 && <div><h4 className="text-xs font-semibold text-earth-800">House / Bhava</h4><div className="mt-2 flex flex-wrap gap-2">{selectorData.houses.map((house) => <ExplorerSelectorButton key={house.house} label={`Explore returned House ${house.house}${house.sign ? `, ${house.sign}` : ''} in ${house.division}`} selected={selection?.type === 'house' && selection.house === house.house && selection.division === house.division} onClick={() => openHouseInExplorer(house.house, house.division)}>House {house.house}{house.sign ? ` · ${house.sign}` : ''}</ExplorerSelectorButton>)}</div></div>}
      {selectorData.nakshatras.length > 0 && <div><h4 className="text-xs font-semibold text-earth-800">Nakshatra</h4><div className="mt-2 flex flex-wrap gap-2">{selectorData.nakshatras.map((item) => {
        const links = [...new Set([...(item.moon ? ['Moon'] : []), ...(item.lagna ? ['Lagna'] : []), ...item.planets])];
        return <ExplorerSelectorButton key={item.name} label={`Explore returned Nakshatra ${item.name}${links.length ? `, linked to ${links.join(', ')}` : ''}`} selected={selection?.type === 'nakshatra' && selection.nakshatra === item.name} onClick={() => setSelection({ type: 'nakshatra', nakshatra: item.name })}>{item.name}{links.length > 0 && <span className="ml-1 font-normal text-earth-600">· {links.join(', ')}</span>}</ExplorerSelectorButton>;
      })}</div></div>}
      <p className="text-[10px] leading-relaxed text-earth-600">The lists show only returned values. Selecting an item opens connected values found in the returned charts; no missing placement is calculated here.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-semibold text-earth-800">Returned divisional chart<select aria-label="Explorer divisional chart" value={currentChart?.division || ''} onChange={(event) => openDivisionInExplorer(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{charts.map((chart) => <option key={chart.division} value={chart.division}>{chart.division}</option>)}</select></label>
      <label className="text-xs font-semibold text-earth-800">Display layout<select aria-label="Explorer chart layout" value={displayLayout} onChange={(event) => selectLayout(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm"><option value="north_indian">North Indian</option><option value="south_indian">South Indian</option></select></label>
      <div className="rounded-lg bg-ivory-100 p-3 text-xs"><span className="text-[10px] text-earth-600">Returned charts</span><p className="mt-1 font-semibold text-maroon-900">{charts.map((chart) => chart.division).join(' · ')}</p></div>
      <div className="rounded-lg bg-ivory-100 p-3 text-xs"><span className="text-[10px] text-earth-600">Calculation source</span><p className="mt-1 font-semibold text-maroon-900">{displayValue(engine?.calculationMethod || featureData?.birthSummary?.calculationMethod)}</p></div>
    </div>
    <div className="grid gap-5 xl:grid-cols-[minmax(20rem,1fr)_minmax(20rem,1fr)]">
      <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-maroon-900">{currentChart?.division || 'Chart'} · selectable houses, signs and planets</h3>{selection && <span className="rounded-full bg-gold-100 px-3 py-1 text-[10px] font-semibold text-maroon-900">Selected: {selection.type === 'planet' ? selection.planet : selection.type === 'house' ? `House ${selection.house}` : selection.type === 'sign' ? selection.sign : selection.nakshatra}</span>}</div>
        <InteractiveChart chart={currentChart} layout={displayLayout} selection={selection} onSelect={setSelection} />
        <p className="text-[10px] text-earth-600">North/South layout changes only presentation. Each chart's returned house/sign/planet labels are kept as supplied by the server.</p>
      </div>
      <div className="min-w-0 rounded-xl border border-gold-500/25 bg-white/60 p-4">
        <h3 className="font-semibold text-maroon-900">Connected details</h3>
        {!selection && <p className="mt-2 text-xs text-earth-700">Select a returned item in the chart.</p>}
        {selection?.type === 'planet' && <div className="mt-3"><PlanetDetails featureData={featureData} selection={selection} onSelect={setSelection} onOpenPlanet={openPlanetInExplorer} onOpenSign={openSignInExplorer} onOpenHouse={openHouseInExplorer} savedSnapshot={savedSnapshot} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} /></div>}
        {selection?.type === 'house' && <div className="mt-3"><LinkedHouseDetails featureData={featureData} selection={selection} onOpenPlanet={openPlanetInExplorer} onOpenSign={openSignInExplorer} /></div>}
        {selection?.type === 'sign' && <div className="mt-3"><LinkedSignDetails featureData={featureData} selection={selection} onOpenPlanet={openPlanetInExplorer} onOpenHouse={openHouseInExplorer} /></div>}
        {selection?.type === 'nakshatra' && <div className="mt-3"><NakshatraDetails featureData={featureData} selection={selection} onOpenPlanet={openPlanetInExplorer} /></div>}
        <JyotishaClassicalQueryReference featureData={featureData} selection={selection} language={language} premiumPredictionsAvailable={premiumPredictionsAvailable} />
        <JyotishaKnowledgeLinks selection={selection} featureData={featureData} currentChart={currentChart} division={division} language={language} />
      </div>
    </div>

    <JyotishaCareerEvidence evidence={careerEvidence} selection={selection} onOpenHouse={openHouseInExplorer} onOpenPlanet={openPlanetInExplorer} onOpenNakshatra={(nakshatra) => setSelection({ type: 'nakshatra', nakshatra })} onOpenDivision={openDivisionInExplorer} savedSnapshot={savedSnapshot} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} premiumPredictionsAvailable={premiumPredictionsAvailable} premiumPredictionAccessChecked={premiumPredictionAccessChecked} />
    <JyotishaTopicOutlooks outlooks={topicOutlooks} language={language} premiumPredictionsAvailable={premiumPredictionsAvailable} premiumPredictionAccessChecked={premiumPredictionAccessChecked} careerEvidence={careerEvidence} currentMoonNakshatra={routedMoonNakshatra} returnedDivisions={charts.map((chart) => chart.division)} onOpenNakshatra={(nakshatra) => setSelection({ type: 'nakshatra', nakshatra })} onOpenPlanet={openPlanetInExplorer} onOpenSign={openSignInExplorer} onOpenHouse={openHouseInExplorer} onOpenDivision={openDivisionInExplorer} />
    <JyotishaRelationshipEvidence evidence={relationshipEvidence} selection={selection} onOpenHouse={openHouseInExplorer} onOpenPlanet={openPlanetInExplorer} onOpenDivision={openDivisionInExplorer} savedSnapshot={savedSnapshot} exactDashaDatesAvailable={exactDashaDatesAvailable} language={language} />

    {displayOrder.length > 0 && <div><h3 className="font-semibold text-maroon-900">Returned natal planets · select a planet or Nakshatra</h3><div className="mt-2 overflow-x-auto rounded-lg border border-gold-500/20"><table className="w-full min-w-[42rem] text-left text-xs"><thead className="bg-ivory-100"><tr><th className="p-2">Graha</th><th className="p-2">Rashi / degree</th><th className="p-2">House</th><th className="p-2">Nakshatra</th><th className="p-2">Pada</th></tr></thead><tbody className="divide-y divide-gold-500/15">{displayOrder.map((planet) => {
      const natalD1Cell = getReturnedNatalPlanetCell(featureData, planet.name);
      const returnedDivision = getReturnedPlanetDivision(featureData, planet.name);
      return <tr key={planet.name}>
        <td className="p-2"><ReturnedPlanetChartLink featureData={featureData} planet={planet} onOpenPlanet={openPlanetInExplorer} selected={selection?.type === 'planet' && selection.planet === planet.name && selection.division === returnedDivision}>{planet.name}</ReturnedPlanetChartLink></td>
        <td className="p-2">{natalD1Cell ? <SelectableLabel label={`Open ${planet.name} Rashi ${natalD1Cell.sign} in returned D1 chart`} selected={selection?.type === 'sign' && selection.sign === natalD1Cell.sign && selection.division === natalD1Cell.division} onClick={() => openSignInExplorer(natalD1Cell.sign, natalD1Cell.division)}>{displayValue(planet.sign)}</SelectableLabel> : displayValue(planet.sign)} · {degrees(planet.degreeInSign, 3)}</td>
        <td className="p-2">{natalD1Cell ? <SelectableLabel label={`Open House ${natalD1Cell.house} for ${planet.name} in returned D1 chart`} selected={selection?.type === 'house' && selection.house === natalD1Cell.house && selection.division === natalD1Cell.division} onClick={() => openHouseInExplorer(natalD1Cell.house, natalD1Cell.division)}>{displayValue(planet.house)}</SelectableLabel> : displayValue(planet.house)}</td>
        <td className="p-2">{typeof planet.nakshatra === 'string' && planet.nakshatra.trim() ? <SelectableLabel label={`Explore ${planet.nakshatra}`} onClick={() => setSelection({ type: 'nakshatra', nakshatra: planet.nakshatra })}>{planet.nakshatra}</SelectableLabel> : displayValue(planet.nakshatra)}</td>
        <td className="p-2">{Number.isInteger(planet.pada) && planet.pada >= 1 && planet.pada <= 4 ? <ReturnedPlanetChartLink featureData={featureData} planet={planet} onOpenPlanet={openPlanetInExplorer} selected={selection?.type === 'planet' && selection.planet === planet.name && selection.division === returnedDivision}>{planet.pada}</ReturnedPlanetChartLink> : displayValue(planet.pada)}</td>
      </tr>;
    })}</tbody></table></div></div>}

    {currentNakshatra && <div className="rounded-lg bg-ivory-100 p-3 text-xs"><span className="text-[10px] text-earth-600">Returned Moon Nakshatra</span><p className="mt-1"><SelectableLabel label={`Explore Moon Nakshatra ${currentNakshatra}`} onClick={() => setSelection({ type: 'nakshatra', nakshatra: currentNakshatra })}>{currentNakshatra} · Pada {displayValue(featureData?.birthSummary?.moonNakshatra?.pada)}</SelectableLabel></p></div>}

    {Array.isArray(transit?.positions) && transit.positions.length > 0 && <div>
      <h3 className="font-semibold text-maroon-900">{savedSnapshot ? 'Saved transit snapshot' : 'Current transit snapshot'} · select a planet</h3>
      <p className="mt-1 text-[10px] text-earth-600">{savedSnapshot ? 'Saved calculation snapshot from' : 'Server-calculated at'} {displayValue(transit.calculatedAt)}. Sidereal positions only. {localizedCopy(transitHouseProjection ? TRANSIT_HOUSE_COPY.disclosure : TRANSIT_HOUSE_COPY.unavailable, language)}</p>
      <p className="mt-1 text-[10px] text-earth-600">{localizedCopy(TRANSIT_MOTION_COPY.disclosure, language)}</p>
      {transitHouseProjection && <p className="mt-1 text-[10px] text-earth-600">{localizedCopy(TRANSIT_HOUSE_COPY.references, language)}: Lagna {transitHouseProjection.referenceSigns.lagna} · Moon {transitHouseProjection.referenceSigns.moon}.</p>}
      <div className="mt-2 overflow-x-auto rounded-lg border border-gold-500/20"><table className="w-full min-w-[54rem] text-left text-xs"><thead className="bg-ivory-100"><tr><th className="p-2">Graha</th><th className="p-2">Longitude</th><th className="p-2">Rashi</th><th className="p-2">Degree</th><th className="p-2">{localizedCopy(TRANSIT_MOTION_COPY.heading, language)}</th><th className="p-2">{localizedCopy(TRANSIT_HOUSE_COPY.fromLagna, language)}</th><th className="p-2">{localizedCopy(TRANSIT_HOUSE_COPY.fromMoon, language)}</th></tr></thead><tbody className="divide-y divide-gold-500/15">{transit.positions.map((planet) => {
        const house = transitHouseByPlanet.get(planet.name);
        const transitPlanetDivision = getReturnedPlanetDivision(featureData, planet.name);
        const transitSignSelection = getReturnedSignSelection(d1Chart, planet.sign);
        const lagnaHouseSelection = house ? getReturnedHouseSelection(d1Chart, house.fromLagna) : null;
        const moonHouseSelection = house ? getReturnedHouseSelection(d1Chart, house.fromMoon) : null;
        return <tr key={planet.name}><td className="p-2"><ReturnedPlanetChartLink featureData={featureData} planet={planet} onOpenPlanet={openPlanetInExplorer} selected={selection?.type === 'planet' && selection.planet === planet.name && selection.division === transitPlanetDivision}>{planet.name}</ReturnedPlanetChartLink></td><td className="p-2">{degrees(planet.longitude)}</td><td className="p-2">{transitSignSelection ? <SelectableLabel label={`Open returned D1 Rashi ${planet.sign} from transit snapshot`} selected={selection?.type === 'sign' && selection.sign === planet.sign && selection.division === 'D1'} onClick={() => openSignInExplorer(planet.sign, 'D1')}>{displayValue(planet.sign)}</SelectableLabel> : displayValue(planet.sign)}</td><td className="p-2">{degrees(planet.degreeInSign, 3)}</td><td className="p-2">{displayValue(planet.motionDirection)} · {formatTransitDailyMotion(planet.dailyMotionDegPerDay, language)}</td><td className="p-2">{house ? lagnaHouseSelection ? <SelectableLabel label={`Open returned D1 House ${house.fromLagna} from transit from Lagna`} selected={selection?.type === 'house' && selection.house === house.fromLagna && selection.division === 'D1'} onClick={() => openHouseInExplorer(house.fromLagna, 'D1')}>{house.fromLagna}</SelectableLabel> : house.fromLagna : localizedCopy(TRANSIT_HOUSE_COPY.notReturned, language)}</td><td className="p-2">{house ? moonHouseSelection ? <SelectableLabel label={`Open returned D1 House ${house.fromMoon} from transit from Moon`} selected={selection?.type === 'house' && selection.house === house.fromMoon && selection.division === 'D1'} onClick={() => openHouseInExplorer(house.fromMoon, 'D1')}>{house.fromMoon}</SelectableLabel> : house.fromMoon : localizedCopy(TRANSIT_HOUSE_COPY.notReturned, language)}</td></tr>;
      })}</tbody></table></div>
    </div>}

    {Array.isArray(transit?.positions) && <section aria-label="Validated natal D1 and transit same-sign comparison" className="rounded-xl border border-gold-500/25 bg-white/70 p-4">
      <h3 className="font-semibold text-maroon-900">{localizedCopy(TRANSIT_NATAL_COPY.title, language)}</h3>
      <p className="mt-1 text-[10px] leading-relaxed text-earth-600">{localizedCopy(TRANSIT_NATAL_COPY.disclosure, language)}</p>
      {transitNatalSameSignComparison ? <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {transitNatalSameSignComparison.positions.map((position) => <article key={position.name} className="rounded-lg bg-ivory-100 p-3">
          <h4 className="text-xs font-bold text-maroon-900">{position.name} · {position.sign}</h4>
          <p className="mt-1 text-xs text-earth-700">{localizedCopy(TRANSIT_NATAL_COPY.sameSignLabel, language)}: {position.natalPlanetsSameSign.length ? position.natalPlanetsSameSign.map((planet, index) => <React.Fragment key={planet}>{index > 0 ? ', ' : null}<SelectableLabel label={`Open natal ${planet} details from same-sign comparison`} selected={selection?.type === 'planet' && selection.planet === planet} onClick={() => openPlanetInExplorer(planet, 'D1')}>{planet}</SelectableLabel></React.Fragment>) : localizedCopy(TRANSIT_NATAL_COPY.none, language)}</p>
        </article>)}
      </div> : <p role="status" className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">{localizedCopy(TRANSIT_NATAL_COPY.unavailable, language)}</p>}
    </section>}

    <CharaDashaSignOrder featureData={featureData} language={language} />
    <DashaTimeline featureData={featureData} timeline={dashaTimeline} language={language} selection={selection} onSelectLord={(lord, targetDivision) => openPlanetInExplorer(lord, targetDivision)} exactDashaDatesAvailable={exactDashaDatesAvailable} />

    <p className="border-t border-gold-500/20 pt-3 text-[10px] leading-relaxed text-earth-600">Only server-returned values are displayed. Current membership gates apply to each field; this view does not fetch other users' saved charts. The local Drik-style approximation is not ephemeris-certified. Whole-sign transit house numbers are counted only when D1 Lagna/Moon signs and the transit snapshot pass validation. Classical transit aspects, timing windows, predictions and remedies are not generated.</p>
  </section>;
}
