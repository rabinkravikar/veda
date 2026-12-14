import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateParashariCharaDashaSignOrder,
  PARASHARI_CHARA_DASHA_RULE_VERSION,
  validateParashariCharaDashaSignOrder,
} from '../../shared/jyotisha-chara-dasha.js';

test('BPHS Chara Dasha order starts at Lagna and follows the odd 9th-house pada group forward', () => {
  // Aquarius Lagna: the 9th-house sign is Libra (index 6), pada-group 3 (odd).
  const facts = calculateParashariCharaDashaSignOrder(10);
  assert.equal(facts.ruleVersion, PARASHARI_CHARA_DASHA_RULE_VERSION);
  assert.equal(facts.system, 'BPHS_CHARA_DASHA');
  assert.equal(facts.scope, 'sign_order_only');
  assert.equal(facts.ninthHouseSignIndex, 6);
  assert.equal(facts.ninthHousePadaNumber, 3);
  assert.equal(facts.direction, 'forward');
  assert.deepEqual(facts.signIndexes, [10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(validateParashariCharaDashaSignOrder(facts, 10), facts);
});

test('BPHS Chara Dasha order follows the even 9th-house pada group in reverse', () => {
  // Cancer Lagna: the 9th-house sign is Pisces (index 11), pada-group 4 (even).
  const facts = calculateParashariCharaDashaSignOrder(3);
  assert.equal(facts.ninthHouseSignIndex, 11);
  assert.equal(facts.ninthHousePadaNumber, 4);
  assert.equal(facts.direction, 'reverse');
  assert.deepEqual(facts.signIndexes, [3, 2, 1, 0, 11, 10, 9, 8, 7, 6, 5, 4]);
  assert.deepEqual(validateParashariCharaDashaSignOrder(facts, 3), facts);
});

test('every valid Lagna produces twelve distinct contiguous sign indexes beginning at Lagna', () => {
  for (let lagna = 0; lagna < 12; lagna += 1) {
    const facts = calculateParashariCharaDashaSignOrder(lagna);
    assert.equal(facts.signIndexes.length, 12);
    assert.equal(new Set(facts.signIndexes).size, 12);
    assert.equal(facts.signIndexes[0], lagna);
    assert.ok(facts.signIndexes.every((sign) => Number.isInteger(sign) && sign >= 0 && sign < 12));
    assert.equal(facts.signIndexes.every((sign, index, sequence) => index === 0
      || (facts.direction === 'forward'
        ? sign === (sequence[index - 1] + 1) % 12
        : sign === (sequence[index - 1] + 11) % 12)), true);
    assert.deepEqual(validateParashariCharaDashaSignOrder(facts, lagna), facts);
  }
});

test('invalid inputs, mismatched Lagna, and tampered fields are rejected', () => {
  for (const invalid of [-1, 12, 1.5, '3', null, Number.NaN, undefined]) {
    assert.equal(calculateParashariCharaDashaSignOrder(invalid), null);
  }
  const facts = calculateParashariCharaDashaSignOrder(3);
  assert.equal(validateParashariCharaDashaSignOrder(null, 3), null);
  assert.equal(validateParashariCharaDashaSignOrder(facts, 4), null);

  const tamperedSequence = structuredClone(facts);
  tamperedSequence.signIndexes[0] = 4;
  assert.equal(validateParashariCharaDashaSignOrder(tamperedSequence, 3), null);
  const tamperedDirection = { ...facts, direction: 'forward' };
  assert.equal(validateParashariCharaDashaSignOrder(tamperedDirection, 3), null);
  const extraTiming = { ...facts, startDate: '2020-01-01' };
  assert.equal(validateParashariCharaDashaSignOrder(extraTiming, 3), null);
  const alteredScope = { ...facts, scope: 'periods_and_predictions' };
  assert.equal(validateParashariCharaDashaSignOrder(alteredScope, 3), null);
});

test('the result contains only a versioned sign order, with no periods, dates, or predictions', () => {
  const facts = calculateParashariCharaDashaSignOrder(10);
  assert.deepEqual(Object.keys(facts).sort(), [
    'direction', 'lagnaSignIndex', 'ninthHousePadaNumber', 'ninthHouseSignIndex',
    'ruleVersion', 'scope', 'signIndexes', 'status', 'system',
  ].sort());
  assert.doesNotMatch(JSON.stringify(facts), /year|date|period|prediction|result|start|end/i);
});
