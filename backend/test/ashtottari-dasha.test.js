import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateVedicKundali } from '../src/services/jyotisha.service.js';
import {
  ASHTOTTARI_DASHA_ORDER,
  ASHTOTTARI_DASHA_RULE_VERSION,
  ASHTOTTARI_DASHA_YEARS,
  LEGACY_ASHTOTTARI_DASHA_RULE_VERSION,
  calculateAshtottariDashaFacts,
  getAshtottariNakshatraSequence,
  validateAshtottariDashaFacts,
} from '../../shared/ashtottari-dasha.js';

const span = 360 / 27;
const zodiacNakshatras = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];
const longitudeBounds = (name) => {
  if (name === 'Uttara Ashadha') return [20 * span, (20 + 3 / 4) * span];
  if (name === 'Abhijit') return [(20 + 3 / 4) * span, (21 + 1 / 15) * span];
  if (name === 'Shravana') return [(21 + 1 / 15) * span, 22 * span];
  const index = zodiacNakshatras.indexOf(name);
  if (index < 0) throw new Error(`No isolated longitude fixture for ${name}`);
  return [index * span, (index + 1) * span];
};
const midpointLongitude = (name) => {
  const [start, end] = longitudeBounds(name);
  return (start + end) / 2;
};
const eligibleInput = (moonLongitude, overrides = {}) => ({
  moonLongitude,
  lagnaSignIndex: 0,
  lagnaLordSignIndex: 1,
  rahuSignIndex: 4,
  ...overrides,
});

const input = {
  name: 'Isolated Ashtottari fixture',
  dateOfBirth: '1996-04-14',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
};

test('Ashtottari sequence follows the 4/3 Nakshatra groups from Ardra and totals 108 years', () => {
  const sequence = getAshtottariNakshatraSequence();
  assert.equal(sequence.length, 28);
  assert.deepEqual(sequence.slice(0, 4).map(({ name, lord }) => [name, lord]), [
    ['Ardra', 'Sun'], ['Punarvasu', 'Sun'], ['Pushya', 'Sun'], ['Ashlesha', 'Sun'],
  ]);
  assert.deepEqual(sequence.slice(-3).map(({ name, lord }) => [name, lord]), [
    ['Krittika', 'Venus'], ['Rohini', 'Venus'], ['Mrigashira', 'Venus'],
  ]);
  for (const lord of ASHTOTTARI_DASHA_ORDER) {
    assert.equal(sequence.filter((item) => item.lord === lord).length, lord === 'Sun' || lord === 'Mars' || lord === 'Saturn' || lord === 'Rahu' ? 4 : 3);
  }
  assert.equal(Object.values(ASHTOTTARI_DASHA_YEARS).reduce((sum, years) => sum + years, 0), 108);
});

test('birth Mahadasha, elapsed portion, balance, cycle order, and Antardashas validate numerically', () => {
  const facts = calculateAshtottariDashaFacts(eligibleInput(span / 2));
  assert.equal(facts.ruleVersion, ASHTOTTARI_DASHA_RULE_VERSION);
  assert.equal(facts.status, 'available');
  assert.equal(facts.birthNakshatraName, 'Ashwini');
  assert.equal(facts.birthMahadashaLord, 'Rahu');
  assert.equal(facts.birthMahadashaYears, 12);
  assert.equal(facts.birthNakshatraPortionYears, 3);
  assert.equal(facts.birthMahadashaElapsedYears, 7.5);
  assert.equal(facts.birthMahadashaBalanceYears, 4.5);
  assert.equal(facts.cycleYears, 108);
  assert.equal(facts.mahadashaSequence.length, 8);
  assert.equal(facts.mahadashaSequence[0].lord, 'Rahu');
  assert.equal(facts.mahadashaSequence.reduce((sum, row) => sum + row.years, 0), 108);
  assert.equal(facts.birthMahadashaAntardashas.length, 8);
  assert.equal(facts.birthMahadashaAntardashas[0].lord, 'Rahu');
  assert.ok(Math.abs(facts.birthMahadashaAntardashas.reduce((sum, row) => sum + row.durationYears, 0) - 12) < 1e-8);
  for (const row of facts.birthMahadashaAntardashas) {
    assert.ok(Math.abs(row.durationYears - 12 * ASHTOTTARI_DASHA_YEARS[row.lord] / 108) < 1e-8);
  }
  assert.deepEqual(validateAshtottariDashaFacts({ ...facts, prediction: 'untrusted' }), facts);

  const tampered = structuredClone(facts);
  tampered.birthMahadashaAntardashas[0].durationYears += 1;
  assert.equal(validateAshtottariDashaFacts(tampered), null);
  const tamperedElapsed = structuredClone(facts);
  tamperedElapsed.birthMahadashaElapsedYears += 1;
  assert.equal(validateAshtottariDashaFacts(tamperedElapsed), null);
  const tamperedBalance = structuredClone(facts);
  tamperedBalance.birthMahadashaBalanceYears -= 1;
  assert.equal(validateAshtottariDashaFacts(tamperedBalance), null);
});

