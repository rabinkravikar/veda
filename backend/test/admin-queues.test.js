import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';


test('admin queues preserve payment state, enforce transitions, and only assign verified linked practitioners', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/admin`;
  const previousUsers = [...memoryStore.users];
  const adminAccount = { _id: 'queue-test-admin', email: 'admin@example.test', role: 'admin', fullName: 'Queue Admin', isActive: true, adminAccess: { permissions: ['admin.queues.read', 'admin.queues.manage'], workspaces: ['queues'] } };
  const adminToken = signAccessToken({ _id: adminAccount._id, email: adminAccount.email, role: adminAccount.role, fullName: adminAccount.fullName });
  const headers = { authorization: `Bearer ${adminToken}`, 'content-type': 'application/json' };
  const account = { _id: 'queue-test-practitioner', fullName: 'Verified Practitioner', email: 'practitioner@example.test', role: 'pandit' };
  const profile = { _id: 'queue-test-profile', user: account._id, displayName: 'Verified Practitioner', practitionerType: 'pandit', verificationStatus: 'verified' };
  const unverifiedProfile = { _id: 'queue-test-unverified-profile', user: account._id, displayName: 'Unverified Practitioner', practitionerType: 'pandit', verificationStatus: 'pending' };
  const booking = {
    _id: 'queue-test-booking',
    bookingCode: 'VD-QUEUE-TEST',
    seekerName: 'Temporary test seeker',
    seekerEmail: 'seeker@example.test',
    panditProfile: '',
    panditId: '',
    panditName: '',
    ritualName: 'Temporary test service',
    status: 'requested',
    paymentStatus: 'not_configured',
    amount: 999,
    currency: 'AED',
  };
  const unpaidConsultation = {
    _id: 'queue-test-consultation-unpaid', consultationCode: 'VD-CONSULT-UNPAID',
    seekerName: 'Temporary unpaid seeker', seekerEmail: 'unpaid@example.test',
    practitionerName: 'Verified Practitioner', domain: 'jyotisha', status: 'scheduled',
  };
  const paidConsultation = {
    _id: 'queue-test-consultation-paid', consultationCode: 'VD-CONSULT-PAID',
    seekerName: 'Temporary paid seeker', seekerEmail: 'paid@example.test',
    practitionerName: 'Verified Practitioner', domain: 'jyotisha', status: 'completed',
  };
  const verifiedPayment = {
    _id: 'queue-test-payment', referenceType: 'Consultation',
    referenceId: paidConsultation._id, status: 'succeeded',
  };
  const existingAdmin = memoryStore.users.find((item) => String(item._id) === adminAccount._id);
  if (existingAdmin) Object.assign(existingAdmin, adminAccount);
  else memoryStore.users.push(adminAccount);
  memoryStore.users.push(account);
  memoryStore.pandits.push(profile, unverifiedProfile);
  memoryStore.bookings.push(booking);
  memoryStore.consultations.push(unpaidConsultation, paidConsultation);
  memoryStore.paymentRecords.push(verifiedPayment);

  try {
    const accessMe = await fetch(`${base}/access-control/me`, { headers });
    assert.equal(accessMe.status, 200, await accessMe.clone().text());
    const currentAccess = (await accessMe.json()).data;
    assert.deepEqual(currentAccess.adminAccess?.permissions, ['admin.queues.read', 'admin.queues.manage'], JSON.stringify(currentAccess));
    const consultationQueue = await fetch(`${base}/queues?kind=consultation`, { headers });
    assert.equal(consultationQueue.status, 200, await consultationQueue.clone().text());
    const consultationRecords = (await consultationQueue.json()).data.consultations;
    assert.equal(consultationRecords.find((item) => item._id === unpaidConsultation._id).paymentVerified, false);
    assert.equal(consultationRecords.find((item) => item._id === paidConsultation._id).paymentVerified, true);

    const queue = await fetch(`${base}/queues?kind=booking&status=requested&search=VD-QUEUE-TEST`, { headers });
    assert.equal(queue.status, 200);
    assert.equal((await queue.json()).data.bookings.some((item) => item._id === booking._id), true);

    const unverifiedAssignment = await fetch(`${base}/queues/booking/${booking._id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ practitionerId: unverifiedProfile._id }),
    });
    assert.equal(unverifiedAssignment.status, 409);
    assert.equal(booking.panditProfile, '');

    const invalidTransition = await fetch(`${base}/queues/booking/${booking._id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(invalidTransition.status, 409);
    assert.equal(booking.status, 'requested');

    const unpaidConfirmation = await fetch(`${base}/queues/booking/${booking._id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'confirmed' }),
    });
    assert.equal(unpaidConfirmation.status, 409);
    assert.equal(booking.status, 'requested');
    assert.equal(booking.paymentStatus, 'not_configured');

    const assignment = await fetch(`${base}/queues/booking/${booking._id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ practitionerId: profile._id }),
    });
    assert.equal(assignment.status, 200);
    assert.equal(booking.panditProfile, profile._id);
    assert.equal(booking.panditName, profile.displayName);
    assert.equal(booking.status, 'requested');
    assert.equal(booking.paymentStatus, 'not_configured');
  } finally {
    memoryStore.bookings = memoryStore.bookings.filter((item) => item !== booking);
    memoryStore.consultations = memoryStore.consultations.filter((item) => item !== unpaidConsultation && item !== paidConsultation);
    memoryStore.paymentRecords = memoryStore.paymentRecords.filter((item) => item !== verifiedPayment);
    memoryStore.pandits = memoryStore.pandits.filter((item) => item !== profile && item !== unverifiedProfile);
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
  }
});
