import React, { useEffect, useMemo, useState } from 'react';
import { getNorthIndianChartCells, getSouthIndianChartCells } from '../../utils/kundali-chart-layout.js';
import {
  getLinkedHouseData,
  getLinkedPlanetData,
  getLinkedSignData,
  getNakshatraData,
  getReturnedVargaCharts,
} from '../../utils/jyotisha-explorer-data.js';

const PLANET_ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'];
const displayValue = (value) => value === undefined || value === null || value === '' ? 'Not returned' : String(value);
const degrees = (value, digits = 5) => Number.isFinite(value) ? `${Number(value.toFixed(digits))}°` : 'Not returned';

function SelectableLabel({ children, label, onClick, selected = false }) {
  return <button type="button" aria-label={label} aria-pressed={selected} onClick={onClick} className={`rounded-md px-1 py-0.5 text-left underline decoration-dotted underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700 ${selected ? 'bg-gold-100 font-bold text-maroon-900' : 'text-earth-800'}`}>{children}</button>;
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

function PlanetDetails({ featureData, selection, onSelect, savedSnapshot }) {
  const details = getLinkedPlanetData(featureData, selection.planet);
  if (!details) return <p className="text-xs text-earth-700">Select a planet from the returned chart to inspect its connected values.</p>;
  const natal = details.natal;
  const transitTimestamp = featureData?.currentTransits?.calculatedAt;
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
      {details.chartPlacements.length ? <div className="mt-2 overflow-x-auto rounded-lg border border-gold-500/20"><table className="w-full min-w-[38rem] text-left text-xs"><thead className="bg-ivory-100"><tr><th className="p-2">Chart</th><th className="p-2">Returned sign</th><th className="p-2">Varga degree</th><th className="p-2">House</th><th className="p-2">Segment</th></tr></thead><tbody className="divide-y divide-gold-500/15">{details.chartPlacements.map(({ division, placement, house }) => <tr key={division}><td className="p-2 font-semibold">{division}</td><td className="p-2">{displayValue(placement?.sign || house?.sign)}</td><td className="p-2">{degrees(placement?.degreeInVarga, 6)}</td><td className="p-2">{displayValue(house?.house)}</td><td className="p-2">{placement?.vargaSegment ? `#${displayValue(placement.vargaSegment.number)} · ${displayValue(placement.vargaSegment.startDegree)}–${displayValue(placement.vargaSegment.endDegree)}°` : 'Not returned'}</td></tr>)}</tbody></table></div> : <p className="mt-2 text-xs text-earth-700">No divisional placements for this planet were returned.</p>}
    </div>

    <div><h4 className="text-sm font-bold text-maroon-900">{savedSnapshot ? 'Saved transit snapshot' : 'Current transit'} · same planet</h4>
      {details.transit ? <div className="mt-2 rounded-lg bg-ivory-100 p-3 text-xs"><p><strong>{details.planetName}:</strong> {degrees(details.transit.longitude)} · {displayValue(details.transit.sign)} · {degrees(details.transit.degreeInSign, 3)} · {displayValue(details.transit.motionDirection)}</p><p className="mt-1 text-[10px] text-earth-600">{savedSnapshot ? 'Saved calculation time' : 'Server snapshot time'}: {displayValue(transitTimestamp)}. {savedSnapshot ? 'This is the saved chart’s transit snapshot and may not reflect current positions.' : 'This is a current sky position only.'} No transit house, timing window, or personal outcome is inferred.</p></div> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">A current transit position for this planet was not returned under the current access settings.</p>}
    </div>

    {details.currentDashaRoles.length > 0 && <div><h4 className="text-sm font-bold text-maroon-900">{savedSnapshot ? 'Vimshottari periods returned at calculation time' : 'Current returned Vimshottari periods'} featuring {details.planetName}</h4><div className="mt-2 flex flex-wrap gap-2">{details.currentDashaRoles.map(({ level, period }) => <span key={level} className="rounded-lg bg-ivory-100 px-3 py-2 text-xs"><strong>{level}:</strong> {period.lord} · {displayValue(period.start)} – {displayValue(period.end)}</span>)}</div></div>}

    {details.planetsInSameNakshatra.length > 0 && <div><h4 className="text-sm font-bold text-maroon-900">Planets returned in {natal?.nakshatra || 'the same Nakshatra'}</h4><div className="mt-2 flex flex-wrap gap-2">{details.planetsInSameNakshatra.map((planet) => <SelectableLabel key={planet.name} label={`Open ${planet.name} details`} selected={planet.name === details.planetName} onClick={() => onSelect({ type: 'planet', planet: planet.name })}>{planet.name} · Pada {displayValue(planet.pada)}</SelectableLabel>)}</div><p className="mt-1 text-[10px] text-earth-600">This lists equal Nakshatra labels returned by the server; it does not infer a relationship or interpretation.</p></div>}
  </div>;
}

function LinkedHouseDetails({ featureData, selection, onSelect }) {
  const rows = getLinkedHouseData(featureData, selection.house);
  return <div className="space-y-3"><p className="text-xs text-earth-700">House {selection.house} selected in {selection.division}. Matching house indices are looked up only in charts returned by the server.</p>
    {rows.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({ division, house }) => <article key={division} className="rounded-lg bg-ivory-100 p-3"><h4 className="text-xs font-bold text-maroon-900">{division} · House {house.house}{house.isLagna ? ' · Lagna' : ''}</h4><p className="mt-1 text-xs text-earth-700">Sign: <SelectableLabel label={`Explore sign ${house.sign}`} selected={selection.type === 'sign' && selection.sign === house.sign} onClick={() => onSelect({ type: 'sign', sign: house.sign, division })}>{displayValue(house.sign)}</SelectableLabel></p><div className="mt-2 flex flex-wrap gap-1">{(house.planets || []).length ? house.planets.map((planet) => <SelectableLabel key={planet} label={`Explore ${planet}`} onClick={() => onSelect({ type: 'planet', planet, division, house: house.house })}>{planet}</SelectableLabel>) : <span className="text-[10px] text-earth-600">No planet names returned</span>}</div></article>)}</div> : <p className="text-xs text-earth-700">No matching house data was returned.</p>}
    <p className="text-[10px] text-earth-600">Current transit house placements are not returned by the engine and are not calculated in this view.</p>
  </div>;
}

