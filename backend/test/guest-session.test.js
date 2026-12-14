import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { signAccessToken } from './helpers/auth.js';
import { GuestSession, JyotishaReport } from '../src/models/index.js';
import { JYOTISHA_PDF_CONTENT_DEFAULTS } from '../src/services/jyotisha-config.service.js';
import { hashGuestCredential } from '../src/services/guest-session.service.js';
import { jyotishaReportOwnerMongoFilter, matchesJyotishaReportOwner } from '../src/utils/jyotisha-report-owner.js';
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

const send = (path, { method = 'GET', body, credential, token } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: {
    ...(body ? { 'content-type': 'application/json' } : {}),
    ...(credential ? { 'x-guest-session': credential } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const tokenFor = (user) => signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName });

const birthInput = {
  name: 'Guest Kundali',
  dateOfBirth: '1996-04-14',
  birthDateCalendar: 'ad',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
  chartLayout: 'north_indian',
  gender: 'prefer_not_to_say',
};

const isolatedPdfContent = Object.fromEntries(Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((key) => [key, false]));

test('saved Kundali model requires exactly one account or guest owner and keeps separate quota indexes', async () => {
  const base = { title: 'Ownership validation', input: {}, engine: {}, featureData: {} };
  const userId = new mongoose.Types.ObjectId();
  const guestId = new mongoose.Types.ObjectId();
  await assert.doesNotReject(() => new JyotishaReport({ ...base, user: userId }).validate());
  await assert.doesNotReject(() => new JyotishaReport({ ...base, guestSession: guestId }).validate());
  await assert.rejects(() => new JyotishaReport(base).validate(), (error) => Boolean(error.errors?.user));
  await assert.rejects(() => new JyotishaReport({ ...base, user: userId, guestSession: guestId }).validate(), (error) => Boolean(error.errors?.user));
  const indexes = JyotishaReport.schema.indexes();
  assert.ok(indexes.some(([fields, options]) => fields.user === 1 && fields.quotaSlot === 1 && options.unique));
  assert.ok(indexes.some(([fields, options]) => fields.guestSession === 1 && fields.guestQuotaSlot === 1 && options.unique));
});

test('guest Kundalis are private, persist by guest credential, expire closed, and transfer on registration', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousGuestSessions = [...memoryStore.guestSessions];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.guestSessions.splice(0, memoryStore.guestSessions.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default',
    isVisible: true,
    featureAccess: { basicKundali: 'free', basicPlanetaryPositions: 'free', d1Chart: 'free' },
    publicVisibility: { pdfDownload: true },
    pdfContent: isolatedPdfContent,
  });

  try {
    assert.equal(GuestSession.schema.path('credentialHash').options.select, false, 'credential hashes are excluded from ordinary model reads');
    assert.equal(JyotishaReport.schema.path('guestSession').options.ref, 'GuestSession');

    const issuedAResponse = await send('/guest/sessions', { method: 'POST', body: {} });
    assert.equal(issuedAResponse.status, 201);
    assert.match(issuedAResponse.headers.get('cache-control') || '', /no-store/i, 'guest bearer credentials must not enter the HTTP cache');
    const issuedA = (await issuedAResponse.json()).data;
    assert.match(issuedA.credential, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(issuedA.guestId.startsWith('gst_'), true);
    const guestA = memoryStore.guestSessions.find((item) => item.publicId === issuedA.guestId);
    assert.equal(guestA.credentialHash, hashGuestCredential(issuedA.credential));
    assert.notEqual(guestA.credentialHash, issuedA.credential, 'only a SHA-256 digest is persisted');
    assert.ok(new Date(issuedA.expiresAt).getTime() > Date.now());

    assert.equal((await send('/guest/sessions/reports')).status, 401, 'guest records require the credential');
    assert.equal((await send('/guest/sessions/activity')).status, 401, 'guest activity requires the credential');
    const savedResponse = await send('/guest/sessions/reports', { method: 'POST', body: birthInput, credential: issuedA.credential });
    assert.equal(savedResponse.status, 201, (await savedResponse.clone().text()).slice(0, 500));
    assert.match(savedResponse.headers.get('cache-control') || '', /no-store/i, 'guest report responses must not enter the HTTP cache');
    const saved = (await savedResponse.json()).data;
    assert.equal(saved.input.name, birthInput.name);
    assert.equal(saved.chartLayout, 'north_indian');
    assert.equal(saved.featureData.d1Chart.division, 'D1');
    assert.equal(Object.hasOwn(saved, 'user'), false, 'guest APIs do not expose account ownership identifiers');
    assert.equal(Object.hasOwn(saved, 'guestSession'), false, 'guest APIs do not expose internal session identifiers');
    assert.equal((await send(`/guest/sessions/reports/${saved._id}/layout`, {
      method: 'PATCH', body: { chartLayout: 'invalid' }, credential: issuedA.credential,
    })).status, 400, 'guest layout updates accept only supported display layouts');
    const layoutUpdateResponse = await send(`/guest/sessions/reports/${saved._id}/layout`, {
      method: 'PATCH', body: { chartLayout: 'south_indian' }, credential: issuedA.credential,
    });
    assert.equal(layoutUpdateResponse.status, 200);
    const layoutUpdated = (await layoutUpdateResponse.json()).data;
    assert.equal(layoutUpdated.chartLayout, 'south_indian');
    assert.equal(layoutUpdated.input.chartLayout, 'south_indian');
    assert.deepEqual(layoutUpdated.featureData.d1Chart, saved.featureData.d1Chart, 'layout updates preserve the calculated chart');
    const reopenedAfterLayout = await send(`/guest/sessions/reports/${saved._id}`, { credential: issuedA.credential });
    assert.match(reopenedAfterLayout.headers.get('cache-control') || '', /no-store/i, 'guest report details must not enter the HTTP cache');
    assert.equal((await reopenedAfterLayout.json()).data.chartLayout, 'south_indian');
    const persistedGuestReport = memoryStore.jyotishaReports.find((item) => item._id === saved._id);
    assert.equal(persistedGuestReport.chartLayout, 'south_indian');
    assert.equal(persistedGuestReport.input.chartLayout, 'south_indian');
    assert.equal(persistedGuestReport.guestSession, guestA._id);
    assert.equal(persistedGuestReport.originGuestId, issuedA.guestId);
    assert.equal(persistedGuestReport.user, undefined);

    const secondSavedResponse = await send('/guest/sessions/reports', { method: 'POST', body: { ...birthInput, name: 'Guest Kundali Two' }, credential: issuedA.credential });
    assert.equal(secondSavedResponse.status, 201);
    const secondSaved = (await secondSavedResponse.json()).data;
    const secondGuestRecord = memoryStore.jyotishaReports.find((item) => String(item._id) === String(secondSaved._id));
    secondGuestRecord.guestQuotaSlot = 0;

    const issuedB = (await (await send('/guest/sessions', { method: 'POST', body: {} })).json()).data;
    const guestBList = await send('/guest/sessions/reports', { credential: issuedB.credential });
    assert.equal(guestBList.status, 200);
    assert.match(guestBList.headers.get('cache-control') || '', /no-store/i, 'guest report lists must not enter the HTTP cache');
    assert.deepEqual((await guestBList.json()).data, [], 'another guest session cannot see saved charts');
    assert.equal((await send(`/guest/sessions/reports/${saved._id}`, { credential: issuedB.credential })).status, 404);
    assert.equal((await send(`/guest/sessions/reports/${saved._id}/layout`, {
      method: 'PATCH', body: { chartLayout: 'north_indian' }, credential: issuedB.credential,
    })).status, 404, 'another guest session cannot change the saved chart layout');
    assert.equal((await send(`/guest/sessions/reports/${saved._id}`, { credential: issuedA.credential })).status, 200);
    const guestAActivityResponse = await send('/guest/sessions/activity', { credential: issuedA.credential });
    assert.equal(guestAActivityResponse.status, 200);
    const guestAActivity = (await guestAActivityResponse.json()).data.items;
    assert.ok(guestAActivity.some((item) => item.action === 'session_created'));
    assert.ok(guestAActivity.filter((item) => item.action === 'kundali_saved').length >= 2);
    assert.ok(guestAActivity.some((item) => item.action === 'kundali_opened' && item.resourceId === saved._id));
    assert.ok(guestAActivity.some((item) => item.action === 'kundali_layout_updated' && item.resourceId === saved._id));
    assert.doesNotMatch(JSON.stringify(guestAActivity), /Guest Kundali|1996-04-14|07:30|credential|password/i);
    const guestBActivity = (await (await send('/guest/sessions/activity', { credential: issuedB.credential })).json()).data.items;
    assert.ok(guestBActivity.some((item) => item.action === 'kundali_list_viewed'));
    assert.ok(!guestBActivity.some((item) => item.resourceId === saved._id), 'guest history cannot expose another session\'s report activity');

    const invalidCredential = randomBytes(32).toString('base64url');
    const usersBeforeInvalidConversion = memoryStore.users.length;
    const invalidRegistration = await send('/auth/register', {
      method: 'POST',
      body: { fullName: 'Invalid Conversion', email: 'invalid-guest-convert@example.test', password: 'GuestPass123', guestSessionCredential: invalidCredential },
    });
    assert.equal(invalidRegistration.status, 401);
    assert.equal(memoryStore.users.length, usersBeforeInvalidConversion, 'invalid guest proof creates no account');

    const registration = await send('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Guest Converted User',
        email: 'guest-converted@example.test',
        username: 'guest-converted',
        password: 'GuestPass123',
        preferredLanguage: 'en',
        guestSessionCredential: issuedA.credential,
      },
    });
    assert.equal(registration.status, 201, (await registration.clone().text()).slice(0, 500));
    const registered = (await registration.json()).data;
    assert.equal(registered.guestConversion.converted, true);
    assert.equal(registered.guestConversion.guestId, issuedA.guestId);
    assert.equal(registered.guestConversion.transferredRecords, 2);
    const accountId = String(registered.user._id);
    const recoveredRegistration = await send('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Guest Converted User',
        email: 'guest-converted@example.test',
        username: 'guest-converted',
        password: 'GuestPass123',
        preferredLanguage: 'en',
        guestSessionCredential: issuedA.credential,
      },
    });
    assert.equal(recoveredRegistration.status, 200, 'a lost successful response can be recovered with the same guest proof and account password');
    const recovered = (await recoveredRegistration.json()).data;
    assert.equal(String(recovered.user._id), accountId);
    assert.equal(recovered.guestConversion.replayed, true);
    assert.equal(recovered.guestConversion.transferredRecords, 0, 'a retry does not transfer reports a second time');
    const wrongPasswordRetry = await send('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Guest Converted User',
        email: 'guest-converted@example.test',
        username: 'guest-converted',
        password: 'WrongPass123',
        preferredLanguage: 'en',
        guestSessionCredential: issuedA.credential,
      },
    });
    assert.equal(wrongPasswordRetry.status, 409, 'a guest proof cannot recover a converted account without its account password');
    assert.equal(memoryStore.users.filter((user) => user.email === 'guest-converted@example.test').length, 1);
    assert.equal(memoryStore.jyotishaReports.filter((report) => report.originGuestId === issuedA.guestId).length, 2);

    const accountReportsResponse = await send('/users/jyotisha-reports', { token: recovered.accessToken });
    assert.equal(accountReportsResponse.status, 200);
    assert.match(accountReportsResponse.headers.get('cache-control') || '', /no-store/i, 'account report lists must not enter the HTTP cache');
    const accountReports = (await accountReportsResponse.json()).data;
    assert.equal(accountReports.length, 2);
    const openedTransferredReport = await send(`/users/jyotisha-reports/${accountReports[0]._id}`, { token: recovered.accessToken });
    assert.equal(openedTransferredReport.status, 200);
    assert.match(openedTransferredReport.headers.get('cache-control') || '', /no-store/i, 'account report details must not enter the HTTP cache');
    assert.deepEqual(new Set(accountReports.map((report) => String(report._id))), new Set([String(saved._id), String(secondSaved._id)]), 'both original report IDs remain stable through conversion');
    assert.ok(accountReports.every((report) => !Object.hasOwn(report, 'quotaSlot')), 'internal quota slots are not exposed by the account API');
    assert.equal(accountReports.find((report) => String(report._id) === String(saved._id)).input.name, birthInput.name);
    assert.equal(accountReports.find((report) => String(report._id) === String(saved._id)).chartLayout, 'south_indian');
    assert.equal(accountReports.find((report) => String(report._id) === String(saved._id)).input.chartLayout, 'south_indian');

    const transferred = memoryStore.jyotishaReports.find((item) => String(item._id) === String(saved._id));
    const transferredSecond = memoryStore.jyotishaReports.find((item) => String(item._id) === String(secondSaved._id));
    assert.equal(transferred.user, accountId);
    assert.equal(transferred.chartLayout, 'south_indian');
    assert.equal(transferred.input.chartLayout, 'south_indian');
    assert.ok([0, 1].includes(transferred.quotaSlot));
    assert.equal(transferred.originGuestId, issuedA.guestId);
    assert.equal(Object.hasOwn(transferred, 'guestSession'), false);
    assert.equal(Object.hasOwn(transferred, 'guestQuotaSlot'), false);
    assert.equal(transferredSecond.user, accountId);
    assert.notEqual(transferredSecond.quotaSlot, transferred.quotaSlot);
    assert.deepEqual([transferred.quotaSlot, transferredSecond.quotaSlot].sort((a, b) => a - b), [0, 1], 'duplicate legacy guest slots are reconciled without collisions');
    assert.equal(Object.hasOwn(transferredSecond, 'guestSession'), false);
    assert.equal(Object.hasOwn(transferredSecond, 'guestQuotaSlot'), false);
    assert.equal(guestA.status, 'converted');
    assert.equal(guestA.convertedTo, accountId);
    assert.ok(memoryStore.activityLogs.some((event) => event.actorRole === 'guest' && event.actorId === issuedA.guestId && event.action === 'guest_records_transferred'));
    assert.equal((await send('/guest/sessions/reports', { credential: issuedA.credential })).status, 401, 'converted credentials no longer authorize guest access');

    const secondAccount = await send('/auth/register', {
      method: 'POST',
      body: { fullName: 'Other Account', email: 'other-account@example.test', password: 'GuestPass123' },
    });
    assert.equal(secondAccount.status, 201);
    const other = (await secondAccount.json()).data;
    const otherReports = await send('/users/jyotisha-reports', { token: other.accessToken });
    assert.deepEqual((await otherReports.json()).data, [], 'the transferred chart stays private to its converted owner');
    assert.equal((await send(`/users/jyotisha-reports/${saved._id}`, { token: other.accessToken })).status, 404);

    const issuedExpired = (await (await send('/guest/sessions', { method: 'POST', body: {} })).json()).data;
    const expiredSave = await send('/guest/sessions/reports', { method: 'POST', body: birthInput, credential: issuedExpired.credential });
    assert.equal(expiredSave.status, 201);
    const expiredReport = (await expiredSave.json()).data;
    const expiredSession = memoryStore.guestSessions.find((item) => item.publicId === issuedExpired.guestId);
    expiredSession.expiresAt = new Date(Date.now() - 1000).toISOString();
    const expiredRead = await send('/guest/sessions/reports', { credential: issuedExpired.credential });
    assert.equal(expiredRead.status, 410);
    const usersBeforeExpiredConversion = memoryStore.users.length;
    const expiredRegistration = await send('/auth/register', {
      method: 'POST',
      body: { fullName: 'Expired Guest', email: 'expired-guest@example.test', password: 'GuestPass123', guestSessionCredential: issuedExpired.credential },
    });
    assert.equal(expiredRegistration.status, 201, 'a valid original proof can still transfer stored records after anonymous access expires');
    assert.equal(memoryStore.users.length, usersBeforeExpiredConversion + 1);
    const expiredConversion = (await expiredRegistration.json()).data;
    assert.equal(expiredConversion.guestConversion.transferredRecords, 1);
    const convertedExpiredReport = memoryStore.jyotishaReports.find((item) => String(item._id) === String(expiredReport._id));
    assert.equal(convertedExpiredReport.user, String(expiredConversion.user._id));
    assert.equal(Object.hasOwn(convertedExpiredReport, 'guestSession'), false);
    assert.equal(expiredSession.status, 'converted');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.guestSessions.splice(0, memoryStore.guestSessions.length, ...previousGuestSessions);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
  }
});

