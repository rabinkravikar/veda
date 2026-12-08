import assert from 'node:assert/strict';
import app from '../src/app.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { memoryStore } from '../src/utils/seedData.js';
import { initializeLocalStore } from '../src/utils/localStore.js';

const users = [
  { _id: 'inquiry-owner', fullName: 'Temporary Inquiry Owner', email: 'inquiry-owner@example.test', role: 'user', isActive: true },
  { _id: 'inquiry-other', fullName: 'Temporary Other Owner', email: 'inquiry-other@example.test', role: 'user', isActive: true },
  { _id: 'inquiry-admin', fullName: 'Temporary Admin', email: 'inquiry-admin@example.test', role: 'admin', isActive: true },
  { _id: 'inquiry-master', fullName: 'Temporary Master Admin', email: 'inquiry-master@example.test', role: 'super_admin', isActive: true },
  { _id: 'inquiry-practitioner', fullName: 'Temporary Practitioner', email: 'inquiry-practitioner@example.test', role: 'astrologer', isActive: true },
];

const main = async () => {
  initializeLocalStore();
  memoryStore.users.push(...users);
  const tokens = Object.fromEntries(users.map((user) => [user._id, signAccessToken(user)]));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const root = `http://127.0.0.1:${server.address().port}/api/v1/consultation-inquiries`;
  const request = async (path, { token, method = 'GET', body } = {}) => {
    const response = await fetch(`${root}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, json: await response.json() };
  };
  const payload = {
    birthInformation: {
      fullName: 'Temporary Birth Name', dateOfBirth: '1996-04-14', exactBirthTime: '08:30',
      placeOfBirth: 'Kathmandu', timeZone: 'Asia/Kathmandu',
    },
    topics: ['birth_chart_analysis', 'career'],
    concerns: 'Temporary concern for ownership and privacy regression testing.',
    questions: ['How should this question be considered?'],
    expectations: 'A future private consultation if payment becomes available.',
    preferences: { language: 'en', preferredTimeWindow: 'Evenings, Asia/Kathmandu' },
    privacyAcknowledged: true,
  };

  try {
    const anonymous = await request('/', { method: 'POST', body: payload });
    assert.equal(anonymous.status, 401, 'inquiry creation requires authentication');

    const first = await request('/', { token: tokens['inquiry-owner'], method: 'POST', body: payload });
    assert.equal(first.status, 201, 'owner can create a free inquiry');
    const inquiry = first.json.data;
    assert.match(inquiry.requestCode, /^VD-INQ-[A-F0-9]{32}$/);
    assert.equal(inquiry.workflowStatus, 'pending');
    assert.equal(inquiry.paymentStatus, 'awaiting_payment');
    assert.equal(inquiry.paymentProviderStatus, 'not_configured');
    assert.equal(inquiry.assignmentStatus, 'unassigned');
    assert.equal(inquiry.appointmentConfirmed, false);
    assert.ok(inquiry.privacyAcknowledgedAt);
    assert.equal(inquiry.privacyNoticeVersion, 'consultation-inquiry-v1');
    assert.equal(Object.hasOwn(inquiry, 'reviewHistory'), false, 'internal review notes are not exposed to seekers');
    assert.match(first.json.message, /not paid, assigned, booked, or appointment-confirmed/i);

    const second = await request('/', { token: tokens['inquiry-owner'], method: 'POST', body: payload });
    assert.equal(second.status, 201);
    assert.notEqual(second.json.data.requestCode, inquiry.requestCode, 'request references are unique');

    const forgedState = await request('/', {
      token: tokens['inquiry-owner'], method: 'POST',
      body: { ...payload, paymentStatus: 'paid', assignmentStatus: 'assigned', practitionerId: 'inquiry-practitioner' },
    });
    assert.equal(forgedState.status, 400, 'client cannot submit paid or assignment state');

    const ownerHistory = await request('/mine', { token: tokens['inquiry-owner'] });
    assert.equal(ownerHistory.status, 200);
    assert.deepEqual(ownerHistory.json.data.map((item) => item.requestCode), [second.json.data.requestCode, inquiry.requestCode]);
    const otherHistory = await request('/mine', { token: tokens['inquiry-other'] });
    assert.equal(otherHistory.status, 200);
    assert.equal(otherHistory.json.data.length, 0, "another account cannot see the owner's inquiries");
    const ownerRead = await request(`/mine/${encodeURIComponent(inquiry._id)}`, { token: tokens['inquiry-owner'] });
    assert.equal(ownerRead.status, 200);
    const otherRead = await request(`/mine/${encodeURIComponent(inquiry._id)}`, { token: tokens['inquiry-other'] });
    assert.equal(otherRead.status, 404, 'another account cannot read the inquiry by ID');

    for (const identity of ['inquiry-owner', 'inquiry-admin', 'inquiry-practitioner']) {
      const adminDenied = await request('/admin', { token: tokens[identity] });
      assert.equal(adminDenied.status, 403, `${identity} must not review inquiry queue`);
    }
    const masterQueue = await request('/admin', { token: tokens['inquiry-master'] });
    assert.equal(masterQueue.status, 200, 'only Master Admin can review inquiry details');
    assert.equal(masterQueue.json.data.length, 2);

    const normalAdminReview = await request(`/admin/${encodeURIComponent(inquiry._id)}/reviews`, {
      token: tokens['inquiry-admin'], method: 'POST', body: { note: 'Unauthorized note.' },
    });
    assert.equal(normalAdminReview.status, 403);
    const practitionerReview = await request(`/admin/${encodeURIComponent(inquiry._id)}/reviews`, {
      token: tokens['inquiry-practitioner'], method: 'POST', body: { note: 'Practitioner cannot review before payment.' },
    });
    assert.equal(practitionerReview.status, 403);
    const masterReview = await request(`/admin/${encodeURIComponent(inquiry._id)}/reviews`, {
      token: tokens['inquiry-master'], method: 'POST', body: { note: 'Temporary audited internal review note.' },
    });
    assert.equal(masterReview.status, 200);
    const reviewed = masterReview.json.data;
    assert.equal(reviewed.reviewHistory.length, 1);
    assert.equal(reviewed.reviewHistory[0].reviewerId, 'inquiry-master');
    assert.ok(reviewed.reviewHistory[0].reviewedAt);
    assert.equal(reviewed.workflowStatus, 'pending');
    assert.equal(reviewed.paymentStatus, 'awaiting_payment');
    assert.equal(reviewed.paymentProviderStatus, 'not_configured');
    assert.equal(reviewed.assignmentStatus, 'unassigned');
    assert.equal(reviewed.appointmentConfirmed, false, 'admin review cannot mark payment, assignment, or appointment status');

    const seekerAfterReview = await request(`/mine/${encodeURIComponent(inquiry._id)}`, { token: tokens['inquiry-owner'] });
    assert.equal(seekerAfterReview.status, 200);
    assert.equal(Object.hasOwn(seekerAfterReview.json.data, 'reviewHistory'), false);

    const unsupportedStatusMutation = await request(`/${encodeURIComponent(inquiry._id)}/status`, {
      token: tokens['inquiry-owner'], method: 'PATCH', body: { paymentStatus: 'paid', workflowStatus: 'booked' },
    });
    assert.equal(unsupportedStatusMutation.status, 404, 'there is no self-service status or payment transition route');
    assert.equal(memoryStore.consultations.length, 0, 'inquiries are not paid Consultation records');
    assert.equal(memoryStore.paymentRecords.length, 0, 'inquiry creation creates no payment record');
    assert.equal(memoryStore.notifications.length, 0, 'inquiry creation creates no assignment/booking notice');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

main().then(() => process.exit(0)).catch((error) => {
  console.error(error?.message || 'Consultation inquiry test failed.');
  process.exit(1);
});
