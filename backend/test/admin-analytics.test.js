import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

test('admin analytics is Master Admin-only and reports fixture account metrics safely', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/admin`;
  const adminHeaders = { authorization: `Bearer ${signAccessToken({ _id: 'analytics-admin', email: 'admin@example.test', role: 'admin', fullName: 'Admin' })}` };
  const masterHeaders = { authorization: `Bearer ${signAccessToken({ _id: 'analytics-master', email: 'master@example.test', role: 'super_admin', fullName: 'Master' })}` };

  const denied = await fetch(`${base}/analytics`, { headers: adminHeaders });
  assert.equal(denied.status, 403);

  const response = await fetch(`${base}/analytics`, { headers: masterHeaders });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.data.users.total, 2);
  assert.equal(payload.data.bookings.total, 0);
  assert.deepEqual(payload.data.revenue.byCurrency, {});
  assert.equal(payload.data.users.freePaidBreakdown.unavailable, true);
  assert.equal(payload.data.users.sanghaMembers.unavailable, true);
  assert.equal(payload.data.subscriptionRevenue.unavailable, true);
  assert.equal(payload.data.contentPurchases.unavailable, true);
  assert.match(payload.data.popularSearches.reason, /not collected/i);
});

test('analytics counts only succeeded payments, separates currencies, and CSV contains no PII', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/admin`;
  const headers = { authorization: `Bearer ${signAccessToken({ _id: 'analytics-master-2', email: 'master2@example.test', role: 'super_admin', fullName: 'Master' })}` };
  const user = { _id: 'analytics-user', fullName: 'Private Person', email: 'private@example.test', role: 'user', isActive: true, bookmarks: { articles: ['article-a'] }, readingHistory: [{ scriptureSlug: 'gita', chapterNumber: 1 }] };
  const succeededUsd = { _id: 'analytics-payment-usd', referenceType: 'Booking', status: 'succeeded', amount: 12.5, currency: 'USD' };
  const succeededInr = { _id: 'analytics-payment-inr', referenceType: 'Consultation', status: 'succeeded', amount: 900, currency: 'INR' };
  const pending = { _id: 'analytics-payment-pending', referenceType: 'Booking', status: 'pending', amount: 9999, currency: 'USD' };
  const failed = { _id: 'analytics-payment-failed', referenceType: 'Booking', status: 'failed', amount: 99, currency: 'USD' };
  const refunded = { _id: 'analytics-payment-refunded', referenceType: 'Booking', status: 'refunded', amount: 3, currency: 'USD' };
  memoryStore.users.push(user);
  memoryStore.paymentRecords.push(succeededUsd, succeededInr, pending, failed, refunded);
  try {
    const response = await fetch(`${base}/analytics`, { headers });
    assert.equal(response.status, 200);
    const data = (await response.json()).data;
    assert.equal(data.revenue.byCurrency.USD, 12.5);
    assert.equal(data.revenue.byCurrency.INR, 900);
    assert.equal(data.revenue.bookingByCurrency.USD, 12.5);
    assert.equal(data.revenue.consultationByCurrency.INR, 900);
    assert.equal(data.revenue.verifiedSucceededPayments, 2);
    assert.equal(data.paymentFailures, 1);
    assert.equal(data.refunds.byCurrency.USD, 3);
    assert.equal(data.content.anonymousEngagement.popularBookmarkedContent[0].contentKey, 'articles:article-a');
    assert.equal(data.content.anonymousEngagement.popularReadingContent[0].contentKey, 'scripture:gita');

    const csvResponse = await fetch(`${base}/analytics.csv`, { headers });
    assert.equal(csvResponse.status, 200);
    const csv = await csvResponse.text();
    assert.match(csv, /verifiedSucceededPaymentsAmount/);
    assert.match(csv, /consultationRevenue/);
    assert.match(csv, /activeAccounts/);
    assert.doesNotMatch(csv, /private@example\.test|Private Person/);
  } finally {
    memoryStore.users = memoryStore.users.filter((item) => item !== user);
    memoryStore.paymentRecords = memoryStore.paymentRecords.filter((item) => ![succeededUsd, succeededInr, pending, failed, refunded].includes(item));
  }
});

test('analytics summarizes audit-event types without exposing actor or request data', async (t) => {
  const previous = memoryStore.activityLogs;
  memoryStore.activityLogs = [{
    _id: 'activity-analytics-1', type: 'patch:articles', method: 'PATCH', routeGroup: 'articles',
    actorRole: 'super_admin', actorId: 'private-actor-id', outcome: 'success', createdAt: new Date().toISOString(),
    body: { email: 'private@example.test' }, ip: '192.0.2.8',
  }];
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  t.after(async () => {
    memoryStore.activityLogs = previous;
    await new Promise((resolve) => server.close(resolve));
  });
  const base = `http://127.0.0.1:${server.address().port}/api/v1/admin`;
  const headers = { authorization: `Bearer ${signAccessToken({ _id: 'analytics-audit-master', email: 'master@example.test', role: 'super_admin', fullName: 'Master' })}` };

  const response = await fetch(`${base}/analytics`, { headers });
  assert.equal(response.status, 200);
  const data = (await response.json()).data;
  assert.deepEqual(data.activity, { storedEvents: 1, byType: { 'patch:articles': 1 } });
  assert.doesNotMatch(JSON.stringify(data), /private-actor-id|private@example\.test|192\.0\.2\.8/);

  const csvResponse = await fetch(`${base}/analytics.csv`, { headers });
  const csv = await csvResponse.text();
  assert.match(csv, /storedEvents/);
  assert.match(csv, /patch:articles/);
  assert.doesNotMatch(csv, /private-actor-id|private@example\.test|192\.0\.2\.8/);
});
