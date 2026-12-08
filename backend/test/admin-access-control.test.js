import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

const withServer = async (callback) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/v1`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};
const tokenFor = (user) => signAccessToken(user);
const send = (base, path, { token, method = 'GET', body } = {}) => fetch(`${base}${path}`, {
  method,
  headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test('Master Admin can assign an admin account to a limited workspace and permission set', async () => {
  const previousUsers = [...memoryStore.users];
  const master = { _id: 'access-test-master', email: 'access-master@example.test', fullName: 'Access Master', role: 'super_admin', isActive: true, adminAccess: { permissions: [], workspaces: [] } };
  const legacyAdmin = { _id: 'access-test-legacy-admin', email: 'legacy-admin@example.test', fullName: 'Legacy Admin', role: 'admin', isActive: true };
  const scopedAdmin = { _id: 'access-test-scoped-admin', email: 'scoped-admin@example.test', fullName: 'Scoped Admin', role: 'admin', isActive: true };
  const member = { _id: 'access-test-member', email: 'member@example.test', fullName: 'Member', role: 'user', isActive: true };
  memoryStore.users.push(master, legacyAdmin, scopedAdmin, member);
  try {
    const masterToken = tokenFor(master);
    const legacyToken = tokenFor(legacyAdmin);
    const scopedToken = tokenFor(scopedAdmin);

    await withServer(async (base) => {
      assert.equal((await send(base, '/admin/overview', { token: masterToken })).status, 200, 'Master Admin bypasses an empty personal assignment');
      assert.equal((await send(base, '/admin/overview', { token: legacyToken })).status, 200, 'unassigned admins retain legacy access');
      assert.equal((await send(base, '/admin/articles', { token: legacyToken })).status, 200, 'unassigned admin content access remains unchanged');

      const catalogResponse = await send(base, '/admin/access-control/catalog', { token: masterToken });
      assert.equal(catalogResponse.status, 200);
      const catalog = (await catalogResponse.json()).data;
      assert.deepEqual(catalog.workspaces.map((item) => item.id), ['overview', 'queues', 'articles']);
      assert.ok(catalog.permissions.some((item) => item.id === 'content.articles.read'));
      assert.ok(!catalog.permissions.some((item) => item.id === 'admin.users.manage'), 'ordinary admin cannot be granted Master Admin-only powers');

      const assigned = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['articles'], permissionIds: ['content.articles.read'] },
      });
      assert.equal(assigned.status, 200);
      const assignedAccount = (await assigned.json()).data;
      assert.equal(assignedAccount.adminAccess.assignedBy, master._id);
      assert.deepEqual(assignedAccount.adminAccess.permissions, ['content.articles.read']);

      assert.equal((await send(base, '/admin/articles', { token: scopedToken })).status, 200, 'assigned article workspace works without reissuing token');
      assert.equal((await send(base, '/admin/overview', { token: scopedToken })).status, 403, 'missing permission blocks overview');
      assert.equal((await send(base, '/admin/queues', { token: scopedToken })).status, 403, 'missing workspace blocks queues');
      assert.equal((await send(base, '/admin/unmapped-route', { token: scopedToken })).status, 403, 'unmapped admin routes fail closed for assigned accounts');

      const queueAssignment = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['queues'], permissionIds: ['admin.queues.read', 'admin.queues.manage'] },
      });
      assert.equal(queueAssignment.status, 200);
      const queueWrite = await send(base, '/admin/queues/booking/missing-record', {
        token: scopedToken,
        method: 'PATCH',
        body: { status: 'confirmed' },
      });
      assert.equal(queueWrite.status, 404, 'the existing queue handler is reached after permission checks');

      const invalidCapability = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['users'], permissionIds: ['admin.users.manage'] },
      });
      assert.equal(invalidCapability.status, 400);
      const missingDependency = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['articles'], permissionIds: ['content.articles.edit'] },
      });
      assert.equal(missingDependency.status, 400);
      const nonAdminTarget = await send(base, `/admin/access-control/accounts/${member._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: [], permissionIds: [] },
      });
      assert.equal(nonAdminTarget.status, 409);
      const ordinaryUser = await send(base, '/admin/access-control/accounts', { token: tokenFor(member) });
      assert.equal(ordinaryUser.status, 403);

      const changedRole = await send(base, `/admin/users/${scopedAdmin._id}/role`, {
        token: masterToken,
        method: 'PATCH',
        body: { role: 'user' },
      });
      assert.equal(changedRole.status, 200);
      assert.equal(scopedAdmin.adminAccess, undefined, 'role downgrade clears the saved assignment');
    });
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
  }
});
