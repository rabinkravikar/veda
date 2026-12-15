import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { buildJyotishaCareerEvidence, CAREER_EVIDENCE_HOUSES } from '../src/utils/jyotisha-career-evidence.js';
import { buildJyotishaRelationshipEvidence } from '../src/utils/jyotisha-relationship-evidence.js';
import { buildJyotishaTopicOutlooks } from '../src/utils/jyotisha-topic-evidence.js';
import { buildCurrentPratyantardashaContext } from '../src/utils/jyotisha-pratyantardasha-context.js';
import { buildJyotishaReportPreview } from '../src/utils/jyotisha-report-preview.js';
import { getAvailableJyotishaQuestionChartFactors, getJyotishaQuestionFactTargets, routeJyotishaQuestion } from '../src/utils/jyotisha-question-routing.js';
import { canViewPremiumPredictionOutlooks, hasVerifiedPremiumPredictionAccess } from '../src/utils/jyotisha-report-access.js';
import { projectAssignedJyotishaReportView } from '../../backend/src/services/jyotisha-report-projection.service.js';
import { calculateYoginiDashaFacts } from '../../shared/yogini-dasha.js';

const RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const RASHI_LORDS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];
const degrees = [29.125, 12.5, 8.75, 17.25, 2.5, 21.125, 4.75, 28.9, 1.1];
const longitudeFor = (signIndex, degree) => signIndex * 30 + degree;
const nakshatraFor = (longitude) => {
  const span = 360 / 27;
  const index = Math.min(26, Math.floor(longitude / span));
  return {
    name: NAKSHATRAS[index],
    pada: Math.floor((longitude - index * span) / (span / 4)) + 1,
  };
};

const planetaryPositions = () => PLANETS.map((name, index) => {
  const signIndex = index;
  const longitude = longitudeFor(signIndex, degrees[index]);
  const nakshatra = nakshatraFor(longitude);
  return {
    name,
    longitude,
    signIndex,
    sign: RASHIS[signIndex],
    degreeInSign: degrees[index],
    signLord: RASHI_LORDS[signIndex],
    nakshatra: nakshatra.name,
    pada: nakshatra.pada,
    house: signIndex + 1,
  };
});

const chartFor = (division, offset = 0) => {
  const planetSigns = new Map(PLANETS.map((planet, index) => [planet, (index + offset) % 12]));
  return {
    division,
    ascendantSignIndex: 0,
    ascendantSign: RASHIS[0],
    houses: RASHIS.map((sign, index) => ({
      house: index + 1,
      signIndex: index,
      sign,
      isLagna: index === 0,
      planets: PLANETS.filter((planet) => planetSigns.get(planet) === index),
    })),
    placements: PLANETS.map((planet) => ({ planet, sign: RASHIS[planetSigns.get(planet)] })),
  };
};

const period = (lord, start, end) => ({ lord, start, end });
const stack = (maha, mahaStart, mahaEnd, antar, antarStart, antarEnd, sub, subStart, subEnd) => ({
  mahadasha: period(maha, mahaStart, mahaEnd),
  antardasha: period(antar, antarStart, antarEnd),
  pratyantardasha: period(sub, subStart, subEnd),
});

const validTransits = () => ({
  calculatedAt: '2026-12-08T12:00:00.000Z',
  positions: PLANETS.map((name, index) => {
    const longitude = 1.25 + index * 41.25;
    const signIndex = Math.floor(longitude / 30);
    return {
      name,
      longitude,
      signIndex,
      sign: RASHIS[signIndex],
      degreeInSign: Math.round((longitude - signIndex * 30) * 1000) / 1000,
    };
  }),
});

const validData = () => {
  const asOf = new Date();
  const start = new Date(asOf.getTime() - 86400000).toISOString();
  const end = new Date(asOf.getTime() + 86400000 * 365).toISOString();
  return {
  birthSummary: { birthDate: '2000-01-01', timeZone: 'UTC' },
  planetaryPositions: planetaryPositions(),
  d1Chart: chartFor('D1'),
  d9Chart: chartFor('D9', 3),
  d10Chart: chartFor('D10', 5),
  extendedDivisionalCharts: [chartFor('D2', 2)],
  vimshottariDasha: {
    asOf: asOf.toISOString(),
    birthMahadashaLord: 'Venus',
    birthMahadashaBalanceYears: 5.5,
    atBirth: stack('Venus', '2000-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z', 'Sun', '2000-01-01T00:00:00.000Z', '2002-01-01T00:00:00.000Z', 'Mars', '2000-01-01T00:00:00.000Z', '2001-01-01T00:00:00.000Z'),
    current: stack('Jupiter', '2024-01-01T00:00:00.000Z', '2040-01-01T00:00:00.000Z', 'Mars', start, end, 'Venus', start, end),
    upcomingMahadashas: [
      period('Jupiter', '2024-01-01T00:00:00.000Z', '2040-01-01T00:00:00.000Z'),
      period('Saturn', '2040-01-01T00:00:00.000Z', '2059-01-01T00:00:00.000Z'),
    ],
  },
  currentTransits: validTransits(),
  };
};

const moveChartPlanetToHouse = (chart, planet, houseNumber) => {
  const sourceHouse = chart.houses.find((house) => house.planets.includes(planet));
  const targetHouse = chart.houses.find((house) => house.house === houseNumber);
  sourceHouse.planets = sourceHouse.planets.filter((name) => name !== planet);
  targetHouse.planets.push(planet);
  const placement = chart.placements?.find((item) => item.planet === planet);
  if (placement) {
    placement.signIndex = targetHouse.signIndex;
    placement.sign = targetHouse.sign;
  }
};

const moveD1PlanetToSign = (data, planet, signIndex) => {
  const chart = data.d1Chart;
  const position = data.planetaryPositions.find((item) => item.name === planet);
  const sourceHouse = chart.houses.find((house) => house.planets.includes(planet));
  const targetHouse = chart.houses.find((house) => house.signIndex === signIndex);
  sourceHouse.planets = sourceHouse.planets.filter((name) => name !== planet);
  targetHouse.planets.push(planet);
  const chartPlacement = chart.placements.find((item) => item.planet === planet);
  if (chartPlacement) chartPlacement.sign = targetHouse.sign;
  const longitude = signIndex * 30 + position.degreeInSign;
  const nakshatra = nakshatraFor(longitude);
  Object.assign(position, {
    longitude,
    signIndex,
    sign: targetHouse.sign,
    signLord: RASHI_LORDS[signIndex],
    house: targetHouse.house,
    nakshatra: nakshatra.name,
    pada: nakshatra.pada,
  });
};

test('career evidence maps the requested D1 houses to returned signs, house lords, and actual planets', () => {
  const evidence = buildJyotishaCareerEvidence(validData());
  assert.deepEqual(CAREER_EVIDENCE_HOUSES, [1, 2, 3, 6, 9, 10, 11]);
  assert.deepEqual(evidence.houses.map(({ house }) => house), CAREER_EVIDENCE_HOUSES);
  assert.deepEqual(evidence.houses.map(({ house, sign, lord }) => [house, sign, lord]), [
    [1, 'Mesha', 'Mars'],
    [2, 'Vrishabha', 'Venus'],
    [3, 'Mithuna', 'Mercury'],
    [6, 'Kanya', 'Mercury'],
    [9, 'Dhanu', 'Jupiter'],
    [10, 'Makara', 'Saturn'],
    [11, 'Kumbha', 'Saturn'],
  ]);
  assert.equal(evidence.houses[0].planets[0], 'Sun');
  assert.equal(evidence.d1Available, true);
  assert.equal(evidence.d9Available, true);
  assert.equal(evidence.d10Available, true);
  assert.deepEqual(evidence.otherCharts, ['D2']);
  assert.equal(evidence.validatedPlanetaryPositions.length, PLANETS.length);
  assert.deepEqual(evidence.validatedPlanetaryPositions.map(({ name }) => name), PLANETS);
  assert.deepEqual(evidence.planets.find((item) => item.planet === 'Saturn').placements.map(({ division }) => division), ['D1', 'D2', 'D9', 'D10']);
});

test('career evidence uses the validated seven-graha roles and exposes only returned timing/transit facts', () => {
  const evidence = buildJyotishaCareerEvidence(validData());
  assert.deepEqual(evidence.charaKarakas.map(({ role, planet }) => [role, planet]), [
    ['Atmakaraka', 'Sun'],
    ['Amatyakaraka', 'Venus'],
  ]);
  assert.equal(evidence.dasha.current.mahadasha.lord, 'Jupiter');
  assert.deepEqual(evidence.dasha.upcomingMahadashas.map(({ lord }) => lord), ['Saturn']);
  assert.equal(evidence.dasha.upcomingMahadashas[0].ageStartYears, null, 'age range is omitted when no valid age-indexed timeline is returned');
  assert.equal(evidence.currentTransitSnapshot.calculatedAt, '2026-12-08T12:00:00.000Z');
  assert.ok(evidence.currentTransitSnapshot.positions.some((item) => item.name === 'Saturn'));
  assert.equal(evidence.yogaStatus, 'Not calculated: classical yoga rules and exceptions have not been independently validated.');
});

