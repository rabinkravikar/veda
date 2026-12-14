import { getAgeIndexedDashaTimeline, getReturnedVargaCharts, getTransitNatalSameSignComparison } from './jyotisha-explorer-data.js';
import { hasProfessionalEphemerisCertification } from './jyotisha-certification.js';
import { buildValidatedCurrentTransitSnapshot } from './jyotisha-transit-snapshot.js';
import { buildWholeSignTransitHouseProjection } from '../../../shared/jyotisha-transit-projection.js';
import { classifyParashariSignDignity, PARASHARI_DIGNITY_CATEGORY_LABELS } from '../../../shared/jyotisha-planetary-dignity.js';
import { buildParashariCombustionFacts, validateParashariCombustionFacts } from '../../../shared/jyotisha-combustion.js';
import { buildCurrentSaturnMoonTransitClassification, formatSaturnMoonTransitClassification } from '../../../shared/jyotisha-saturn-moon-transit.js';
import { validateAshtottariDashaFacts } from '../../../shared/ashtottari-dasha.js';
import { buildAshtottariPratyantardashaBreakdown } from '../../../shared/ashtottari-pratyantardasha.js';
import { getKundaliGenderLabel, isKundaliGenderValue } from '../../../shared/jyotisha-gender.js';
import { inspectVimshottariDashaSnapshot } from '../../../shared/jyotisha-dasha-snapshot.js';
import { JYOTISHA_PLANETARY_METHOD_ACCURACY, JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY } from '../../../shared/jyotisha-disclosures.js';

const LABELS = Object.freeze({
  birthName: 'Name', birthGender: 'Gender (user-provided metadata)', birthDateAd: 'Birth date · Gregorian / AD', birthDateBs: 'Birth date · Bikram Sambat / BS',
  birthTime: 'Local birth time', birthCountry: 'Country', birthPlace: 'Birthplace', latitude: 'Latitude', longitude: 'Longitude',
  timezone: 'IANA timezone', calculationMethod: 'Calculation method', ayanamsha: 'Ayanamsha', reportDate: 'Report date', reportId: 'Saved report ID',
  lagna: 'Lagna', moonSign: 'Moon sign', moonNakshatra: 'Moon Nakshatra',
  planetaryLongitude: 'Sidereal longitude', planetarySign: 'Rashi / sign', planetaryDegree: 'Degree in sign', planetaryHouse: 'Whole-sign house',
  planetaryNakshatra: 'Nakshatra', planetaryPada: 'Pada', planetaryMotionDirection: 'Motion estimate',
  planetaryDailyMotion: 'Daily motion estimate (°/day)',
  planetaryDignity: 'Limited BPHS sign / degree category',
  planetaryCombustion: 'Combustion status · BPHS Chapter 92, verse 2',
});

