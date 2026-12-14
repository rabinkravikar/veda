import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { signAccessToken } from './helpers/auth.js';
import { memoryStore } from '../src/utils/seedData.js';
import { JyotishaReport } from '../src/models/index.js';
import { JYOTISHA_CALCULATION_MANIFEST } from '../src/services/jyotisha.service.js';
import { JYOTISHA_REPORT_CAPABILITY_VERSION } from '../../shared/jyotisha-report-capabilities.js';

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

const tokenFor = (user) => signAccessToken({
  _id: user._id,
  email: user.email,
  role: user.role,
  fullName: user.fullName,
});
const input = {
  name: 'Private Chart Owner',
  dateOfBirth: '1996-04-14',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
  chartLayout: 'north_indian',
};
const send = (path, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

 test('saved Kundalis are recalculated, private to their owner, deletable, and not fabricated', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousActivityLogs = memoryStore.activityLogs;
  const owner = { _id: 'saved-kundali-owner', email: 'chart-owner@example.test', role: 'user', fullName: 'Owner', isActive: true };
  const other = { _id: 'saved-kundali-other', email: 'chart-other@example.test', role: 'user', fullName: 'Other', isActive: true };
  memoryStore.users.push(owner, other);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length);
  memoryStore.activityLogs = [];
  try {
    assert.equal((await send('/users/jyotisha-reports', { method: 'POST', body: input })).status, 401);
    const createdResponse = await send('/users/jyotisha-reports', { token: tokenFor(owner), method: 'POST', body: { ...input, gender: 'prefer_not_to_say' } });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    assert.equal(created.user, owner._id);
    assert.equal(created.title, 'Private Chart Owner · 1996-04-14');
    assert.equal(created.chartLayout, 'north_indian');
    assert.deepEqual(created.calculationManifest, JYOTISHA_CALCULATION_MANIFEST);
    assert.equal(created.reportCapabilitySnapshot.version, JYOTISHA_REPORT_CAPABILITY_VERSION);
    assert.equal(created.reportCapabilitySnapshot.sections.length, 11);
    assert.equal(created.input.gender, 'prefer_not_to_say', 'the optional gender label is stored with the private input only');
    assert.ok(created.featureData.birthSummary);
    assert.ok(created.featureData.d1Chart);
    assert.equal(created.featureData.d9Chart, undefined, 'D9 is not saved without current feature access');
    assert.equal(created.featureData.d10Chart, undefined, 'D10 is not saved without current feature access');
    assert.equal(created.featureData.extendedDivisionalCharts, undefined, 'extended vargas are not saved without current feature access');
    assert.ok(created.featureData.birthSummary.birthDateConversionStatus);
    assert.match(created.featureData.birthSummary.birthDateConversionSource, /nepali-date-converter/);
    assert.ok(Array.isArray(created.featureData.planetaryPositions));
    assert.equal(created.featureData.planetaryPositions.length, 9);
    assert.equal(created.featureData.ashtakavarga, undefined, 'advanced BAV/SAV is not saved without current feature entitlement');
    assert.equal(created.featureData.currentTransits, undefined, 'current transits are not saved without current feature entitlement');
    assert.equal(created.featureData.charaDashaSequence, undefined, 'BPHS Chara Dasha order is not saved without Dasha access');
    assert.ok(created.featureData.planetaryPositions.every((planet) => !Object.hasOwn(planet, 'house')));
    assert.equal(created.featureData.fakeChart, undefined);

    const bsCreatedResponse = await send('/users/jyotisha-reports', { token: tokenFor(owner), method: 'POST', body: { ...input, gender: '', dateOfBirth: '2083-08-22', birthDateCalendar: 'bs' } });
    assert.equal(bsCreatedResponse.status, 201);
    const bsCreated = (await bsCreatedResponse.json()).data;
    assert.equal(bsCreated.title, 'Private Chart Owner · 2083-08-22 BS');
    assert.equal(bsCreated.input.dateOfBirth, '2026-12-08');
    assert.equal(bsCreated.input.birthDateOriginal, '2083-08-22');
    assert.equal(bsCreated.input.birthDateCalendar, 'bs');
    assert.equal(bsCreated.input.gender, undefined, 'a blank gender selection is not persisted as a value');
    assert.equal(bsCreated.input.birthDateConversion.gregorianDate, '2026-12-08');
    assert.equal(bsCreated.featureData.birthSummary.birthDateBikramSambat, '2083-08-22');
    assert.match(bsCreated.featureData.birthSummary.birthDateConversionSource, /nepali-date-converter/);

    const layoutUpdateResponse = await send(`/users/jyotisha-reports/${created._id}/layout`, {
      token: tokenFor(owner), method: 'PATCH', body: { chartLayout: 'south_indian' },
    });
    assert.equal(layoutUpdateResponse.status, 200);
    const layoutUpdated = (await layoutUpdateResponse.json()).data;
    assert.equal(layoutUpdated.chartLayout, 'south_indian');
    assert.equal(layoutUpdated.input.chartLayout, 'south_indian');
    assert.deepEqual(layoutUpdated.featureData.d1Chart, created.featureData.d1Chart, 'layout updates do not recalculate or alter chart data');
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/layout`, {
      token: tokenFor(owner), method: 'PATCH', body: { chartLayout: 'unsupported' },
    })).status, 400, 'layout updates accept only the two supported display layouts');
    const ownerList = await send('/users/jyotisha-reports', { token: tokenFor(owner) });
    const ownerListItems = (await ownerList.json()).data;
    assert.deepEqual(ownerListItems.map((item) => item._id), [bsCreated._id, created._id]);
    assert.equal(ownerListItems.find((item) => item._id === created._id).chartLayout, 'south_indian');
    assert.ok(memoryStore.activityLogs.some((event) => event.actorId === owner._id && event.action === 'kundali_list_viewed' && event.outcome === 'success'), 'successful account report-list reads are recorded');
    const openedResponse = await send(`/users/jyotisha-reports/${created._id}`, { token: tokenFor(owner) });
    assert.equal(openedResponse.status, 200);
    const opened = (await openedResponse.json()).data;
    assert.equal(opened._id, created._id);
    assert.equal(opened.chartLayout, 'south_indian');
    assert.equal(opened.input.chartLayout, 'south_indian');
    assert.deepEqual(opened.calculationManifest, JYOTISHA_CALCULATION_MANIFEST);
    assert.deepEqual(opened.reportCapabilitySnapshot, created.reportCapabilitySnapshot);
    assert.equal(opened.input.dateOfBirth, '1996-04-14');
    assert.equal(opened.input.gender, 'prefer_not_to_say', 'the owner can restore the saved private gender selection');
    assert.deepEqual(opened.featureData.d1Chart, created.featureData.d1Chart);
    const historyResponse = await send('/users/activity-history', { token: tokenFor(owner) });
    assert.equal(historyResponse.status, 200);
    const historyItems = (await historyResponse.json()).data.items;
    assert.ok(historyItems.some((item) => item.action === 'kundali_list_viewed'));
    assert.ok(historyItems.some((item) => item.action === 'kundali_opened'));
    assert.ok(historyItems.every((item) => !Object.hasOwn(item, 'actorId') && !Object.hasOwn(item, 'resourceId')));
    assert.doesNotMatch(JSON.stringify(historyItems), /1996-04-14|07:30|Kathmandu|Private Chart Owner/, 'personal history exposes activity metadata, not birth or report details');
    const legacyRecord = memoryStore.jyotishaReports.find((item) => String(item._id) === String(created._id));
    delete legacyRecord.reportCapabilitySnapshot;
    const legacyOpened = await send(`/users/jyotisha-reports/${created._id}`, { token: tokenFor(owner) });
    assert.equal(legacyOpened.status, 200);
    assert.equal((await legacyOpened.json()).data.reportCapabilitySnapshot.version, JYOTISHA_REPORT_CAPABILITY_VERSION, 'legacy saved reports receive the current read-only capability definition');
    const otherList = await send('/users/jyotisha-reports', { token: tokenFor(other) });
    assert.deepEqual((await otherList.json()).data, []);
    assert.equal((await send(`/users/jyotisha-reports/${created._id}`, { token: tokenFor(other) })).status, 404);
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/layout`, {
      token: tokenFor(other), method: 'PATCH', body: { chartLayout: 'north_indian' },
    })).status, 404, 'a different account cannot change the saved chart layout');
    assert.equal(memoryStore.activityLogs.filter((event) => event.actorId === other._id && event.action === 'kundali_opened').length, 0, 'denied owner access creates no report-open event');
    assert.equal((await send(`/users/jyotisha-reports/${created._id}`)).status, 401);
    assert.equal((await send(`/users/jyotisha-reports/${created._id}`, { token: tokenFor(other), method: 'DELETE' })).status, 404);
    assert.ok(memoryStore.activityLogs.some((event) => event.actorId === owner._id && event.action === 'kundali_layout_updated' && event.method === 'PATCH'));
    assert.equal((await send(`/users/jyotisha-reports/${created._id}`, { token: tokenFor(owner), method: 'DELETE' })).status, 200);
    assert.equal((await send(`/users/jyotisha-reports/${bsCreated._id}`, { token: tokenFor(owner), method: 'DELETE' })).status, 200);
    assert.deepEqual((await (await send('/users/jyotisha-reports', { token: tokenFor(owner) })).json()).data, []);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.activityLogs = previousActivityLogs;
  }
});

