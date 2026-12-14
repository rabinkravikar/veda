import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASHTOTTARI_DASHA_ORDER, ASHTOTTARI_DASHA_YEARS } from '../../shared/ashtottari-dasha.js';
import {
  ASHTOTTARI_PRATYANTARDASHA_RULE_VERSION,
  buildAshtottariPratyantardashaBreakdown,
} from '../../shared/ashtottari-pratyantardasha.js';

const CYCLE_YEARS = Object.values(ASHTOTTARI_DASHA_YEARS).reduce((sum, years) => sum + years, 0);
const close = (left, right) => Math.abs(left - right) < 1e-8;
const rotateOrder = (lord) => {
  const index = ASHTOTTARI_DASHA_ORDER.indexOf(lord);
  return [...ASHTOTTARI_DASHA_ORDER.slice(index), ...ASHTOTTARI_DASHA_ORDER.slice(0, index)];
};

test('BPHS Chapter 51 numeric Ashtottari subperiods preserve parent order and cycle fractions', () => {
  assert.equal(CYCLE_YEARS, 108);
  assert.equal(ASHTOTTARI_PRATYANTARDASHA_RULE_VERSION, 'bphs-ch51-v1-v2-ashtottari-108-v1');

  for (const mahadashaLord of ASHTOTTARI_DASHA_ORDER) {
    const breakdown = buildAshtottariPratyantardashaBreakdown(mahadashaLord);
    const expectedAntardashaOrder = rotateOrder(mahadashaLord);
    assert.deepEqual(breakdown.map(({ antardashaLord }) => antardashaLord), expectedAntardashaOrder);
    assert.equal(breakdown[0].antardashaLord, mahadashaLord, 'Antardasha order starts with the Mahadasha lord');
    assert.ok(close(breakdown.reduce((sum, item) => sum + item.antardashaDurationYears, 0), ASHTOTTARI_DASHA_YEARS[mahadashaLord]));

    for (const item of breakdown) {
      const expectedAntardashaYears = ASHTOTTARI_DASHA_YEARS[mahadashaLord]
        * ASHTOTTARI_DASHA_YEARS[item.antardashaLord] / CYCLE_YEARS;
      assert.ok(close(item.antardashaDurationYears, expectedAntardashaYears));
      assert.equal(item.pratyantardashas.length, ASHTOTTARI_DASHA_ORDER.length);
      assert.deepEqual(item.pratyantardashas.map(({ lord }) => lord), rotateOrder(item.antardashaLord));
      assert.equal(item.pratyantardashas[0].lord, item.antardashaLord, 'Pratyantardasha order starts with its parent Antardasha lord');
      assert.ok(close(item.pratyantardashas.reduce((sum, period) => sum + period.durationYears, 0), expectedAntardashaYears));

      for (const period of item.pratyantardashas) {
        const expectedYears = expectedAntardashaYears * ASHTOTTARI_DASHA_YEARS[period.lord] / CYCLE_YEARS;
        assert.ok(Number.isFinite(period.durationYears) && period.durationYears > 0);
        assert.ok(close(period.durationYears, expectedYears));
      }
    }

    const serialized = JSON.stringify(breakdown);
    assert.doesNotMatch(serialized, /"(?:start|end|date|result|prediction)"/i);
  }
});

test('Ashtottari Pratyantardasha breakdown rejects unknown Mahadasha lords', () => {
  assert.throws(() => buildAshtottariPratyantardashaBreakdown('Ketu'), /eight Ashtottari Mahadasha lords/);
  assert.throws(() => buildAshtottariPratyantardashaBreakdown(undefined), /eight Ashtottari Mahadasha lords/);
});
