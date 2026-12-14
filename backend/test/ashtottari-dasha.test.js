import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateVedicKundali } from '../src/services/jyotisha.service.js';
import {
  ASHTOTTARI_DASHA_ORDER,
  ASHTOTTARI_DASHA_RULE_VERSION,
  ASHTOTTARI_DASHA_YEARS,
  calculateAshtottariDashaFacts,
  getAshtottariNakshatraSequence,
  validateAshtottariDashaFacts,
} from '../../shared/ashtottari-dasha.js';

const span = 360 / 27;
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
  assert.equal(facts.birthMahadashaElapsedYears, 1.5);
  assert.equal(facts.birthMahadashaBalanceYears, 1.5);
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
