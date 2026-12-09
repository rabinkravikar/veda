import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { CONSULTATION_CATEGORIES } from '../src/models/ConsultationConfig.model.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

const signed = (id, role, fullName = id) => signAccessToken({
  _id: id,
  email: `${id}@example.test`,
  role,
  fullName,
});

const headersFor = (id, role, fullName) => ({
  authorization: `Bearer ${signed(id, role, fullName)}`,
  'content-type': 'application/json',
});

const categoriesWith = (generalPractitionerId) => CONSULTATION_CATEGORIES.map((key) => ({
  key,
  amount: key === 'general_jyotisha' ? 150 : null,
  currency: 'AED',
  durationMinutes: key === 'general_jyotisha' ? 45 : null,
  acceptingRequests: key === 'general_jyotisha',
  eligiblePractitioners: key === 'general_jyotisha' ? [generalPractitionerId] : [],
}));

const json = async (response) => response.json();


test('consultation configuration, assignment, privacy, and provider-dependent safeguards', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const root = `http://127.0.0.1:${server.address().port}/api/v1`;

  const originalConfigs = [...memoryStore.consultationConfigs];
  const originalConsultations = [...memoryStore.consultations];
  const originalPayments = [...memoryStore.paymentRecords];
  const originalUsers = [...memoryStore.users];
  const originalProfiles = [...memoryStore.pandits];
  const originalNotifications = [...memoryStore.notifications];

  const masterId = 'consultation-master-test';
  const adminId = 'consultation-admin-test';
  const seekerId = 'consultation-seeker-test';
  const astrologerId = 'consultation-astrologer-test';
  const otherAstrologerId = 'consultation-other-astrologer-test';
  const profileId = 'consultation-astrologer-profile-test';
  const otherProfileId = 'consultation-other-profile-test';
  const consultationId = 'consultation-paid-case-test';
  const unpaidId = 'consultation-unpaid-case-test';
  const paymentId = 'consultation-payment-test';

  const admin = { _id: adminId, fullName: 'Assigned Queue Reader', email: `${adminId}@example.test`, role: 'admin', isActive: true, adminAccess: { permissions: ['admin.queues.read'], workspaces: ['queues'] } };
  const astrologer = { _id: astrologerId, fullName: 'Test Jyotishi', email: `${astrologerId}@example.test`, role: 'astrologer' };
  const otherAstrologer = { _id: otherAstrologerId, fullName: 'Other Jyotishi', email: `${otherAstrologerId}@example.test`, role: 'astrologer' };
  const profile = { _id: profileId, user: astrologerId, displayName: 'Test Jyotishi', practitionerType: 'astrologer', verificationStatus: 'verified' };
  const otherProfile = { _id: otherProfileId, user: otherAstrologerId, displayName: 'Other Jyotishi', practitionerType: 'astrologer', verificationStatus: 'verified' };
  const paidCase = {
    _id: consultationId,
    consultationCode: 'VD-CONSULT-PAID-TEST',
    seeker: seekerId,
    seekerName: 'Test Seeker',
    seekerEmail: `${seekerId}@example.test`,
    practitioner: '',
    practitionerId: '',
    practitionerName: '',
    category: 'general_jyotisha',
    domain: 'jyotisha',
    birthData: { fullName: 'Test Seeker', dateOfBirth: '1990-01-01', placeOfBirth: 'Kathmandu' },
    scheduledAt: '2026-12-10T10:00:00+04:00',
    durationMinutes: 45,
    status: 'requested',
    privateNotes: '',
  };
  const unpaidCase = {
    ...paidCase,
    _id: unpaidId,
    consultationCode: 'VD-CONSULT-UNPAID-TEST',
    seeker: seekerId,
    practitioner: '',
    practitionerId: '',
  };
  const payment = { _id: paymentId, referenceType: 'Consultation', referenceId: consultationId, status: 'succeeded' };
  memoryStore.users.push(admin, astrologer, otherAstrologer);
  memoryStore.pandits.push(profile, otherProfile);
  memoryStore.consultations.push(paidCase, unpaidCase);
  memoryStore.paymentRecords.push(payment);

  try {
    const settingsResponse = await fetch(`${root}/admin/consultation-settings`, {
      method: 'PATCH',
      headers: headersFor(masterId, 'super_admin'),
      body: JSON.stringify({ categories: categoriesWith(profileId) }),
    });
    assert.equal(settingsResponse.status, 200);
    assert.equal((await json(settingsResponse)).data.checkoutEnabled, false);
    assert.equal(memoryStore.consultationConfigs.find((item) => item.configKey === 'default').categories.length, 9);

    const settingsForbidden = await fetch(`${root}/admin/consultation-settings`, {
      method: 'PATCH',
      headers: headersFor(adminId, 'admin'),
      body: JSON.stringify({ categories: categoriesWith(profileId) }),
    });
    assert.equal(settingsForbidden.status, 403);

    const beforeIntake = memoryStore.consultations.length;
    const beforePayments = memoryStore.paymentRecords.length;
    const blockedIntake = await fetch(`${root}/bookings/consultation`, {
      method: 'POST',
      headers: headersFor(seekerId, 'user', 'Test Seeker'),
      body: JSON.stringify({
        practitionerId: profileId,
        category: 'general_jyotisha',
        question: 'Please explain this chart.',
        domain: 'jyotisha',
        birthData: { fullName: 'Test Seeker', dateOfBirth: '1990-01-01', placeOfBirth: 'Kathmandu' },
        scheduledAt: '2026-12-10T10:00:00+04:00',
      }),
    });
    assert.equal(blockedIntake.status, 503);
    assert.equal(memoryStore.consultations.length, beforeIntake);
    assert.equal(memoryStore.paymentRecords.length, beforePayments);

    const unpaidAssignment = await fetch(`${root}/admin/queues/consultation/${unpaidId}`, {
      method: 'PATCH',
      headers: headersFor(masterId, 'super_admin'),
      body: JSON.stringify({ practitionerId: profileId }),
    });
    assert.equal(unpaidAssignment.status, 409);
    assert.equal(unpaidCase.practitioner, '');

    const ineligibleAssignment = await fetch(`${root}/admin/queues/consultation/${consultationId}`, {
      method: 'PATCH',
      headers: headersFor(masterId, 'super_admin'),
      body: JSON.stringify({ practitionerId: otherProfileId }),
    });
    assert.equal(ineligibleAssignment.status, 409);
    assert.equal(paidCase.practitioner, '');

    const assignment = await fetch(`${root}/admin/queues/consultation/${consultationId}`, {
      method: 'PATCH',
      headers: headersFor(masterId, 'super_admin'),
      body: JSON.stringify({ practitionerId: profileId }),
    });
    assert.equal(assignment.status, 200);
    assert.equal(paidCase.practitioner, profileId);
    const assignmentNotifications = memoryStore.notifications.filter((item) => [seekerId, astrologerId].includes(String(item.recipient)));
    assert.equal(assignmentNotifications.length, 2);
    assert.equal(assignmentNotifications.some((item) => String(item.recipient) === seekerId && item.type === 'consultation_update' && /assigned to Test Jyotishi/.test(item.message.en)), true);
    assert.equal(assignmentNotifications.some((item) => String(item.recipient) === astrologerId && item.type === 'consultation_update' && /assigned to you/.test(item.message.en)), true);
    assert.doesNotMatch(JSON.stringify(assignmentNotifications), /1990-01-01|Kathmandu/);

    const seekerInbox = await fetch(`${root}/users/notifications`, { headers: headersFor(seekerId, 'user', 'Test Seeker') });
    assert.equal(seekerInbox.status, 200);
    assert.deepEqual((await json(seekerInbox)).data.map((item) => String(item.recipient)), [seekerId]);
    const astrologerInbox = await fetch(`${root}/users/notifications`, { headers: headersFor(astrologerId, 'astrologer', 'Test Jyotishi') });
    assert.equal(astrologerInbox.status, 200);
    assert.deepEqual((await json(astrologerInbox)).data.map((item) => String(item.recipient)), [astrologerId]);

    const scheduled = await fetch(`${root}/admin/queues/consultation/${consultationId}`, {
      method: 'PATCH',
      headers: headersFor(masterId, 'super_admin'),
      body: JSON.stringify({ status: 'scheduled' }),
    });
    assert.equal(scheduled.status, 200);
    assert.equal(paidCase.status, 'scheduled');
    assert.equal(memoryStore.notifications.filter((item) => String(item.recipient) === seekerId).length, 2);

    const saveNote = await fetch(`${root}/bookings/consultation/${consultationId}/status`, {
      method: 'PATCH',
      headers: headersFor(astrologerId, 'astrologer', 'Test Jyotishi'),
      body: JSON.stringify({ privateNotes: 'Internal note — not for the customer.' }),
    });
    assert.equal(saveNote.status, 200);
    assert.equal(paidCase.privateNotes, 'Internal note — not for the customer.');
    assert.equal(memoryStore.notifications.filter((item) => String(item.recipient) === seekerId).length, 2);

    const saveReport = await fetch(`${root}/bookings/consultation/${consultationId}/status`, {
      method: 'PATCH',
      headers: headersFor(astrologerId, 'astrologer', 'Test Jyotishi'),
      body: JSON.stringify({ summaryReport: 'Customer-facing text report.' }),
    });
    assert.equal(saveReport.status, 200);
    assert.equal(paidCase.summaryReport, 'Customer-facing text report.');

    const ordinaryAdminWrite = await fetch(`${root}/bookings/consultation/${consultationId}/status`, {
      method: 'PATCH',
      headers: headersFor(adminId, 'admin'),
      body: JSON.stringify({ privateNotes: 'Should be rejected.' }),
    });
    assert.equal(ordinaryAdminWrite.status, 403);
    assert.equal(paidCase.privateNotes, 'Internal note — not for the customer.');

    const customerCases = await fetch(`${root}/bookings/my`, { headers: headersFor(seekerId, 'user', 'Test Seeker') });
    assert.equal(customerCases.status, 200);
    const customerConsultation = (await json(customerCases)).data.consultations.find((item) => item._id === consultationId);
    assert.ok(customerConsultation);
    assert.equal(customerConsultation.summaryReport, 'Customer-facing text report.');
    assert.equal(Object.hasOwn(customerConsultation, 'privateNotes'), false);

    const ordinaryAdminQueue = await fetch(`${root}/admin/queues?kind=consultation`, { headers: headersFor(adminId, 'admin') });
    assert.equal(ordinaryAdminQueue.status, 200);
    const ordinaryAdminCase = (await json(ordinaryAdminQueue)).data.consultations.find((item) => item._id === consultationId);
    assert.equal(Object.hasOwn(ordinaryAdminCase, 'privateNotes'), false);

    const masterQueue = await fetch(`${root}/admin/queues?kind=consultation`, { headers: headersFor(masterId, 'super_admin') });
    assert.equal(masterQueue.status, 200);
    const masterCase = (await json(masterQueue)).data.consultations.find((item) => item._id === consultationId);
    assert.equal(masterCase.privateNotes, 'Internal note — not for the customer.');

    const completed = await fetch(`${root}/bookings/consultation/${consultationId}/status`, {
      method: 'PATCH',
      headers: headersFor(astrologerId, 'astrologer', 'Test Jyotishi'),
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(completed.status, 200);
    assert.equal(paidCase.status, 'completed');
    const customerNotices = memoryStore.notifications.filter((item) => String(item.recipient) === seekerId);
    assert.equal(customerNotices.length, 3);
    assert.match(customerNotices[0].message.en, /now completed/);
  } finally {
    memoryStore.consultationConfigs = originalConfigs;
    memoryStore.consultations = originalConsultations;
    memoryStore.paymentRecords = originalPayments;
    memoryStore.users = originalUsers;
    memoryStore.pandits = originalProfiles;
    memoryStore.notifications = originalNotifications;
  }
});
