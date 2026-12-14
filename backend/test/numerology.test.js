import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import app from '../src/app.js';
import calendarRoutes from '../src/routes/calendar.routes.js';
import { createActivityAuditMiddleware } from '../src/middleware/activity-audit.middleware.js';
import { recordMongoMutationActivity } from '../src/services/activity-log.service.js';
import {
  calculateVedicNumerology,
  createAdvancedNumerologyReport,
  getDefaultNumerologyConfig,
  normalizeLatinName,
  reduceToSingleDigit,
} from '../src/services/numerology.service.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

let server;
let baseUrl;
let apiRoot;

before(async () => {
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${port}/api/v1/calendar/numerology`;
  apiRoot = `http://127.0.0.1:${port}/api/v1`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('numerology uses stated Gregorian digit sums and the displayed Latin-letter table', () => {
  const report = calculateVedicNumerology({
    fullName: 'Rāma Śarmā',
    dateOfBirth: '1996-04-14',
    comparisonDateOfBirth: '1987-04-23',
  });

  assert.equal(report.mulank.number, 5);
  assert.equal(report.mulank.calculation, '14 → 5');
  assert.equal(report.bhagyank.number, 7);
  assert.equal(report.bhagyank.calculation, '1996-04-14 → 34 → 7');
  assert.equal(normalizeLatinName('Rāma Śarmā'), 'RAMASARMA');
  assert.equal(report.namank.compoundNumber, 19);
  assert.equal(report.namank.number, 1);
  assert.equal(report.compatibility.score, 100);
  assert.equal(report.compatibility.components.mulank.matches, true);
  assert.equal(report.compatibility.components.bhagyank.matches, true);
  assert.equal(report.grahaAnka['4'], 'Rahu (North Lunar Node)');
  assert.match(report.conventions.interpretation, /not verified facts/);
  assert.equal(report.featureAccess.advancedReportIncluded, false);
  assert.equal(reduceToSingleDigit(0), 0);
  const repeatedReduction = calculateVedicNumerology({ fullName: '', dateOfBirth: '2000-01-29' });
  assert.equal(repeatedReduction.mulank.calculation, '29 → 11 → 2');
  assert.equal(repeatedReduction.bhagyank.calculation, '2000-01-29 → 14 → 5');
});

test('numerology rejects impossible, year-zero, and future birth dates at the service boundary', () => {
  for (const dateOfBirth of ['2025-02-29', '2025-13-01', '2026-02-31', '0000-01-01', '2099-12-31']) {
    assert.throws(
      () => calculateVedicNumerology({ fullName: '', dateOfBirth }),
      /real Gregorian date of birth on or before today/,
      `Expected ${dateOfBirth} to be rejected`,
    );
  }
  assert.doesNotThrow(() => calculateVedicNumerology({ fullName: '', dateOfBirth: '2000-02-29' }));
  assert.throws(
    () => calculateVedicNumerology({ fullName: '', dateOfBirth: '2000-02-29', comparisonDateOfBirth: '1900-02-29' }),
    /real Gregorian comparison date of birth on or before today/,
  );
  assert.throws(
    () => calculateVedicNumerology({ fullName: '', dateOfBirth: '2000-02-29', comparisonDateOfBirth: '2099-01-01' }),
    /real Gregorian comparison date of birth on or before today/,
  );
});

test('Pythagorean-style method applies its map, date reduction, components, and explicit master-number rule', () => {
  const methodId = 'pythagorean_v1';
  const pythagorean = calculateVedicNumerology({ fullName: 'Rāma Śarmā', dateOfBirth: '1996-04-14', methodId });
  assert.equal(pythagorean.methodId, methodId);
  assert.match(pythagorean.methodLabel, /Pythagorean-style/);
  assert.equal(pythagorean.mulank.number, 5);
  assert.equal(pythagorean.bhagyank.number, 7);
  assert.equal(pythagorean.namank.compoundNumber, 31);
  assert.equal(pythagorean.namank.number, 4);
  assert.equal(pythagorean.namank.soulUrge.number, 4);
  assert.equal(pythagorean.namank.personality.number, 9);
  assert.equal(pythagorean.namank.vowelRule.includes('Y is treated as a consonant'), true);

  const masterMulank = calculateVedicNumerology({ fullName: '', dateOfBirth: '2000-01-29', methodId });
  assert.equal(masterMulank.mulank.number, 11);
  assert.equal(masterMulank.mulank.isMasterNumber, true);
  assert.equal(masterMulank.mulank.calculation, '29 → 11');
  assert.equal(masterMulank.mulank.graha, null);
  const masterLifePaths = [
    ['2000-01-08', 11],
    ['1990-01-02', 22],
    ['1999-12-20', 33],
  ];
  for (const [dateOfBirth, expected] of masterLifePaths) {
    const result = calculateVedicNumerology({ fullName: '', dateOfBirth, methodId });
    assert.equal(result.bhagyank.number, expected);
    assert.equal(result.bhagyank.isMasterNumber, true);
  }

  const masterName = calculateVedicNumerology({ fullName: 'KI', dateOfBirth: '2000-01-01', methodId });
  assert.equal(masterName.namank.number, 11);
  assert.equal(masterName.namank.isMasterNumber, true);
  assert.equal(masterName.namank.soulUrge.number, 9);
  assert.equal(masterName.namank.personality.number, 2);
  assert.equal(createAdvancedNumerologyReport(masterName).detailedNumberAnalysis.length, 5);
});