test('question-factor availability follows validated current snapshot, Yogini facts, and returned divisional charts', () => {
  const data = validData();
  const moon = data.planetaryPositions.find(({ name }) => name === 'Moon');
  const nakshatraSpan = 360 / 27;
  data.yoginiDasha = calculateYoginiDashaFacts(
    Math.floor(moon.longitude / nakshatraSpan) + 1,
    (moon.longitude % nakshatraSpan) / nakshatraSpan,
  );
  const evidence = buildJyotishaCareerEvidence(data);
  const factors = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: evidence,
    currentMoonNakshatra: 'Rohini',
    returnedDivisions: evidence.charts.map(({ division }) => division),
  });
  assert.ok(factors.includes('career_karakas'));
  assert.ok(factors.includes('vimshottari_current'));
  assert.ok(factors.includes('yogini_birth_facts'));
  assert.ok(factors.includes('divisional_placements'));
  assert.ok(factors.includes('varga_d9'));
  assert.ok(factors.includes('varga_d10'));

  const noCurrent = validData();
  noCurrent.yoginiDasha = data.yoginiDasha;
  noCurrent.vimshottariDasha.current = null;
  const noCurrentEvidence = buildJyotishaCareerEvidence(noCurrent);
  const noCurrentFactors = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: noCurrentEvidence,
    returnedDivisions: noCurrentEvidence.charts.map(({ division }) => division),
  });
  assert.equal(noCurrentFactors.includes('vimshottari_current'), false);
  assert.equal(noCurrentFactors.includes('yogini_birth_facts'), true, 'numeric birth facts remain separately available when the report section exists');

  const noYogini = validData();
  const noYoginiEvidence = buildJyotishaCareerEvidence(noYogini);
  assert.equal(getAvailableJyotishaQuestionChartFactors({ careerEvidence: noYoginiEvidence }).includes('yogini_birth_facts'), false);

  const missingD9 = validData();
  delete missingD9.d9Chart;
  const missingD9Evidence = buildJyotishaCareerEvidence(missingD9);
  const missingD9Factors = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: missingD9Evidence,
    returnedDivisions: missingD9Evidence.charts.map(({ division }) => division),
  });
  assert.equal(missingD9Factors.includes('varga_d9'), false);
  assert.equal(missingD9Factors.includes('divisional_placements'), true, 'other returned divisions remain available');

  const noDashaSection = validData();
  noDashaSection.yoginiDasha = data.yoginiDasha;
  delete noDashaSection.vimshottariDasha;
  const noDashaEvidence = buildJyotishaCareerEvidence(noDashaSection);
  assert.equal(getAvailableJyotishaQuestionChartFactors({ careerEvidence: noDashaEvidence }).includes('yogini_birth_facts'), false, 'Yogini facts are not routed to a view hidden with the absent report Dasha section');
});

test('chart-fact routes expose only report-validated planetary values and exact returned chart cells', () => {
  const evidence = buildJyotishaCareerEvidence(validData());
  const targets = getJyotishaQuestionFactTargets(evidence);
  const factors = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: evidence,
    returnedDivisions: evidence.charts.map(({ division }) => division),
  });
  for (const key of ['planet_facts', 'rashi_facts', 'house_facts', 'nakshatra_facts', 'pada_facts', 'planet_mars', 'planet_mars_rashi', 'planet_mars_house', 'planet_mars_nakshatra', 'planet_mars_pada', 'planet_mars_d9', 'rashi_mesha', 'house_5', 'pada_1', 'pada_4']) {
    assert.ok(factors.includes(key), `valid returned data should expose ${key}`);
  }
  assert.ok(targets.some((target) => target.key === 'planet_mars_pada' && target.type === 'planet_field' && target.division === 'D1'));
  assert.ok(targets.some((target) => target.key === 'planet_mars_d9' && target.type === 'planet' && target.division === 'D9'));
  assert.equal(factors.includes('planet_mars_d60'), false, 'unreturned divisions do not create planet targets');

  const english = routeJyotishaQuestion('What is Mars Pada?', { availableChartFactors: factors });
  const nepali = routeJyotishaQuestion('मङ्गलको पाद के हो?', { availableChartFactors: factors });
  assert.equal(english.status, 'supported');
  assert.deepEqual(english.chartFactorKeys, ['planet_mars_pada']);
  assert.equal(nepali.status, 'supported');
  assert.deepEqual(nepali.chartFactorKeys, ['planet_mars_pada']);
});

test('missing, malformed, and conflicting planetary values stay unavailable to fact routing', () => {
  const missingPada = validData();
  delete missingPada.planetaryPositions.find(({ name }) => name === 'Mars').pada;
  const missingEvidence = buildJyotishaCareerEvidence(missingPada);
  const missingFactors = getAvailableJyotishaQuestionChartFactors({ careerEvidence: missingEvidence });
  assert.deepEqual(missingEvidence.validatedPlanetaryPositions, []);
  assert.equal(missingFactors.includes('planet_facts'), false);
  assert.equal(missingFactors.includes('nakshatra_facts'), false);
  assert.equal(missingFactors.includes('pada_facts'), false);
  assert.equal(routeJyotishaQuestion('What is Mars Pada?', { availableChartFactors: missingFactors }).reason, 'chart_factor_unavailable');
  assert.equal(missingFactors.includes('house_facts'), true, 'independently validated chart cells can still support house facts');

  const malformedPada = validData();
  malformedPada.planetaryPositions.find(({ name }) => name === 'Mars').pada = 5;
  const malformedEvidence = buildJyotishaCareerEvidence(malformedPada);
  assert.deepEqual(malformedEvidence.validatedPlanetaryPositions, []);
  assert.equal(getAvailableJyotishaQuestionChartFactors({ careerEvidence: malformedEvidence }).includes('planet_mars_pada'), false);

  const conflictingD1House = validData();
  conflictingD1House.planetaryPositions.find(({ name }) => name === 'Mars').house = 12;
  const conflictingEvidence = buildJyotishaCareerEvidence(conflictingD1House);
  assert.deepEqual(conflictingEvidence.validatedPlanetaryPositions, []);
  const conflictingFactors = getAvailableJyotishaQuestionChartFactors({ careerEvidence: conflictingEvidence });
  assert.equal(conflictingFactors.includes('planet_mars'), false);
  assert.equal(conflictingFactors.includes('planet_mars_house'), false);
});

test('career Dasha outlook names returned lords, Rashi/Nakshatra, D1 links, and contextual D10 in both languages', () => {
  const outlook = buildJyotishaCareerEvidence(validData()).dashaOutlook;
  assert.equal(outlook.status, 'available');
  assert.equal(outlook.stack, 'Jupiter / Mars / Venus');
  assert.match(outlook.returnedFacts.en, /returned Vimshottari stack is Jupiter \/ Mars \/ Venus/);
  assert.match(outlook.returnedFacts.en, /Jupiter is in Simha \/ Magha, D1 House 5/);
  assert.doesNotMatch(outlook.returnedFacts.en, /conditional emphasis/);
  assert.match(outlook.interpretation.en, /conditional emphasis on those career themes/);
  assert.doesNotMatch(outlook.interpretation.en, /returned Vimshottari stack|Jupiter is in Simha/);
  assert.match(outlook.periodFactors.en, /Mahadasha lord Jupiter: direct D1 career-house link\(s\): House 9 \(learning and guidance\)/);
  assert.match(outlook.periodFactors.en, /Antardasha lord Mars: direct D1 career-house link\(s\): House 1 \(initiative and direction\); House 3 \(skills and sustained effort\)/);
  assert.match(outlook.periodFactors.ne, /महादशा स्वामी Jupiter/);
  assert.doesNotMatch(outlook.periodFactors.en, /auspicious|inauspicious|will|guaranteed/i);
  assert.match(outlook.summary.en, /Jupiter is in Simha \/ Magha, D1 House 5/);
  assert.match(outlook.summary.en, /rules D1 Houses 9, 12/);
  assert.match(outlook.summary.en, /Mars is in Mithuna \/ Ardra, D1 House 3/);
  assert.match(outlook.summary.en, /rules D1 Houses 1, 8/);
  assert.match(outlook.summary.en, /initiative and direction, skills and sustained effort, and learning and guidance/);
  assert.match(outlook.summary.ne, /सशर्त जोडका रूपमा/);
  assert.match(outlook.pratyantardashaContext.en, /Pratyantardasha context only: Venus is in Kanya \/ Hasta Pada 4, D1 House 6/);
  assert.match(outlook.pratyantardashaContext.en, /Mahadasha\/Antardasha D1 links only.*no Pratyantardasha outcome is inferred/);
  assert.match(outlook.pratyantardashaContext.ne, /प्रत्यन्तर्दशा सन्दर्भ मात्र/);
  assert.match(outlook.d10Context.en, /D10 \(profession\/position context\): Jupiter · House 10 · Makara; Mars · House 8 · Vrischika/);
  assert.match(outlook.d10Context.en, /context only/);
  assert.match(outlook.yoginiContext.en, /No validated Yogini facts were returned/);
  assert.match(outlook.disclosure.en, /non-AI conditional career reading/);
  assert.match(outlook.disclosure.en, /not ephemeris-certified/);
  assert.ok(outlook.sources.some(({ label }) => label.en.includes('Phaladeepika Chapter 21')));
  assert.ok(outlook.sources.some(({ label }) => label.en.includes('D10 power/position')));
  assert.doesNotMatch(outlook.summary.en, /will (?:get|be|receive)|guaranteed|on \d{4}-\d{2}-\d{2}/i);
});

test('career D10 context uses validated returned placements and cannot change the D1 career reading', () => {
  const original = buildJyotishaCareerEvidence(validData()).dashaOutlook;
  const changedData = validData();
  moveChartPlanetToHouse(changedData.d10Chart, 'Jupiter', 3);
  const changed = buildJyotishaCareerEvidence(changedData).dashaOutlook;
  assert.equal(changed.status, 'available');
  assert.equal(changed.summary.en, original.summary.en);
  assert.notEqual(changed.d10Context.en, original.d10Context.en);
  assert.match(changed.d10Context.en, /Returned D10 \(profession\/position context\): Jupiter · House 3 · Mithuna/);
  assert.match(changed.d10Context.ne, /प्राप्त D10/);
  assert.match(changed.d10Context.en, /chart context only/);

  const malformedData = validData();
  const jupiterHouse = malformedData.d10Chart.houses.find((house) => house.planets.includes('Jupiter'));
  jupiterHouse.planets = jupiterHouse.planets.filter((planet) => planet !== 'Jupiter');
  const malformed = buildJyotishaCareerEvidence(malformedData).dashaOutlook;
  assert.equal(malformed.summary.en, original.summary.en);
  assert.match(malformed.d10Context.en, /No validated D10 chart was returned/);
});

