import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getNumerologyConventionDisplay } from '../src/services/numerology-presentation.js';

test('legacy reports without a convention snapshot get honest unavailable labels and no invented map', () => {
  for (const legacyValue of [undefined, null, 'invalid', []]) {
    const display = getNumerologyConventionDisplay(legacyValue);
    assert.equal(display.title, 'Calculation-method details were not saved with this report.');
    assert.equal(display.mulank, 'Unavailable in this older saved report snapshot.');
    assert.equal(display.bhagyank, 'Unavailable in this older saved report snapshot.');
    assert.equal(display.namank, 'Unavailable in this older saved report snapshot.');
    assert.equal(display.interpretation, 'Unavailable in this older saved report snapshot.');
    assert.deepEqual(display.letterValues, {});
  }
});

test('current convention snapshots keep their method text and filter invalid letter values', () => {
  const display = getNumerologyConventionDisplay({
    title: 'Chosen documented convention',
    mulank: 'Day digits reduced under the selected rule.',
    bhagyank: 'Full date digit sum.',
    namank: 'A–Z map.',
    letterValues: { A: 1, B: 2, lowercase: 3, C: 10, D: '4' },
  });
  assert.equal(display.title, 'Chosen documented convention');
  assert.equal(display.mulank, 'Day digits reduced under the selected rule.');
  assert.equal(display.bhagyank, 'Full date digit sum.');
  assert.equal(display.namank, 'A–Z map.');
  assert.equal(display.nameComponents, 'Unavailable in this older saved report snapshot.');
  assert.deepEqual(display.letterValues, { A: 1, B: 2 });
});