test('BPHS Chara Dasha sign order is persisted and re-filtered under existing Dasha access', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousActivityLogs = memoryStore.activityLogs;
  const owner = { _id: 'chara-dasha-owner', email: 'chara-dasha@example.test', role: 'user', fullName: 'Chara Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default',
    isVisible: true,
    featureAccess: { basicKundali: 'free', d1Chart: 'free', vimshottariDasha: 'free' },
  });
  memoryStore.activityLogs = [];
  try {
    const token = tokenFor(owner);
    const createdResponse = await send('/users/jyotisha-reports', { token, method: 'POST', body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    const sequence = created.featureData.charaDashaSequence;
    assert.equal(sequence.system, 'BPHS_CHARA_DASHA');
    assert.equal(sequence.scope, 'sign_order_only');
    assert.equal(sequence.lagnaSignIndex, created.featureData.birthSummary.lagna.signIndex);
    assert.equal(sequence.signIndexes.length, 12);
    assert.equal(sequence.signIndexes[0], sequence.lagnaSignIndex);
    assert.equal(Object.hasOwn(sequence, 'years'), false);
    assert.equal(Object.hasOwn(sequence, 'startDate'), false);

    memoryStore.jyotishaConfigs[0].featureAccess.vimshottariDasha = 'disabled';
    const reopenedResponse = await send(`/users/jyotisha-reports/${created._id}`, { token });
    assert.equal(reopenedResponse.status, 200);
    const reopened = (await reopenedResponse.json()).data;
    assert.equal(reopened.featureData.vimshottariDasha, undefined);
    assert.equal(reopened.featureData.charaDashaSequence, undefined, 'stored sign-order facts are hidden when Dasha access is removed');
    assert.ok(memoryStore.jyotishaReports[0].featureData.charaDashaSequence, 'server storage remains unchanged and is only re-filtered on read');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.activityLogs = previousActivityLogs;
  }
});