test('career period-factor check separates one lord’s D1 link from the other lord’s missing link', () => {
  const data = validData();
  data.vimshottariDasha.current.mahadasha.lord = 'Rahu';
  data.vimshottariDasha.current.antardasha.lord = 'Jupiter';
  const outlook = buildJyotishaCareerEvidence(data).dashaOutlook;

  assert.equal(outlook.status, 'available');
  assert.match(outlook.periodFactors.en, /Mahadasha lord Rahu: no direct D1 link to the career houses used here/);
  assert.match(outlook.periodFactors.en, /Antardasha lord Jupiter: direct D1 career-house link\(s\): House 9/);
  assert.match(outlook.periodFactors.en, /evidence is partial/);
  assert.match(outlook.periodFactors.en, /not evidence of an opposite or adverse result/);
  assert.match(outlook.periodFactors.ne, /करियर भावसँग प्रत्यक्ष D1 सम्बन्ध छैन/);
  assert.doesNotMatch(outlook.periodFactors.en, /Rahu causes|Jupiter guarantees|unfavorable result/i);
});

test('career BPHS Chapter 48 verse 9 condition uses only exact D1 same-house lords and stays strength-neutral', () => {
  const matchedData = validData();
  matchedData.vimshottariDasha.current.mahadasha.lord = 'Saturn';
  moveD1PlanetToSign(matchedData, 'Saturn', 4);
  moveD1PlanetToSign(matchedData, 'Sun', 4);
  const matched = buildJyotishaCareerEvidence(matchedData).dashaOutlook;

  assert.equal(matched.status, 'available');
  assert.equal(matched.sourceHouseLordCondition.status, 'matched');
  assert.match(matched.sourceHouseLordCondition.en, /current Mahadasha lord Saturn \(lord of D1 House 10\) co-occupying D1 House 5 with Sun \(lord of D1 House 5\) and Jupiter \(lord of D1 House 9\)/);
  assert.match(matched.sourceHouseLordCondition.en, /BPHS Chapter 48, verse 9 describes the fifth-house-lord association as auspicious and the ninth-house-lord association as exceedingly auspicious/);
  assert.match(matched.sourceHouseLordCondition.en, /does not assess planetary strength or Shadbala, aspects, other associations/);
  assert.match(matched.sourceHouseLordCondition.ne, /महादशा स्वामी Saturn/);
  assert.match(matched.sourceHouseLordCondition.ne, /पञ्चम भावका स्वामीसँगको सम्बन्धलाई शुभ/);
  assert.match(matched.sourceHouseLordCondition.ne, /नवम भावका स्वामीसँगको सम्बन्धलाई अत्यन्त शुभ/);
  assert.ok(matched.sources.some(({ label, url }) => label.en.includes('Chapter 48, verse 9') && url.endsWith('/chapter-48/verse-9/')));

  const fifthOnlyData = validData();
  fifthOnlyData.vimshottariDasha.current.mahadasha.lord = 'Saturn';
  moveD1PlanetToSign(fifthOnlyData, 'Saturn', 4);
  moveD1PlanetToSign(fifthOnlyData, 'Sun', 4);
  moveD1PlanetToSign(fifthOnlyData, 'Jupiter', 8);
  const fifthOnly = buildJyotishaCareerEvidence(fifthOnlyData).dashaOutlook.sourceHouseLordCondition;
  assert.equal(fifthOnly.status, 'matched');
  assert.match(fifthOnly.en, /fifth-house-lord association as auspicious/);
  assert.doesNotMatch(fifthOnly.en, /ninth-house-lord association/);

  const ninthOnlyData = validData();
  ninthOnlyData.vimshottariDasha.current.mahadasha.lord = 'Saturn';
  moveD1PlanetToSign(ninthOnlyData, 'Saturn', 4);
  moveD1PlanetToSign(ninthOnlyData, 'Jupiter', 4);
  moveD1PlanetToSign(ninthOnlyData, 'Sun', 6);
  const ninthOnly = buildJyotishaCareerEvidence(ninthOnlyData).dashaOutlook.sourceHouseLordCondition;
  assert.equal(ninthOnly.status, 'matched');
  assert.match(ninthOnly.en, /ninth-house-lord association as exceedingly auspicious/);
  assert.doesNotMatch(ninthOnly.en, /fifth-house-lord association/);

  const metricData = structuredClone(matchedData);
  metricData.planetaryDignity = PLANETS.slice(0, 7).map((name) => ({ name, category: 'exaltation_sign' }));
  metricData.shadbala = [{ name: 'Saturn', value: 999 }];
  const withUnvalidatedMetrics = buildJyotishaCareerEvidence(metricData).dashaOutlook;
  assert.equal(withUnvalidatedMetrics.sourceHouseLordCondition.en, matched.sourceHouseLordCondition.en);
});

test('career BPHS house-lord condition treats a missing D1 link as unavailable evidence, not an adverse result', () => {
  const data = validData();
  data.vimshottariDasha.current.mahadasha.lord = 'Saturn';
  const outlook = buildJyotishaCareerEvidence(data).dashaOutlook;

  assert.equal(outlook.sourceHouseLordCondition.status, 'unconfirmed');
  assert.match(outlook.sourceHouseLordCondition.en, /does not show same-house co-occupation with the fifth- or ninth-house lord/);
  assert.match(outlook.sourceHouseLordCondition.en, /other forms of association are not assessed\. No outcome is inferred/);
  assert.match(outlook.sourceHouseLordCondition.ne, /अन्य प्रकारका सम्बन्ध मूल्याङ्कन गरिएका छैनन्/);
  assert.match(outlook.sourceHouseLordCondition.ne, /कुनै परिणाम अनुमान गरिँदैन/);
  assert.doesNotMatch(outlook.sourceHouseLordCondition.en, /unfavorable|failure|will not succeed/i);
});

test('topic Pratyantardasha facts are displayed as context and never activate or change the D1 topic rule', () => {
  const data = validData();
  data.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  data.vimshottariDasha.current.antardasha.lord = 'Rahu';
  data.vimshottariDasha.current.pratyantardasha.lord = 'Jupiter';

  const outlook = buildJyotishaTopicOutlooks(data).education;
  assert.equal(outlook.status, 'available');
  assert.equal(outlook.stack, 'Ketu / Rahu');
  assert.match(outlook.summary.en, /do not connect either current period lord with the fifth-house learning factor/);
  assert.doesNotMatch(outlook.summary.en, /conditional emphasis on learning or study/);
  assert.match(outlook.pratyantardashaContext.en, /Pratyantardasha context only: Jupiter is in Simha \/ Magha Pada 1, D1 House 5/);
  assert.match(outlook.pratyantardashaContext.en, /does not activate or alter it/);
});

test('current Pratyantardasha context is withheld when its returned D1 and planetary facts conflict', () => {
  const report = buildJyotishaReportPreview(validData(), {});
  const conflictingReport = {
    ...report,
    planetaryPositions: report.planetaryPositions.map((position) => position.name === 'Venus'
      ? { ...position, sign: 'Vrishabha' }
      : position),
  };
  const context = buildCurrentPratyantardashaContext(conflictingReport);
  assert.match(context.en, /No validated current Pratyantardasha chart context is available/);
  assert.match(context.en, /Mahadasha\/Antardasha D1 links only/);
  assert.doesNotMatch(context.en, /Venus is in/);
});

test('career evidence can skip detailed narrative construction without removing numeric Dasha facts', () => {
  const evidence = buildJyotishaCareerEvidence(validData(), { includeDashaOutlook: false });
  assert.equal(evidence.dashaOutlook, null);
  assert.equal(evidence.dasha.current.mahadasha.lord, 'Jupiter');
  assert.equal(evidence.dasha.current.antardasha.lord, 'Mars');
});

test('career outlook fails closed when D1, current Vimshottari, or period-lord Rashi/Nakshatra facts are missing', () => {
  const noD1 = validData();
  delete noD1.d1Chart;
  assert.equal(buildJyotishaCareerEvidence(noD1).dashaOutlook.status, 'insufficient_data');

  const noDasha = validData();
  delete noDasha.vimshottariDasha;
  assert.equal(buildJyotishaCareerEvidence(noDasha).dashaOutlook.status, 'insufficient_data');

  const noPositions = validData();
  delete noPositions.planetaryPositions;
  assert.equal(buildJyotishaCareerEvidence(noPositions).dashaOutlook.status, 'insufficient_data');

  const noNakshatra = validData();
  delete noNakshatra.planetaryPositions.find(({ name }) => name === 'Jupiter').nakshatra;
  assert.equal(buildJyotishaCareerEvidence(noNakshatra).dashaOutlook.status, 'insufficient_data');

  const noRashi = validData();
  delete noRashi.planetaryPositions.find(({ name }) => name === 'Mars').sign;
  assert.equal(buildJyotishaCareerEvidence(noRashi).dashaOutlook.status, 'insufficient_data');
});

test('career outlook hides contradictory D1 and returned planetary placements', () => {
  const data = validData();
  data.planetaryPositions.find(({ name }) => name === 'Jupiter').house = 4;
  const outlook = buildJyotishaCareerEvidence(data).dashaOutlook;
  assert.equal(outlook.status, 'contradictory_data');
  assert.match(outlook.reason.en, /placement and planetary position disagree for Jupiter/);
});

test('Yogini contributes numeric birth facts only and is not treated as current Dasha timing or an outcome', () => {
  const data = validData();
  const moon = data.planetaryPositions.find(({ name }) => name === 'Moon');
  const nakshatraSpan = 360 / 27;
  data.yoginiDasha = calculateYoginiDashaFacts(
    Math.floor(moon.longitude / nakshatraSpan) + 1,
    (moon.longitude % nakshatraSpan) / nakshatraSpan,
  );
  const context = buildJyotishaCareerEvidence(data).dashaOutlook.yoginiContext.en;
  assert.match(context, /numeric birth-period data/);
  assert.match(context, /Rohini/);
  assert.match(context, /do not establish a validated current Yogini period/);
  assert.match(context, /not used to time this Vimshottari reading/);
});