function LinkedSignDetails({ featureData, selection, onSelect }) {
  const rows = getLinkedSignData(featureData, selection.sign);
  return <div className="space-y-3"><p className="text-xs text-earth-700">Sign {selection.sign} selected in {selection.division}. The explorer shows where that exact returned sign occurs in each returned chart.</p>
    {rows.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({ division, house }) => <article key={division} className="rounded-lg bg-ivory-100 p-3"><h4 className="text-xs font-bold text-maroon-900">{division} · House {house.house}{house.isLagna ? ' · Lagna' : ''}</h4><div className="mt-2 flex flex-wrap gap-1">{(house.planets || []).length ? house.planets.map((planet) => <SelectableLabel key={planet} label={`Explore ${planet}`} onClick={() => onSelect({ type: 'planet', planet, division, house: house.house })}>{planet}</SelectableLabel>) : <span className="text-[10px] text-earth-600">No planet names returned</span>}</div></article>)}</div> : <p className="text-xs text-earth-700">This sign was not returned in the available charts.</p>}
  </div>;
}

function NakshatraDetails({ featureData, selection, onSelect }) {
  const details = getNakshatraData(featureData, selection.nakshatra);
  return <div className="space-y-3"><p className="text-xs text-earth-700">Nakshatra: <strong>{details.nakshatra}</strong>{details.markers.length ? ` · also returned for ${details.markers.join(' and ')}` : ''}</p>
    {details.planets.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{details.planets.map((planet) => <article key={planet.name} className="rounded-lg bg-ivory-100 p-3"><SelectableLabel label={`Open ${planet.name} chart links`} onClick={() => onSelect({ type: 'planet', planet: planet.name })}>{planet.name}</SelectableLabel><p className="mt-1 text-xs text-earth-700">{displayValue(planet.sign)} · {degrees(planet.degreeInSign, 3)} · Pada {displayValue(planet.pada)}</p></article>)}</div> : <p className="text-xs text-earth-700">No planets in this Nakshatra were returned under the current access settings.</p>}
  </div>;
}