test('saved Kundali quota uses a unique Mongo slot index and remains capped during concurrent local saves', async () => {
  assert.equal(JyotishaReport.schema.path('reportCapabilitySnapshot').instance, 'Mixed');
  const slotIndex = JyotishaReport.schema.indexes().find(([keys]) => keys.user === 1 && keys.quotaSlot === 1);
  assert.ok(slotIndex, 'Mongo schema declares the per-user quota slot index');
  assert.equal(slotIndex[1].unique, true);
  assert.deepEqual(slotIndex[1].partialFilterExpression, { quotaSlot: { $exists: true } });

  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const owner = { _id: 'saved-kundali-cap-owner', email: 'chart-cap@example.test', role: 'user', fullName: 'Cap Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length);
  for (let index = 0; index < 99; index += 1) {
    memoryStore.jyotishaReports.push({ _id: `legacy-cap-chart-${index}`, user: owner._id, createdAt: '2026-01-01T00:00:00.000Z' });
  }
  try {
    const token = tokenFor(owner);
    const responses = await Promise.all([
      send('/users/jyotisha-reports', { token, method: 'POST', body: input }),
      send('/users/jyotisha-reports', { token, method: 'POST', body: input }),
    ]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
    const ownerReports = memoryStore.jyotishaReports.filter((record) => String(record.user) === owner._id);
    assert.equal(ownerReports.length, 100);
    const slots = ownerReports.map((record) => record.quotaSlot);
    assert.equal(new Set(slots).size, 100, 'every saved chart owns a unique slot');
    assert.ok(slots.every((slot) => Number.isInteger(slot) && slot >= 0 && slot < 100));
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
  }
});

test('saved divisional charts cover D1–D60 only when authorized and are re-filtered on read', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const owner = { _id: 'saved-varga-owner', email: 'varga-owner@example.test', role: 'user', fullName: 'Varga Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default', isVisible: true,
    featureAccess: { d1Chart: 'free', d9Chart: 'free', d10Chart: 'free', extendedVargas: 'free' },
  });
  try {
    const token = tokenFor(owner);
    const response = await send('/users/jyotisha-reports', { token, method: 'POST', body: input });
    assert.equal(response.status, 201);
    const created = (await response.json()).data;
    const divisions = [created.featureData.d1Chart.division, ...created.featureData.extendedDivisionalCharts.map((chart) => chart.division)];
    divisions.splice(5, 0, created.featureData.d9Chart.division);
    divisions.splice(6, 0, created.featureData.d10Chart.division);
    assert.deepEqual(divisions, ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']);
    assert.equal(created.featureData.extendedDivisionalCharts.length, 13);

    memoryStore.jyotishaConfigs[0].featureAccess.d9Chart = 'paid';
    memoryStore.jyotishaConfigs[0].featureAccess.d10Chart = 'paid';
    memoryStore.jyotishaConfigs[0].featureAccess.extendedVargas = 'paid';
    const restricted = (await (await send('/users/jyotisha-reports', { token })).json()).data[0];
    assert.ok(restricted.featureData.d1Chart, 'free D1 remains available');
    assert.equal(restricted.featureData.d9Chart, undefined);
    assert.equal(restricted.featureData.d10Chart, undefined);
    assert.equal(restricted.featureData.extendedDivisionalCharts, undefined);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
  }
});

test('saved planetary positions and house fields are re-filtered against current server feature access', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const owner = { _id: 'saved-kundali-access-owner', email: 'chart-access@example.test', role: 'user', fullName: 'Access Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default', isVisible: true,
    featureAccess: { basicPlanetaryPositions: 'free', bhavaAndGrahaDrishti: 'free', ashtakavarga: 'free', currentTransits: 'free' },
  });
  try {
    const token = tokenFor(owner);
    const createdResponse = await send('/users/jyotisha-reports', { token, method: 'POST', body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    assert.equal(created.featureData.planetaryPositions.length, 9);
    assert.ok(created.featureData.planetaryPositions.every((planet) => Number.isInteger(planet.house)));
    assert.equal(created.featureData.ashtakavarga.sarvashtakavarga.total, 337);
    assert.match(created.featureData.currentTransits.calculatedAt, /^\d{4}-\d\d-\d\dT.*\.\d{3}Z$/);
    assert.equal(created.featureData.currentTransits.positions.length, 9);

    memoryStore.jyotishaConfigs[0].featureAccess.ashtakavarga = 'paid';
    const withoutAshtakavarga = (await (await send('/users/jyotisha-reports', { token })).json()).data[0];
    assert.equal(withoutAshtakavarga.featureData.ashtakavarga, undefined, 'saved BAV/SAV is re-filtered if entitlement changes');
    memoryStore.jyotishaConfigs[0].featureAccess.currentTransits = 'paid';
    const withoutTransitAccess = (await (await send('/users/jyotisha-reports', { token })).json()).data[0];
    assert.equal(withoutTransitAccess.featureData.currentTransits, undefined, 'saved transit data is re-filtered when entitlement changes');

    memoryStore.jyotishaConfigs[0].featureAccess.bhavaAndGrahaDrishti = 'paid';
    const withoutHouseAccess = (await (await send('/users/jyotisha-reports', { token })).json()).data[0];
    assert.equal(withoutHouseAccess.featureData.planetaryPositions.length, 9);
    assert.ok(withoutHouseAccess.featureData.planetaryPositions.every((planet) => !Object.hasOwn(planet, 'house')));

    memoryStore.jyotishaConfigs[0].featureAccess.basicPlanetaryPositions = 'paid';
    const withoutPositionAccess = (await (await send('/users/jyotisha-reports', { token })).json()).data[0];
    assert.equal(withoutPositionAccess.featureData.planetaryPositions, undefined);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
  }
});

test('saved Vimshottari timelines persist under access and are re-filtered without rewriting the saved snapshot', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const owner = { _id: 'saved-dasha-owner', email: 'dasha-owner@example.test', role: 'user', fullName: 'Dasha Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default', isVisible: true, featureAccess: { d1Chart: 'free', vimshottariDasha: 'free' },
  });
  try {
    const token = tokenFor(owner);
    const createdResponse = await send('/users/jyotisha-reports', { token, method: 'POST', body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    const savedTimeline = created.featureData.vimshottariDasha.ageIndexedTimeline;
    const savedAsOf = created.featureData.vimshottariDasha.asOf;
    const savedYogini = created.featureData.yoginiDasha;
    const savedAshtottari = created.featureData.ashtottariDasha;
    assert.equal(new Date(savedAsOf).toISOString(), savedAsOf, 'new saved reports persist a canonical calculation timestamp');
    assert.ok(savedYogini && savedYogini.birthMahadashaAntardashas.length === 8);
    assert.ok(savedAshtottari && ['available', 'not_applicable'].includes(savedAshtottari.status));
    assert.equal(savedTimeline.periods.length, 10);
    assert.equal(savedTimeline.horizonAgeYears, 120);
    const storedReport = memoryStore.jyotishaReports.find((record) => record._id === created._id);
    assert.ok(storedReport.featureData.vimshottariDasha.ageIndexedTimeline, 'the original snapshot remains stored');
    assert.deepEqual(storedReport.featureData.yoginiDasha, savedYogini, 'the same saved snapshot contains Yogini facts');
    assert.deepEqual(storedReport.featureData.ashtottariDasha, savedAshtottari, 'the same saved snapshot contains versioned Ashtottari facts');

    const storedDasha = storedReport.featureData.vimshottariDasha;
    delete storedDasha.asOf;
    const legacyResponse = await send(`/users/jyotisha-reports/${created._id}`, { token });
    const legacyDasha = (await legacyResponse.json()).data.featureData.vimshottariDasha;
    assert.equal(legacyDasha.currentSnapshotStatus, 'unverifiable');
    assert.equal(legacyDasha.current, undefined);
    assert.equal(legacyDasha.upcomingMahadashas, undefined);
    assert.ok(legacyDasha.ageIndexedTimeline, 'birth-anchored numeric timeline remains available');
    assert.ok(storedDasha.current?.mahadasha, 'read projection does not delete the stored current stack');
    storedDasha.asOf = savedAsOf;

    memoryStore.jyotishaConfigs[0].featureAccess.vimshottariDasha = 'disabled';
    const restrictedSingle = await send(`/users/jyotisha-reports/${created._id}`, { token });
    assert.equal(restrictedSingle.status, 200);
    const restrictedSingleData = (await restrictedSingle.json()).data.featureData;
    assert.equal(restrictedSingleData.vimshottariDasha, undefined);
    assert.equal(restrictedSingleData.yoginiDasha, undefined);
    assert.equal(restrictedSingleData.ashtottariDasha, undefined);
    const restrictedList = await send('/users/jyotisha-reports', { token });
    const restrictedListData = (await restrictedList.json()).data[0].featureData;
    assert.equal(restrictedListData.vimshottariDasha, undefined);
    assert.equal(restrictedListData.yoginiDasha, undefined);
    assert.equal(restrictedListData.ashtottariDasha, undefined);

    memoryStore.jyotishaConfigs[0].featureAccess.vimshottariDasha = 'free';
    const restored = await send(`/users/jyotisha-reports/${created._id}`, { token });
    const restoredData = (await restored.json()).data.featureData;
    assert.deepEqual(restoredData.vimshottariDasha.ageIndexedTimeline, savedTimeline);
    assert.deepEqual(restoredData.yoginiDasha, savedYogini);
    assert.deepEqual(restoredData.ashtottariDasha, savedAshtottari);

    memoryStore.jyotishaConfigs[0].featureAccess.vimshottariDasha = 'paid';
    const paidOnly = await send(`/users/jyotisha-reports/${created._id}`, { token });
    const paidOnlyData = (await paidOnly.json()).data.featureData;
    assert.equal(paidOnlyData.vimshottariDasha, undefined);
    assert.equal(paidOnlyData.yoginiDasha, undefined);
    assert.equal(paidOnlyData.ashtottariDasha, undefined);
    assert.ok(storedReport.featureData.vimshottariDasha.ageIndexedTimeline, 'access filtering never deletes the saved Dasha data');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
  }
});

test('saved Kundali endpoint respects disabled and paid-only feature settings', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const owner = { _id: 'saved-kundali-gated-owner', email: 'chart-gated@example.test', role: 'user', fullName: 'Gated Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  try {
    const token = tokenFor(owner);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
      configKey: 'default', isVisible: true, featureAccess: { d1Chart: 'disabled' },
    });
    assert.equal((await send('/users/jyotisha-reports', { token, method: 'POST', body: input })).status, 403);
    memoryStore.jyotishaConfigs[0].featureAccess.d1Chart = 'paid';
    assert.equal((await send('/users/jyotisha-reports', { token, method: 'POST', body: input })).status, 403);
    memoryStore.jyotishaConfigs[0].isVisible = false;
    assert.equal((await send('/users/jyotisha-reports', { token, method: 'POST', body: input })).status, 404);
    assert.equal(memoryStore.jyotishaReports.length, 0);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
  }
});