test('the written outlook uses only assigned chart and planetary fields and fails closed when Nakshatra access is filtered', () => {
  const data = validData();
  data.introductoryInterpretation = 'FILTERED_PERSONAL_TEXT_CANARY';
  data.unassignedNarrative = 'FILTERED_UNKNOWN_FIELD_CANARY';
  const viewFields = ['chartD1', 'planetarySign', 'planetaryNakshatra', 'vimshottariDasha'];
  const template = {
    templateId: 'fixture-template', version: 1, name: 'Fixture', viewFields,
    printFields: [], permissions: { canDownload: false, canPrint: false },
  };
  const assignment = { viewFields, printFields: [], canView: true, canDownload: false, canPrint: false, languages: ['en_ne'] };
  const source = { _id: 'fixture-report', featureData: data, engine: { calculationMethod: 'fixture' } };
  const assigned = projectAssignedJyotishaReportView(source, assignment, template);
  const outlook = buildJyotishaCareerEvidence(assigned.featureData).dashaOutlook;
  assert.equal(outlook.status, 'available');
  assert.equal(assigned.featureData.planetaryPositions[0].longitude, undefined, 'only selected planetary properties are projected');
  assert.equal(assigned.featureData.introductoryInterpretation, undefined);
  assert.equal(assigned.featureData.unassignedNarrative, undefined);
  assert.doesNotMatch(JSON.stringify(outlook), /FILTERED_(?:PERSONAL_TEXT|UNKNOWN_FIELD)_CANARY/);

  const withoutNakshatra = projectAssignedJyotishaReportView(source, {
    ...assignment,
    viewFields: viewFields.filter((field) => field !== 'planetaryNakshatra'),
  }, template);
  assert.equal(buildJyotishaCareerEvidence(withoutNakshatra.featureData).dashaOutlook.status, 'insufficient_data');
});

test('malformed natal data fails closed while independently validated D1 house facts remain available', () => {
  const data = validData();
  data.planetaryPositions[0].nakshatra = 'Invented';
  const evidence = buildJyotishaCareerEvidence(data);
  assert.equal(evidence.d1Available, true);
  assert.equal(evidence.houses.length, 7);
  assert.equal(evidence.planetaryPositionsAvailable, false);
  assert.equal(evidence.planets.find((item) => item.planet === 'Sun').natal, null);
  assert.ok(evidence.planets.find((item) => item.planet === 'Sun').d1Placement);
});

test('unreturned or malformed optional charts, Dasha, and transit stay unavailable rather than being inferred', () => {
  const data = validData();
  delete data.d9Chart;
  data.d10Chart.houses[0].signIndex = 7;
  delete data.vimshottariDasha;
  data.currentTransits.positions.pop();
  const evidence = buildJyotishaCareerEvidence(data);
  assert.equal(evidence.d1Available, true);
  assert.equal(evidence.d9Available, false);
  assert.equal(evidence.d10Available, false);
  assert.equal(evidence.dasha, null);
  assert.equal(evidence.currentTransitSnapshot, null);
  assert.equal(evidence.yogaStatus.startsWith('Not calculated'), true);
});

test('education and wealth outlooks use current Vimshottari lords with relevant D1 links and keep D24/D2 contextual', () => {
  const data = validData();
  data.extendedDivisionalCharts = [chartFor('D2', 2), chartFor('D24', 4)];
  data.vimshottariDasha.current.antardasha.lord = 'Venus';
  const outlooks = buildJyotishaTopicOutlooks(data);

  assert.equal(outlooks.education.status, 'available');
  assert.equal(outlooks.education.stack, 'Jupiter / Venus');
  assert.match(outlooks.education.summary.en, /Jupiter occupies D1 House 5/);
  assert.match(outlooks.education.periodFactors.en, /Mahadasha lord Jupiter: direct D1 topic link\(s\): Jupiter occupies D1 House 5/);
  assert.match(outlooks.education.periodFactors.en, /Antardasha lord Venus: no direct D1 link/);
  assert.match(outlooks.education.periodFactors.en, /topic evidence is partial/);
  assert.match(outlooks.education.periodFactors.en, /not evidence of an opposite or adverse result/);
  assert.match(outlooks.education.periodFactors.ne, /एउटा स्वामीसँग मात्र प्रत्यक्ष विषयगत सम्बन्ध छ/);
  assert.match(outlooks.education.summary.en, /conditional emphasis on learning or study/);
  assert.match(outlooks.education.divisionalContext.en, /D24 learning context only/);
  assert.match(outlooks.education.divisionalContext.en, /not an independent Dasha trigger/);
  assert.match(outlooks.education.disclosure.en, /non-AI conditional/);
  assert.match(outlooks.education.disclosure.en, /not an event, date, academic-result/);
  assert.match(outlooks.education.summary.ne, /सशर्त जोडका रूपमा/);
  assert.ok(outlooks.education.sources.some(({ label }) => label.en.includes('D24 and learning')));

  assert.equal(outlooks.wealth.status, 'available');
  assert.match(outlooks.wealth.summary.en, /Venus rules D1 House 2/);
  assert.match(outlooks.wealth.summary.en, /conditional emphasis on resources and gains/);
  assert.match(outlooks.wealth.divisionalContext.en, /D2 resource context only/);
  assert.match(outlooks.wealth.divisionalContext.en, /not an independent Dasha trigger/);
  assert.match(outlooks.wealth.disclosure.en, /money-amount, or financial-advice forecast/);
  assert.ok(outlooks.wealth.sources.some(({ label }) => label.en.includes('Saravali Chapter 33, verse 82')));
  assert.doesNotMatch(JSON.stringify(outlooks), /guaranteed|will receive|financial advice is/);
});

test('family/home outlook is activated only by current-lord occupation or ownership of D1 Houses 2 and 4', () => {
  const secondHouseLord = validData();
  secondHouseLord.vimshottariDasha.current.antardasha.lord = 'Venus';
  const secondHouseOutlook = buildJyotishaTopicOutlooks(secondHouseLord).family;
  assert.equal(secondHouseOutlook.status, 'available');
  assert.match(secondHouseOutlook.summary.en, /Venus rules D1 House 2/);
  assert.match(secondHouseOutlook.summary.en, /conditional emphasis on family, relatives, and home themes/);
  assert.match(secondHouseOutlook.summary.ne, /सशर्त जोडका रूपमा/);
  assert.match(secondHouseOutlook.d1Context.en, /D1 Houses 2 and 4/);
  assert.equal(secondHouseOutlook.divisionalContext, null, 'family/home does not use divisional-chart placements');
  assert.match(secondHouseOutlook.disclosure.en, /not determine family status, parent health, a property transaction/);
  assert.ok(secondHouseOutlook.sources.some(({ url }) => url.endsWith('/chapter-7/verse-37/')));
  assert.ok(secondHouseOutlook.sources.some(({ url }) => url.endsWith('/chapter-15')));
  assert.doesNotMatch(secondHouseOutlook.summary.en, /will (?:get|be|receive)|guaranteed|on \d{4}-\d{2}-\d{2}/i);

  const fourthHouseOccupationAndLordship = validData();
  fourthHouseOccupationAndLordship.vimshottariDasha.current.antardasha.lord = 'Moon';
  const fourthHouseOutlook = buildJyotishaTopicOutlooks(fourthHouseOccupationAndLordship).family;
  assert.equal(fourthHouseOutlook.status, 'available');
  assert.match(fourthHouseOutlook.summary.en, /Moon occupies D1 House 2/);
  assert.match(fourthHouseOutlook.summary.en, /Moon rules D1 House 4/);
});

test('D2/D9 placements alone cannot activate the family/home theme without a D1 House 2/4 link', () => {
  const data = validData();
  data.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  data.vimshottariDasha.current.antardasha.lord = 'Rahu';
  const movePlanet = (chart, planet, houseNumber) => {
    for (const house of chart.houses) house.planets = house.planets.filter((name) => name !== planet);
    const house = chart.houses.find((item) => item.house === houseNumber);
    house.planets.push(planet);
    chart.placements.find((item) => item.planet === planet).sign = house.sign;
  };
  movePlanet(data.d9Chart, 'Ketu', 4);
  movePlanet(data.d9Chart, 'Rahu', 2);
  const outlook = buildJyotishaTopicOutlooks(data).family;
  assert.equal(outlook.status, 'available');
  assert.match(outlook.summary.en, /Neither current period lord occupies or rules D1 House 2 or House 4/);
  assert.doesNotMatch(outlook.summary.en, /conditional emphasis on family, relatives, and home themes/);
  assert.equal(outlook.divisionalContext, null);
});

test('travel outlook activates from each BPHS-backed D1 House 3, 7, 9, or 10 link only', () => {
  const cases = [
    { lord: 'Mercury', link: /Mercury rules D1 House 3/, source: '/verse-4/' },
    { lord: 'Venus', link: /Venus rules D1 House 7/, source: '/verse-8/' },
    { lord: 'Jupiter', link: /Jupiter rules D1 House 9/, source: '/verse-10/' },
    { lord: 'Saturn', link: /Saturn rules D1 House 10/, source: '/verse-11/' },
  ];

  for (const { lord, link, source } of cases) {
    const data = validData();
    data.vimshottariDasha.current.mahadasha.lord = 'Sun';
    data.vimshottariDasha.current.antardasha.lord = lord;
    const outlook = buildJyotishaTopicOutlooks(data).travel;
    assert.equal(outlook.status, 'available', `${lord} should activate its sourced travel-house link`);
    assert.match(outlook.summary.en, link);
    assert.match(outlook.summary.en, /conditional emphasis on journey, pilgrimage, and foreign-residence themes/);
    assert.equal(outlook.divisionalContext, null, 'travel has no divisional-chart trigger or context');
    assert.ok(outlook.sources.some(({ url }) => url.endsWith(source)));
    assert.match(outlook.disclosure.en, /no date, destination, visa, migration, or specific outcome is inferred/);
  }
});