test('legacy dual-owner Kundalis are hidden and immutable while exclusive-owner reports remain available', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousGuestSessions = [...memoryStore.guestSessions];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousAssignments = [...memoryStore.jyotishaReportAssignments];
  const previousActivityLogs = memoryStore.activityLogs;
  const owner = { _id: 'dual-owner-account', email: 'dual-owner@example.test', role: 'user', fullName: 'Dual Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.guestSessions.splice(0, memoryStore.guestSessions.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default',
    isVisible: true,
    featureAccess: { basicKundali: 'free', basicPlanetaryPositions: 'free', d1Chart: 'free' },
    publicVisibility: { pdfDownload: true },
    pdfContent: isolatedPdfContent,
  });
  memoryStore.jyotishaReportAssignments.splice(0, memoryStore.jyotishaReportAssignments.length);
  memoryStore.activityLogs = [];

  try {
    const issuedResponse = await send('/guest/sessions', { method: 'POST', body: {} });
    assert.equal(issuedResponse.status, 201);
    const issued = (await issuedResponse.json()).data;
    const guestSession = memoryStore.guestSessions.find((item) => item.publicId === issued.guestId);
    assert.ok(guestSession);

    const createdAt = '2026-12-14T00:00:00.000Z';
    const validAccountReport = {
      _id: 'jy_exclusive_account', user: owner._id, title: 'Account-only chart',
      input: { chartLayout: 'north_indian' }, chartLayout: 'north_indian', engine: {}, featureData: {}, createdAt,
    };
    const validGuestReport = {
      _id: 'jy_exclusive_guest', guestSession: String(guestSession._id), title: 'Guest-only chart',
      input: { chartLayout: 'north_indian' }, chartLayout: 'north_indian', engine: {}, featureData: {}, createdAt,
    };
    const dualOwnerReport = {
      _id: 'jy_legacy_dual_owner', user: owner._id, guestSession: String(guestSession._id),
      title: 'Legacy dual-owner chart', input: { name: 'Private birth data', chartLayout: 'north_indian' },
      chartLayout: 'north_indian', engine: {}, featureData: {}, createdAt, updatedAt: createdAt,
    };
    memoryStore.jyotishaReports.push(validAccountReport, validGuestReport, dualOwnerReport);
    const dualOwnerSnapshot = structuredClone(dualOwnerReport);
    const accountToken = tokenFor(owner);

    assert.equal(matchesJyotishaReportOwner(validAccountReport, 'user', owner._id), true);
    assert.equal(matchesJyotishaReportOwner(validGuestReport, 'guest', guestSession._id), true);
    assert.equal(matchesJyotishaReportOwner(dualOwnerReport, 'user', owner._id), false);
    assert.equal(matchesJyotishaReportOwner(dualOwnerReport, 'guest', guestSession._id), false);
    assert.deepEqual(jyotishaReportOwnerMongoFilter('user', owner._id), { user: owner._id, guestSession: null });
    assert.deepEqual(jyotishaReportOwnerMongoFilter('guest', guestSession._id), { guestSession: guestSession._id, user: null });

    const accountListResponse = await send('/users/jyotisha-reports', { token: accountToken });
    assert.equal(accountListResponse.status, 200);
    assert.deepEqual((await accountListResponse.json()).data.map((item) => item._id), [validAccountReport._id]);
    assert.equal((await send(`/users/jyotisha-reports/${validAccountReport._id}`, { token: accountToken })).status, 200);
    assert.equal((await send(`/users/jyotisha-reports/${dualOwnerReport._id}`, { token: accountToken })).status, 404);
    assert.equal((await send(`/users/jyotisha-reports/${dualOwnerReport._id}/layout`, {
      token: accountToken, method: 'PATCH', body: { chartLayout: 'south_indian' },
    })).status, 404);
    assert.equal((await send(`/users/jyotisha-reports/${dualOwnerReport._id}`, { token: accountToken, method: 'DELETE' })).status, 404);

    const guestListResponse = await send('/guest/sessions/reports', { credential: issued.credential });
    assert.equal(guestListResponse.status, 200);
    assert.deepEqual((await guestListResponse.json()).data.map((item) => item._id), [validGuestReport._id]);
    assert.equal((await send(`/guest/sessions/reports/${validGuestReport._id}`, { credential: issued.credential })).status, 200);
    assert.equal((await send(`/guest/sessions/reports/${dualOwnerReport._id}`, { credential: issued.credential })).status, 404);
    assert.equal((await send(`/guest/sessions/reports/${dualOwnerReport._id}/layout`, {
      credential: issued.credential, method: 'PATCH', body: { chartLayout: 'south_indian' },
    })).status, 404);
    assert.equal((await send(`/guest/sessions/reports/${dualOwnerReport._id}`, { credential: issued.credential, method: 'DELETE' })).status, 404);
    assert.deepEqual(dualOwnerReport, dualOwnerSnapshot, 'denied reads and mutations leave malformed data untouched');

    const registration = await send('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Converted Owner', email: 'dual-owner-conversion@example.test', username: 'dualconvert',
        password: 'GuestPass123', preferredLanguage: 'en', guestSessionCredential: issued.credential,
      },
    });
    assert.equal(registration.status, 201, (await registration.clone().text()).slice(0, 500));
    const converted = (await registration.json()).data;
    assert.equal(converted.guestConversion.transferredRecords, 1, 'conversion transfers the valid guest-owned report only');
    assert.deepEqual(dualOwnerReport, dualOwnerSnapshot, 'guest conversion does not rewrite the dual-owner record');
    const convertedReports = await send('/users/jyotisha-reports', { token: converted.accessToken });
    assert.deepEqual((await convertedReports.json()).data.map((item) => item._id), [validGuestReport._id]);
    const originalOwnerReports = await send('/users/jyotisha-reports', { token: accountToken });
    assert.deepEqual((await originalOwnerReports.json()).data.map((item) => item._id), [validAccountReport._id]);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.guestSessions.splice(0, memoryStore.guestSessions.length, ...previousGuestSessions);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.jyotishaReportAssignments.splice(0, memoryStore.jyotishaReportAssignments.length, ...previousAssignments);
    memoryStore.activityLogs = previousActivityLogs;
  }
});