test('birth-Mahadasha elapsed and balance accumulate prior and remaining Nakshatra shares', () => {
  const groupEdges = [
    ['Sun', 'Ardra', 'Ashlesha'],
    ['Moon', 'Magha', 'Uttara Phalguni'],
    ['Mars', 'Hasta', 'Vishakha'],
    ['Mercury', 'Anuradha', 'Mula'],
    ['Saturn', 'Purva Ashadha', 'Shravana'],
    ['Jupiter', 'Dhanishtha', 'Purva Bhadrapada'],
    ['Rahu', 'Uttara Bhadrapada', 'Bharani'],
    ['Venus', 'Krittika', 'Mrigashira'],
  ];
  for (const [lord, firstNakshatra, lastNakshatra] of groupEdges) {
    const group = getAshtottariNakshatraSequence().filter((item) => item.lord === lord);
    assert.equal(group[0].name, firstNakshatra);
    assert.equal(group.at(-1).name, lastNakshatra);
    for (const [index, { name: nakshatraName }] of group.entries()) {
      const [start, end] = longitudeBounds(nakshatraName);
      const facts = calculateAshtottariDashaFacts(eligibleInput(midpointLongitude(nakshatraName)));
      const portion = ASHTOTTARI_DASHA_YEARS[lord] / group.length;
      const elapsed = portion * (index + 0.5);
      assert.equal(facts.birthNakshatraName, nakshatraName);
      assert.equal(facts.birthMahadashaLord, lord);
      assert.ok(Math.abs(facts.birthNakshatraElapsedFraction - 0.5) < 1e-8, nakshatraName);
      assert.ok(Math.abs(facts.birthMahadashaElapsedYears - elapsed) < 1e-8, `${nakshatraName} cumulative elapsed`);
      assert.ok(Math.abs(facts.birthMahadashaBalanceYears - (ASHTOTTARI_DASHA_YEARS[lord] - elapsed)) < 1e-8, `${nakshatraName} cumulative balance`);
      assert.ok(Math.abs(facts.birthMahadashaElapsedYears + facts.birthMahadashaBalanceYears - ASHTOTTARI_DASHA_YEARS[lord]) < 1e-8);

      const atStart = calculateAshtottariDashaFacts(eligibleInput(start));
      assert.equal(atStart.birthNakshatraName, nakshatraName, `${nakshatraName} start boundary`);
      assert.ok(Math.abs(atStart.birthNakshatraElapsedFraction) < 1e-8, `${nakshatraName} elapsed fraction starts at zero`);
      assert.ok(Math.abs(atStart.birthMahadashaElapsedYears - portion * index) < 1e-8, `${nakshatraName} prior-share boundary`);
      assert.ok(Math.abs(atStart.birthMahadashaBalanceYears - (ASHTOTTARI_DASHA_YEARS[lord] - portion * index)) < 1e-8);

      const beforeEnd = calculateAshtottariDashaFacts(eligibleInput(end - 1e-7));
      assert.equal(beforeEnd.birthNakshatraName, nakshatraName, `${nakshatraName} end boundary`);
      assert.ok(beforeEnd.birthNakshatraElapsedFraction > 0.99999, `${nakshatraName} fraction approaches one before the next segment`);
      const elapsedBeforeEnd = portion * (index + beforeEnd.birthNakshatraElapsedFraction);
      assert.ok(Math.abs(beforeEnd.birthMahadashaElapsedYears - elapsedBeforeEnd) < 1e-8, `${nakshatraName} cumulative elapsed before boundary`);
      assert.ok(Math.abs(beforeEnd.birthMahadashaBalanceYears - (ASHTOTTARI_DASHA_YEARS[lord] - elapsedBeforeEnd)) < 1e-8, `${nakshatraName} cumulative balance before boundary`);
    }
  }

  const mrigashiraMidpoint = calculateAshtottariDashaFacts(eligibleInput(midpointLongitude('Mrigashira')));
  assert.equal(mrigashiraMidpoint.birthMahadashaElapsedYears, 17.5, 'Venus elapsed includes Krittika and Rohini shares before Mrigashira');
  assert.equal(mrigashiraMidpoint.birthMahadashaBalanceYears, 3.5);
  const uttaraAshadhaMidpoint = calculateAshtottariDashaFacts(eligibleInput(20 * span + 3 * span / 8));
  assert.equal(uttaraAshadhaMidpoint.birthMahadashaElapsedYears, 3.75, 'Saturn elapsed includes Purva Ashadha before Uttara Ashadha');
  assert.equal(uttaraAshadhaMidpoint.birthMahadashaBalanceYears, 6.25, 'Saturn balance includes later Abhijit and Shravana shares');
  const rahuAtAshwiniStart = calculateAshtottariDashaFacts(eligibleInput(0));
  assert.equal(rahuAtAshwiniStart.birthMahadashaElapsedYears, 6, 'Ashwini starts after the Uttara Bhadrapada and Revati shares');
  assert.equal(rahuAtAshwiniStart.birthMahadashaBalanceYears, 6);
});

