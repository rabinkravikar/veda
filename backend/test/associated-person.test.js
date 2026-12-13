import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { AssociatedPerson, AssociatedPersonRevision } from '../src/models/index.js';
import { memoryStore } from '../src/utils/seedData.js';
import { createActivityAuditMiddleware } from '../src/middleware/activity-audit.middleware.js';
import { signAccessToken } from './helpers/auth.js';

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

const send = (path, { method = 'GET', body, token } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: {
    ...(body ? { 'content-type': 'application/json' } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const register = async (email, fullName) => {
  const response = await send('/auth/register', {
    method: 'POST',
    body: { fullName, email, password: 'SecurePass123', preferredLanguage: 'en' },
  });
  assert.equal(response.status, 201, (await response.clone().text()).slice(0, 500));
  return (await response.json()).data;
};

const validProfile = {
  name: 'Asha Kafle',
  relationship: 'parent',
  gender: 'female',
  birthDetails: {
    dateOfBirth: '1996-04-14',
    birthDateCalendar: 'ad',
    exactBirthTime: '07:30',
    birthCountry: 'Nepal',
    birthCountryCode: 'NP',
    birthCity: 'Kathmandu',
    latitude: 27.7172,
    longitude: 85.324,
    elevationMeters: 1400,
    timeZone: 'Asia/Kathmandu',
    chartLayout: 'north_indian',
  },
};

test('associated-person model enforces owner metadata and indexed per-owner active profiles with unique revisions', async () => {
  const indexes = AssociatedPerson.schema.indexes();
  assert.ok(indexes.some(([fields]) => fields.owner === 1 && fields.isDeleted === 1 && fields.updatedAt === -1));
  assert.ok(indexes.some(([fields]) => fields.owner === 1));
  assert.ok(AssociatedPersonRevision.schema.indexes().some(([fields, options]) => fields.person === 1 && fields.version === 1 && options.unique));
  const base = { name: 'Model check', relationship: 'parent', gender: 'female' };
  await assert.rejects(() => new AssociatedPerson(base).validate(), (error) => Boolean(error.errors?.owner && error.errors?.createdBy && error.errors?.updatedBy));
});

test('associated birth profiles remain private, validate calendar/location fields, retain revisions, and archive softly', async () => {
  const previousUsers = [...memoryStore.users];
  const previousPeople = [...memoryStore.associatedPersons];
  const previousRevisions = [...memoryStore.associatedPersonRevisions];
  memoryStore.associatedPersons.splice(0, memoryStore.associatedPersons.length);
  memoryStore.associatedPersonRevisions.splice(0, memoryStore.associatedPersonRevisions.length);

  try {
    const owner = await register('associated-owner@example.test', 'Profile Owner');
    const other = await register('associated-other@example.test', 'Other Owner');

    assert.equal((await send('/users/associated-persons')).status, 401, 'profile routes require authentication');
    const rejectedOwnerClaim = await send('/users/associated-persons', {
      method: 'POST', token: owner.accessToken, body: { ...validProfile, owner: other.user._id },
    });
    assert.equal(rejectedOwnerClaim.status, 400, 'clients cannot choose or forge profile ownership');

    const invalidDate = await send('/users/associated-persons', {
      method: 'POST', token: owner.accessToken,
      body: { ...validProfile, birthDetails: { ...validProfile.birthDetails, dateOfBirth: '2200-01-01', birthDateCalendar: 'bs' } },
    });
    assert.equal(invalidDate.status, 400, 'unsupported BS dates are rejected');
    const unpairedCoordinates = await send('/users/associated-persons', {
      method: 'POST', token: owner.accessToken,
      body: { ...validProfile, birthDetails: { ...validProfile.birthDetails, longitude: null } },
    });
    assert.equal(unpairedCoordinates.status, 400, 'coordinates must be a complete pair');

    const createdResponse = await send('/users/associated-persons', { method: 'POST', token: owner.accessToken, body: validProfile });
    assert.equal(createdResponse.status, 201, (await createdResponse.clone().text()).slice(0, 500));
    const created = (await createdResponse.json()).data;
    assert.equal(created.version, 1);
    assert.equal(created.birthDetails.dateOfBirth, '1996-04-14');
    assert.equal(created.birthDetails.gregorianDate, '1996-04-14');
    assert.equal(created.birthDetails.birthDateCalendar, 'ad');
    assert.equal(created.birthDetails.conversionStatus, 'converted');
    assert.match(created.birthDetails.bikramSambatDate, /^\d{4}-\d{1,2}-\d{1,2}$/);
    assert.equal(created.birthDetails.locationVerified, false, 'manually entered locations are not represented as verified');
    assert.equal(Object.hasOwn(created, 'owner'), false, 'account ownership identifiers are not exposed');

    const ownerList = await send('/users/associated-persons', { token: owner.accessToken });
    assert.equal(ownerList.status, 200);
    assert.deepEqual((await ownerList.json()).data.map((person) => person._id), [created._id]);
    const otherList = await send('/users/associated-persons', { token: other.accessToken });
    assert.deepEqual((await otherList.json()).data, [], 'another account cannot list this profile');
    assert.equal((await send(`/users/associated-persons/${created._id}`, { token: other.accessToken })).status, 404);
    assert.equal((await send(`/users/associated-persons/${created._id}/history`, { token: other.accessToken })).status, 404);
    assert.equal((await send(`/users/associated-persons/${created._id}`, { method: 'DELETE', token: other.accessToken })).status, 404);

    const updatedResponse = await send(`/users/associated-persons/${created._id}`, {
      method: 'PATCH', token: owner.accessToken,
      body: { version: 1, name: 'Asha Kafle Updated', birthDetails: { dateOfBirth: '2053-01-01', birthDateCalendar: 'bs' } },
    });
    assert.equal(updatedResponse.status, 200, (await updatedResponse.clone().text()).slice(0, 500));
    const updated = (await updatedResponse.json()).data;
    assert.equal(updated.version, 2);
    assert.equal(updated.birthDetails.birthDateCalendar, 'bs');
    assert.equal(updated.birthDetails.dateOfBirth, '2053-01-01');
    assert.ok(updated.birthDetails.gregorianDate);
    assert.equal(updated.birthDetails.bikramSambatDate, '2053-01-01');
    assert.equal(updated.name, 'Asha Kafle Updated');

    const staleUpdate = await send(`/users/associated-persons/${created._id}`, {
      method: 'PATCH', token: owner.accessToken, body: { version: 1, name: 'Stale edit' },
    });
    assert.equal(staleUpdate.status, 409, 'optimistic version checking prevents overwriting a newer edit');
    const history = await send(`/users/associated-persons/${created._id}/history`, { token: owner.accessToken });
    assert.equal(history.status, 200);
    const versions = (await history.json()).data;
    assert.deepEqual(versions.map((item) => item.version), [2, 1]);
    assert.equal(versions[0].snapshot.name, 'Asha Kafle Updated');
    assert.equal(versions[0].snapshot.birthDetails.dateOfBirth, '2053-01-01');
    assert.equal(versions[1].snapshot.name, 'Asha Kafle');

    const archiveResponse = await send(`/users/associated-persons/${created._id}`, { method: 'DELETE', token: owner.accessToken });
    assert.equal(archiveResponse.status, 200);
    assert.equal((await archiveResponse.json()).data.version, 3);
    assert.deepEqual((await (await send('/users/associated-persons', { token: owner.accessToken })).json()).data, [], 'archived profiles leave the active list');
    assert.equal((await send(`/users/associated-persons/${created._id}`, { token: owner.accessToken })).status, 404);
    const retainedHistory = (await (await send(`/users/associated-persons/${created._id}/history`, { token: owner.accessToken })).json()).data;
    assert.deepEqual(retainedHistory.map((item) => item.action), ['deleted', 'updated', 'created']);
    assert.equal(memoryStore.associatedPersons.find((person) => person._id === created._id).isDeleted, true);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.associatedPersons.splice(0, memoryStore.associatedPersons.length, ...previousPeople);
    memoryStore.associatedPersonRevisions.splice(0, memoryStore.associatedPersonRevisions.length, ...previousRevisions);
  }
});

test('central associated-person list and revision access is limited to Super Admin accounts', async () => {
  const previousUsers = [...memoryStore.users];
  const previousPeople = [...memoryStore.associatedPersons];
  const previousRevisions = [...memoryStore.associatedPersonRevisions];
  const ownerId = 'associated-admin-owner';
  const personId = 'ap_admin_visibility';
  memoryStore.users.push({ _id: ownerId, email: 'profile-owner@example.test', fullName: 'Profile Owner', role: 'user', isActive: true });
  memoryStore.associatedPersons.push(
    { _id: personId, owner: ownerId, name: 'Asha Kafle', relationship: 'parent', gender: 'female', version: 2, isDeleted: false, birthDetails: { dateOfBirth: '1996-04-14', birthCity: 'Kathmandu' }, updatedAt: '2026-12-01T00:00:00.000Z' },
    { _id: 'ap_admin_archived', owner: ownerId, name: 'Archived Profile', relationship: 'sibling', gender: 'male', version: 3, isDeleted: true, birthDetails: { dateOfBirth: '1990-01-01', birthCity: 'Pokhara' }, updatedAt: '2026-12-02T00:00:00.000Z' },
  );
  memoryStore.associatedPersonRevisions.push({ _id: 'rev_admin_visibility', person: personId, version: 2, action: 'updated', snapshot: { name: 'Asha Kafle', birthDetails: { dateOfBirth: '1996-04-14' } }, createdAt: '2026-12-01T00:00:00.000Z' });
  const masterToken = signAccessToken({ _id: 'associated-master-test', email: 'master@example.test', fullName: 'Master Admin', role: 'super_admin' });
  const adminToken = signAccessToken({ _id: 'associated-limited-admin-test', email: 'admin@example.test', fullName: 'Assigned Admin', role: 'admin' });
  const userToken = signAccessToken({ _id: 'associated-ordinary-user-test', email: 'user@example.test', fullName: 'Ordinary User', role: 'user' });

  try {
    const listingResponse = await send('/admin/associated-persons?page=1&pageSize=1&search=Kathmandu', { token: masterToken });
    assert.equal(listingResponse.status, 200, (await listingResponse.clone().text()).slice(0, 500));
    const listing = (await listingResponse.json()).data;
    assert.equal(listing.totalItems, 1);
    assert.equal(listing.items.length, 1);
    assert.equal(listing.items[0].owner.email, 'profile-owner@example.test');
    assert.equal(listing.items[0].birthDetails.dateOfBirth, '1996-04-14');
    assert.equal((await send('/admin/associated-persons?includeArchived=true', { token: masterToken })).status, 200);
    const historyResponse = await send(`/admin/associated-persons/${personId}/history`, { token: masterToken });
    assert.equal(historyResponse.status, 200);
    assert.equal((await historyResponse.json()).data[0].snapshot.birthDetails.dateOfBirth, '1996-04-14');
    const updateResponse = await send(`/admin/associated-persons/${personId}`, {
      method: 'PATCH', token: masterToken, body: { version: 2, name: 'Asha Kafle (Admin corrected)' },
    });
    assert.equal(updateResponse.status, 200, (await updateResponse.clone().text()).slice(0, 500));
    const updated = (await updateResponse.json()).data;
    assert.equal(updated.version, 3);
    assert.equal(updated.name, 'Asha Kafle (Admin corrected)');
    assert.equal(memoryStore.associatedPersons.find((person) => person._id === personId).updatedBy, 'associated-master-test');
    assert.equal((await send(`/admin/associated-persons/${personId}`, {
      method: 'PATCH', token: masterToken, body: { version: 2, name: 'Stale administrative edit' },
    })).status, 409, 'admin edits also reject stale versions');
    const archiveResponse = await send(`/admin/associated-persons/${personId}`, { method: 'DELETE', token: masterToken, body: { version: 3 } });
    assert.equal(archiveResponse.status, 200);
    assert.equal((await archiveResponse.json()).data.version, 4);
    const adminHistory = (await (await send(`/admin/associated-persons/${personId}/history`, { token: masterToken })).json()).data;
    assert.deepEqual(adminHistory.slice(0, 2).map((revision) => revision.action), ['deleted', 'updated']);
    assert.equal(adminHistory[0].actor.fullName, 'Master Admin');
    assert.equal(adminHistory[1].actor.email, 'master@example.test');
    assert.equal(memoryStore.associatedPersonRevisions.find((revision) => revision.version === 3).actor, 'associated-master-test');
    assert.equal((await send('/admin/associated-persons', { token: adminToken })).status, 403, 'assigned admin roles cannot view sensitive associated-person records');
    assert.equal((await send('/admin/associated-persons', { token: userToken })).status, 403, 'ordinary accounts cannot view the central record list');
    assert.equal((await send(`/admin/associated-persons/${personId}/history`, { token: adminToken })).status, 403);
    assert.equal((await send(`/admin/associated-persons/${personId}`, { method: 'DELETE', token: adminToken, body: { version: 4 } })).status, 403);
    assert.equal((await send('/admin/associated-persons?page=0', { token: masterToken })).status, 400, 'invalid pagination is rejected');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.associatedPersons.splice(0, memoryStore.associatedPersons.length, ...previousPeople);
    memoryStore.associatedPersonRevisions.splice(0, memoryStore.associatedPersonRevisions.length, ...previousRevisions);
  }
});

test('associated-person mutation audit records action and changed field names without birth-detail values', () => {
  const auditEvents = [];
  let finish;
  const middleware = createActivityAuditMiddleware({
    nodeEnv: 'production',
    isMongoConnected: () => false,
    isLocalStoreEnabled: () => true,
    persistLocalStore: () => {},
    recordLocalMutationActivity: (event) => auditEvents.push(event),
    logger: { error() {} },
  });
  const req = {
    method: 'POST', path: '/api/v1/users/associated-persons', params: {},
    user: { id: 'associated-audit-owner', role: 'user', fullName: 'Profile Owner' },
    body: { ...validProfile },
  };
  const res = { locals: {}, statusCode: 201, once(event, callback) { if (event === 'finish') finish = callback; }, json(body) { return body; } };
  middleware(req, res, () => {});
  res.json({ data: { _id: 'ap_audit_profile' } });
  finish();
  assert.equal(auditEvents.length, 1);
  assert.equal(auditEvents[0].action, 'created');
  assert.equal(auditEvents[0].resourceType, 'associated-persons');
  assert.equal(auditEvents[0].resourceId, 'ap_audit_profile');
  assert.deepEqual(auditEvents[0].changedFields.sort(), ['birthDetails', 'gender', 'name', 'relationship']);
  assert.equal(JSON.stringify(auditEvents[0]).includes('1996-04-14'), false);
  assert.equal(JSON.stringify(auditEvents[0]).includes('Kathmandu'), false);
  assert.equal(JSON.stringify(auditEvents[0]).includes('27.7172'), false);
});