const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const present = (value) => value !== null && value !== undefined && String(value).trim() !== '';
const fmt = (value) => typeof value === 'number' && Number.isFinite(value) ? String(value) : present(value) ? String(value) : '';
const enabled = (options, key) => options?.[key] !== false;
const row = (label, value) => present(value) ? `<tr><th>${esc(label)}</th><td>${esc(value)}</td></tr>` : '';
const section = (title, body, className = '') => body ? `<section${className ? ` class="${esc(className)}"` : ''}><h2>${esc(title)}</h2>${body}</section>` : '';
const table = (headers, rows) => rows.length ? `<div class="table-wrap"><table><thead><tr>${headers.map((header) => `<th>${esc(header)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '';

export const buildJyotishaPdfHtml = ({ featureData = {}, engine = {}, calculationManifest = null, pdfContent = {}, generatedAt, reportId, savedSnapshot = false } = {}) => {
  const exactDashaDatesAvailable = hasProfessionalEphemerisCertification(calculationManifest);
  const birth = featureData.birthSummary || {};
  const birthRows = [
    ['birthName', birth.name],
    ['birthGender', isKundaliGenderValue(birth.gender) ? getKundaliGenderLabel(birth.gender, 'en') : ''],
    ['birthDateAd', birth.birthDateGregorian || birth.birthDate],
    ['birthDateBs', birth.birthDateBikramSambat],
    ['birthTime', birth.localBirthTime],
    ['birthCountry', birth.country],
    ['birthPlace', birth.city],
    ['latitude', birth.coordinates?.latitude],
    ['longitude', birth.coordinates?.longitude],
    ['timezone', birth.timeZone],
    ['calculationMethod', engine.calculationMethod || birth.calculationMethod],
    ['ayanamsha', birth.ayanamsha ? `${birth.ayanamsha.name || ''}${present(birth.ayanamsha.degrees) ? ` · ${birth.ayanamsha.degrees}°` : ''}` : ''],
    ['reportDate', generatedAt],
    ['reportId', reportId],
    ['lagna', birth.lagna ? [birth.lagna.sign, present(birth.lagna.degreeInSign) ? `${birth.lagna.degreeInSign}°` : '', birth.lagna.nakshatra, birth.lagna.pada ? `Pada ${birth.lagna.pada}` : ''].filter(Boolean).join(' · ') : ''],
    ['moonSign', birth.moonRashi],
    ['moonNakshatra', birth.moonNakshatra ? [birth.moonNakshatra.name, birth.moonNakshatra.pada ? `Pada ${birth.moonNakshatra.pada}` : ''].filter(Boolean).join(' · ') : ''],
  ].filter(([key]) => key === 'birthGender' ? pdfContent?.birthGender === true : enabled(pdfContent, key))
    .map(([key, value]) => row(LABELS[key], fmt(value))).join('');
  const birthSection = section('Birth information and calculation', birthRows ? `<table class="key-values"><tbody>${birthRows}</tbody></table>` : '');

  const charts = getReturnedVargaCharts(featureData).filter((chart) => enabled(pdfContent, `chart${chart.division}`));
  const chartSections = charts.map((chart) => {
    const houses = Array.isArray(chart.houses) ? chart.houses : [];
    const placementByPlanet = new Map((Array.isArray(chart.placements) ? chart.placements : []).map((placement) => [placement.planet, placement]));
    const rows = houses.map((house) => {
      const planets = Array.isArray(house.planets) ? house.planets : [];
      const placementDetails = planets.map((planet) => {
        const placement = placementByPlanet.get(planet);
        return placement ? `${planet}${present(placement.degreeInVarga) ? ` · ${placement.degreeInVarga}°` : ''}` : planet;
      }).join(', ');
      return `<tr><td>${esc(house.house ?? '')}${house.isLagna ? ' · Lagna' : ''}</td><td>${esc(house.sign || '')}</td><td>${esc(placementDetails)}</td></tr>`;
    });
    return section(`${chart.division} · returned house and sign layout`, table(['House', 'Sign', 'Returned planets / varga degree'], rows));
  }).join('');

  const positions = Array.isArray(featureData.planetaryPositions) ? featureData.planetaryPositions : [];
  const dignityRequested = pdfContent.planetaryDignity === true;
  const combustionRequested = pdfContent.planetaryCombustion === true;
  const combustionFacts = combustionRequested
    ? validateParashariCombustionFacts(featureData.planetaryCombustion, positions.length ? positions : null)
      || buildParashariCombustionFacts(positions)
    : null;
  const combustionByPlanet = new Map((combustionFacts?.facts || []).map((fact) => [fact.name, fact]));
  const printablePositions = positions.length ? positions : (combustionFacts?.facts || []).map(({ name }) => ({ name }));
  const dignityByPlanet = new Map();
  if (dignityRequested) {
    for (const planet of positions) {
      const name = fmt(planet?.name);
      const category = classifyParashariSignDignity({
        name,
        sign: fmt(planet?.sign),
        degreeInSign: planet?.degreeInSign,
        longitude: planet?.longitude,
      });
      if (name && category && category !== 'not_in_seven_graha_scheme') dignityByPlanet.set(name, category);
    }
  }
  const planetColumns = [
    ['planetaryLongitude', 'longitude'], ['planetarySign', 'sign'], ['planetaryDegree', 'degreeInSign'],
    ['planetaryHouse', 'house'], ['planetaryNakshatra', 'nakshatra'], ['planetaryPada', 'pada'],
    ['planetaryMotionDirection', 'motionDirection'], ['planetaryDailyMotion', 'dailyMotionDegPerDay'],
  ].filter(([key]) => enabled(pdfContent, key));
  if (dignityRequested) planetColumns.push(['planetaryDignity', 'dignity']);
  if (combustionRequested) planetColumns.push(['planetaryCombustion', 'combustion']);
  const availablePlanetColumns = planetColumns.filter(([key, property]) => key === 'planetaryDignity'
    ? dignityByPlanet.size > 0
    : key === 'planetaryCombustion'
      ? combustionByPlanet.size > 0
    : positions.some((planet) => present(planet?.[property])));
  const planetRows = printablePositions.map((planet) => {
    const values = availablePlanetColumns.map(([key, property]) => {
      if (key === 'planetaryDignity') {
        const category = dignityByPlanet.get(fmt(planet?.name));
        return `<td>${esc(category ? PARASHARI_DIGNITY_CATEGORY_LABELS[category][0] : '')}</td>`;
      }
      if (key === 'planetaryCombustion') {
        const fact = combustionByPlanet.get(fmt(planet?.name));
        const status = fact?.status === 'combust' ? 'Combust' : fact ? 'Not combust' : '';
        return `<td>${esc(fact ? `${status} · ${fmt(fact.separationDegrees)}° / ${fmt(fact.orbDegrees)}°` : '')}</td>`;
      }
      const value = planet[property];
      return `<td>${esc(key === 'planetaryDailyMotion' && present(value) ? `${fmt(value)}°/day` : fmt(value))}</td>`;
    });
    return `<tr><th>${esc(planet.name || '')}</th>${values.join('')}</tr>`;
  });
  const planetTable = positions.length && availablePlanetColumns.length
    ? table(['Graha', ...availablePlanetColumns.map(([key]) => LABELS[key])], planetRows)
    : '';
  const dignityNote = dignityRequested
    ? `<p class="caption">${esc(dignityByPlanet.size
      ? 'Limited seven-graha classification from BPHS Chapter 3, verses 49–54, applied to returned local positions. Positions are approximate; this is not an overall strength or affliction assessment. Rahu and Ketu are not classified by this table.'
      : 'The selected dignity field could not be classified because valid returned sign/degree positions were unavailable.')}</p>`
    : '';
  const combustionNote = combustionRequested
    ? `<p class="caption">${esc(combustionByPlanet.size
      ? 'BPHS Chapter 92, verse 2 single-orb convention; combust only when shortest circular Sun separation is strictly less than the listed orb. The same orb is used regardless of motion direction. Returned positions are approximate; this is not a strength, affliction, or prediction assessment.'
      : 'The selected combustion field could not be classified because valid returned planetary longitudes were unavailable.')}</p>`
    : '';
  const planetaryDisclosure = planetTable || dignityNote || combustionNote
    ? `<p class="caption">${esc(JYOTISHA_PLANETARY_METHOD_ACCURACY.en)}</p>`
    : '';
  const planetarySection = section('Returned natal planetary data · local approximation', `${planetaryDisclosure}${planetTable}${dignityNote}${combustionNote}`);

  const dasha = featureData.vimshottariDasha;
  const currentSnapshot = inspectVimshottariDashaSnapshot(dasha);
  const currentStack = currentSnapshot.status === 'valid' ? dasha?.current : null;
  const dashaRows = [];
  let ageTimelineSection = '';
  let dashaDateDisclosure = '';
  let dashaSnapshotDisclosure = '';
  if (dasha && enabled(pdfContent, 'vimshottariDasha')) {
    dashaDateDisclosure = `<p class="caption">${esc(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.en)}</p>${!exactDashaDatesAvailable ? '<p class="caption">Exact Dasha date boundaries are hidden because this calculation is not independently ephemeris-certified.</p>' : ''}`;
    if (currentSnapshot.asOf) dashaSnapshotDisclosure += `<p class="caption">Dasha calculation timestamp (UTC): ${esc(currentSnapshot.asOf)}. This timestamp records when the local calculation selected the stack; it is not ephemeris validation or prediction eligibility.</p>`;
    if (currentSnapshot.status === 'stale') dashaSnapshotDisclosure += '<p class="caption">Current-period values are omitted because the returned boundaries no longer contain this report-generation time.</p>';
    if (currentSnapshot.status === 'unverifiable') dashaSnapshotDisclosure += '<p class="caption">Current-period values are omitted because timestamp or period-boundary checks are missing, invalid, or inconsistent.</p>';
    if (dasha.birthMahadashaLord) dashaRows.push(row('Birth Mahadasha lord', dasha.birthMahadashaLord));
    if (present(dasha.birthMahadashaBalanceYears)) dashaRows.push(row('Birth balance (years)', dasha.birthMahadashaBalanceYears));
    for (const [label, stack] of [['Period at birth', dasha.atBirth], ['Period at calculation time', currentStack]]) {
      for (const [level, period] of Object.entries(stack || {})) dashaRows.push(row(`${label} · ${level}`, period?.lord ? `${period.lord}${exactDashaDatesAvailable ? ` · ${period.start || ''} – ${period.end || ''}` : ''}` : ''));
    }
    const timeline = getAgeIndexedDashaTimeline(featureData);
    if (timeline) {
      const timezone = featureData.birthSummary?.timeZone || 'UTC';
      let displayTimezone = timezone;
      let dateFormatter;
      if (exactDashaDatesAvailable) {
        try {
          dateFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
        } catch {
          displayTimezone = 'UTC';
          dateFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
        }
      }
      const timelineRows = [];
      const addTimelineRow = (level, period, parents = '') => {
        const ageRange = `${period.ageStartYears.toFixed(2)}–${period.ageEndYears.toFixed(2)} years${period.startsBeforeBirth ? ' · running at birth' : ''}${period.endsAfterHorizon ? ' · continues beyond age 120' : ''}`;
        const dates = exactDashaDatesAvailable ? `${dateFormatter.format(new Date(period.start))} – ${dateFormatter.format(new Date(period.end))}` : '';
        timelineRows.push(`<tr><td>${esc(level)}</td><th>${esc(period.lord)}</th><td>${esc(parents)}</td><td>${esc(ageRange)}</td>${exactDashaDatesAvailable ? `<td>${esc(dates)}</td>` : ''}</tr>`);
      };
      for (const maha of timeline.periods) {
        addTimelineRow('Mahadasha', maha);
        for (const antar of maha.antardashas) {
          addTimelineRow('Antardasha', antar, maha.lord);
          for (const pratyantar of antar.pratyantardashas) addTimelineRow('Pratyantardasha', pratyantar, `${maha.lord} / ${antar.lord}`);
        }
      }
      const timelineHeaders = ['Level', 'Lord', 'Mahadasha / Antardasha', 'Age range', ...(exactDashaDatesAvailable ? [`Local period (${displayTimezone})`] : [])];
      ageTimelineSection = section('Age-indexed Vimshottari timeline · birth to age 120', `<p class="caption">Age is elapsed time from the exact birth instant in 365.2425-day calculation years. Timing values only; no life-event outcome is inferred. ${esc(dasha.calculationConvention || '')}</p>${table(timelineHeaders, timelineRows)}`, 'dasha-timeline');
    }
  }
  const dashaSection = section('Returned Vimshottari periods', `${dashaDateDisclosure}${dashaSnapshotDisclosure}${dashaRows.length ? `<table class="key-values"><tbody>${dashaRows.join('')}</tbody></table>` : ''}${ageTimelineSection}`);
  const ashtottari = validateAshtottariDashaFacts(featureData.ashtottariDasha);
  const ashtottariPratyantardashaGroups = ashtottari?.status === 'available'
    ? buildAshtottariPratyantardashaBreakdown(ashtottari.birthMahadashaLord)
    : [];
  const ashtottariPratyantardashaRows = ashtottariPratyantardashaGroups.flatMap((group) => group.pratyantardashas.map((period) => (
    `<tr><th>${esc(group.antardashaLord)}</th><td>${esc(period.lord)}</td><td>${esc(fmt(period.durationYears))}</td></tr>`
  )));
  const legacyAshtottariDisclosure = ashtottari?.legacyBalanceScope === 'birth_nakshatra_share_only'
    ? '<p class="caption">Legacy v1 snapshot: elapsed and balance values cover only the share of the birth Nakshatra, not the full birth Mahadasha. The saved values are preserved as recorded.</p>'
    : '';
  const ashtottariSection = pdfContent?.ashtottariDasha === true && ashtottari
    ? ashtottari.status === 'not_applicable'
      ? section('Ashtottari Dasha · numeric facts only', '<p class="caption">Not applicable: the BPHS Chapter 46 verse 17 Rahu condition is not met.</p>')
      : section('Ashtottari Dasha · numeric facts only', `
        <p class="caption">BPHS Chapter 46 numeric sequence and birth balance plus Chapter 51 verses 1–2 numeric Antardasha and nested Pratyantardasha durations. The local Moon longitude uses a longitude-fraction model for the special Uttara Ashadha/Abhijit/Shravana spans. Verse 23 day/night-paksha and chart-conditional Moon/Mercury classifications are not evaluated. No exact dates, period results, or predictions are included.</p>
        ${legacyAshtottariDisclosure}
        ${table(['Birth fact', 'Value'], [row('Birth Moon Nakshatra', ashtottari.birthNakshatraName), row('Birth Mahadasha', `${ashtottari.birthMahadashaLord} · ${ashtottari.birthMahadashaYears} years`), row('Elapsed at birth (years)', ashtottari.birthMahadashaElapsedYears), row('Birth balance (years)', ashtottari.birthMahadashaBalanceYears), row('Cycle length (years)', ashtottari.cycleYears)])}
        ${table(['108-year Mahadasha order', 'Years'], ashtottari.mahadashaSequence.map(({ lord, years }) => `<tr><th>${esc(lord)}</th><td>${esc(fmt(years))}</td></tr>`))}
        <p class="caption">Birth-Mahadasha Antardasha duration = major-period years × subperiod-lord years ÷ 108; the sequence starts with the Mahadasha lord.</p>
        ${table(['Birth-Mahadasha Antardasha', 'Years'], ashtottari.birthMahadashaAntardashas.map(({ lord, durationYears }) => `<tr><th>${esc(lord)}</th><td>${esc(fmt(durationYears))}</td></tr>`))}
        <p class="caption">Pratyantardasha duration = Antardasha years × subperiod-lord years ÷ 108; each sequence starts with its parent Antardasha lord (BPHS Chapter 51.1–2).</p>
        ${table(['Birth-Mahadasha Antardasha', 'Pratyantardasha', 'Years'], ashtottariPratyantardashaRows)}
      `)
    : '';

  const ashtakavarga = featureData.ashtakavarga;
  const bavRows = ashtakavarga?.bhinnaAshtakavarga && Array.isArray(ashtakavarga.signOrder)
    ? Object.entries(ashtakavarga.bhinnaAshtakavarga).map(([planet, values]) => `<tr><th>${esc(planet)} BAV</th>${(Array.isArray(values) ? values : []).map((value) => `<td>${esc(fmt(value))}</td>`).join('')}</tr>`)
    : [];
  const sav = Array.isArray(ashtakavarga?.sarvashtakavarga) ? ashtakavarga.sarvashtakavarga : [];
  if (sav.length) bavRows.push(`<tr><th>SAV</th>${sav.map((value) => `<td>${esc(fmt(value))}</td>`).join('')}</tr>`);
  const avHeaders = ashtakavarga?.signOrder && Array.isArray(ashtakavarga.signOrder) ? ['Graha / Rashi', ...ashtakavarga.signOrder] : [];
  const ashtakavargaSection = enabled(pdfContent, 'ashtakavarga') && avHeaders.length ? section('Numeric Ashtakavarga · no interpretation', table(avHeaders, bavRows)) : '';

  const transit = buildValidatedCurrentTransitSnapshot(featureData.currentTransits, { includeMotion: true });
  const d1PdfEnabled = enabled(pdfContent, 'chartD1');
  const transitHouseProjection = transit && d1PdfEnabled ? buildWholeSignTransitHouseProjection(featureData.d1Chart, featureData.currentTransits) : null;
  const saturnMoonClassification = transit && d1PdfEnabled
    ? buildCurrentSaturnMoonTransitClassification(featureData.d1Chart, featureData.currentTransits)
    : null;
  const saturnMoonLabel = formatSaturnMoonTransitClassification(saturnMoonClassification);
  const sameSignRequested = enabled(pdfContent, 'transitNatalSameSign');
  const sameSignComparison = enabled(pdfContent, 'currentTransits') && d1PdfEnabled && sameSignRequested
    ? getTransitNatalSameSignComparison(featureData)
    : null;
  const dailyMotionEnabled = enabled(pdfContent, 'currentTransits') && enabled(pdfContent, 'planetaryDailyMotion');
  const hasDailyMotion = dailyMotionEnabled && transit?.positions.some((planet) => Number.isFinite(planet.dailyMotionDegPerDay));
  const transitHouseByPlanet = new Map((transitHouseProjection?.positions || []).map((placement) => [placement.name, placement]));
  const sameSignByPlanet = new Map((sameSignComparison?.positions || []).map((placement) => [placement.name, placement]));
  const transitHeaders = ['Graha', 'Longitude', 'Sign', 'Degree', 'Motion', ...(hasDailyMotion ? [LABELS.planetaryDailyMotion] : []), 'Whole-sign house from Lagna', 'Whole-sign house from Moon', ...(sameSignComparison ? ['Natal planets in the same sign'] : [])];
  const transitTable = transit
    ? table(transitHeaders, transit.positions.map((planet) => {
      const house = transitHouseByPlanet.get(planet.name);
      const sameSign = sameSignByPlanet.get(planet.name);
      const sameSignCell = sameSignComparison ? `<td>${esc(sameSign?.natalPlanetsSameSign.join(', ') || 'None')}</td>` : '';
      const motionSpeedCell = hasDailyMotion ? `<td>${esc(Number.isFinite(planet.dailyMotionDegPerDay) ? fmt(planet.dailyMotionDegPerDay) : '—')}</td>` : '';
      return `<tr><th>${esc(planet.name || '')}</th><td>${esc(fmt(planet.longitude))}</td><td>${esc(fmt(planet.sign))}</td><td>${esc(fmt(planet.degreeInSign))}</td><td>${esc(fmt(planet.motionDirection))}</td>${motionSpeedCell}<td>${esc(fmt(house?.fromLagna ?? '—'))}</td><td>${esc(fmt(house?.fromMoon ?? '—'))}</td>${sameSignCell}</tr>`;
    }))
    : '';
  const transitUnavailable = featureData.currentTransits != null && !transit
    ? '<p class="empty">Returned transit data did not pass validation; no transit values were included.</p>'
    : '';
  const transitHouseDisclosure = transit
    ? transitHouseProjection
      ? `<p class="caption">Whole-sign houses count from validated D1 Lagna (${esc(transitHouseProjection.referenceSigns.lagna)}) and Moon (${esc(transitHouseProjection.referenceSigns.moon)}) signs. Numeric placement only; no outcomes are inferred.</p>`
      : '<p class="empty">D1-derived houses are unavailable because D1 is not enabled for this PDF or validated D1 references are unavailable.</p>'
    : '';
  const transitSameSignDisclosure = sameSignComparison
    ? '<p class="caption">Same-sign matches compare validated signs only; they do not assert conjunction, aspect, timing or outcomes.</p>'
    : transit && sameSignRequested
      ? '<p class="empty">The natal same-sign comparison is unavailable because D1 is not enabled for this PDF or the validated D1 snapshot is unavailable.</p>'
      : '';
  const transitMotionDisclosure = hasDailyMotion
    ? '<p class="caption">Daily-motion values are centered 24-hour differences of locally calculated sidereal longitudes. Rahu/Ketu use mean-node motion; estimates can blur near stations and are not ephemeris-certified. No station or event dates are inferred.</p>'
    : '';
  const transitSaturnMoonClassification = transit
    ? `<p class="caption"><strong>Saturn / natal Moon sign-count at this transit snapshot:</strong> ${saturnMoonLabel ? esc(saturnMoonLabel.en) : 'Unavailable because D1 is not enabled for this PDF or validated natal Moon and Saturn transit signs are unavailable.'}</p><p class="caption">Common sign-count convention only: Sade Sati uses Saturn in the 12th, 1st, or 2nd sign from natal Moon; Dhaiya uses the 4th or 8th. No dates, durations, or outcomes are inferred.</p>`
    : '';
  const transitSection = enabled(pdfContent, 'currentTransits')
    ? section(savedSnapshot ? 'Saved transit snapshot' : 'Current transit snapshot', transit ? `<p class="caption">Server snapshot time: ${esc(fmt(transit.calculatedAt))}</p>${transitHouseDisclosure}${transitSaturnMoonClassification}${transitSameSignDisclosure}${transitMotionDisclosure}${transitTable}` : transitUnavailable)
    : '';

  const chartFacts = enabled(pdfContent, 'introductoryInterpretation') ? featureData.introductoryInterpretation?.text : '';
  const chartFactsSection = section('Calculated chart facts · non-AI', present(chartFacts) ? `<p>${esc(chartFacts)}</p><p class="caption">Server-returned chart labels only; no AI-generated interpretation, prediction, or advice.</p>` : '');
  const contents = [birthSection, ...chartSections, planetarySection, dashaSection, ashtottariSection, ashtakavargaSection, transitSection, chartFactsSection].filter(Boolean).join('');
  const disclosure = engine.validation || 'The local astronomical values are approximate and have not been independently ephemeris-certified.';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jyotisha chart · printable PDF</title><style>
    *{box-sizing:border-box}body{font:14px/1.5 Arial,sans-serif;color:#2c2520;margin:0;padding:32px;background:#fff}header{border-bottom:2px solid #7a312c;margin-bottom:24px;padding-bottom:16px}h1{font-size:24px;color:#5b2421;margin:0}h2{font-size:17px;color:#5b2421;margin:0 0 10px}section{margin:0 0 22px;break-inside:avoid}.dasha-timeline{break-inside:auto;page-break-inside:auto}.dasha-timeline thead{display:table-header-group}.dasha-timeline tr{break-inside:avoid;page-break-inside:avoid}p{margin:7px 0}.caption{font-size:11px;color:#61564f}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #d9c9a6;padding:6px;text-align:left;vertical-align:top}thead{background:#f6efd9}tbody th{background:#fbf8ef}.key-values{max-width:780px}.key-values th{width:30%}.table-wrap{overflow:visible}.disclosure{border-top:1px solid #d9c9a6;padding-top:12px;font-size:10px;color:#61564f}.empty{border:1px solid #e0c88e;background:#fff8e6;padding:12px}@media print{body{padding:12mm}section{break-inside:avoid}.dasha-timeline{break-inside:auto;page-break-inside:auto}.table-wrap{overflow:visible}a{color:inherit;text-decoration:none}}@page{size:auto;margin:12mm}
    </style></head><body><header><h1>Jyotisha chart</h1><p class="caption">Printable view · server-returned values selected by the Master Admin are included; D1-derived houses, same-sign natal/transit matches, and the snapshot-only Sade Sati/Dhaiya label appear only when their PDF fields and validated inputs are enabled.</p></header>${contents || '<p class="empty">No selected PDF fields are present in this result under the current access settings.</p>'}<p class="disclosure">${esc(disclosure)} No personal predictions, transit dates, remedies, or astronomical positions are added. Choose “Save as PDF” in the browser print dialog to create a PDF file.</p></body></html>`;
};

export const openJyotishaPdfPrintView = (options, browserWindow = window) => {
  const printWindow = browserWindow.open('', '_blank', 'width=980,height=760');
  if (!printWindow) return false;
  printWindow.document.open();
  printWindow.document.write(buildJyotishaPdfHtml(options));
  printWindow.document.close();
  browserWindow.setTimeout(() => {
    if (!printWindow.closed) {
      printWindow.focus();
      printWindow.print();
    }
  }, 350);
  return true;
};
