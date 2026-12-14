import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildParashariDignityFacts, classifyParashariSignDignity, validateParashariDignityFacts } from '../../shared/jyotisha-planetary-dignity.js';
import { calculateVedicKundali } from '../src/services/jyotisha.service.js';

const dignity = (name, sign, degreeInSign = 10, longitude) => classifyParashariSignDignity({ name, sign, degreeInSign, longitude });

test('BPHS Chapter 3 sign dignities classify the seven classical grahas without strength claims', () => {
  const exalted = [
    ['Sun', 'Mesha'], ['Moon', 'Vrishabha', 1], ['Mars', 'Makara'], ['Mercury', 'Kanya'],
    ['Jupiter', 'Karka'], ['Venus', 'Meena'], ['Saturn', 'Tula'],
  ];
  for (const [planet, sign, degree = 10] of exalted) assert.equal(dignity(planet, sign, degree), 'exaltation_sign', `${planet} exaltation sign`);

  const debilitated = [
    ['Sun', 'Tula'], ['Moon', 'Vrischika'], ['Mars', 'Karka'], ['Mercury', 'Meena'],
    ['Jupiter', 'Makara'], ['Venus', 'Kanya'], ['Saturn', 'Mesha'],
  ];
  for (const [planet, sign] of debilitated) assert.equal(dignity(planet, sign), 'debilitation_sign', `${planet} debilitation sign`);

  assert.equal(dignity('Sun', 'Simha', 21), 'own_sign');
  assert.equal(dignity('Moon', 'Karka'), 'own_sign');
  assert.equal(dignity('Mars', 'Vrischika'), 'own_sign');
  assert.equal(dignity('Mercury', 'Mithuna'), 'own_sign');
  assert.equal(dignity('Jupiter', 'Meena'), 'own_sign');
  assert.equal(dignity('Venus', 'Vrishabha'), 'own_sign');
  assert.equal(dignity('Saturn', 'Makara'), 'own_sign');
  assert.equal(dignity('Sun', 'Kumbha'), 'unclassified_sign');
});

test('BPHS Moolatrikona and own-sign boundaries use the cited degree intervals', () => {
  assert.equal(dignity('Sun', 'Simha', 19.999), 'moolatrikona');
  assert.equal(dignity('Sun', 'Simha', 20), 'own_sign');
  assert.equal(dignity('Moon', 'Vrishabha', 2.999), 'exaltation_sign');
  assert.equal(dignity('Moon', 'Vrishabha', 3), 'moolatrikona');
  assert.equal(dignity('Mars', 'Mesha', 11.999), 'moolatrikona');
  assert.equal(dignity('Mars', 'Mesha', 12), 'own_sign');
  assert.equal(dignity('Mercury', 'Kanya', 14.999), 'exaltation_sign');
  assert.equal(dignity('Mercury', 'Kanya', 15), 'moolatrikona');
  assert.equal(dignity('Mercury', 'Kanya', 20), 'own_sign');
  assert.equal(dignity('Jupiter', 'Dhanu', 10), 'own_sign');
  assert.equal(dignity('Venus', 'Tula', 15), 'own_sign');
  assert.equal(dignity('Saturn', 'Kumbha', 20), 'own_sign');
});

test('dignity projection rejects malformed signs/degrees and omits nodes from the seven-graha table', () => {
  assert.equal(dignity('Sun', 'Invented'), null);
  assert.equal(dignity('Sun', 'Simha', 30), null);
  assert.equal(dignity('Sun', 'Simha', Number.NaN), null);
  assert.equal(dignity('Sun', 'Mesha', 10, 189), null, 'longitude/sign mismatch is rejected');
  assert.equal(dignity('Sun', 'Mesha', 9, 10), null, 'longitude/degree mismatch is rejected');
  assert.equal(classifyParashariSignDignity({ name: 'Sun', sign: 'Simha' }), 'degree_required', 'degree-dependent sign zones are not guessed');
  assert.equal(dignity('Rahu', 'Mesha'), 'not_in_seven_graha_scheme');
  assert.equal(dignity('Ketu', 'Tula'), 'not_in_seven_graha_scheme');
});

