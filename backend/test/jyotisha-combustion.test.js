import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildParashariCombustionFacts,
  PARASHARI_COMBUSTION_ORBS,
  PARASHARI_COMBUSTION_RULE_VERSION,
  PARASHARI_COMBUSTION_SOURCE,
  validateParashariCombustionFacts,
} from '../../shared/jyotisha-combustion.js';
import { isJyotishaReportViewField, projectAssignedJyotishaReportView } from '../src/services/jyotisha-report-projection.service.js';
import { calculateVedicKundali } from '../src/services/jyotisha.service.js';

const PLANET_NAMES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Venus', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'];
const positionsWithSeparation = (targetName, separation, sunLongitude = 0) => PLANET_NAMES.map((name) => ({
  name,
  longitude: name === 'Sun' ? sunLongitude
    : name === targetName ? (sunLongitude + separation) % 360
      : (sunLongitude + 180) % 360,
}));

const validPositions = () => [
  { name: 'Sun', longitude: 10 },
  { name: 'Moon', longitude: 22 },
  { name: 'Mars', longitude: 27 },
  { name: 'Mercury', longitude: 30 },
  { name: 'Venus', longitude: 15 },
  { name: 'Jupiter', longitude: 40 },
  { name: 'Saturn', longitude: 50 },
  { name: 'Rahu', longitude: 80 },
  { name: 'Ketu', longitude: 260 },
];

test('BPHS Chapter 92 verse 2 applies each of the six single orbs with a strict boundary', () => {
  assert.deepEqual(PARASHARI_COMBUSTION_ORBS.map(({ name, orbDegrees }) => [name, orbDegrees]), [
    ['Moon', 12], ['Mars', 17], ['Mercury', 14], ['Venus', 10], ['Jupiter', 11], ['Saturn', 15],
  ]);
  for (const { name, orbDegrees } of PARASHARI_COMBUSTION_ORBS) {
    const justInside = buildParashariCombustionFacts(positionsWithSeparation(name, orbDegrees - 0.000001));
    const boundary = buildParashariCombustionFacts(positionsWithSeparation(name, orbDegrees));
    const justOutside = buildParashariCombustionFacts(positionsWithSeparation(name, orbDegrees + 0.000001));
    assert.equal(justInside.facts.find((fact) => fact.name === name).status, 'combust', `${name} just inside its orb`);
    assert.equal(boundary.facts.find((fact) => fact.name === name).status, 'not_combust', `${name} exactly at the strict boundary`);
    assert.equal(justOutside.facts.find((fact) => fact.name === name).status, 'not_combust', `${name} just outside its orb`);
  }
});

test('combustion uses shortest circular separation across 0/360 and returns only six visible-graha facts', () => {
  const positions = positionsWithSeparation('Moon', 0.75, 359.5);
  positions.find(({ name }) => name === 'Moon').longitude = 0.25;
  const result = buildParashariCombustionFacts(positions);
  assert.equal(result.facts.find(({ name }) => name === 'Moon').separationDegrees, 0.75);
  assert.equal(result.facts.find(({ name }) => name === 'Moon').status, 'combust');
  assert.deepEqual(result.facts.map(({ name }) => name), ['Moon', 'Mars', 'Mercury', 'Venus', 'Jupiter', 'Saturn']);
  assert.equal(result.facts.some(({ name }) => ['Sun', 'Rahu', 'Ketu'].includes(name)), false);
});

test('combustion rejects malformed or incomplete planetary position sets', () => {
  const valid = validPositions();
  assert.equal(buildParashariCombustionFacts(null), null);
  assert.equal(buildParashariCombustionFacts(valid.slice(0, -1)), null, 'missing Ketu fails closed');
  assert.equal(buildParashariCombustionFacts([...valid, { ...valid[0] }]), null, 'wrong length and duplicate fail closed');
  assert.equal(buildParashariCombustionFacts(valid.map((item, index) => index === 8 ? { ...item, name: 'Pluto' } : item)), null, 'unknown body fails closed');
  for (const longitude of [Number.NaN, Number.POSITIVE_INFINITY, -0.001, 360]) {
    assert.equal(buildParashariCombustionFacts(valid.map((item, index) => index === 1 ? { ...item, longitude } : item)), null, `invalid longitude ${longitude} fails closed`);
  }
  assert.equal(buildParashariCombustionFacts([null, ...valid.slice(1)]), null, 'null position fails closed');
});

