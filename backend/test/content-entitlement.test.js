import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const tempDirectory = mkdtempSync(path.join(os.tmpdir(), 'veda-content-entitlement-'));
const databasePath = path.join(tempDirectory, 'entitlements.sqlite');
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = '';
process.env.VEDA_LOCAL_DB_PATH = databasePath;

const [{ default: app }, { memoryStore }, { initializeLocalStore }, { signAccessToken }, { canAccessContent }] = await Promise.all([
  import('../src/app.js'),
  import('../src/utils/seedData.js'),
  import('../src/utils/localStore.js'),
  import('./helpers/auth.js'),
  import('../src/services/access.service.js'),
]);
initializeLocalStore();

let server;
let apiRoot;
before(async () => {
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${port}/api/v1`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  rmSync(tempDirectory, { recursive: true, force: true });
});

const send = (pathName, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${pathName}`, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const id = (value) => String(value?._id ?? value?.id ?? '');

test('temporary SQLite manual content entitlements enforce ownership, Master Admin attestation, audit, revocation, and OR access', async () => {
  const saved = {
    users: [...memoryStore.users],
    articles: [...memoryStore.articles],
    memberships: [...memoryStore.memberships],
    payments: [...memoryStore.paymentRecords],
    entitlements: [...(memoryStore.contentEntitlements || [])],
  };
  const master = { _id: 'entitlement-master', email: 'entitlement-master@example.test', fullName: 'Entitlement Master', role: 'super_admin', isActive: true };
  const ordinaryAdmin = { _id: 'entitlement-admin', email: 'entitlement-admin@example.test', fullName: 'Ordinary Admin', role: 'admin', isActive: true };
  const target = { _id: 'entitlement-target', email: 'entitlement-target@example.test', fullName: 'Entitlement Target', role: 'user', isActive: true };
  const otherUser = { _id: 'entitlement-other', email: 'entitlement-other@example.test', fullName: 'Other Reader', role: 'user', isActive: true };
  const sanghaUser = { _id: 'entitlement-sangha', email: 'entitlement-sangha@example.test', fullName: 'Sangha Reader', role: 'user', isActive: true };
  const article = {
    _id: 'article-individual-entitlement', slug: 'entitlement-tested-article', title: { en: 'Entitlement Test Article' },
    summary: { en: 'Temporary test record.' }, body: { en: 'Temporary test body.' }, status: 'published',
    author: 'reviewed-editor', reviewedBy: 'reviewing-admin', moduleType: 'blog',
    accessPolicy: { anyOf: ['sangha', 'individual_purchase'] },
  };
  const secondArticle = {
    _id: 'article-different-entitlement', slug: 'entitlement-other-article', title: { en: 'Different Article' },
    summary: { en: 'Temporary second record.' }, body: { en: 'Different body.' }, status: 'published',
    author: 'reviewed-editor', reviewedBy: 'reviewing-admin', moduleType: 'blog',
    accessPolicy: { anyOf: ['individual_purchase'] },
  };
  const draftArticle = {
    _id: 'article-draft-entitlement', slug: 'entitlement-draft-article', title: { en: 'Draft Article' },
    status: 'draft', author: 'reviewed-editor', reviewedBy: 'reviewing-admin',
    accessPolicy: { anyOf: ['individual_purchase'] },
  };
  const membership = {
    _id: 'membership-entitlement-sangha', user: sanghaUser._id, planSlug: 'sangha-monthly', status: 'active',
    paymentStatus: 'paid', expiresAt: new Date(Date.now() + 86400000).toISOString(),
  };
  memoryStore.users.push(master, ordinaryAdmin, target, otherUser, sanghaUser);
  memoryStore.articles.push(article, secondArticle, draftArticle);
  memoryStore.memberships.push(membership);
  const masterToken = signAccessToken({ _id: master._id, email: master.email, role: master.role, fullName: master.fullName });
  const adminToken = signAccessToken({ _id: ordinaryAdmin._id, email: ordinaryAdmin.email, role: ordinaryAdmin.role, fullName: ordinaryAdmin.fullName });
  const targetToken = signAccessToken({ _id: target._id, email: target.email, role: target.role, fullName: target.fullName });
  const otherToken = signAccessToken({ _id: otherUser._id, email: otherUser.email, role: otherUser.role, fullName: otherUser.fullName });
  const sanghaToken = signAccessToken({ _id: sanghaUser._id, email: sanghaUser.email, role: sanghaUser.role, fullName: sanghaUser.fullName });
  const baseGrant = {
    targetUserId: target._id,
    contentType: 'article',
    contentId: article._id,
    externalPaymentReference: 'EXT-VERIFIED-REF-042',
    verificationNote: 'Master Admin checked the external receipt with the purchaser.',
  };
  const initialPaymentCount = memoryStore.paymentRecords.length;

  try {
    const deniedForUser = await send('/admin/content-entitlements', { token: targetToken, method: 'POST', body: baseGrant });
    assert.equal(deniedForUser.status, 403, 'ordinary users cannot create entitlement records');
    const deniedForAdmin = await send('/admin/content-entitlements', { token: adminToken, method: 'POST', body: baseGrant });
    assert.equal(deniedForAdmin.status, 403, 'ordinary admins cannot create Master Admin attestations');

    const missingEvidence = await send('/admin/content-entitlements', {
      token: masterToken, method: 'POST', body: { targetUserId: target._id, contentType: 'article', contentId: article._id },
    });
    assert.equal(missingEvidence.status, 400, 'external reference and verification note are required');
    const forgedAudit = await send('/admin/content-entitlements', {
      token: masterToken, method: 'POST', body: { ...baseGrant, status: 'active', grantedBy: target._id },
    });
    assert.equal(forgedAudit.status, 400, 'client-supplied status/audit fields are rejected');
    const selfGrant = await send('/admin/content-entitlements', {
      token: masterToken, method: 'POST', body: { ...baseGrant, targetUserId: master._id },
    });
    assert.equal(selfGrant.status, 409, 'a Master Admin cannot approve their own account');
    const draftGrant = await send('/admin/content-entitlements', {
      token: masterToken, method: 'POST', body: { ...baseGrant, contentId: draftArticle._id },
    });
    assert.equal(draftGrant.status, 409, 'unpublished content cannot receive an entitlement');

    const userSearch = await send('/admin/content-entitlements/users?q=Entitlement%20Target', { token: masterToken });
    assert.equal(userSearch.status, 200);
    assert.ok((await userSearch.json()).data.some((entry) => entry.id === target._id));
    const eligibleItems = await send('/admin/content-entitlements/items?contentType=article', { token: masterToken });
    assert.equal(eligibleItems.status, 200);
    const eligibleData = (await eligibleItems.json()).data;
    assert.ok(eligibleData.some((entry) => entry.contentId === article._id));
    assert.equal(eligibleData.some((entry) => entry.contentId === draftArticle._id), false);

    const beforeGrant = await send(`/knowledge/articles/${article.slug}`, { token: targetToken });
    assert.equal(beforeGrant.status, 404, 'the intended user is denied before a matching server-side record exists');
    const grantResponse = await send('/admin/content-entitlements', { token: masterToken, method: 'POST', body: baseGrant });
    assert.equal(grantResponse.status, 201);
    const grantData = (await grantResponse.json()).data;
    assert.equal(grantData.targetUserId, target._id);
    assert.equal(grantData.externalPaymentReference, baseGrant.externalPaymentReference);
    assert.equal(grantData.auditTrail.length, 1);
    assert.equal(grantData.auditTrail[0].action, 'granted');
    assert.equal(grantData.auditTrail[0].actorId, master._id);
    assert.equal(grantData.auditTrail[0].verificationNote, baseGrant.verificationNote);

    const targetCanRead = await send(`/knowledge/articles/${article.slug}`, { token: targetToken });
    assert.equal(targetCanRead.status, 200, 'server grants access to the exact recorded user and article');
    const otherCannotRead = await send(`/knowledge/articles/${article.slug}`, { token: otherToken });
    assert.equal(otherCannotRead.status, 404, 'a different user cannot reuse the target user’s entitlement');
    assert.equal(await canAccessContent(article, { id: otherUser._id, role: 'user' }, 'article'), false);
    assert.equal(await canAccessContent(article, { id: target._id, role: 'user' }, 'scripture'), false, 'the same ID cannot cross content types');
    assert.equal(await canAccessContent(secondArticle, { id: target._id, role: 'user' }, 'article'), false, 'the grant cannot unlock another item');
    assert.equal(await canAccessContent(article, { id: sanghaUser._id, role: 'user' }, 'article'), true, 'Sangha independently grants access through OR policy');
    const sanghaEndpoint = await send(`/knowledge/articles/${article.slug}`, { token: sanghaToken });
    assert.equal(sanghaEndpoint.status, 200, 'the backend article endpoint preserves the Sangha OR branch');

    const duplicate = await send('/admin/content-entitlements', { token: masterToken, method: 'POST', body: baseGrant });
    assert.equal(duplicate.status, 409, 'duplicate active grants are rejected');
    const listResponse = await send('/admin/content-entitlements', { token: masterToken });
    assert.equal(listResponse.status, 200);
    const listedGrant = (await listResponse.json()).data.find((record) => record._id === grantData._id);
    assert.equal(listedGrant.targetUser.id, target._id);
    assert.equal(listedGrant.auditTrail[0].externalPaymentReference, baseGrant.externalPaymentReference);

    const revoked = await send(`/admin/content-entitlements/${grantData._id}/revoke`, {
      token: masterToken, method: 'PATCH', body: { revocationNote: 'External record was later confirmed invalid.' },
    });
    assert.equal(revoked.status, 200);
    const revokedData = (await revoked.json()).data;
    assert.equal(revokedData.status, 'revoked');
    assert.equal(revokedData.auditTrail.length, 2);
    assert.equal(revokedData.auditTrail[1].action, 'revoked');
    assert.equal(revokedData.auditTrail[1].actorId, master._id);
    assert.equal(revokedData.auditTrail[1].revocationNote, 'External record was later confirmed invalid.');
    assert.equal(await canAccessContent(article, { id: target._id, role: 'user' }, 'article'), false, 'revocation removes only the individual-grant branch');
    assert.equal(await canAccessContent(article, { id: sanghaUser._id, role: 'user' }, 'article'), true, 'revocation does not disable independent Sangha access');
    const targetAfterRevoke = await send(`/knowledge/articles/${article.slug}`, { token: targetToken });
    assert.equal(targetAfterRevoke.status, 404);
    assert.equal(memoryStore.paymentRecords.length, initialPaymentCount, 'manual grants do not create payment records');

    const database = new DatabaseSync(databasePath);
    const snapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
    database.close();
    const persisted = snapshot.contentEntitlements.find((record) => record._id === grantData._id);
    assert.equal(snapshot._localStateVersion, 12);
    assert.equal(persisted.status, 'revoked');
    assert.deepEqual(persisted.auditTrail.map((event) => event.action), ['granted', 'revoked']);
    assert.equal(persisted.externalPaymentReference, baseGrant.externalPaymentReference);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...saved.users);
    memoryStore.articles.splice(0, memoryStore.articles.length, ...saved.articles);
    memoryStore.memberships.splice(0, memoryStore.memberships.length, ...saved.memberships);
    memoryStore.paymentRecords.splice(0, memoryStore.paymentRecords.length, ...saved.payments);
    memoryStore.contentEntitlements.splice(0, memoryStore.contentEntitlements.length, ...saved.entitlements);
  }
});