test('travel fails closed on missing or contradictory current D1/Dasha/Rashi/Nakshatra/Pada facts', () => {
  const noD1 = validData();
  delete noD1.d1Chart;
  assert.equal(buildJyotishaTopicOutlooks(noD1).travel.status, 'insufficient_data');

  const noCurrent = validData();
  noCurrent.vimshottariDasha.current = null;
  assert.equal(buildJyotishaTopicOutlooks(noCurrent).travel.status, 'insufficient_data');

  const noRashi = validData();
  noRashi.vimshottariDasha.current.mahadasha.lord = 'Sun';
  noRashi.vimshottariDasha.current.antardasha.lord = 'Saturn';
  delete noRashi.planetaryPositions.find(({ name }) => name === 'Sun').sign;
  assert.equal(buildJyotishaTopicOutlooks(noRashi).travel.status, 'insufficient_data');

  const noNakshatra = validData();
  noNakshatra.vimshottariDasha.current.mahadasha.lord = 'Sun';
  noNakshatra.vimshottariDasha.current.antardasha.lord = 'Saturn';
  delete noNakshatra.planetaryPositions.find(({ name }) => name === 'Saturn').nakshatra;
  assert.equal(buildJyotishaTopicOutlooks(noNakshatra).travel.status, 'insufficient_data');

  const noPada = validData();
  noPada.vimshottariDasha.current.mahadasha.lord = 'Sun';
  noPada.vimshottariDasha.current.antardasha.lord = 'Saturn';
  delete noPada.planetaryPositions.find(({ name }) => name === 'Saturn').pada;
  assert.equal(buildJyotishaTopicOutlooks(noPada).travel.status, 'insufficient_data');

  const contradictory = validData();
  contradictory.vimshottariDasha.current.mahadasha.lord = 'Sun';
  contradictory.vimshottariDasha.current.antardasha.lord = 'Saturn';
  contradictory.planetaryPositions.find(({ name }) => name === 'Saturn').house = 4;
  assert.equal(buildJyotishaTopicOutlooks(contradictory).travel.status, 'contradictory_data');
});

test('D9 placements and House 12 alone do not activate travel; only the specified D1 houses do', () => {
  const data = validData();
  const ascendantSignIndex = 2;
  data.d1Chart = {
    division: 'D1',
    ascendantSignIndex,
    ascendantSign: RASHIS[ascendantSignIndex],
    houses: Array.from({ length: 12 }, (_, index) => {
      const house = index + 1;
      const signIndex = (ascendantSignIndex + index) % 12;
      return {
        house, signIndex, sign: RASHIS[signIndex], isLagna: house === 1,
        planets: data.planetaryPositions.filter((position) => position.signIndex === signIndex).map(({ name }) => name),
      };
    }),
    placements: data.planetaryPositions.map(({ name, sign }) => ({ planet: name, sign })),
  };
  for (const position of data.planetaryPositions) {
    position.house = ((position.signIndex - ascendantSignIndex + 12) % 12) + 1;
  }
  const moveD9Planet = (planet, houseNumber) => {
    for (const house of data.d9Chart.houses) house.planets = house.planets.filter((name) => name !== planet);
    const house = data.d9Chart.houses.find((item) => item.house === houseNumber);
    house.planets.push(planet);
    data.d9Chart.placements.find((item) => item.planet === planet).sign = house.sign;
  };
  moveD9Planet('Moon', 3);
  moveD9Planet('Venus', 9);
  data.vimshottariDasha.current.mahadasha.lord = 'Moon';
  data.vimshottariDasha.current.antardasha.lord = 'Venus';

  const outlook = buildJyotishaTopicOutlooks(data).travel;
  assert.equal(outlook.status, 'available');
  assert.match(outlook.summary.en, /Moon is in Vrishabha \/ Rohini Pada \d, D1 House 12/);
  assert.match(outlook.summary.en, /Venus is in Kanya .* and rules D1 Houses 5, 12/);
  assert.match(outlook.summary.en, /Neither current period lord occupies or rules D1 Houses 3, 7, 9, or 10/);
  assert.doesNotMatch(outlook.summary.en, /conditional emphasis on journey, pilgrimage, and foreign-residence themes/);
  assert.equal(outlook.divisionalContext, null);
});

test('Dharma and spiritual-practice outlook activates from D1 House 5 mantra or House 9 dharma links only', () => {
  const cases = [
    { lord: 'Sun', link: /Sun rules D1 House 5/, source: '/verse-6/' },
    { lord: 'Ketu', link: /Ketu occupies D1 House 9/, source: '/verse-10/' },
  ];

  for (const { lord, link, source } of cases) {
    const data = validData();
    data.vimshottariDasha.current.mahadasha.lord = 'Mars';
    data.vimshottariDasha.current.antardasha.lord = lord;
    const outlook = buildJyotishaTopicOutlooks(data).spirituality;
    assert.equal(outlook.status, 'available', `${lord} should activate its sourced spirituality-house link`);
    assert.match(outlook.summary.en, link);
    assert.match(outlook.summary.en, /conditional emphasis on mantra, dharma, and pilgrimage themes/);
    assert.equal(outlook.divisionalContext, null, 'spirituality uses no divisional-chart trigger or context');
    assert.ok(outlook.sources.some(({ url }) => url.endsWith(source)));
    assert.match(outlook.disclosure.en, /no belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred/);
  }
});

test('spirituality fails closed on missing Pada and ignores House 12-only or varga-only links', () => {
  const missingPada = validData();
  missingPada.vimshottariDasha.current.mahadasha.lord = 'Mars';
  missingPada.vimshottariDasha.current.antardasha.lord = 'Sun';
  delete missingPada.planetaryPositions.find(({ name }) => name === 'Sun').pada;
  assert.equal(buildJyotishaTopicOutlooks(missingPada).spirituality.status, 'insufficient_data');

  const data = validData();
  const ascendantSignIndex = 1;
  data.d1Chart = {
    division: 'D1',
    ascendantSignIndex,
    ascendantSign: RASHIS[ascendantSignIndex],
    houses: Array.from({ length: 12 }, (_, index) => {
      const house = index + 1;
      const signIndex = (ascendantSignIndex + index) % 12;
      return {
        house, signIndex, sign: RASHIS[signIndex], isLagna: house === 1,
        planets: data.planetaryPositions.filter((position) => position.signIndex === signIndex).map(({ name }) => name),
      };
    }),
    placements: data.planetaryPositions.map(({ name, sign }) => ({ planet: name, sign })),
  };
  for (const position of data.planetaryPositions) {
    position.house = ((position.signIndex - ascendantSignIndex + 12) % 12) + 1;
  }
  const moveD9Planet = (planet, houseNumber) => {
    for (const house of data.d9Chart.houses) house.planets = house.planets.filter((name) => name !== planet);
    const house = data.d9Chart.houses.find((item) => item.house === houseNumber);
    house.planets.push(planet);
    data.d9Chart.placements.find((item) => item.planet === planet).sign = house.sign;
  };
  moveD9Planet('Sun', 5);
  moveD9Planet('Mars', 9);
  data.vimshottariDasha.current.mahadasha.lord = 'Sun';
  data.vimshottariDasha.current.antardasha.lord = 'Mars';

  const outlook = buildJyotishaTopicOutlooks(data).spirituality;
  assert.equal(outlook.status, 'available');
  assert.match(outlook.summary.en, /Sun is in Mesha \/ Krittika Pada \d, D1 House 12, and rules D1 House 4/);
  assert.match(outlook.summary.en, /Mars is in Mithuna \/ Ardra Pada \d, D1 House 2, and rules D1 Houses 7, 12/);
  assert.match(outlook.summary.en, /Neither current period lord occupies or rules D1 House 5 \(mantra-related factors\) or House 9 \(dharma and pilgrimage\)/);
  assert.doesNotMatch(outlook.summary.en, /conditional emphasis on mantra, dharma, and pilgrimage themes/);
  assert.equal(outlook.divisionalContext, null);
});

test('relationship outlook uses returned D1 seventh-house and seventh-from-Venus links, including current-lord Pada', () => {
  const data = validData();
  const outlook = buildJyotishaTopicOutlooks(data).relationship;
  assert.equal(outlook.status, 'available');
  assert.equal(outlook.stack, 'Jupiter / Mars');
  assert.match(outlook.summary.en, /Jupiter is in Simha \/ Magha Pada \d, D1 House 5/);
  assert.match(outlook.summary.en, /Jupiter rules D1 House 12 \(seventh from Venus\)/);
  assert.match(outlook.summary.ne, /पाद/);
  assert.match(outlook.returnedFacts.en, /current Vimshottari Mahadasha \/ Antardasha is Jupiter \/ Mars/);
  assert.match(outlook.returnedFacts.en, /Jupiter is in Simha \/ Magha Pada \d, D1 House 5/);
  assert.doesNotMatch(outlook.returnedFacts.en, /conditional emphasis/);
  assert.match(outlook.interpretation.en, /conditional emphasis on relationships and partnership/);
  assert.doesNotMatch(outlook.interpretation.en, /current Vimshottari|Jupiter is in Simha/);
  assert.match(outlook.periodFactors.en, /Mahadasha lord Jupiter: direct D1 topic link\(s\): Jupiter rules D1 House 12 \(seventh from Venus\)/);
  assert.match(outlook.periodFactors.en, /Antardasha lord Mars: no direct D1 link/);
  assert.match(outlook.periodFactors.en, /topic evidence is partial/);
  assert.match(outlook.d1Context.en, /D1 House 7 \(Tula; lord Venus\)/);
  assert.match(outlook.d1Context.en, /D1 House 12 \(Meena; lord Jupiter\).*whole-sign seventh from returned Venus in House 6/);
  assert.match(outlook.divisionalContext.en, /D9 Navamsha spouse-chart placements are context only/);
  assert.match(outlook.disclosure.en, /not a relationship-status, marriage-timing, event, or outcome forecast/);
  assert.ok(outlook.sources.some(({ url }) => url.endsWith('/chapter-7/verse-42/')));
  assert.ok(outlook.sources.some(({ url }) => url.endsWith('/chapter-7/verse-43/')));
});