test('fixed Chaldean-style calculation remains legacy-compatible and mixed-script names are rejected', () => {
  const legacy = calculateVedicNumerology({ fullName: 'Rama', dateOfBirth: '2000-01-29' });
  assert.equal(legacy.methodId, 'fixed_chaldean_v1');
  assert.equal(legacy.mulank.number, 2);
  assert.equal(legacy.mulank.calculation, '29 → 11 → 2');
  assert.equal(legacy.namank.number, 8);
  assert.throws(() => normalizeLatinName('Rāma शर्मा'), /consistent Latin-script/);
  assert.throws(() => normalizeLatinName('12345'), /at least one Latin letter/);
});

test('Namank is omitted rather than fabricated when no Latin name is supplied', () => {
  const report = calculateVedicNumerology({ fullName: '', dateOfBirth: '2000-01-01' });
  assert.equal(report.namank, null);
  assert.equal(report.mulank.number, 1);
  assert.equal(report.bhagyank.number, 4);
  const advanced = createAdvancedNumerologyReport(report);
  assert.equal(advanced.nameAnalysis, null);
  assert.equal(advanced.nameCorrectionSuggestions.available, false);
  assert.match(advanced.nameCorrectionSuggestions.reason, /Latin-script name/);
});

test('advanced name spelling experiments are deterministic and explicitly heuristic', () => {
  const basic = calculateVedicNumerology({ fullName: 'Rama', dateOfBirth: '2000-01-01' });
  const advanced = createAdvancedNumerologyReport(basic);
  assert.equal(advanced.nameAnalysis.number, 8);
  assert.equal(advanced.nameCorrectionSuggestions.targetNumber, 4);
  assert.ok(advanced.nameCorrectionSuggestions.candidates.length > 0);
  assert.ok(advanced.nameCorrectionSuggestions.candidates.length <= 5);
  assert.ok(advanced.nameCorrectionSuggestions.candidates.every((item) => item.number === 4));
  assert.match(advanced.nameCorrectionSuggestions.caution, /not screened for pronunciation/);
  assert.match(advanced.careerAndFinancialReflection.disclaimer, /not.*financial advice/);
});

