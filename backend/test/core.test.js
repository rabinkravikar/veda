import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import app from '../src/app.js';
import { canJoinConversation } from '../src/config/socket.js';
import { ADMIN_ROLES } from '../src/config/roles.js';
import {
  canAccessContentWithContext,
  isCurrentMembershipActive,
} from '../src/services/access.service.js';
import {
  computePanchangaForDate,
  isValidGregorianDate,
} from '../src/services/calendar.service.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';

const emptyContext = { userId: 'reader-1', role: 'user', memberships: [], plans: [] };


test('content policies fail closed for paid and restricted content without an entitlement', () => {
  assert.equal(canAccessContentWithContext({ accessPolicy: { anyOf: ['public'] } }, emptyContext), true);
  assert.equal(canAccessContentWithContext({ accessPolicy: { anyOf: ['premium'] } }, emptyContext), false);
  assert.equal(canAccessContentWithContext({ accessPolicy: { anyOf: ['individual_purchase'] } }, emptyContext), false);
  assert.equal(canAccessContentWithContext({ accessPolicy: { anyOf: ['restricted'], allowedUserIds: ['reader-2'] } }, emptyContext), false);
  assert.equal(canAccessContentWithContext({ accessPolicy: { anyOf: [] } }, emptyContext), false);
  assert.equal(canAccessContentWithContext({ accessPolicy: { anyOf: ['restricted'], allowedUserIds: ['reader-1'] } }, emptyContext), true);
  assert.equal(canAccessContentWithContext({ accessPolicy: { anyOf: ['premium'] } }, { role: 'super_admin' }), true);
});


test('membership status does not grant access after expiry or without paid verification', () => {
  const now = Date.parse('2026-12-08T00:00:00.000Z');
  assert.equal(isCurrentMembershipActive({ planSlug: 'premium', status: 'active', paymentStatus: 'paid', expiresAt: '2026-12-09T00:00:00.000Z' }, now), true);
  assert.equal(isCurrentMembershipActive({ planSlug: 'premium', status: 'active', paymentStatus: 'paid', expiresAt: '2026-12-07T00:00:00.000Z' }, now), false);
  assert.equal(isCurrentMembershipActive({ planSlug: 'premium', status: 'active', paymentStatus: 'paid' }, now), false);
  assert.equal(isCurrentMembershipActive({ planSlug: 'premium', status: 'active', paymentStatus: 'pending', expiresAt: '2026-12-09T00:00:00.000Z' }, now), false);
  assert.equal(isCurrentMembershipActive({ planSlug: 'free', status: 'active' }, now), true);
  assert.equal(isCurrentMembershipActive({ planSlug: 'free', status: 'active', expiresAt: '2026-12-07T00:00:00.000Z' }, now), false);
});


test('Gregorian date validation rejects impossible dates and reports local calculation status honestly', () => {
  assert.equal(isValidGregorianDate('2024-02-29'), true);
  assert.equal(isValidGregorianDate('2025-02-29'), false);
  assert.equal(isValidGregorianDate('2026-04-31'), false);
  assert.equal(isValidGregorianDate('2026-13-01'), false);
  assert.equal(isValidGregorianDate('2026-1-01'), false);
  assert.deepEqual(computePanchangaForDate('2026-02-30'), {
    available: false,
    status: 'invalid_date',
    requestedDate: null,
    message: 'Enter a valid Gregorian date in YYYY-MM-DD format.',
  });
  const panchanga = computePanchangaForDate('2026-12-08');
  assert.equal(panchanga.status, 'calculated');
  assert.match(panchanga.calculation.engine, /Astronomy Engine/);
  assert.match(panchanga.calculation.ayanamsha, /approximation/);
});


test('Socket.IO conversation authorization requires membership or an admin role', () => {
  const conversation = { participants: ['reader-1', { _id: 'reader-2' }] };
  assert.equal(canJoinConversation({ sub: 'reader-1', role: 'user' }, conversation), true);
  assert.equal(canJoinConversation({ sub: 'reader-3', role: 'user' }, conversation), false);
  assert.equal(canJoinConversation({ sub: 'reader-3', role: 'user' }, null), false);
  assert.equal(canJoinConversation({ role: 'user' }, conversation), false);
  for (const role of ADMIN_ROLES) {
    assert.equal(canJoinConversation({ sub: 'admin-1', role }, conversation), true);
  }
});


test('authenticated notification endpoints expose and mutate only the recipient’s records', async (t) => {
  const port = await new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
    t.after(() => new Promise((closeResolve) => server.close(closeResolve)));
  });

  const ownId = 'notification-test-own';
  const otherId = 'notification-test-other';
  const own = { _id: ownId, recipient: 'privacy-owner-a', title: 'Own notice', createdAt: '2026-12-08T00:00:00.000Z', isRead: false };
  const other = { _id: otherId, recipient: 'privacy-owner-b', title: 'Other notice', createdAt: '2026-12-08T00:00:00.000Z', isRead: false };
  memoryStore.notifications.push(own, other);

  const token = signAccessToken({ _id: 'privacy-owner-a', email: 'a@example.test', role: 'user', fullName: 'Test User' });
  const headers = { authorization: `Bearer ${token}` };
  try {
    const list = await fetch(`http://127.0.0.1:${port}/api/v1/users/notifications`, { headers });
    assert.equal(list.status, 200);
    const body = await list.json();
    assert.deepEqual(body.data.map((item) => item._id), [ownId]);

    const forbiddenRead = await fetch(`http://127.0.0.1:${port}/api/v1/users/notifications/${otherId}/read`, {
      method: 'PATCH',
      headers,
    });
    assert.equal(forbiddenRead.status, 404);
    assert.equal(other.isRead, false);

    const allowedRead = await fetch(`http://127.0.0.1:${port}/api/v1/users/notifications/${ownId}/read`, {
      method: 'PATCH',
      headers,
    });
    assert.equal(allowedRead.status, 200);
    assert.equal(own.isRead, true);
  } finally {
    memoryStore.notifications = memoryStore.notifications.filter((item) => item !== own && item !== other);
  }
});


after(() => {
  // Keep this file's fixtures isolated even when a test assertion fails.
  memoryStore.notifications = memoryStore.notifications.filter((item) => !String(item._id || '').startsWith('notification-test-'));
});