test('version 1 saved Ashtottari facts remain validated with an explicit local-share scope', () => {
  const current = calculateAshtottariDashaFacts(eligibleInput(span / 2));
  const legacy = {
    ...current,
    ruleVersion: LEGACY_ASHTOTTARI_DASHA_RULE_VERSION,
    birthMahadashaElapsedYears: 1.5,
    birthMahadashaBalanceYears: 1.5,
  };
  const validated = validateAshtottariDashaFacts({ ...legacy, untrustedPrediction: 'ignored' });
  assert.equal(validated.ruleVersion, LEGACY_ASHTOTTARI_DASHA_RULE_VERSION);
  assert.equal(validated.birthMahadashaElapsedYears, 1.5);
  assert.equal(validated.birthMahadashaBalanceYears, 1.5);
  assert.equal(validated.legacyBalanceScope, 'birth_nakshatra_share_only');
  assert.equal('untrustedPrediction' in validated, false);
  assert.equal(validateAshtottariDashaFacts({ ...legacy, birthMahadashaElapsedYears: 7.5 }), null);

  const unavailable = calculateAshtottariDashaFacts(eligibleInput(0, { rahuSignIndex: 2 }));
  const legacyUnavailable = { ...unavailable, ruleVersion: LEGACY_ASHTOTTARI_DASHA_RULE_VERSION };
  assert.equal(validateAshtottariDashaFacts(legacyUnavailable).ruleVersion, LEGACY_ASHTOTTARI_DASHA_RULE_VERSION);
});

test('Rahu eligibility follows BPHS Chapter 46 verse 17 and excludes Rahu in Lagna', () => {
  for (const relativeHouse of [1, 4, 5, 7, 9, 10]) {
    const rahuSignIndex = (1 + relativeHouse - 1) % 12;
    const result = calculateAshtottariDashaFacts(eligibleInput(0, { rahuSignIndex }));
    assert.equal(result.status, 'available', `relative house ${relativeHouse}`);
  }
  for (const relativeHouse of [2, 3, 6, 8, 11, 12]) {
    const rahuSignIndex = (1 + relativeHouse - 1) % 12;
    const result = calculateAshtottariDashaFacts(eligibleInput(0, { rahuSignIndex }));
    assert.equal(result.status, 'not_applicable', `relative house ${relativeHouse}`);
    assert.equal(validateAshtottariDashaFacts(result)?.status, 'not_applicable');
  }
  const rahuInLagnaButInKendraFromLagnaLord = calculateAshtottariDashaFacts(eligibleInput(0, {
    lagnaLordSignIndex: 9,
    rahuSignIndex: 0,
  }));
  assert.equal(rahuInLagnaButInKendraFromLagnaLord.status, 'not_applicable');
  assert.equal(validateAshtottariDashaFacts({ ...rahuInLagnaButInKendraFromLagnaLord, reasonCode: 'invented' }), null);
});