test('admin-configured alternative letter maps change Namank and are labeled non-canonical', () => {
  const defaultConfig = getDefaultNumerologyConfig();
  const customConfig = {
    ...defaultConfig,
    conventionId: 'admin_custom_v1',
    conventionLabel: 'Test alternative map',
    letterValues: Object.fromEntries('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => [letter, letter === 'A' ? 2 : defaultConfig.letterValues[letter]])),
    numberContent: {
      ...defaultConfig.numberContent,
      1: { ...defaultConfig.numberContent['1'], qualities: 'Admin-edited reflection text.' },
      4: { ...defaultConfig.numberContent['4'], qualities: 'Admin-edited Soul Urge reflection.' },
      6: { ...defaultConfig.numberContent['6'], qualities: 'Admin-edited Personality reflection.' },
    },
  };
  const fixed = calculateVedicNumerology({ fullName: 'A', dateOfBirth: '2000-01-01' });
  const custom = calculateVedicNumerology({ fullName: 'A', dateOfBirth: '2000-01-01' }, customConfig);
  assert.equal(fixed.namank.number, 1);
  assert.equal(custom.namank.number, 2);
  assert.equal(custom.namank.letterBreakdown[0].value, 2);
  assert.equal(custom.conventions.letterValues.A, 2);
  assert.match(custom.conventions.title, /admin-configured alternative.*non-canonical/i);
  assert.match(custom.conventions.namank, /non-canonical/i);
  assert.equal(custom.mulank.qualities, 'Admin-edited reflection text.');

  const configuredComponents = calculateVedicNumerology({ fullName: 'Rama', dateOfBirth: '2000-01-01' }, customConfig);
  assert.equal(configuredComponents.namank.soulUrge.number, 4);
  assert.equal(configuredComponents.namank.soulUrge.qualities, 'Admin-edited Soul Urge reflection.');
  assert.equal(configuredComponents.namank.personality.number, 6);
  assert.equal(configuredComponents.namank.personality.qualities, 'Admin-edited Personality reflection.');
  const advancedComponents = createAdvancedNumerologyReport(configuredComponents).detailedNumberAnalysis;
  assert.equal(advancedComponents.find((item) => item.label.startsWith('Soul Urge')).interpretation, 'Admin-edited Soul Urge reflection.');
  assert.equal(advancedComponents.find((item) => item.label.startsWith('Personality')).interpretation, 'Admin-edited Personality reflection.');
});

test('Master Admin settings are validated; display price and visibility never grant premium access', async () => {
  const previousConfigs = [...memoryStore.numerologyConfigs];
  const tokenFor = (id, role = 'user') => signAccessToken({ _id: id, email: `${id}@example.test`, role, fullName: 'Numerology Test User' });
  const superAdmin = tokenFor('numerology-master-admin', 'super_admin');
  const admin = tokenFor('numerology-ordinary-admin', 'admin');
  const freeUser = tokenFor('numerology-priced-free-user');
  const customMap = Object.fromEntries('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => [letter, letter === 'A' ? 2 : 1]));
  const patch = { isVisible: false, advancedVisible: false, displayPrice: 999, currency: 'AED', conventionId: 'admin_custom_v1', conventionLabel: 'Admin test alternative', letterValues: customMap };
  const send = (path, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  try {
    assert.equal((await send('/admin/numerology-settings', { method: 'PATCH', body: patch })).status, 401);
    assert.equal((await send('/admin/numerology-settings', { token: admin, method: 'PATCH', body: patch })).status, 403);
    const invalid = await send('/admin/numerology-settings', { token: superAdmin, method: 'PATCH', body: { ...patch, letterValues: { A: 99 } } });
    assert.equal(invalid.status, 400);
    const saved = await send('/admin/numerology-settings', { token: superAdmin, method: 'PATCH', body: patch });
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).data.displayPrice, 999);

    const publicSettings = await send('/calendar/numerology/settings');
    const publicData = (await publicSettings.json()).data;
    assert.equal(publicData.isVisible, false);
    assert.equal(publicData.advancedVisible, false);
    assert.equal(publicData.displayPrice, 999);
    assert.equal(publicData.checkoutEnabled, false);

    const hiddenSavedList = await send('/users/numerology-reports', { token: freeUser });
    assert.equal(hiddenSavedList.status, 404);
    const hiddenSavedCreate = await send('/users/numerology-reports', { token: freeUser, method: 'POST', body: { reportType: 'basic', fullName: 'A', dateOfBirth: '2000-01-01' } });
    assert.equal(hiddenSavedCreate.status, 404);

    const hiddenBasic = await send('/calendar/numerology/calculate', { method: 'POST', body: { fullName: 'A', dateOfBirth: '2000-01-01' } });
    assert.equal(hiddenBasic.status, 404);
    const hiddenAdvanced = await send('/calendar/numerology/advanced', { token: freeUser, method: 'POST', body: { fullName: 'A', dateOfBirth: '2000-01-01' } });
    assert.equal(hiddenAdvanced.status, 404);

    const enabled = await send('/admin/numerology-settings', { token: superAdmin, method: 'PATCH', body: { ...patch, isVisible: true, advancedVisible: true } });
    assert.equal(enabled.status, 200);
    const customBasic = await send('/calendar/numerology/calculate', { method: 'POST', body: { fullName: 'A', dateOfBirth: '2000-01-01' } });
    const customResult = (await customBasic.json()).data;
    assert.equal(customResult.namank.number, 2);
    assert.match(customResult.conventions.title, /admin-configured alternative.*non-canonical/i);

    const membershipCount = memoryStore.memberships.length;
    const paymentCount = memoryStore.paymentRecords.length;
    const stillDenied = await send('/calendar/numerology/advanced', { token: freeUser, method: 'POST', body: { fullName: 'A', dateOfBirth: '2000-01-01' } });
    assert.equal(stillDenied.status, 403);
    assert.equal(memoryStore.memberships.length, membershipCount);
    assert.equal(memoryStore.paymentRecords.length, paymentCount);
  } finally {
    memoryStore.numerologyConfigs = previousConfigs;
  }
});

test('Numerology report persistence is authenticated, owner-scoped, and server-generated', async () => {
  const tokenFor = (id) => signAccessToken({ _id: id, email: `${id}@example.test`, role: 'user', fullName: 'Numerology Test User' });
  const ownerToken = tokenFor('numerology-report-owner');
  const otherToken = tokenFor('numerology-report-other');
  const input = { fullName: 'Rama', dateOfBirth: '1996-04-14', comparisonDateOfBirth: '1987-04-23', methodId: 'pythagorean_v1' };
  const send = (path, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  assert.equal((await send('/users/numerology-reports', { method: 'POST', body: input })).status, 401);
  const createdResponse = await send('/users/numerology-reports', {
    token: ownerToken, method: 'POST',
    body: { ...input, reportType: 'basic', user: 'numerology-report-other', owner: 'numerology-report-other', _id: 'forged-id', report: { fake: true } },
  });
  assert.equal(createdResponse.status, 201);
  assert.equal(createdResponse.headers.get('cache-control'), 'private, no-store, max-age=0');
  const created = (await createdResponse.json()).data;
  assert.equal(created.user, 'numerology-report-owner');
  assert.notEqual(created._id, 'forged-id');
  assert.equal(created.input.methodId, 'pythagorean_v1');
  assert.equal(created.basic.methodId, 'pythagorean_v1');
  assert.equal(created.basic.mulank.number, 5);
  assert.equal(created.report, undefined);

  const ownerList = await send('/users/numerology-reports', { token: ownerToken });
  assert.equal(ownerList.headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.deepEqual((await ownerList.json()).data.map((item) => item._id), [created._id]);
  const otherList = await send('/users/numerology-reports', { token: otherToken });
  assert.deepEqual((await otherList.json()).data, []);
  assert.equal((await send(`/users/numerology-reports/${created._id}`, { token: otherToken })).status, 404);
  const ownerRead = await send(`/users/numerology-reports/${created._id}`, { token: ownerToken });
  assert.equal(ownerRead.status, 200);
  assert.equal(ownerRead.headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.equal((await send(`/users/numerology-reports/${created._id}`, { token: otherToken, method: 'DELETE' })).status, 404);
  assert.equal((await send(`/users/numerology-reports/${created._id}`, { token: ownerToken, method: 'DELETE' })).status, 200);
  assert.deepEqual((await (await send('/users/numerology-reports', { token: ownerToken })).json()).data, []);
});

test('numerology API keeps basic calculations free and gates advanced reports by verified premium entitlement', async () => {
  const previousReports = [...memoryStore.numerologyReports];
  const plan = { slug: 'numerology-test-plan', planType: 'sangha', accessTags: ['premium'] };
  const validMembership = {
    _id: 'numerology-valid-membership', user: 'numerology-paid-user', planSlug: plan.slug,
    status: 'active', paymentStatus: 'paid', startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  };
  const expiredMembership = {
    _id: 'numerology-expired-membership', user: 'numerology-expired-user', planSlug: plan.slug,
    status: 'active', paymentStatus: 'paid', startedAt: new Date(Date.now() - 172_800_000).toISOString(),
    expiresAt: new Date(Date.now() - 86_400_000).toISOString(),
  };
  memoryStore.membershipPlans.push(plan);
  memoryStore.memberships.push(validMembership, expiredMembership);

  const tokenFor = (id, role = 'user') => signAccessToken({
    _id: id, email: `${id}@example.test`, role, fullName: 'Numerology Test User',
  });
  const request = (path, { token, method = 'GET', body } = {}) => fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const input = { fullName: 'Rama', dateOfBirth: '1996-04-14', comparisonDateOfBirth: '1987-04-23' };

  try {
    const access = await request('/access');
    assert.equal(access.status, 200);
    assert.equal(access.headers.get('cache-control'), 'private, no-store, max-age=0');
    const accessData = (await access.json()).data;
    assert.equal(accessData.basic.available, true);
    assert.equal(accessData.advanced.available, false);
    assert.equal(accessData.advanced.paymentProvider.status, 'not_configured');

    const basic = await request('/calculate', { method: 'POST', body: input });
    assert.equal(basic.status, 200);
    assert.equal(basic.headers.get('cache-control'), 'private, no-store, max-age=0');
    const basicData = (await basic.json()).data;
    assert.equal(basicData.mulank.number, 5);
    assert.equal(basicData.compatibility.score, 100);
    assert.equal(basicData.featureAccess.advancedReportIncluded, false);
    assert.equal(basicData.advanced, undefined);

    const pythagorean = await request('/calculate', {
      method: 'POST', body: { ...input, methodId: 'pythagorean_v1' },
    });
    assert.equal(pythagorean.status, 200);
    assert.equal((await pythagorean.json()).data.methodId, 'pythagorean_v1');
    const unsupportedMethod = await request('/calculate', {
      method: 'POST', body: { ...input, methodId: 'unknown_method' },
    });
    assert.equal(unsupportedMethod.status, 400);

    const invalidName = await request('/calculate', {
      method: 'POST', body: { fullName: 'राम', dateOfBirth: '1996-04-14' },
    });
    assert.equal(invalidName.status, 400);
    const mixedScriptName = await request('/calculate', {
      method: 'POST', body: { fullName: 'Rama शर्मा', dateOfBirth: '1996-04-14' },
    });
    assert.equal(mixedScriptName.status, 400);

    const anonymousAdvanced = await request('/advanced', { method: 'POST', body: input });
    assert.equal(anonymousAdvanced.status, 401);

    const freeToken = tokenFor('numerology-free-user');
    const freeAdvanced = await request('/advanced', { method: 'POST', token: freeToken, body: input });
    assert.equal(freeAdvanced.status, 403);
    const freeAdvancedSave = await fetch(`${apiRoot}/users/numerology-reports`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${freeToken}` },
      body: JSON.stringify({ ...input, reportType: 'advanced' }),
    });
    assert.equal(freeAdvancedSave.status, 403);

    const expiredToken = tokenFor('numerology-expired-user');
    const expiredAccess = await request('/access', { token: expiredToken });
    assert.equal((await expiredAccess.json()).data.advanced.available, false);
    const expiredAdvanced = await request('/advanced', { method: 'POST', token: expiredToken, body: input });
    assert.equal(expiredAdvanced.status, 403);
    const expiredAdvancedSave = await fetch(`${apiRoot}/users/numerology-reports`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${expiredToken}` },
      body: JSON.stringify({ ...input, reportType: 'advanced' }),
    });
    assert.equal(expiredAdvancedSave.status, 403);

    const paidToken = tokenFor('numerology-paid-user');
    const paidAccess = await request('/access', { token: paidToken });
    assert.equal(paidAccess.headers.get('cache-control'), 'private, no-store, max-age=0');
    assert.equal((await paidAccess.json()).data.advanced.available, true);
    const paidAdvanced = await request('/advanced', { method: 'POST', token: paidToken, body: input });
    assert.equal(paidAdvanced.status, 200);
    assert.equal(paidAdvanced.headers.get('cache-control'), 'private, no-store, max-age=0');
    const paidData = (await paidAdvanced.json()).data;
    assert.equal(paidData.advanced.nameAnalysis.number, paidData.basic.namank.number);
    assert.ok(paidData.advanced.detailedNumberAnalysis.length >= 2);
    assert.ok(paidData.advanced.careerAndFinancialReflection);

    const paidReportRequest = (path, method = 'GET', body) => fetch(`${apiRoot}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        authorization: `Bearer ${paidToken}`,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const savedPaidBasic = await paidReportRequest('/users/numerology-reports', 'POST', { ...input, reportType: 'basic' });
    assert.equal(savedPaidBasic.status, 201);
    const savedPaidBasicData = (await savedPaidBasic.json()).data;
    const savedPaidAdvanced = await paidReportRequest('/users/numerology-reports', 'POST', { ...input, reportType: 'advanced' });
    assert.equal(savedPaidAdvanced.status, 201);
    const savedPaidData = (await savedPaidAdvanced.json()).data;
    assert.equal(savedPaidData.user, 'numerology-paid-user');
    assert.ok(savedPaidData.advanced?.detailedNumberAnalysis?.length);

    const activeReports = (await (await paidReportRequest('/users/numerology-reports')).json()).data;
    assert.ok(activeReports.some((item) => item._id === savedPaidData._id));
    assert.equal((await paidReportRequest(`/users/numerology-reports/${savedPaidData._id}`)).status, 200);
    validMembership.expiresAt = new Date(Date.now() - 86_400_000).toISOString();
    const reportsAfterExpiry = (await (await paidReportRequest('/users/numerology-reports')).json()).data;
    assert.ok(reportsAfterExpiry.some((item) => item._id === savedPaidBasicData._id), 'basic saved reports remain available after premium expiry');
    assert.equal(reportsAfterExpiry.some((item) => item._id === savedPaidData._id), false, 'advanced saved reports are hidden after premium expiry');
    assert.equal((await paidReportRequest(`/users/numerology-reports/${savedPaidData._id}`)).status, 404, 'direct retrieval of an expired advanced report is denied');
    assert.equal((await paidReportRequest(`/users/numerology-reports/${savedPaidBasicData._id}`)).status, 200, 'basic saved reports remain retrievable after premium expiry');
  } finally {
    memoryStore.memberships = memoryStore.memberships.filter((item) => item !== validMembership && item !== expiredMembership);
    memoryStore.membershipPlans = memoryStore.membershipPlans.filter((item) => item !== plan);
    memoryStore.numerologyReports = previousReports;
  }
});

test('real numerology routes audit authenticated calculations without birth data, bodies, or results', async () => {
  const events = [];
  const auditUser = { _id: 'numerology-audit-user', email: 'audit@example.test', role: 'user', fullName: 'Audit Numerology User', isActive: true };
  memoryStore.users.push(auditUser);
  const auditApp = express();
  auditApp.use(express.json());
  auditApp.use(createActivityAuditMiddleware({
    nodeEnv: 'production',
    isMongoConnected: () => true,
    isLocalStoreEnabled: () => false,
    persistLocalStore: () => {},
    recordMongoMutationActivity: (event) => recordMongoMutationActivity(event, { create: async (saved) => { events.push(saved); } }),
    logger: { error: () => {} },
  }));
  auditApp.use('/api/v1/calendar', calendarRoutes);
  const auditServer = await new Promise((resolve, reject) => {
    const instance = auditApp.listen(0, '127.0.0.1', () => resolve(instance));
    instance.once('error', reject);
  });
  const token = signAccessToken({ _id: 'numerology-audit-user', email: 'audit@example.test', role: 'user', fullName: 'Audit Numerology User' });
  const input = { fullName: 'Rama', dateOfBirth: '1996-04-14', comparisonDateOfBirth: '1987-04-23' };
  const request = (path, { authorization, body = input } = {}) => fetch(`http://127.0.0.1:${auditServer.address().port}/api/v1/calendar${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) },
    body: JSON.stringify(body),
  });

  try {
    assert.equal((await request('/numerology/calculate', { authorization: `Bearer ${token}` })).status, 200);
    assert.equal((await request('/numerology/advanced', { authorization: `Bearer ${token}` })).status, 403);
    assert.equal((await request('/numerology/calculate')).status, 200, 'guest basic calculation remains available');
    await new Promise((resolve) => setTimeout(resolve, 50));
  } finally {
    await new Promise((resolve) => auditServer.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => user !== auditUser);
  }

  assert.equal(events.length, 2, 'only authenticated basic and advanced requests are recorded');
  assert.deepEqual(events.map(({ action, routeGroup, actorId, actorRole, actorName, method, outcome }) => ({ action, routeGroup, actorId, actorRole, actorName, method, outcome })), [
    { action: 'numerology_basic_calculated', routeGroup: 'calendar', actorId: 'numerology-audit-user', actorRole: 'user', actorName: undefined, method: 'POST', outcome: 'success' },
    { action: 'numerology_advanced_calculated', routeGroup: 'calendar', actorId: 'numerology-audit-user', actorRole: 'user', actorName: undefined, method: 'POST', outcome: 'denied_or_failed' },
  ]);
  for (const event of events) {
    assert.ok(event.createdAt);
    assert.equal(Object.hasOwn(event, 'actorName'), false);
    assert.equal(Object.hasOwn(event, 'resourceType'), false);
    assert.equal(Object.hasOwn(event, 'resourceId'), false);
    assert.equal(Object.hasOwn(event, 'changedFields'), false);
    assert.equal(JSON.stringify(event).includes('1996-04-14'), false);
    assert.equal(JSON.stringify(event).includes('Rama'), false);
    assert.equal(JSON.stringify(event).includes('mulank'), false);
  }
});
