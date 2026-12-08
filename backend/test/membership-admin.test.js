import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { canAccessContent, isCurrentMembershipActive } from '../src/services/access.service.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { memoryStore } from '../src/utils/seedData.js';

let server;
let apiRoot;
before(async () => {
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${port}/api/v1`;
});
after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); });

const tokenFor = (user) => signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName });
const send = (path, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test('membership rules enforce expiry, admin-only controls, explicit grants, and keep price/audits out of payments', async () => {
  const saved = {
    users: [...memoryStore.users],
    memberships: [...memoryStore.memberships],
    plans: structuredClone(memoryStore.membershipPlans),
    payments: [...memoryStore.paymentRecords],
    audits: [...(memoryStore.membershipAdminAuditLogs || [])],
  };
  const master = { _id: 'membership-test-master', email: 'master-membership@example.test', fullName: 'Master', role: 'super_admin', isActive: true };
  const admin = { _id: 'membership-test-admin', email: 'admin-membership@example.test', fullName: 'Admin', role: 'admin', isActive: true };
  const member = { _id: 'membership-test-user', email: 'member-membership@example.test', fullName: 'Member', role: 'user', isActive: true };
  const currentExpiry = new Date(Date.now() + 30 * 86400000).toISOString();
  const freeMembership = {
    _id: 'membership-test-free', user: member._id, planSlug: 'free', status: 'active',
    paymentStatus: 'not_required', entitlementSource: 'system_free', expiresAt: null,
  };
  const unpaidMembership = {
    _id: 'membership-test-paid-plan', user: member._id, planSlug: 'sangha-monthly', status: 'suspended',
    paymentStatus: 'not_required', expiresAt: null, amount: 0, currency: 'USD',
  };
  memoryStore.users.push(master, admin, member);
  memoryStore.memberships.push(freeMembership, unpaidMembership);
  const masterToken = tokenFor(master);
  const adminToken = tokenFor(admin);
  const premiumItem = { accessPolicy: { anyOf: ['sangha'] } };

  try {
    assert.equal(isCurrentMembershipActive({ status: 'active', planSlug: 'sangha-monthly', paymentStatus: 'paid', expiresAt: currentExpiry }), true);
    assert.equal(isCurrentMembershipActive({ status: 'active', planSlug: 'sangha-monthly', paymentStatus: 'paid', expiresAt: '2020-01-01T00:00:00.000Z' }), false);
    assert.equal(isCurrentMembershipActive({ status: 'active', planSlug: 'sangha-monthly', entitlementSource: 'admin_grant', paymentStatus: 'not_required', expiresAt: '2020-01-01T00:00:00.000Z' }), false);

    const adminDenied = await send('/admin/membership-plans/sangha-monthly', {
      token: adminToken, method: 'PATCH', body: { amount: 500, currency: 'AED' },
    });
    assert.equal(adminDenied.status, 403);

    const paymentCountBefore = memoryStore.paymentRecords.length;
    const planUpdate = await send('/admin/membership-plans/sangha-monthly', {
      token: masterToken,
      method: 'PATCH',
      body: {
        name: 'Veda Dharma Sangha Monthly', description: 'Display-only configuration', amount: 500,
        currency: 'AED', billingInterval: 'monthly', isActive: true,
        benefits: ['Sangha learning materials'], accessTags: ['sangha'],
      },
    });
    assert.equal(planUpdate.status, 200);
    const planResult = (await planUpdate.json()).data;
    assert.equal(planResult.checkoutEnabled, false);
    assert.equal(planResult.amount, 500);
    assert.equal(await canAccessContent(premiumItem, { id: member._id, role: 'user' }), false, 'a plan price must not grant Sangha access');
    assert.equal(memoryStore.memberships.length, saved.memberships.length + 2);
    assert.equal(memoryStore.paymentRecords.length, paymentCountBefore);

    const activationWithoutProof = await send(`/admin/memberships/${unpaidMembership._id}`, {
      token: masterToken, method: 'PATCH', body: { status: 'active', expiresAt: currentExpiry, adminGrant: false },
    });
    assert.equal(activationWithoutProof.status, 409);

    const grant = await send(`/admin/memberships/${unpaidMembership._id}`, {
      token: masterToken,
      method: 'PATCH',
      body: { status: 'active', expiresAt: currentExpiry, adminGrant: true },
    });
    assert.equal(grant.status, 200);
    const grantedMembership = (await grant.json()).data;
    assert.equal(grantedMembership.paymentStatus, 'not_required', 'admin grant must not masquerade as a paid transaction');
    assert.equal(grantedMembership.entitlementSource, 'admin_grant');
    assert.equal(grantedMembership.autoRenew, false);
    assert.equal(await canAccessContent(premiumItem, { id: member._id, role: 'user' }), true);
    assert.equal(memoryStore.paymentRecords.length, paymentCountBefore);

    const scheduleCancel = await send(`/admin/memberships/${unpaidMembership._id}`, {
      token: masterToken,
      method: 'PATCH',
      body: { status: 'active', expiresAt: currentExpiry, adminGrant: true, cancelAtPeriodEnd: true },
    });
    assert.equal(scheduleCancel.status, 200);
    const scheduled = (await scheduleCancel.json()).data;
    assert.equal(scheduled.cancelAtPeriodEnd, true);
    assert.equal(scheduled.renewalStatus, 'cancel_at_period_end');
    assert.equal(await canAccessContent(premiumItem, { id: member._id, role: 'user' }), true, 'scheduled cancellation keeps access only until the stored expiry');

    const expireGrant = await send(`/admin/memberships/${unpaidMembership._id}`, {
      token: masterToken,
      method: 'PATCH',
      body: { status: 'expired', expiresAt: '2020-01-01', adminGrant: true },
    });
    assert.equal(expireGrant.status, 200);
    assert.equal(await canAccessContent(premiumItem, { id: member._id, role: 'user' }), false);

    const adminData = await send('/admin/memberships', { token: masterToken });
    assert.equal(adminData.status, 200);
    const data = (await adminData.json()).data;
    assert.equal(data.checkout.enabled, false);
    assert.equal(data.renewal.enabled, false);
    assert.ok(data.audit.some((entry) => entry.action === 'plan.updated'));
    assert.ok(data.audit.some((entry) => entry.action === 'membership.admin_granted'));
    assert.equal(data.audit.some((entry) => entry.targetType === 'payment'), false);
    assert.equal(memoryStore.paymentRecords.length, paymentCountBefore);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...saved.users);
    memoryStore.memberships.splice(0, memoryStore.memberships.length, ...saved.memberships);
    memoryStore.membershipPlans.splice(0, memoryStore.membershipPlans.length, ...saved.plans);
    memoryStore.paymentRecords.splice(0, memoryStore.paymentRecords.length, ...saved.payments);
    memoryStore.membershipAdminAuditLogs ||= [];
    memoryStore.membershipAdminAuditLogs.splice(0, memoryStore.membershipAdminAuditLogs.length, ...saved.audits);
  }
});
