import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { signAccessToken } from './helpers/auth.js';
import { JyotishaReportDownload } from '../src/models/index.js';
import { memoryStore } from '../src/utils/seedData.js';
import { JYOTISHA_PDF_CONTENT_DEFAULTS } from '../src/services/jyotisha-config.service.js';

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
  name: 'नाम परीक्षण',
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
const isolatedPdfContent = (enabledKeys = []) => Object.fromEntries(
  Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((key) => [key, enabledKeys.includes(key)])
);


test('server PDF enforces ownership and current access, honors selected fields, records audit, and embeds Nepali text', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousDownloads = [...memoryStore.jyotishaReportDownloads];
  const owner = { _id: 'jy-pdf-owner', email: 'pdf-owner@example.test', role: 'user', fullName: 'PDF Owner', isActive: true };
  const other = { _id: 'jy-pdf-other', email: 'pdf-other@example.test', role: 'user', fullName: 'Other User', isActive: true };
  const admin = { _id: 'jy-pdf-admin', email: 'pdf-admin@example.test', role: 'super_admin', fullName: 'PDF Admin', isActive: true };
  memoryStore.users.push(owner, other, admin);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default',
    isVisible: true,
    featureAccess: {
      basicKundali: 'free', basicPlanetaryPositions: 'free', d1Chart: 'free',
      bhavaAndGrahaDrishti: 'paid', vimshottariDasha: 'paid',
    },
    pdfContent: isolatedPdfContent(['birthName', 'birthDateAd', 'reportDate', 'chartD1', 'planetarySign', 'planetaryHouse', 'vimshottariDasha']),
    publicVisibility: { pdfDownload: true },
  });
  try {
    assert.ok(JyotishaReportDownload.schema.path('includedFields'), 'download audit model stores the field keys included in each PDF');
    const createdResponse = await send('/users/jyotisha-reports', { token: tokenFor(owner), method: 'POST', body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    assert.equal(created.reportCapabilitySnapshot.sections.length, 11);
    assert.equal(created.featureData.vimshottariDasha, undefined, 'paid Dasha is not returned to a user without verified premium entitlement');
    assert.ok(created.featureData.planetaryPositions.every((planet) => !Object.hasOwn(planet, 'house')), 'paid house data is absent from the saved-report view');

    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf`)).status, 401, 'download requires authentication');
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf`, { token: tokenFor(other) })).status, 404, 'another account cannot download the report');
    assert.equal(memoryStore.jyotishaReportDownloads.length, 0, 'rejected downloads are not recorded as successful events');
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf?language=fr`, { token: tokenFor(owner) })).status, 400);

    const response = await send(`/users/jyotisha-reports/${created._id}/pdf?language=ne`, { token: tokenFor(owner) });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/pdf/);
    assert.match(response.headers.get('content-disposition'), /attachment; filename="veda-dharma-kundali-/);
    assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
    const pdf = Buffer.from(await response.arrayBuffer());
    assert.ok(pdf.subarray(0, 8).toString('ascii').startsWith('%PDF-'), 'response is a PDF document');
    assert.ok(pdf.toString('latin1').includes('/ToUnicode'), 'embedded font includes a Unicode character map');

    const extracted = spawnSync('pdftotext', ['-layout', '-', '-'], { input: pdf, encoding: 'utf8' });
    if (extracted.error?.code === 'ENOENT') {
      assert.ok(pdf.toString('latin1').includes('/FontFile2'), 'the PDF embeds the bundled TrueType Devanagari font');
    } else {
      assert.equal(extracted.status, 0, extracted.stderr || 'pdftotext could not read the generated PDF');
      assert.match(extracted.stdout, /नाम परीक्षण/, 'Nepali birth name is present and extractable');
      assert.match(extracted.stdout, /जन्म/, 'Nepali PDF labels are present and extractable');
      assert.match(extracted.stdout, /खण्डका क्षमताहरू/, 'the PDF discloses its section-capability inventory in Nepali');
      assert.match(extracted.stdout, /उपाय योजना/, 'an unconfigured remedy section is explicitly disclosed');
      assert.doesNotMatch(extracted.stdout, /Saved report ID|Vimshottari|Whole-sign house/, 'disabled fields and currently inaccessible paid sections are omitted');
      assert.match(extracted.stdout, /D1/, 'the enabled and accessible D1 chart is included');
      assert.match(extracted.stdout, /H1\s/, 'the North Indian diagram labels returned house 1');
      assert.match(extracted.stdout, /H12\s/, 'the North Indian diagram labels returned house 12');
    }

    assert.equal(memoryStore.jyotishaReportDownloads.length, 1);
    assert.deepEqual(memoryStore.jyotishaReportDownloads[0].includedFields, ['birthDateAd', 'birthName', 'chartD1', 'planetarySign', 'reportDate']);
    assert.equal(memoryStore.jyotishaReportDownloads[0].language, 'ne');
    assert.equal(memoryStore.jyotishaReportDownloads[0].report, created._id);
    assert.equal(memoryStore.jyotishaReportDownloads[0].status, 'success');

    const forbiddenAudit = await send('/admin/jyotisha-report-downloads', { token: tokenFor(owner) });
    assert.equal(forbiddenAudit.status, 403, 'only Master Admin roles can inspect download audit records');
    const auditResponse = await send('/admin/jyotisha-report-downloads', { token: tokenFor(admin) });
    assert.equal(auditResponse.status, 200);
    const audit = (await auditResponse.json()).data.items[0];
    assert.equal(audit.userEmail, owner.email);
    assert.equal(audit.reportId, created._id);
    assert.deepEqual(audit.includedFields, ['birthDateAd', 'birthName', 'chartD1', 'planetarySign', 'reportDate']);
    assert.equal(Object.hasOwn(audit, 'birthDate'), false, 'audit records do not expose birth details');

    memoryStore.jyotishaConfigs[0].publicVisibility.pdfDownload = false;
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf`, { token: tokenFor(owner) })).status, 403, 'global PDF visibility switch is enforced server-side');
    assert.equal(memoryStore.jyotishaReportDownloads.length, 1, 'disabled requests do not create successful-download audit rows');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length, ...previousDownloads);
  }
});


test('server PDF returns a conflict and writes no audit event when all configured fields are disabled', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousDownloads = [...memoryStore.jyotishaReportDownloads];
  const owner = { _id: 'jy-pdf-empty-owner', email: 'pdf-empty@example.test', role: 'user', fullName: 'Empty PDF Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default', isVisible: true,
    featureAccess: { basicKundali: 'free', d1Chart: 'free' },
    pdfContent: isolatedPdfContent(),
    publicVisibility: { pdfDownload: true },
  });
  try {
    const createdResponse = await send('/users/jyotisha-reports', { token: tokenFor(owner), method: 'POST', body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    const response = await send(`/users/jyotisha-reports/${created._id}/pdf`, { token: tokenFor(owner) });
    assert.equal(response.status, 409);
    assert.equal(memoryStore.jyotishaReportDownloads.length, 0);
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length, ...previousDownloads);
  }
});
