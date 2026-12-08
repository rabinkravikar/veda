import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasVerifiedJyotishaSettings, hasVerifiedNumerologySettings } from '../src/services/configurationGuards.js';

test('Jyotisha settings require an explicit visibility boolean and feature-access object', () => {
  assert.equal(hasVerifiedJyotishaSettings({ isVisible: true, featureAccess: { basicKundali: 'free' } }), true);
  assert.equal(hasVerifiedJyotishaSettings({ isVisible: false, featureAccess: {} }), true);
  for (const invalid of [null, [], {}, { isVisible: true }, { isVisible: 'true', featureAccess: {} }, { isVisible: true, featureAccess: [] }]) {
    assert.equal(hasVerifiedJyotishaSettings(invalid), false);
  }
});

test('Numerology settings require explicit module and advanced-visibility booleans', () => {
  assert.equal(hasVerifiedNumerologySettings({ isVisible: true, advancedVisible: true }), true);
  assert.equal(hasVerifiedNumerologySettings({ isVisible: false, advancedVisible: false }), true);
  for (const invalid of [null, [], {}, { isVisible: true }, { isVisible: true, advancedVisible: 'false' }]) {
    assert.equal(hasVerifiedNumerologySettings(invalid), false);
  }
});