export default function JyotishaInteractiveExplorer({ featureData, engine, chartLayout, onChartLayoutChange, savedSnapshot = false }) {
  const charts = useMemo(() => getReturnedVargaCharts(featureData), [featureData]);
  const [division, setDivision] = useState('D1');
  const [internalLayout, setInternalLayout] = useState('north_indian');
  const [selection, setSelection] = useState(null);
  const currentChart = charts.find((chart) => chart.division === division) || charts[0] || null;
  const displayLayout = chartLayout || internalLayout;
  const planetNames = useMemo(() => {
    const returned = Array.isArray(featureData?.planetaryPositions) ? featureData.planetaryPositions.map((item) => item?.name) : [];
    const placements = charts.flatMap((chart) => Array.isArray(chart.placements) ? chart.placements.map((item) => item?.planet) : []);
    return [...new Set([...returned, ...placements].filter((name) => PLANET_ORDER.includes(name)))].sort((left, right) => PLANET_ORDER.indexOf(left) - PLANET_ORDER.indexOf(right));
  }, [charts, featureData]);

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
  const transit = featureData?.currentTransits;
  const displayOrder = useMemo(() => Array.isArray(featureData?.planetaryPositions)
    ? [...featureData.planetaryPositions].sort((left, right) => PLANET_ORDER.indexOf(left.name) - PLANET_ORDER.indexOf(right.name))
    : [], [featureData]);

  if (!charts.length) return <section className="sacred-manuscript-card rounded-2xl p-5"><h2 className="font-sacred text-xl font-bold text-maroon-900">Interactive chart exploration</h2><p className="mt-2 text-xs text-earth-700">No divisional chart layout was returned under the current server-side feature access. No chart has been inferred.</p></section>;

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-5 sm:p-6" aria-label="Interactive Jyotisha chart exploration">
    <div><h2 className="font-sacred text-2xl font-bold text-maroon-900">Interactive chart exploration</h2><p className="mt-1 text-xs leading-relaxed text-earth-700">Select a house, sign, planet or Nakshatra to follow its returned links across available divisional charts and the current or saved transit snapshot. This is a separate exploration view, not a report or prediction.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-semibold text-earth-800">Returned divisional chart<select aria-label="Explorer divisional chart" value={currentChart?.division || ''} onChange={(event) => setDivision(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{charts.map((chart) => <option key={chart.division} value={chart.division}>{chart.division}</option>)}</select></label>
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
        {selection?.type === 'planet' && <div className="mt-3"><PlanetDetails featureData={featureData} selection={selection} onSelect={setSelection} savedSnapshot={savedSnapshot} /></div>}
        {selection?.type === 'house' && <div className="mt-3"><LinkedHouseDetails featureData={featureData} selection={selection} onSelect={setSelection} /></div>}
        {selection?.type === 'sign' && <div className="mt-3"><LinkedSignDetails featureData={featureData} selection={selection} onSelect={setSelection} /></div>}
        {selection?.type === 'nakshatra' && <div className="mt-3"><NakshatraDetails featureData={featureData} selection={selection} onSelect={setSelection} /></div>}
      </div>
    </div>

    {displayOrder.length > 0 && <div><h3 className="font-semibold text-maroon-900">Returned natal planets · select a planet or Nakshatra</h3><div className="mt-2 overflow-x-auto rounded-lg border border-gold-500/20"><table className="w-full min-w-[42rem] text-left text-xs"><thead className="bg-ivory-100"><tr><th className="p-2">Graha</th><th className="p-2">Rashi / degree</th><th className="p-2">House</th><th className="p-2">Nakshatra</th><th className="p-2">Pada</th></tr></thead><tbody className="divide-y divide-gold-500/15">{displayOrder.map((planet) => <tr key={planet.name}><td className="p-2"><SelectableLabel label={`Explore ${planet.name}`} selected={selection?.type === 'planet' && selection.planet === planet.name} onClick={() => selectPlanet(planet.name)}>{planet.name}</SelectableLabel></td><td className="p-2">{displayValue(planet.sign)} · {degrees(planet.degreeInSign, 3)}</td><td className="p-2">{displayValue(planet.house)}</td><td className="p-2"><SelectableLabel label={`Explore ${planet.nakshatra || 'unavailable Nakshatra'}`} onClick={() => planet.nakshatra && setSelection({ type: 'nakshatra', nakshatra: planet.nakshatra })}>{displayValue(planet.nakshatra)}</SelectableLabel></td><td className="p-2">{displayValue(planet.pada)}</td></tr>)}</tbody></table></div></div>}

    {currentNakshatra && <div className="rounded-lg bg-ivory-100 p-3 text-xs"><span className="text-[10px] text-earth-600">Returned Moon Nakshatra</span><p className="mt-1"><SelectableLabel label={`Explore Moon Nakshatra ${currentNakshatra}`} onClick={() => setSelection({ type: 'nakshatra', nakshatra: currentNakshatra })}>{currentNakshatra} · Pada {displayValue(featureData?.birthSummary?.moonNakshatra?.pada)}</SelectableLabel></p></div>}

    {Array.isArray(transit?.positions) && transit.positions.length > 0 && <div><h3 className="font-semibold text-maroon-900">{savedSnapshot ? 'Saved transit snapshot' : 'Current transit snapshot'} · select a planet</h3><p className="mt-1 text-[10px] text-earth-600">{savedSnapshot ? 'Saved calculation snapshot from' : 'Server-calculated at'} {displayValue(transit.calculatedAt)}. Sidereal positions only; no transit-house placements or event/personal predictions are inferred.</p><div className="mt-2 overflow-x-auto rounded-lg border border-gold-500/20"><table className="w-full min-w-[36rem] text-left text-xs"><thead className="bg-ivory-100"><tr><th className="p-2">Graha</th><th className="p-2">Longitude</th><th className="p-2">Rashi</th><th className="p-2">Degree</th><th className="p-2">Motion</th></tr></thead><tbody className="divide-y divide-gold-500/15">{transit.positions.map((planet) => <tr key={planet.name}><td className="p-2"><SelectableLabel label={`Explore transit and natal ${planet.name}`} selected={selection?.type === 'planet' && selection.planet === planet.name} onClick={() => selectPlanet(planet.name)}>{planet.name}</SelectableLabel></td><td className="p-2">{degrees(planet.longitude)}</td><td className="p-2">{displayValue(planet.sign)}</td><td className="p-2">{degrees(planet.degreeInSign, 3)}</td><td className="p-2">{displayValue(planet.motionDirection)}</td></tr>)}</tbody></table></div></div>}

    <p className="border-t border-gold-500/20 pt-3 text-[10px] leading-relaxed text-earth-600">Only server-returned values are displayed. Current membership gates apply to each field; this view does not fetch other users' saved charts. The local Drik-style approximation is not ephemeris-certified. Detailed classical interpretations, validated strength analysis, transit-house relationships, predictions and remedies are not generated.</p>
  </section>;
}
