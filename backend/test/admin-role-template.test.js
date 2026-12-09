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

const send = (base, path, { token, method = 'GET', body } = {}) => fetch(`${base}${path}`, {
  method,
  headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const validTemplate = (name = 'Articles creator') => ({
  name,
  targetRoles: ['admin', 'content_editor'],
  workspaceIds: ['articles'],
  permissionIds: ['content.articles.read', 'content.articles.create'],
});

test('Master Admin role templates validate, apply only to eligible accounts, and delete without erasing assignments', async () => {
  const previousUsers = [...memoryStore.users];
  const previousTemplates = [...(memoryStore.adminRoleTemplates || [])];
  const master = { _id: 'template-test-master', email: 'template-master@example.test', fullName: 'Template Master', role: 'super_admin', isActive: true, adminAccess: { permissions: [], workspaces: [] } };
  const editor = { _id: 'template-test-editor', email: 'template-editor@example.test', fullName: 'Template Editor', role: 'admin', isActive: true };
  const astrologer = { _id: 'template-test-astrologer', email: 'template-astrologer@example.test', fullName: 'Template Astrologer', role: 'astrologer', isActive: true };
  memoryStore.users.push(master, editor, astrologer);
  memoryStore.adminRoleTemplates = [];

  try {
    const masterToken = signAccessToken(master);
    const editorToken = signAccessToken(editor);
    const astrologerToken = signAccessToken(astrologer);

    await withServer(async (base) => {
      assert.equal((await send(base, '/admin/access-control/templates', { token: editorToken })).status, 403, 'only Master Admin can manage templates');

      const invalidPermission = await send(base, '/admin/access-control/templates', {
        token: masterToken,
        method: 'POST',
        body: { ...validTemplate(), permissionIds: ['content.articles.create'] },
      });
      assert.equal(invalidPermission.status, 400, 'create requires the read dependency');

      const invalidWorkspace = await send(base, '/admin/access-control/templates', {
        token: masterToken,
        method: 'POST',
        body: { ...validTemplate(), workspaceIds: ['not-a-workspace'] },
      });
      assert.equal(invalidWorkspace.status, 400, 'unknown workspaces are rejected by service validation');

      const createdResponse = await send(base, '/admin/access-control/templates', {
        token: masterToken,
        method: 'POST',
        body: validTemplate(),
      });
      assert.equal(createdResponse.status, 201, await createdResponse.clone().text());
      const created = (await createdResponse.json()).data;
      assert.equal(created.name, 'Articles creator');
      assert.ok(created._id);
      assert.deepEqual(created.targetRoles, ['admin', 'content_editor']);
      assert.equal(created.createdBy, master._id);

      const listed = await send(base, '/admin/access-control/templates', { token: masterToken });
      assert.equal(listed.status, 200);
      assert.deepEqual((await listed.json()).data.map((item) => item._id), [created._id]);

      const duplicate = await send(base, '/admin/access-control/templates', {
        token: masterToken,
        method: 'POST',
        body: validTemplate('ARTICLES CREATOR'),
      });
      assert.equal(duplicate.status, 409, 'template names are unique without case sensitivity');

      const updatedResponse = await send(base, `/admin/access-control/templates/${encodeURIComponent(created._id)}`, {
        token: masterToken,
        method: 'PUT',
        body: { ...validTemplate('Editorial contributor'), targetRoles: ['admin'] },
      });
      assert.equal(updatedResponse.status, 200, await updatedResponse.clone().text());
      const updated = (await updatedResponse.json()).data;
      assert.equal(updated._id, created._id);
      assert.equal(updated.name, 'Editorial contributor');
      assert.deepEqual(updated.targetRoles, ['admin']);
      assert.ok(updated.updatedAt);

      const secondTemplateResponse = await send(base, '/admin/access-control/templates', {
        token: masterToken,
        method: 'POST',
        body: validTemplate('Content manager'),
      });
      assert.equal(secondTemplateResponse.status, 201);
      const secondTemplate = (await secondTemplateResponse.json()).data;

      const duplicateUpdate = await send(base, `/admin/access-control/templates/${encodeURIComponent(updated._id)}`, {
        token: masterToken,
        method: 'PUT',
        body: validTemplate(secondTemplate.name),
      });
      assert.equal(duplicateUpdate.status, 409, 'updates cannot collide with another template name');

      const ineligibleAssignment = await send(base, `/admin/access-control/accounts/${encodeURIComponent(astrologer._id)}`, {
        token: masterToken,
        method: 'PUT',
        body: {
          workspaceIds: ['articles'],
          permissionIds: ['content.articles.read', 'content.articles.create'],
          assignmentTitle: 'Should not be applied',
          templateId: updated._id,
        },
      });
      assert.equal(ineligibleAssignment.status, 400, 'templates reject account roles not listed as eligible');
      assert.equal(astrologer.adminAccess, undefined, 'rejected applications do not mutate the target account');

      const mismatchedAssignment = await send(base, `/admin/access-control/accounts/${encodeURIComponent(editor._id)}`, {
        token: masterToken,
        method: 'PUT',
        body: {
          workspaceIds: ['articles'],
          permissionIds: ['content.articles.read'],
          assignmentTitle: 'Mismatch',
          templateId: updated._id,
        },
      });
      assert.equal(mismatchedAssignment.status, 400, 'assignment data must exactly match the chosen template');
      assert.equal(editor.adminAccess, undefined, 'mismatched applications do not mutate accounts');

      const applied = await send(base, `/admin/access-control/accounts/${encodeURIComponent(editor._id)}`, {
        token: masterToken,
        method: 'PUT',
        body: {
          workspaceIds: ['articles'],
          permissionIds: ['content.articles.read', 'content.articles.create'],
          assignmentTitle: updated.name,
          templateId: updated._id,
        },
      });
      assert.equal(applied.status, 200, await applied.clone().text());
      const assigned = (await applied.json()).data;
      assert.equal(assigned.adminAccess.assignmentTitle, 'Editorial contributor');
      assert.equal(assigned.adminAccess.templateId, updated._id);
      assert.deepEqual(assigned.adminAccess.permissions, ['content.articles.read', 'content.articles.create']);

      const deleted = await send(base, `/admin/access-control/templates/${encodeURIComponent(updated._id)}`, {
        token: masterToken,
        method: 'DELETE',
      });
      assert.equal(deleted.status, 200, await deleted.clone().text());
      assert.deepEqual((await deleted.json()).data, { _id: updated._id, deleted: true });
      assert.equal(editor.adminAccess.templateId, '', 'deleting a template clears its reference');
      assert.equal(editor.adminAccess.assignmentTitle, 'Editorial contributor', 'deleting a template preserves the saved assignment title');
      assert.deepEqual(editor.adminAccess.permissions, ['content.articles.read', 'content.articles.create'], 'deleting a template preserves active permissions');

      const missing = await send(base, `/admin/access-control/templates/${encodeURIComponent(updated._id)}`, {
        token: masterToken,
        method: 'DELETE',
      });
      assert.equal(missing.status, 404, 'deleting an already removed template returns not found');
    });
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.adminRoleTemplates = previousTemplates;
  }
});