test('relationship outlook activates from D1 House 7 occupation and seventh-from-Venus occupation only', () => {
  const seventhHouseLordship = validData();
  seventhHouseLordship.vimshottariDasha.current.antardasha.lord = 'Venus';
  const seventhHouseLordOutlook = buildJyotishaTopicOutlooks(seventhHouseLordship).relationship;
  assert.equal(seventhHouseLordOutlook.status, 'available');
  assert.match(seventhHouseLordOutlook.summary.en, /Venus rules D1 House 7 \(seventh house\)/);

  const seventhHouseOccupation = validData();
  seventhHouseOccupation.vimshottariDasha.current.mahadasha.lord = 'Saturn';
  const seventhHouseOutlook = buildJyotishaTopicOutlooks(seventhHouseOccupation).relationship;
  assert.equal(seventhHouseOutlook.status, 'available');
  assert.match(seventhHouseOutlook.summary.en, /Saturn occupies D1 House 7 \(seventh house\)/);

  const seventhFromVenusOccupation = validData();
  seventhFromVenusOccupation.planetaryPositions = seventhFromVenusOccupation.planetaryPositions
    .map(({ name, sign, nakshatra, pada, house }) => ({ name, sign, nakshatra, pada, house }));
  const oldVenusHouse = seventhFromVenusOccupation.d1Chart.houses.find((house) => house.planets.includes('Venus'));
  oldVenusHouse.planets = oldVenusHouse.planets.filter((planet) => planet !== 'Venus');
  seventhFromVenusOccupation.d1Chart.houses[1].planets.push('Venus');
  const venusPosition = seventhFromVenusOccupation.planetaryPositions.find(({ name }) => name === 'Venus');
  venusPosition.sign = 'Vrishabha';
  venusPosition.house = 2;
  seventhFromVenusOccupation.vimshottariDasha.current.mahadasha.lord = 'Rahu';
  seventhFromVenusOccupation.vimshottariDasha.current.antardasha.lord = 'Ketu';
  const seventhFromVenusOutlook = buildJyotishaTopicOutlooks(seventhFromVenusOccupation).relationship;
  assert.equal(seventhFromVenusOutlook.status, 'available');
  assert.match(seventhFromVenusOutlook.summary.en, /Rahu occupies D1 House 8 \(seventh from Venus\)/);
  assert.match(seventhFromVenusOutlook.d1Context.en, /counted as the whole-sign seventh from returned Venus in House 2/);
});

test('relationship outlook fails closed for missing Pada, missing D1/Venus facts, and conflicting returned placements', () => {
  const noD1 = validData();
  delete noD1.d1Chart;
  assert.equal(buildJyotishaTopicOutlooks(noD1).relationship.status, 'insufficient_data');

  const noCurrent = validData();
  noCurrent.vimshottariDasha.current = null;
  assert.equal(buildJyotishaTopicOutlooks(noCurrent).relationship.status, 'insufficient_data');

  const noPada = validData();
  delete noPada.planetaryPositions.find(({ name }) => name === 'Jupiter').pada;
  assert.equal(buildJyotishaTopicOutlooks(noPada).relationship.status, 'insufficient_data');

  const noVenusRashi = validData();
  noVenusRashi.planetaryPositions.find(({ name }) => name === 'Venus').sign = undefined;
  assert.equal(buildJyotishaTopicOutlooks(noVenusRashi).relationship.status, 'insufficient_data');

  const conflictingDashaLord = validData();
  conflictingDashaLord.planetaryPositions.find(({ name }) => name === 'Jupiter').house = 4;
  assert.equal(buildJyotishaTopicOutlooks(conflictingDashaLord).relationship.status, 'contradictory_data');

  const conflictingVenus = validData();
  conflictingVenus.planetaryPositions = conflictingVenus.planetaryPositions
    .map(({ name, sign, nakshatra, pada, house }) => ({ name, sign, nakshatra, pada, house }));
  conflictingVenus.planetaryPositions.find(({ name }) => name === 'Venus').sign = 'Vrishabha';
  const venusConflict = buildJyotishaTopicOutlooks(conflictingVenus).relationship;
  assert.equal(venusConflict.status, 'contradictory_data');
  assert.match(venusConflict.reason.en, /D1 Venus placement and planetary position disagree/);
});

test('D9 placements are contextual only and cannot activate a relationship theme without a D1 link', () => {
  const withD9 = validData();
  withD9.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  withD9.vimshottariDasha.current.antardasha.lord = 'Rahu';
  const contextual = buildJyotishaTopicOutlooks(withD9).relationship;
  assert.equal(contextual.status, 'available');
  assert.match(contextual.summary.en, /Neither current period lord occupies or rules the D1 seventh house/);
  assert.doesNotMatch(contextual.summary.en, /conditional emphasis on relationships/);
  assert.match(contextual.divisionalContext.en, /D9 Navamsha spouse-chart placements are context only/);

  const withoutD9 = validData();
  withoutD9.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  withoutD9.vimshottariDasha.current.antardasha.lord = 'Rahu';
  delete withoutD9.d9Chart;
  const noD9Context = buildJyotishaTopicOutlooks(withoutD9).relationship;
  assert.equal(noD9Context.status, 'available');
  assert.equal(noD9Context.summary.en, contextual.summary.en);
  assert.match(noD9Context.divisionalContext.en, /No validated D9 Navamsha chart was returned/);
});

test('relationship D9 context uses validated returned placements and cannot change D1 activation', () => {
  const originalData = validData();
  originalData.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  originalData.vimshottariDasha.current.antardasha.lord = 'Rahu';
  const original = buildJyotishaTopicOutlooks(originalData).relationship;

  const changedData = validData();
  changedData.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  changedData.vimshottariDasha.current.antardasha.lord = 'Rahu';
  moveChartPlanetToHouse(changedData.d9Chart, 'Ketu', 4);
  const changed = buildJyotishaTopicOutlooks(changedData).relationship;
  assert.equal(changed.status, 'available');
  assert.equal(changed.summary.en, original.summary.en);
  assert.equal(changed.d1Context.en, original.d1Context.en);
  assert.notEqual(changed.divisionalContext.en, original.divisionalContext.en);
  assert.match(changed.divisionalContext.en, /Ketu · House 4 · Karka/);
  assert.match(changed.divisionalContext.en, /context only/);
  assert.doesNotMatch(changed.summary.en, /conditional emphasis on relationships/);

  const malformedData = validData();
  malformedData.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  malformedData.vimshottariDasha.current.antardasha.lord = 'Rahu';
  const ketuHouse = malformedData.d9Chart.houses.find((house) => house.planets.includes('Ketu'));
  ketuHouse.planets = ketuHouse.planets.filter((planet) => planet !== 'Ketu');
  const malformed = buildJyotishaTopicOutlooks(malformedData).relationship;
  assert.equal(malformed.summary.en, original.summary.en);
  assert.match(malformed.divisionalContext.en, /No validated D9 Navamsha chart was returned/);
});

test('topic outlooks fail closed for missing D1, current Dasha, period-lord facts, and contradictory D1 placement', () => {
  const noD1 = validData();
  delete noD1.d1Chart;
  assert.equal(buildJyotishaTopicOutlooks(noD1).education.status, 'insufficient_data');
  assert.equal(buildJyotishaTopicOutlooks(noD1).wealth.status, 'insufficient_data');
  assert.equal(buildJyotishaTopicOutlooks(noD1).family.status, 'insufficient_data');

  const noCurrent = validData();
  noCurrent.vimshottariDasha.current = null;
  assert.equal(buildJyotishaTopicOutlooks(noCurrent).education.status, 'insufficient_data');
  assert.equal(buildJyotishaTopicOutlooks(noCurrent).family.status, 'insufficient_data');

  const noNakshatra = validData();
  delete noNakshatra.planetaryPositions.find(({ name }) => name === 'Jupiter').nakshatra;
  assert.equal(buildJyotishaTopicOutlooks(noNakshatra).wealth.status, 'insufficient_data');

  const conflict = validData();
  conflict.planetaryPositions.find(({ name }) => name === 'Jupiter').house = 4;
  assert.equal(buildJyotishaTopicOutlooks(conflict).education.status, 'contradictory_data');
  assert.match(buildJyotishaTopicOutlooks(conflict).education.reason.en, /placement and planetary position disagree/);
  assert.equal(buildJyotishaTopicOutlooks(conflict).family.status, 'contradictory_data');
});

test('family/home outlook fails closed when current-lord Pada or Nakshatra is missing', () => {
  const noPada = validData();
  delete noPada.planetaryPositions.find(({ name }) => name === 'Jupiter').pada;
  assert.equal(buildJyotishaTopicOutlooks(noPada).family.status, 'insufficient_data');
  assert.match(buildJyotishaTopicOutlooks(noPada).family.reason.en, /Pada.*missing/);

  const noNakshatra = validData();
  delete noNakshatra.planetaryPositions.find(({ name }) => name === 'Mars').nakshatra;
  assert.equal(buildJyotishaTopicOutlooks(noNakshatra).family.status, 'insufficient_data');
});

test('optional D2/D24 placements cannot activate wealth or learning themes without the corresponding D1 links', () => {
  const data = validData();
  data.extendedDivisionalCharts = [chartFor('D2', 2), chartFor('D24', 4)];
  data.vimshottariDasha.current.mahadasha.lord = 'Ketu';
  data.vimshottariDasha.current.antardasha.lord = 'Rahu';
  const outlooks = buildJyotishaTopicOutlooks(data);

  assert.equal(outlooks.education.status, 'available');
  assert.match(outlooks.education.summary.en, /do not connect either current period lord/);
  assert.match(outlooks.education.divisionalContext.en, /D24 learning context only/);
  assert.doesNotMatch(outlooks.education.summary.en, /conditional emphasis on learning or study/);
  assert.match(outlooks.wealth.summary.en, /do not connect either current period lord/);
  assert.match(outlooks.wealth.divisionalContext.en, /D2 resource context only/);
  assert.doesNotMatch(outlooks.wealth.summary.en, /conditional emphasis on resources and gains/);
});