test('local Kundali positions expose bounded dignity categories for classical grahas and explicit node status', () => {
  const data = calculateVedicKundali({
    dateOfBirth: '1996-04-14',
    exactBirthTime: '07:30',
    birthCountry: 'Nepal',
    birthCity: 'Kathmandu',
    latitude: 27.7172,
    longitude: 85.324,
    elevationMeters: 1400,
    timeZone: 'Asia/Kathmandu',
  }, new Date('2026-12-08T00:00:00.000Z')).featureData;
  const positions = data.planetaryPositions;
  const classicalGrahas = new Set(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
  const categories = new Set(['exaltation_sign', 'debilitation_sign', 'moolatrikona', 'own_sign', 'unclassified_sign']);

  assert.equal(positions.length, 9);
  assert.match(data.planetaryDignityConvention, /sign\/degree categories only; not an overall strength, affliction, or prediction assessment/);
  for (const planet of positions) {
    const expected = classifyParashariSignDignity({
      name: planet.name,
      sign: planet.sign,
      degreeInSign: planet.degreeInSign,
      longitude: planet.longitude,
    });
    assert.equal(planet.dignity, expected, `${planet.name} uses its returned sign/degree data`);
    if (classicalGrahas.has(planet.name)) {
      assert.ok(categories.has(planet.dignity), `${planet.name} has a bounded category`);
    } else {
      assert.ok(['Rahu', 'Ketu'].includes(planet.name), `unexpected planetary position ${planet.name}`);
      assert.equal(planet.dignity, 'not_in_seven_graha_scheme', `${planet.name} is explicitly non-applicable`);
    }
  }
});

test('recipient dignity facts require seven consistent grahas and return categories without raw positions', () => {
  const positions = [
    { name: 'Sun', longitude: 10, sign: 'Mesha', degreeInSign: 10 },
    { name: 'Moon', longitude: 33, sign: 'Vrishabha', degreeInSign: 3 },
    { name: 'Mars', longitude: 10, sign: 'Mesha', degreeInSign: 10 },
    { name: 'Mercury', longitude: 165, sign: 'Kanya', degreeInSign: 15 },
    { name: 'Jupiter', longitude: 250, sign: 'Dhanu', degreeInSign: 10 },
    { name: 'Venus', longitude: 200, sign: 'Tula', degreeInSign: 20 },
    { name: 'Saturn', longitude: 180, sign: 'Tula', degreeInSign: 0 },
    { name: 'Rahu', longitude: 30, sign: 'Vrishabha', degreeInSign: 0 },
    { name: 'Ketu', longitude: 210, sign: 'Vrischika', degreeInSign: 0 },
  ];
  const facts = buildParashariDignityFacts(positions);
  assert.deepEqual(facts.map(({ name, category }) => [name, category]), [
    ['Sun', 'exaltation_sign'], ['Moon', 'moolatrikona'], ['Mars', 'moolatrikona'],
    ['Mercury', 'moolatrikona'], ['Jupiter', 'own_sign'], ['Venus', 'own_sign'], ['Saturn', 'exaltation_sign'],
  ]);
  assert.ok(facts.every((item) => Object.keys(item).sort().join(',') === 'category,name'));
  assert.equal(buildParashariDignityFacts(positions.slice(0, 6)), null, 'missing a classical graha fails closed');
  assert.equal(buildParashariDignityFacts([...positions, { ...positions[0] }]), null, 'a duplicate classical graha fails closed');
  assert.equal(buildParashariDignityFacts(positions.map((item) => item.name === 'Sun' ? { ...item, longitude: 130 } : item)), null, 'an inconsistent longitude/sign pair fails closed');
  assert.equal(validateParashariDignityFacts(facts.map((item) => ({ ...item, longitude: 10 }))).every((item) => !Object.hasOwn(item, 'longitude')), true);
  assert.equal(validateParashariDignityFacts(facts.map((item) => item.name === 'Sun' ? { ...item, category: 'invented' } : item)), null, 'unrecognized category fails closed');
});
