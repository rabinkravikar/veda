import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isRealGregorianDate } from '../src/services/numerology-validation.js';

test('Numerology date validation mirrors the backend Gregorian and on-or-before-today rules', () => {
  assert.equal(isRealGregorianDate('2024-02-29', '2024-02-29'), true, 'a valid leap day on today is accepted');
  assert.equal(isRealGregorianDate('2000-02-29', '2024-12-31'), true, 'a valid past leap day is accepted');
  assert.equal(isRealGregorianDate('2025-02-29', '2026-01-01'), false, 'an invalid leap day is rejected');
  assert.equal(isRealGregorianDate('1900-02-29', '2024-12-31'), false, 'century years not divisible by 400 are not leap years');
  assert.equal(isRealGregorianDate('2024-02-30', '2024-12-31'), false, 'impossible calendar days are rejected');
  assert.equal(isRealGregorianDate('2025-01-01', '2024-12-31'), false, 'future dates are rejected');
  assert.equal(isRealGregorianDate('2024-12-31', '2024-12-31'), true, 'the current date boundary is inclusive');
  assert.equal(isRealGregorianDate('0001-01-01', '2024-12-31'), true, 'early Gregorian years avoid the JavaScript Date.UTC year offset');
});
