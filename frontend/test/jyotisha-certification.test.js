import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasProfessionalEphemerisCertification } from '../src/utils/jyotisha-certification.js';

test('professional ephemeris certification fails closed unless the manifest value is literal true', () => {
  for (const manifest of [null, undefined, {}, { validation: {} }, { validation: { professionalEphemerisCertified: false } }, { validation: { professionalEphemerisCertified: 'true' } }, { validation: { professionalEphemerisCertified: 1 } }]) {
    assert.equal(hasProfessionalEphemerisCertification(manifest), false);
  }
  assert.equal(hasProfessionalEphemerisCertification({ validation: { professionalEphemerisCertified: true } }), true);
});