test('Uttara Ashadha, Abhijit, and Shravana use the explicit special longitude-fraction spans', () => {
  const uttaraAshadhaStart = 20 * span;
  const uttaraAshadhaEnd = uttaraAshadhaStart + 3 * span / 4;
  const shravanaStart = 21 * span;
  const abhijitEnd = shravanaStart + span / 15;
  const adjustedShravanaStart = abhijitEnd;
  assert.equal(calculateAshtottariDashaFacts(eligibleInput(uttaraAshadhaStart + 1)).birthNakshatraName, 'Uttara Ashadha');
  assert.equal(calculateAshtottariDashaFacts(eligibleInput(uttaraAshadhaEnd - 1e-7)).birthNakshatraName, 'Uttara Ashadha');
  assert.equal(calculateAshtottariDashaFacts(eligibleInput(uttaraAshadhaEnd)).birthNakshatraName, 'Abhijit');
  const abhijitMidpoint = calculateAshtottariDashaFacts(eligibleInput((uttaraAshadhaEnd + abhijitEnd) / 2));
  assert.equal(abhijitMidpoint.birthNakshatraName, 'Abhijit');
  assert.ok(Math.abs(abhijitMidpoint.birthNakshatraElapsedFraction - 0.5) < 1e-8);
  assert.equal(calculateAshtottariDashaFacts(eligibleInput(shravanaStart - 1e-7)).birthNakshatraName, 'Abhijit', 'the final Uttara Ashadha pada belongs to the combined Abhijit span');
  assert.equal(calculateAshtottariDashaFacts(eligibleInput(shravanaStart + span / 30)).birthNakshatraName, 'Abhijit', 'the first 1/15 of Shravana belongs to the combined Abhijit span');
  assert.equal(calculateAshtottariDashaFacts(eligibleInput(adjustedShravanaStart)).birthNakshatraName, 'Shravana');
  assert.equal(calculateAshtottariDashaFacts(eligibleInput(22 * span - 1e-7)).birthNakshatraName, 'Shravana');
});

test('Ashtottari rejects missing, out-of-range, or invalid-sign inputs', () => {
  assert.throws(() => calculateAshtottariDashaFacts({ ...eligibleInput(0), moonLongitude: undefined }), /Moon longitude/);
  assert.throws(() => calculateAshtottariDashaFacts(eligibleInput(360)), /Moon longitude/);
  assert.throws(() => calculateAshtottariDashaFacts(eligibleInput(0, { lagnaSignIndex: 12 })), /lagnaSignIndex/);
  assert.throws(() => calculateAshtottariDashaFacts(eligibleInput(0, { lagnaLordSignIndex: -1 })), /lagnaLordSignIndex/);
  assert.throws(() => calculateAshtottariDashaFacts(eligibleInput(0, { rahuSignIndex: 1.2 })), /rahuSignIndex/);
});

test('local Kundali output includes versioned Ashtottari facts without dates or predictions', () => {
  const result = calculateVedicKundali(input, new Date('2026-12-08T00:00:00.000Z'));
  const facts = result.featureData.ashtottariDasha;
  assert.equal(facts.ruleVersion, ASHTOTTARI_DASHA_RULE_VERSION);
  assert.ok(['available', 'not_applicable'].includes(facts.status));
  assert.equal('start' in facts, false);
  assert.equal('end' in facts, false);
  assert.equal('prediction' in facts, false);
  if (facts.status === 'available') assert.ok(validateAshtottariDashaFacts(facts));
});
