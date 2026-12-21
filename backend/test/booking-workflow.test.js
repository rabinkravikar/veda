import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';


test('puja requests require an accepting verified practitioner, listed service, and configured local availability', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/bookings/puja`;

  const originalBookings = [...memoryStore.bookings];
  const originalPayments = [...memoryStore.paymentRecords];
  const originalProfiles = [...memoryStore.pandits];
  const profileId = 'booking-availability-profile-test';
  const profile = {
    _id: profileId,
    user: 'booking-availability-practitioner-test',
    displayName: 'Available Vedic Priest',
    practitionerType: 'pandit',
    verificationStatus: 'verified',
    acceptingBookings: true,
    availabilitySlots: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '17:00' }],
    location: { country: 'United Arab Emirates', stateProvince: 'Dubai', city: 'Dubai', localArea: 'Al Barsha', timezone: 'Asia/Dubai', supportsOnline: true, supportsInPerson: false },
    servicesOffered: [{ name: { en: 'Griha Pravesh Puja' }, category: 'griha_pravesh', baseDakshina: 500, currency: 'AED', durationMinutes: 120, active: true }],
  };
  memoryStore.pandits.push(profile);

  const token = signAccessToken({ _id: 'booking-availability-seeker-test', email: 'seeker@example.test', role: 'user', fullName: 'Test Seeker' });
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const futureMonday = (() => {
    const date = new Date();
    const daysUntilMonday = ((8 - date.getUTCDay()) % 7) || 7;
    date.setUTCDate(date.getUTCDate() + daysUntilMonday);
    return date.toISOString().slice(0, 10);
  })();
  const makeBody = (overrides = {}) => ({
    panditId: profileId,
    serviceName: 'Griha Pravesh Puja',
    serviceCategory: 'griha_pravesh',
    ritualName: 'Griha Pravesh Puja',
    scheduledDate: futureMonday,
    timeSlot: '10:15',
    mode: 'online',
    ...overrides,
  });

  try {
    const beforeBookings = memoryStore.bookings.length;
    const beforePayments = memoryStore.paymentRecords.length;

    const outsideWindow = await fetch(base, { method: 'POST', headers, body: JSON.stringify(makeBody({ timeSlot: '17:00' })) });
    assert.equal(outsideWindow.status, 409);
    assert.equal(memoryStore.bookings.length, beforeBookings);

    const wrongService = await fetch(base, { method: 'POST', headers, body: JSON.stringify(makeBody({ serviceName: 'Unlisted Ritual' })) });
    assert.equal(wrongService.status, 409);
    assert.equal(memoryStore.bookings.length, beforeBookings);

    const serviceDoesNotFit = await fetch(base, { method: 'POST', headers, body: JSON.stringify(makeBody({ timeSlot: '16:00' })) });
    assert.equal(serviceDoesNotFit.status, 409);
    assert.equal(memoryStore.bookings.length, beforeBookings);

    profile.acceptingBookings = false;
    const unavailable = await fetch(base, { method: 'POST', headers, body: JSON.stringify(makeBody()) });
    assert.equal(unavailable.status, 409);
    assert.equal(memoryStore.bookings.length, beforeBookings);
    profile.acceptingBookings = true;

    const wrongCategory = await fetch(base, { method: 'POST', headers, body: JSON.stringify(makeBody({ serviceCategory: 'marriage' })) });
    assert.equal(wrongCategory.status, 409);
    assert.equal(memoryStore.bookings.length, beforeBookings);

    const accepted = await fetch(base, { method: 'POST', headers, body: JSON.stringify(makeBody()) });
    assert.equal(accepted.status, 201);
    const response = (await accepted.json()).data;
    assert.equal(response.booking.amount, 500);
    assert.equal(response.booking.currency, 'AED');
    assert.equal(response.booking.timezone, 'Asia/Dubai');
    assert.equal(response.booking.durationMinutes, 120);
    assert.equal(response.booking.status, 'requested');
    assert.equal(response.booking.paymentStatus, 'not_configured');
    assert.equal(response.confirmed, false);
    assert.equal(memoryStore.paymentRecords.length, beforePayments);

    const overlap = await fetch(base, { method: 'POST', headers, body: JSON.stringify(makeBody({ timeSlot: '11:00' })) });
    assert.equal(overlap.status, 409);
    assert.equal(memoryStore.bookings.length, beforeBookings + 1);
  } finally {
    memoryStore.bookings = originalBookings;
    memoryStore.paymentRecords = originalPayments;
    memoryStore.pandits = originalProfiles;
  }
});