test('education, wealth, family, and relationship outlooks respect assigned chart, planet-property, Pada, and Dasha field projection', () => {
  const data = validData();
  data.extendedDivisionalCharts = [chartFor('D2', 2), chartFor('D24', 4)];
  data.unassignedNarrative = 'FILTERED_TOPIC_CANARY';
  const viewFields = ['chartD1', 'chartD2', 'chartD9', 'chartD24', 'planetarySign', 'planetaryNakshatra', 'planetaryPada', 'vimshottariDasha'];
  const template = {
    templateId: 'topic-fixture', version: 1, name: 'Topic fixture', viewFields,
    printFields: [], permissions: { canDownload: false, canPrint: false },
  };
  const assignment = { viewFields, printFields: [], canView: true, canDownload: false, canPrint: false, languages: ['en_ne'] };
  const source = { _id: 'topic-fixture-report', featureData: data };
  const assigned = projectAssignedJyotishaReportView(source, assignment, template);
  const outlooks = buildJyotishaTopicOutlooks(assigned.featureData);

  assert.equal(outlooks.education.status, 'available');
  assert.equal(outlooks.wealth.status, 'available');
  assert.equal(outlooks.family.status, 'available');
  assert.match(outlooks.family.summary.en, /Neither current period lord occupies or rules D1 House 2 or House 4/);
  assert.equal(outlooks.family.divisionalContext, null);
  assert.equal(outlooks.relationship.status, 'available');
  assert.deepEqual(assigned.featureData.extendedDivisionalCharts.map(({ division }) => division), ['D2', 'D24']);
  assert.ok(assigned.featureData.d9Chart, 'the assigned D9 chart is projected only when selected');
  assert.ok(assigned.featureData.planetaryPositions.every(({ pada }) => Number.isInteger(pada)));
  assert.equal(assigned.featureData.planetaryPositions[0].longitude, undefined);
  assert.equal(assigned.featureData.d10Chart, undefined);
  assert.doesNotMatch(JSON.stringify(outlooks), /FILTERED_TOPIC_CANARY/);

  const withoutNakshatra = projectAssignedJyotishaReportView(source, {
    ...assignment,
    viewFields: viewFields.filter((field) => field !== 'planetaryNakshatra'),
  }, template);
  assert.equal(buildJyotishaTopicOutlooks(withoutNakshatra.featureData).education.status, 'insufficient_data');
  assert.equal(buildJyotishaTopicOutlooks(withoutNakshatra.featureData).wealth.status, 'insufficient_data');
  assert.equal(buildJyotishaTopicOutlooks(withoutNakshatra.featureData).family.status, 'insufficient_data');

  const withoutD1 = projectAssignedJyotishaReportView(source, {
    ...assignment,
    viewFields: viewFields.filter((field) => field !== 'chartD1'),
  }, template);
  assert.equal(buildJyotishaTopicOutlooks(withoutD1.featureData).family.status, 'insufficient_data');

  const withoutPada = projectAssignedJyotishaReportView(source, {
    ...assignment,
    viewFields: viewFields.filter((field) => field !== 'planetaryPada'),
  }, template);
  assert.equal(buildJyotishaTopicOutlooks(withoutPada.featureData).family.status, 'insufficient_data');
  assert.equal(buildJyotishaTopicOutlooks(withoutPada.featureData).relationship.status, 'insufficient_data');
});

test('malformed D1 layout hides career houses and lords without fabricating replacement data', () => {
  const data = validData();
  data.d1Chart.houses[0].signIndex = 4;
  const evidence = buildJyotishaCareerEvidence(data);
  assert.equal(evidence.d1Available, false);
  assert.deepEqual(evidence.houses, []);
  assert.equal(evidence.d9Available, true);
  assert.equal(evidence.d10Available, true);
});

test('premium narrative panels fail closed on missing or malformed access metadata', () => {
  const verifiedPremium = { premiumPredictionOutlooks: { available: true, requiredEntitlement: 'premium' } };
  const verifiedDenied = { premiumPredictionOutlooks: { available: false, requiredEntitlement: 'premium' } };
  assert.equal(hasVerifiedPremiumPredictionAccess(verifiedPremium), true);
  assert.equal(canViewPremiumPredictionOutlooks(verifiedPremium), true);
  assert.equal(hasVerifiedPremiumPredictionAccess(verifiedDenied), true);
  assert.equal(canViewPremiumPredictionOutlooks(verifiedDenied), false);

  for (const malformed of [
    null,
    {},
    { premiumPredictionOutlooks: {} },
    { premiumPredictionOutlooks: { available: 'true', requiredEntitlement: 'premium' } },
    { premiumPredictionOutlooks: { available: true } },
    { premiumPredictionOutlooks: { available: true, requiredEntitlement: 'free' } },
  ]) {
    assert.equal(hasVerifiedPremiumPredictionAccess(malformed), false);
    assert.equal(canViewPremiumPredictionOutlooks(malformed), false);
  }
});