test('combustion fact validation binds the version, source, order, statuses, and any supplied positions', () => {
  const positions = validPositions();
  const facts = buildParashariCombustionFacts(positions);
  assert.equal(facts.ruleVersion, PARASHARI_COMBUSTION_RULE_VERSION);
  assert.equal(facts.source, PARASHARI_COMBUSTION_SOURCE);
  const sanitized = validateParashariCombustionFacts({ ...facts, untrusted: true, facts: facts.facts.map((item) => ({ ...item, longitude: 10 })) }, positions);
  assert.ok(sanitized);
  assert.equal(Object.hasOwn(sanitized, 'untrusted'), false);
  assert.ok(sanitized.facts.every((item) => Object.keys(item).sort().join(',') === 'name,orbDegrees,separationDegrees,status'));
  assert.equal(validateParashariCombustionFacts({ ...facts, ruleVersion: 'unknown' }), null);
  assert.equal(validateParashariCombustionFacts({ ...facts, source: 'unverified source' }), null);
  assert.equal(validateParashariCombustionFacts({ ...facts, boundaryRule: 'less_than_or_equal' }), null);
  assert.equal(validateParashariCombustionFacts({ ...facts, facts: facts.facts.slice(1) }), null);
  assert.equal(validateParashariCombustionFacts({ ...facts, facts: [{ ...facts.facts[1] }, ...facts.facts.slice(1)] }), null, 'wrong fact ordering/name fails closed');
  assert.equal(validateParashariCombustionFacts({ ...facts, facts: facts.facts.map((item, index) => index === 0 ? { ...item, status: 'combust' } : item) }), null, 'tampered status fails closed');
  assert.equal(validateParashariCombustionFacts({ ...facts, facts: facts.facts.map((item, index) => index === 0 ? { ...item, separationDegrees: 181 } : item) }), null, 'impossible separation fails closed');
  assert.equal(validateParashariCombustionFacts(facts, positions.slice(1)), null, 'a supplied malformed position set fails closed');
  const changedPosition = positions.map((item) => item.name === 'Moon' ? { ...item, longitude: 22.1 } : item);
  assert.equal(validateParashariCombustionFacts(facts, changedPosition), null, 'facts must match supplied stored longitudes');
});

test('local Kundali returns separate versioned combustion facts without nesting them into generally exposed planet rows', () => {
  const featureData = calculateVedicKundali({
    dateOfBirth: '1996-04-14', exactBirthTime: '07:30', birthCountry: 'Nepal', birthCity: 'Kathmandu',
    latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu',
  }, new Date('2026-12-08T00:00:00.000Z')).featureData;
  assert.deepEqual(featureData.planetaryCombustion, buildParashariCombustionFacts(featureData.planetaryPositions));
  assert.ok(featureData.planetaryPositions.every((planet) => !Object.hasOwn(planet, 'combustion')));
});

test('combustion recipient-view field is opt-in, template-bounded, and contains no unrequested raw positions', () => {
  const positions = validPositions();
  const source = { _id: 'isolated-report', featureData: { planetaryPositions: positions, birthSummary: { name: 'Fixture' } } };
  const template = { templateId: 'combustion-template', version: 1, name: 'Facts', viewFields: ['birthName', 'planetaryCombustion'], printFields: [], permissions: { canPrint: false } };
  const assignment = { canView: true, canPrint: false, viewFields: ['planetaryCombustion'], printFields: [] };

  assert.equal(isJyotishaReportViewField('planetaryCombustion'), true);
  const selected = projectAssignedJyotishaReportView(source, assignment, template);
  assert.deepEqual(selected.featureData.planetaryCombustion, buildParashariCombustionFacts(positions));
  assert.equal(selected.featureData.planetaryPositions, undefined, 'raw longitude rows are not returned when no planetary columns were assigned');

  const unselected = projectAssignedJyotishaReportView(source, { ...assignment, viewFields: [] }, template);
  assert.equal(unselected.featureData.planetaryCombustion, undefined);
  const templateDenied = projectAssignedJyotishaReportView(source, assignment, { ...template, viewFields: ['birthName'] });
  assert.equal(templateDenied.featureData.planetaryCombustion, undefined, 'an assignment cannot exceed its template fields');

  const invalidSource = { ...source, featureData: { planetaryPositions: positions.slice(1) } };
  const invalid = projectAssignedJyotishaReportView(invalidSource, assignment, template);
  assert.equal(invalid.featureData.planetaryCombustion, undefined, 'incomplete source positions fail closed');
});
