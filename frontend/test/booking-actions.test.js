import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPujaBookingActions } from '../src/utils/bookingActions.js';

test('requested unpaid puja bookings can only be cancelled, never confirmed', () => {
  assert.deepEqual(getPujaBookingActions({ status: 'requested', paymentStatus: 'not_configured' }), ['cancelled']);
});

test('requested paid puja bookings can be confirmed or cancelled', () => {
  assert.deepEqual(getPujaBookingActions({ status: 'requested', paymentStatus: 'paid' }), ['confirmed', 'cancelled']);
});

test('confirmed and in-progress bookings follow the exact backend status sequence', () => {
  assert.deepEqual(getPujaBookingActions({ status: 'confirmed', paymentStatus: 'paid' }), ['in_progress', 'cancelled']);
  assert.deepEqual(getPujaBookingActions({ status: 'in_progress', paymentStatus: 'paid' }), ['completed', 'cancelled']);
});

test('terminal or unknown booking states expose no status action', () => {
  for (const status of ['completed', 'cancelled', 'unknown']) {
    assert.deepEqual(getPujaBookingActions({ status, paymentStatus: 'paid' }), []);
  }
});