test('rendered career and topic narratives require confirmed premium access while numeric Dasha periods remain visible', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    root: fileURLToPath(new URL('..', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const [{ default: CareerPanel }, { default: TopicPanel }] = await Promise.all([
      vite.ssrLoadModule('/src/components/domain/JyotishaCareerEvidence.jsx'),
      vite.ssrLoadModule('/src/components/domain/JyotishaTopicOutlooks.jsx'),
    ]);
    const evidence = buildJyotishaCareerEvidence(validData());
    const missingKarakasEvidence = { ...evidence, charaKarakas: [] };
    const topicData = validData();
    topicData.vimshottariDasha.current.antardasha.lord = 'Venus';
    const outlooks = buildJyotishaTopicOutlooks(topicData);
    const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
    const common = { language: 'en', premiumPredictionAccessChecked: true };
    const authorizedCareer = render(CareerPanel, { evidence, ...common, premiumPredictionsAvailable: true });
    const unavailableKarakaFacts = render(CareerPanel, { evidence: missingKarakasEvidence, ...common, premiumPredictionsAvailable: true });
    const authorizedCareerNepali = render(CareerPanel, { evidence, ...common, language: 'ne', premiumPredictionsAvailable: true });
    const deniedCareer = render(CareerPanel, { evidence, ...common, premiumPredictionsAvailable: false });
    const unverifiedCareer = render(CareerPanel, { evidence, ...common, premiumPredictionAccessChecked: false, premiumPredictionsAvailable: false });
    const authorizedTopics = render(TopicPanel, { outlooks, ...common, premiumPredictionsAvailable: true });
    const authorizedTopicsNepali = render(TopicPanel, { outlooks, ...common, language: 'ne', premiumPredictionsAvailable: true });
    const deniedTopics = render(TopicPanel, { outlooks, ...common, premiumPredictionsAvailable: false });
    const unverifiedTopics = render(TopicPanel, { outlooks, ...common, premiumPredictionAccessChecked: false, premiumPredictionsAvailable: false });

    assert.match(authorizedCareer, /Jupiter is in Simha/);
    assert.match(unavailableKarakaFacts, /id="career-evidence-karakas"/);
    assert.match(unavailableKarakaFacts, /A validated seven-graha numeric ranking is not available/);
    assert.match(unavailableKarakaFacts, /Atmakaraka/);
    assert.match(unavailableKarakaFacts, /Unavailable/);
    assert.match(authorizedCareer, /Returned chart and Dasha facts/);
    assert.match(authorizedCareer, /Conditional interpretation · D1 links only/);
    assert.match(authorizedCareer, /Mahadasha\/Antardasha D1 factor check/);
    assert.match(authorizedCareer, /Antardasha lord Mars: direct D1 career-house link/);
    assert.match(authorizedCareer, /Source-named D1 career-house condition/);
    assert.match(authorizedCareer, /BPHS Chapter 48, verse 9/);
    assert.match(authorizedCareer, /Context only · not an independent trigger/);
    assert.match(authorizedCareerNepali, /प्राप्त कुण्डली तथा दशा तथ्य/);
    assert.match(authorizedCareerNepali, /सशर्त व्याख्या · D1 सम्बन्ध मात्र/);
    assert.match(authorizedCareerNepali, /महादशा\/अन्तर्दशा D1 कारक जाँच/);
    assert.match(authorizedCareerNepali, /स्रोतमा उल्लेखित D1 करियर-भाव अवस्था/);
    assert.match(authorizedCareerNepali, /BPHS अध्याय 48, श्लोक 9/);
    const careerFactsBlock = authorizedCareer.match(/<p[^>]*><strong>Returned chart and Dasha facts:\s*<\/strong>\s*([\s\S]*?)<\/p>/)?.[1] || '';
    const careerInterpretationBlock = authorizedCareer.match(/<p[^>]*><strong>Conditional interpretation · D1 links only:\s*<\/strong>\s*([\s\S]*?)<\/p>/)?.[1] || '';
    assert.ok(careerFactsBlock && careerInterpretationBlock, 'career facts and interpretation each render in their own labeled paragraph');
    assert.doesNotMatch(careerFactsBlock, /conditional emphasis/);
    assert.match(careerInterpretationBlock, /conditional emphasis/);
    assert.match(authorizedCareer, /Returned D10 \(profession\/position context\): Jupiter · House 10 · Makara; Mars · House 8 · Vrischika/);
    assert.match(authorizedCareerNepali, /प्राप्त D10 \(पेशा\/पदको सन्दर्भ\)/);
    assert.match(authorizedCareer, /Pratyantardasha context only: Venus is in Kanya \/ Hasta Pada 4, D1 House 6/);
    assert.match(authorizedTopics, /Jupiter occupies D1 House 5/);
    assert.match(authorizedTopics, /Pratyantardasha context only: Venus is in Kanya \/ Hasta Pada 4, D1 House 6/);
    assert.match(authorizedTopicsNepali, /प्रत्यन्तर्दशा सन्दर्भ मात्र/);
    assert.match(authorizedTopics, /Returned chart and Dasha facts/);
    assert.match(authorizedTopics, /Conditional interpretation · D1 links only/);
    assert.match(authorizedTopics, /Mahadasha\/Antardasha D1 factor check/);
    assert.match(authorizedTopics, /Antardasha lord Venus: direct D1 topic link/);
    assert.match(authorizedTopics, /D1 activation rule/);
    assert.match(authorizedTopics, /Context only · divisional-chart evidence/);
    assert.match(authorizedTopics, /id="jyotisha-topic-question"/);
    assert.match(authorizedTopics, /fixed keyword list routes text locally/);
    assert.match(authorizedTopicsNepali, /प्राप्त कुण्डली तथा दशा तथ्य/);
    assert.match(authorizedTopicsNepali, /सशर्त व्याख्या · D1 सम्बन्ध मात्र/);
    assert.match(authorizedTopicsNepali, /महादशा\/अन्तर्दशा D1 कारक जाँच/);
    assert.match(authorizedTopicsNepali, /D1 सक्रियता नियम/);
    assert.match(authorizedTopicsNepali, /निश्चित शब्दसूचीले यही ब्राउजरमा प्रश्नको विषय मिलाउँछ/);
    const topicFactsBlock = authorizedTopics.match(/<p[^>]*><strong>Returned chart and Dasha facts:\s*<\/strong>\s*([\s\S]*?)<\/p>/)?.[1] || '';
    const topicInterpretationBlock = authorizedTopics.match(/<p[^>]*><strong>Conditional interpretation · D1 links only:\s*<\/strong>\s*([\s\S]*?)<\/p>/)?.[1] || '';
    assert.ok(topicFactsBlock && topicInterpretationBlock, 'topic facts and interpretation each render in their own labeled paragraph');
    assert.doesNotMatch(topicFactsBlock, /conditional emphasis/);
    assert.match(topicInterpretationBlock, /conditional emphasis/);
    assert.match(authorizedTopics, /Returned D9 Navamsha spouse-chart placements are context only/);
    assert.match(authorizedTopicsNepali, /प्राप्त D9 नवांश जीवनसाथी-कुण्डली स्थिति सन्दर्भ मात्र/);
    assert.match(authorizedTopics, /Travel and distant residence · D1 third\/seventh\/ninth\/tenth-house links/);
    assert.match(authorizedTopics, /conditional emphasis on journey, pilgrimage, and foreign-residence themes/);
    assert.match(authorizedTopics, /Dharma and spiritual practice · D1 fifth\/ninth-house links/);
    assert.match(authorizedTopics, /conditional emphasis on mantra, dharma, and pilgrimage themes/);
    assert.match(authorizedTopics, /Dharma\/spiritual-practice emphasis requires returned Rashi, Nakshatra, and Pada/);
    assert.match(authorizedTopics, /BPHS Graha Shanti text reference · premium only/);
    assert.match(authorizedTopics, /not a personalized recommendation, full mantra, practice instruction, or outcome promise; no planet is selected from the chart/);
    assert.match(authorizedTopics, /Sun<\/td><td[^>]*>ākṛṣṇena<\/td><td[^>]*>7,000<\/td>/);
    assert.match(authorizedTopics, /Mars<\/td><td[^>]*>agnir mūrdhā<\/td><td[^>]*>10,000<\/td>/);
    const remedyRows = authorizedTopics.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/)?.[1] || '';
    assert.equal((remedyRows.match(/<tr\b/g) || []).length, 9);
    assert.match(authorizedTopicsNepali, /BPHS ग्रहशान्ति पाठ-सन्दर्भ/);
    assert.match(authorizedTopicsNepali, /व्यक्तिगत सिफारिस, पूर्ण मन्त्र, अभ्यास निर्देशन/);
    assert.match(authorizedTopics, /Family and home · D1 second\/fourth-house links/);
    assert.match(authorizedTopics, /Venus rules D1 House 2/);
    assert.match(authorizedTopics, /Jupiter rules D1 House 12 \(seventh from Venus\)/);
    assert.match(authorizedTopics, /Family\/home uses current-lord D1 House 2\/4 links; travel uses House 3\/7\/9\/10 links, and both require returned Rashi, Nakshatra, and Pada/);
    assert.doesNotMatch(deniedCareer, /Jupiter is in Simha/);
    assert.doesNotMatch(deniedCareer, /Returned chart and Dasha facts|Conditional interpretation · D1 links only/);
    assert.doesNotMatch(deniedCareer, /Mahadasha\/Antardasha D1 factor check/);
    assert.doesNotMatch(deniedCareer, /Source-named D1 career-house condition|BPHS Chapter 48, verse 9/);
    assert.doesNotMatch(deniedCareer, /Returned D10 \(profession\/position context\)/);
    assert.doesNotMatch(deniedCareer, /Pratyantardasha context only/);
    assert.doesNotMatch(deniedTopics, /Jupiter occupies D1 House 5/);
    assert.doesNotMatch(deniedTopics, /Returned chart and Dasha facts|Conditional interpretation · D1 links only/);
    assert.doesNotMatch(deniedTopics, /Mahadasha\/Antardasha D1 factor check/);
    assert.doesNotMatch(deniedTopics, /jyotisha-topic-question|fixed keyword list routes text locally/);
    assert.doesNotMatch(deniedTopics, /Travel and distant residence|conditional emphasis on journey, pilgrimage, and foreign-residence themes/);
    assert.doesNotMatch(deniedTopics, /Dharma and spiritual practice · D1 fifth\/ninth-house links|conditional emphasis on mantra, dharma, and pilgrimage themes/);
    assert.doesNotMatch(deniedTopics, /BPHS Graha Shanti text reference|ākṛṣṇena|7,000/);
    assert.doesNotMatch(deniedTopics, /Venus rules D1 House 2/);
    assert.doesNotMatch(deniedTopics, /Pratyantardasha context only/);
    assert.doesNotMatch(deniedTopics, /Returned D9 Navamsha spouse-chart placements/);
    assert.doesNotMatch(deniedTopics, /Jupiter rules D1 House 12 \(seventh from Venus\)/);
    assert.match(deniedCareer, /An active, payment-verified premium membership is required/);
    assert.match(deniedTopics, /An active, payment-verified premium membership is required/);
    assert.match(unverifiedCareer, /Premium access has not been confirmed by the server/);
    assert.match(unverifiedTopics, /Premium access has not been confirmed by the server/);
    assert.doesNotMatch(unverifiedTopics, /jyotisha-topic-question|fixed keyword list routes text locally/);
    assert.doesNotMatch(unverifiedTopics, /Travel and distant residence|conditional emphasis on journey, pilgrimage, and foreign-residence themes/);
    assert.doesNotMatch(unverifiedTopics, /Dharma and spiritual practice · D1 fifth\/ninth-house links|conditional emphasis on mantra, dharma, and pilgrimage themes/);
    assert.doesNotMatch(unverifiedTopics, /BPHS Graha Shanti text reference|ākṛṣṇena|7,000/);
    assert.match(deniedCareer, /Mahadasha/);
    assert.match(deniedCareer, /Jupiter/);
  } finally {
    await vite.close();
  }
});

test('career and relationship evidence links target D1 only when a validated D1 was returned', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    root: fileURLToPath(new URL('..', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const [{ default: CareerPanel }, { default: RelationshipPanel }] = await Promise.all([
      vite.ssrLoadModule('/src/components/domain/JyotishaCareerEvidence.jsx'),
      vite.ssrLoadModule('/src/components/domain/JyotishaRelationshipEvidence.jsx'),
    ]);
    const render = (Component, evidence) => renderToStaticMarkup(React.createElement(Component, {
      evidence,
      onOpenHouse: () => {},
      onOpenPlanet: () => {},
      onOpenNakshatra: () => {},
      onOpenDivision: () => {},
      language: 'en',
    }));

    for (const [label, invalidateD1] of [
      ['missing D1', (data) => { delete data.d1Chart; }],
      ['invalid D1', (data) => { data.d1Chart.houses[0].signIndex = 4; }],
    ]) {
      const data = validData();
      invalidateD1(data);
      const careerEvidence = buildJyotishaCareerEvidence(data);
      const relationshipEvidence = buildJyotishaRelationshipEvidence(data);
      assert.equal(careerEvidence.d1Available, false, label);
      assert.equal(relationshipEvidence.d1Available, false, label);
      assert.equal(careerEvidence.d9Available, true, label);
      assert.equal(relationshipEvidence.d9Available, true, label);

      for (const [panel, html] of [
        ['career', render(CareerPanel, careerEvidence)],
        ['relationship', render(RelationshipPanel, relationshipEvidence)],
      ]) {
        assert.doesNotMatch(html, /aria-label="Open [^"]+ chart details"/, `${label}: ${panel} D1 planet-detail links are suppressed`);
        assert.doesNotMatch(html, /aria-label="Open [^"]+ chart placements from /, `${label}: ${panel} Dasha-to-D1 links are suppressed`);
        assert.doesNotMatch(html, /aria-label="Open D1 in interactive chart explorer"/, `${label}: ${panel} D1 chart link is suppressed`);
        assert.match(html, /aria-label="Open D9 in interactive chart explorer"/, `${label}: ${panel} returned D9 chart link remains`);
        assert.match(html, /aria-label="Open [^"]+ in D9, house \d+, [^"]+"/, `${label}: ${panel} returned D9 placement links remain`);
      }
    }

    const validEvidence = validData();
    const validCareer = render(CareerPanel, buildJyotishaCareerEvidence(validEvidence));
    const validRelationship = render(RelationshipPanel, buildJyotishaRelationshipEvidence(validEvidence));
    for (const [panel, html] of [['career', validCareer], ['relationship', validRelationship]]) {
      assert.match(html, /aria-label="Open Sun chart details"/, `${panel}: valid D1 enables planet-detail links`);
      assert.match(html, /aria-label="Open Jupiter chart placements from Mahadasha"/, `${panel}: valid D1 enables Dasha-to-chart links`);
      assert.match(html, /aria-label="Open D1 in interactive chart explorer"/, `${panel}: valid D1 chart link remains available`);
    }
  } finally {
    await vite.close();
  }
});
