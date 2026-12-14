import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { JyotishaReportAssignment, JyotishaReportTemplate } from '../src/models/index.js';
import { JYOTISHA_PDF_CONTENT_DEFAULTS } from '../src/services/jyotisha-config.service.js';
import { getAdminAccessRequirement } from '../src/config/admin-access.js';
import { memoryStore } from '../src/utils/seedData.js';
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

const tokenFor = (user) => signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName });
const send = (path, { token, credential, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: {
    ...(body ? { 'content-type': 'application/json' } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(credential ? { 'x-guest-session': credential } : {}),
  },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
const pdfContent = (enabled = []) => Object.fromEntries(
  Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((key) => [key, enabled.includes(key)]),
);
const birthInput = {
  name: 'Template Test Person',
  gender: 'female',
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

const templateBody = {
  name: 'Scoped Kundali',
  description: 'Recipient-specific report template test.',
  classification: 'paid',
  detailLevel: 'detailed',
  viewFields: ['birthName', 'birthGender', 'birthDateAd', 'chartD1', 'charaKarakas', 'planetaryDignity', 'vimshottariDasha', 'ashtottariDasha'],
  pdfFields: ['birthName', 'birthGender', 'birthDateAd', 'chartD1', 'planetarySign', 'planetaryDignity', 'charaKarakas', 'vimshottariDasha', 'ashtottariDasha', 'transitNatalSameSign'],
  printFields: ['birthName', 'charaKarakas'],
  languages: ['en', 'ne'],
  permissions: { canView: true, canDownload: true, canPrint: true },
};

const assignmentBody = ({ reportId, recipientType, recipientId, templateId, templateVersion = 1, canView, canDownload, canPrint = false, viewFields = [], downloadFields = [], printFields = [], languages = ['en'], downloadLimit = null, expiresAt = null }) => ({
  reportId, recipientType, recipientId, templateId, templateVersion,
  canView, canDownload, canPrint, viewFields, downloadFields, printFields, languages,
  downloadLimit, expiresAt,
});

test('versioned templates enforce immutable publications and recipient-specific view/download access with legacy fallback', async () => {
  const collections = [
    'users', 'jyotishaReports', 'jyotishaConfigs', 'jyotishaReportDownloads',
    'jyotishaReportTemplates', 'jyotishaReportAssignments', 'guestSessions', 'activityLogs',
  ];
  const saved = Object.fromEntries(collections.map((key) => [key, [...(memoryStore[key] || [])]]));
  const owner = { _id: 'jyt-owner', email: 'jyt-owner@example.test', role: 'user', fullName: 'Report Owner', isActive: true };
  const viewer = { _id: 'jyt-viewer', email: 'jyt-viewer@example.test', role: 'user', fullName: 'Limited Viewer', isActive: true };
  const genderViewer = { _id: 'jyt-gender-viewer', email: 'jyt-gender-viewer@example.test', role: 'user', fullName: 'Gender-Authorized Viewer', isActive: true };
  const printOnlyUser = { _id: 'jyt-print-only-user', email: 'jyt-print-only@example.test', role: 'user', fullName: 'Print Only User', isActive: true };
  const expiredViewer = { _id: 'jyt-expired-viewer', email: 'jyt-expired@example.test', role: 'user', fullName: 'Expired Viewer', isActive: true };
  const astrologer = { _id: 'jyt-astrologer', email: 'jyt-astrologer@example.test', role: 'astrologer', fullName: 'Assigned Astrologer', isActive: true };
  const stranger = { _id: 'jyt-stranger', email: 'jyt-stranger@example.test', role: 'user', fullName: 'Unassigned User', isActive: true };
  const scopedAdmin = { _id: 'jyt-scoped-admin', email: 'jyt-scoped-admin@example.test', role: 'admin', fullName: 'Scoped Admin', isActive: true, adminAccess: { permissions: ['admin.astrology.manage'], workspaces: ['astrology'] } };
  const admin = { _id: 'jyt-admin', email: 'jyt-admin@example.test', role: 'super_admin', fullName: 'Master Admin', isActive: true };
  memoryStore.users.push(owner, viewer, genderViewer, printOnlyUser, expiredViewer, astrologer, stranger, scopedAdmin, admin);
  memoryStore.jyotishaReports.splice(0);
  memoryStore.jyotishaReportDownloads.splice(0);
  memoryStore.jyotishaReportTemplates.splice(0);
  memoryStore.jyotishaReportAssignments.splice(0);
  memoryStore.guestSessions.splice(0);
  memoryStore.activityLogs.splice(0);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default',
    isVisible: true,
    featureAccess: {
      basicKundali: 'free', basicPlanetaryPositions: 'free', d1Chart: 'free',
      d9Chart: 'disabled', d10Chart: 'disabled', extendedVargas: 'disabled',
      vimshottariDasha: 'free', ashtakavarga: 'disabled', currentTransits: 'disabled',
    },
    pdfContent: pdfContent(['birthName', 'birthDateAd', 'birthTime', 'birthCountry', 'birthPlace', 'chartD1', 'planetarySign']),
    publicVisibility: { pdfDownload: true },
  });

  let pdfMutationTarget = null;
  let originalPdfEngine;
  let originalPdfDasha;
  let originalPdfDashaPresent = false;
  let originalPdfPositions;
  let originalPdfPositionsPresent = false;
  try {
    assert.equal(JyotishaReportTemplate.schema.path('version').instance, 'Number');
    assert.ok(JyotishaReportTemplate.schema.indexes().some(([keys, options]) => keys.templateId === 1 && keys.version === 1 && options.unique));
    assert.ok(JyotishaReportAssignment.schema.indexes().some(([keys, options]) => keys.report === 1 && keys.recipientType === 1 && keys.recipientId === 1 && options.unique));
    for (const path of ['/jyotisha-templates', '/jyotisha-templates/jyt_example/versions/1/publish', '/jyotisha-templates/jyt_example/versions/1/preview', '/jyotisha-report-assignments', '/jyotisha-report-assignments/jya_example', '/jyotisha-report-downloads']) {
      const method = path.endsWith('/publish') ? 'POST' : path.endsWith('/preview') ? 'GET' : path.includes('assignments/jya_') ? 'DELETE' : path.includes('templates') && path !== '/jyotisha-templates' ? 'PATCH' : path.includes('assignments') ? 'POST' : 'GET';
      assert.deepEqual(getAdminAccessRequirement(method, path), { permissionId: 'admin.astrology.manage', workspaceId: 'astrology' }, `${method} ${path} maps to Jyotisha workspace`);
    }

    const ownerToken = tokenFor(owner);
    const viewerToken = tokenFor(viewer);
    const genderViewerToken = tokenFor(genderViewer);
    const printOnlyToken = tokenFor(printOnlyUser);
    const expiredToken = tokenFor(expiredViewer);
    const astrologerToken = tokenFor(astrologer);
    const strangerToken = tokenFor(stranger);
    const scopedAdminToken = tokenFor(scopedAdmin);
    const adminToken = tokenFor(admin);

    assert.equal((await send('/admin/jyotisha-templates', { token: viewerToken })).status, 403, 'recipient accounts cannot administer templates');
    assert.equal((await send('/admin/jyotisha-templates', { token: scopedAdminToken })).status, 403, 'the mapped workspace does not weaken the route-level Master Admin-only guard');
    assert.equal((await send('/admin/jyotisha-templates', {
      token: adminToken, method: 'POST',
      body: { ...templateBody, name: 'Invalid print subset', pdfFields: ['birthName'], printFields: ['charaKarakas'] },
    })).status, 400, 'template validation rejects printable fields absent from the PDF field set');
    assert.equal((await send('/admin/jyotisha-templates', {
      token: adminToken, method: 'POST',
      body: { ...templateBody, name: 'Invalid print key', printFields: ['notASupportedField'] },
    })).status, 400, 'template validation rejects unsupported print fields');

    const reportResponse = await send('/users/jyotisha-reports', { token: ownerToken, method: 'POST', body: birthInput });
    assert.equal(reportResponse.status, 201);
    const report = (await reportResponse.json()).data;
    assert.equal(report.input.name, birthInput.name);
    assert.equal(report.featureData.birthSummary.gender, 'female', 'the saved report retains optional birth metadata');
    const globalConfig = memoryStore.jyotishaConfigs[0];
    assert.ok(report.featureData.yoginiDasha, 'the saved fixture contains supported numeric Yogini facts');
    assert.ok(report.featureData.ashtottariDasha, 'the saved fixture contains versioned Ashtottari facts');
    globalConfig.isVisible = false;
    globalConfig.featureAccess.d1Chart = 'disabled';
    globalConfig.featureAccess.vimshottariDasha = 'disabled';
    globalConfig.pdfContent.birthName = false;
    globalConfig.pdfContent.chartD1 = false;
    globalConfig.publicVisibility.pdfDownload = false;

    const createdTemplateResponse = await send('/admin/jyotisha-templates', { token: adminToken, method: 'POST', body: templateBody });
    assert.equal(createdTemplateResponse.status, 201);
    const createdTemplate = (await createdTemplateResponse.json()).data;
    assert.equal(createdTemplate.status, 'draft');
    assert.equal(createdTemplate.version, 1);
    assert.deepEqual(createdTemplate.printFields, ['birthName', 'charaKarakas']);
    assert.ok(createdTemplate.printFields.every((field) => createdTemplate.pdfFields.includes(field)));
    assert.ok(createdTemplate.pdfFields.includes('transitNatalSameSign'), 'the comparison is independently selectable in versioned templates');
    assert.ok(createdTemplate.pdfFields.includes('planetaryDignity'), 'the limited classifier is accepted as a selectable PDF field');
    assert.ok(createdTemplate.viewFields.includes('birthGender'), 'optional gender is selectable for recipient views');
    assert.ok(createdTemplate.pdfFields.includes('birthGender'), 'optional gender is selectable for PDF output');
    assert.ok(createdTemplate.viewFields.includes('charaKarakas'), 'the numeric Chara ranking is an independently selectable recipient-view field');
    assert.ok(createdTemplate.pdfFields.includes('charaKarakas'), 'the numeric Chara ranking is an independently selectable PDF field');
    assert.ok(createdTemplate.viewFields.includes('planetaryDignity'), 'the numeric dignity category is an independently selectable recipient-view field');
    assert.ok(createdTemplate.viewFields.includes('ashtottariDasha'), 'Ashtottari is independently selectable for recipient views');
    assert.ok(createdTemplate.pdfFields.includes('ashtottariDasha'), 'Ashtottari is independently selectable as a PDF field');
    const templateId = createdTemplate.templateId;

    const updatedDraft = await send(`/admin/jyotisha-templates/${templateId}/versions/1`, {
      token: adminToken, method: 'PATCH', body: { name: 'Scoped Kundali v1', ...templateBody },
    });
    assert.equal(updatedDraft.status, 200);
    assert.equal((await send(`/admin/jyotisha-templates/${templateId}/versions/1`, {
      token: adminToken, method: 'PATCH', body: { pdfFields: ['birthName'] },
    })).status, 400, 'merged draft normalization rejects a PDF edit that strands existing print fields');
    const legacyTemplateBody = { ...templateBody };
    delete legacyTemplateBody.printFields;
    const legacyTemplateResponse = await send('/admin/jyotisha-templates', {
      token: adminToken, method: 'POST', body: { ...legacyTemplateBody, name: 'Legacy print-field fallback' },
    });
    assert.equal(legacyTemplateResponse.status, 201);
    const legacyTemplate = (await legacyTemplateResponse.json()).data;
    assert.deepEqual(legacyTemplate.printFields, legacyTemplate.pdfFields, 'templates created without a printFields property retain PDF fields as the legacy fallback');
    delete memoryStore.jyotishaReportTemplates.find((item) => item.templateId === legacyTemplate.templateId).printFields;
    const legacyTemplateList = (await (await send('/admin/jyotisha-templates', { token: adminToken })).json()).data.items;
    const legacyTemplateListed = legacyTemplateList.find((item) => item.templateId === legacyTemplate.templateId);
    assert.deepEqual(legacyTemplateListed.printFields, legacyTemplateListed.pdfFields, 'stored legacy templates without printFields are normalized to their PDF fields');
    const previewPath = `/admin/jyotisha-templates/${templateId}/versions/1/preview`;
    const previewQuery = `?reportId=${encodeURIComponent(report._id)}&language=en`;
    assert.equal((await send(`${previewPath}${previewQuery}`)).status, 401, 'template preview requires authentication');
    assert.equal((await send(`${previewPath}${previewQuery}`, { token: viewerToken })).status, 403, 'only Super Admins can preview templates');
    const templateBeforePreview = JSON.stringify(memoryStore.jyotishaReportTemplates.find((item) => item.templateId === templateId && item.version === 1));
    const reportBeforePreview = JSON.stringify(memoryStore.jyotishaReports.find((item) => String(item._id) === String(report._id)));
    const downloadsBeforePreview = memoryStore.jyotishaReportDownloads.length;
    const assignmentsBeforePreview = memoryStore.jyotishaReportAssignments.length;
    const activityBeforePreview = memoryStore.activityLogs.length;
    const previewResponse = await send(`${previewPath}${previewQuery}`, { token: adminToken });
    assert.equal(previewResponse.status, 200);
    assert.match(previewResponse.headers.get('content-type'), /application\/pdf/);
    assert.match(previewResponse.headers.get('content-disposition'), /^inline;/);
    assert.match(previewResponse.headers.get('cache-control'), /no-store/);
    const previewPdf = Buffer.from(await previewResponse.arrayBuffer());
    assert.ok(previewPdf.subarray(0, 8).toString('ascii').startsWith('%PDF-'));
    const previewText = spawnSync('pdftotext', ['-', '-'], { input: previewPdf, encoding: 'utf8' });
    if (!previewText.error) {
      assert.equal(previewText.status, 0, previewText.stderr);
      assert.match(previewText.stdout, /Template Test Person/);
      assert.match(previewText.stdout, /Ashtottari Dasha · numeric facts only/);
      assert.doesNotMatch(previewText.stdout, /Kathmandu|27\.7172|85\.324/, 'preview excludes report fields not selected in the saved template');
    }
    assert.equal(memoryStore.jyotishaReportDownloads.length, downloadsBeforePreview, 'admin previews do not create recipient download audit records or consume quotas');
    assert.equal(memoryStore.jyotishaReportAssignments.length, assignmentsBeforePreview, 'admin previews do not create or mutate recipient assignments');
    assert.equal(memoryStore.activityLogs.length, activityBeforePreview, 'read-only previews do not create mutation activity records');
    assert.equal(JSON.stringify(memoryStore.jyotishaReportTemplates.find((item) => item.templateId === templateId && item.version === 1)), templateBeforePreview, 'preview leaves draft template content unchanged');
    assert.equal(JSON.stringify(memoryStore.jyotishaReports.find((item) => String(item._id) === String(report._id))), reportBeforePreview, 'preview leaves the saved report unchanged');
    assert.equal((await send(`${previewPath}?language=en`, { token: adminToken })).status, 400, 'preview requires a report ID');
    assert.equal((await send(`${previewPath}?reportId=&language=en`, { token: adminToken })).status, 400, 'empty report IDs are rejected');
    assert.equal((await send(`${previewPath}?reportId=${'x'.repeat(129)}&language=en`, { token: adminToken })).status, 400, 'overlong report IDs are rejected');
    assert.equal((await send(`${previewPath}?reportId=missing-report&language=en`, { token: adminToken })).status, 404, 'unknown saved reports are rejected');
    assert.equal((await send(`${previewPath}?reportId=${encodeURIComponent(report._id)}&language=fr`, { token: adminToken })).status, 400, 'unsupported languages are rejected');
    assert.equal((await send(`${previewPath}?reportId=${encodeURIComponent(report._id)}&language=en_ne`, { token: adminToken })).status, 400, 'languages not enabled in the saved draft are rejected');
    assert.equal((await send(`${previewPath}${previewQuery}&extra=1`, { token: adminToken })).status, 400, 'unexpected query parameters are rejected');
    const emptyDraftResponse = await send('/admin/jyotisha-templates', {
      token: adminToken, method: 'POST',
      body: { ...templateBody, name: 'Empty PDF Preview Draft', pdfFields: [], printFields: [], permissions: { ...templateBody.permissions, canDownload: false, canPrint: false } },
    });
    assert.equal(emptyDraftResponse.status, 201);
    const emptyDraft = (await emptyDraftResponse.json()).data;
    assert.equal((await send(`/admin/jyotisha-templates/${emptyDraft.templateId}/versions/${emptyDraft.version}/preview${previewQuery}`, { token: adminToken })).status, 409, 'templates without PDF fields cannot be previewed');
    assert.equal((await send(`/admin/jyotisha-templates/${templateId}/versions/999/preview${previewQuery}`, { token: adminToken })).status, 404, 'unknown template versions cannot be previewed');
    const publishedResponse = await send(`/admin/jyotisha-templates/${templateId}/versions/1/publish`, { token: adminToken, method: 'POST' });
    assert.equal(publishedResponse.status, 200);
    assert.equal((await publishedResponse.json()).data.status, 'published');
    assert.equal((await send(`${previewPath}${previewQuery}`, { token: adminToken })).status, 409, 'published versions are immutable and cannot use the draft preview endpoint');
    assert.equal((await send(`/admin/jyotisha-templates/${templateId}/versions/1`, {
      token: adminToken, method: 'PATCH', body: { name: 'Changed Published Template' },
    })).status, 409, 'published template content cannot be edited');

    const nextVersionResponse = await send(`/admin/jyotisha-templates/${templateId}/versions`, { token: adminToken, method: 'POST' });
    assert.equal(nextVersionResponse.status, 201);
    const nextVersion = (await nextVersionResponse.json()).data;
    assert.equal(nextVersion.version, 2);
    assert.equal(nextVersion.status, 'draft');
    assert.equal((await send(`/admin/jyotisha-templates/${templateId}/versions/2/publish`, { token: adminToken, method: 'POST' })).status, 200);
    assert.deepEqual(memoryStore.jyotishaReportTemplates.map((item) => [item.templateId, item.version, item.status]), [
      [templateId, 1, 'published'], [legacyTemplate.templateId, 1, 'draft'], [emptyDraft.templateId, 1, 'draft'], [templateId, 2, 'published'],
    ]);
    const printGrantBase = { reportId: report._id, recipientType: 'user', recipientId: stranger._id, templateId, templateVersion: 2, canView: false, canDownload: false, canPrint: true, languages: ['en'] };
    assert.equal((await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST', body: assignmentBody({ ...printGrantBase, printFields: [] }),
    })).status, 400, 'a print-enabled assignment requires at least one print field');
    assert.equal((await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST', body: assignmentBody({ ...printGrantBase, printFields: ['birthDateAd'] }),
    })).status, 400, 'an assignment cannot print a PDF field omitted from the template print selection');
    const publishedTemplateRecord = memoryStore.jyotishaReportTemplates.find((item) => item.templateId === templateId && item.version === 2);
    const originalTemplatePrintPermission = publishedTemplateRecord.permissions.canPrint;
    publishedTemplateRecord.permissions.canPrint = false;
    const disabledPrintGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST', body: assignmentBody({ ...printGrantBase, printFields: ['birthName'] }),
    });
    publishedTemplateRecord.permissions.canPrint = originalTemplatePrintPermission;
    assert.equal(disabledPrintGrantResponse.status, 400, 'assignments cannot enable print when the template disables it');

    const userGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'user', recipientId: viewer._id, templateId, canView: true, canDownload: false, viewFields: ['birthName', 'chartD1', 'charaKarakas', 'planetaryDignity', 'vimshottariDasha', 'ashtottariDasha'], languages: ['en'] }),
    });
    assert.equal(userGrantResponse.status, 201);
    const userGrant = (await userGrantResponse.json()).data;
    const sourceChartLayout = memoryStore.jyotishaReports.find((item) => String(item._id) === String(report._id)).chartLayout;
    const assignedLayoutUpdate = await send(`/users/jyotisha-reports/${report._id}/layout`, {
      token: viewerToken, method: 'PATCH', body: { chartLayout: sourceChartLayout === 'south_indian' ? 'north_indian' : 'south_indian' },
    });
    assert.equal(assignedLayoutUpdate.status, 404, 'assigned recipients cannot mutate the source report layout');
    assert.equal(memoryStore.jyotishaReports.find((item) => String(item._id) === String(report._id)).chartLayout, sourceChartLayout);

    const userListResponse = await send('/users/jyotisha-reports', { token: viewerToken });
    assert.equal(userListResponse.status, 200);
    const userList = (await userListResponse.json()).data;
    assert.equal(userList.length, 1);
    assert.deepEqual(userList[0].access.viewFields, ['birthName', 'chartD1', 'charaKarakas', 'planetaryDignity', 'vimshottariDasha', 'ashtottariDasha']);
    assert.deepEqual(userList[0].featureData.ashtottariDasha, report.featureData.ashtottariDasha, 'the assigned Ashtottari field is projected only when explicitly included');
    assert.deepEqual(Object.keys(userList[0].featureData.birthSummary), ['name'], 'only assigned birth fields are projected');
    assert.ok(userList[0].featureData.d1Chart, 'an explicitly assigned chart remains viewable when global legacy feature access is disabled');
    assert.ok(userList[0].featureData.vimshottariDasha, 'the assigned Dasha access exposes the selected Dasha snapshot');
    assert.equal(userList[0].featureData.yoginiDasha.birthMahadashaLord, report.featureData.yoginiDasha.birthMahadashaLord, 'the same selected Dasha field exposes validated Yogini facts');
    assert.equal(userList[0].featureData.charaKarakas.length, 7, 'the selected field projects the validated seven-graha ranking');
    assert.deepEqual(userList[0].featureData.charaKarakas.map(({ role }) => role.key), [
      'Atmakaraka', 'Amatyakaraka', 'Bhratrikaraka', 'Matrikaraka', 'Putrakaraka', 'Gnatikaraka', 'Darakaraka',
    ]);
    assert.equal(new Set(userList[0].featureData.charaKarakas.map(({ planet }) => planet)).size, 7, 'each role names a distinct classical graha');
    assert.ok(userList[0].featureData.charaKarakas.every((item) => Number.isFinite(item.degreeInSign) && item.degreeInSign >= 0 && item.degreeInSign < 30));
    const dignityByPlanet = new Map(userList[0].featureData.planetaryDignity.map(({ name, category }) => [name, category]));
    assert.ok(userList[0].featureData.charaKarakas.every((item) => item.dignityCategory === dignityByPlanet.get(item.planet)), 'selected categories attach to their matching validated Chara roles');
    assert.equal(userList[0].featureData.charaKarakas[0].longitude, undefined, 'the derived field exposes sign-degree facts, not raw longitudes');
    assert.equal(userList[0].featureData.planetaryDignity.length, 7, 'the selected dignity field projects all seven validated graha categories');
    assert.ok(userList[0].featureData.planetaryDignity.every((item) => Object.keys(item).sort().join(',') === 'category,name'));
    assert.equal(userList[0].featureData.planetaryPositions, undefined, 'unselected raw planetary positions remain withheld');
    assert.equal(userList[0].featureData.birthSummary.birthDateGregorian, undefined, 'unselected birth details are not exposed');
    assert.equal(userList[0].featureData.birthSummary.gender, undefined, 'gender remains hidden unless explicitly assigned');
    assert.equal(userList[0].input, undefined, 'the private birth input is never exposed to assigned recipients');
    const genderGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'user', recipientId: genderViewer._id, templateId, canView: true, canDownload: true, viewFields: ['birthName', 'birthGender'], downloadFields: ['birthName', 'birthGender'], languages: ['en'] }),
    });
    assert.equal(genderGrantResponse.status, 201);
    const genderViewerList = (await (await send('/users/jyotisha-reports', { token: genderViewerToken })).json()).data;
    assert.equal(genderViewerList.length, 1);
    assert.deepEqual(Object.keys(genderViewerList[0].featureData.birthSummary), ['name', 'gender']);
    assert.equal(genderViewerList[0].featureData.birthSummary.gender, 'female', 'an explicit field grant exposes the selected metadata');
    const genderPdfResponse = await send(`/users/jyotisha-reports/${report._id}/pdf?language=en`, { token: genderViewerToken });
    assert.equal(genderPdfResponse.status, 200, 'an explicitly granted gender field is available in the assigned PDF');
    const genderPdf = Buffer.from(await genderPdfResponse.arrayBuffer());
    const genderPdfText = spawnSync('pdftotext', ['-', '-'], { input: genderPdf, encoding: 'utf8' });
    if (!genderPdfText.error) {
      assert.equal(genderPdfText.status, 0, genderPdfText.stderr);
      assert.match(genderPdfText.stdout, /Gender \(user-provided metadata\): Female/);
      assert.doesNotMatch(genderPdfText.stdout, /1996-04-14|Saved report ID/, 'the assigned PDF still excludes unselected birth and report identifiers');
    }
    assert.ok(memoryStore.jyotishaReportDownloads.at(-1).includedFields.includes('birthGender'));
    assert.equal((await send(`/users/jyotisha-reports/${report._id}`, { token: viewerToken })).status, 200);
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/pdf`, { token: viewerToken })).status, 403, 'view and download are independent permissions');
    assert.deepEqual((await (await send('/users/jyotisha-reports', { token: strangerToken })).json()).data, []);
    assert.equal((await send(`/users/jyotisha-reports/${report._id}`, { token: strangerToken })).status, 404, 'unassigned accounts cannot read a report');

    const printOnlyUserGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'user', recipientId: printOnlyUser._id, templateId, canView: false, canDownload: false, canPrint: true, printFields: ['birthName'], languages: ['en', 'ne'] }),
    });
    assert.equal(printOnlyUserGrantResponse.status, 201);
    const printOnlyUserGrant = (await printOnlyUserGrantResponse.json()).data;
    assert.equal(printOnlyUserGrant.canPrint, true);
    assert.equal(printOnlyUserGrant.canDownload, false, 'print-only grants do not require download permission');
    assert.deepEqual((await (await send('/users/jyotisha-reports', { token: printOnlyToken })).json()).data[0].access.canPrint, true);
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/pdf?language=en`, { token: printOnlyToken })).status, 403);
    const printOnlyAssignmentRecord = memoryStore.jyotishaReportAssignments.find((item) => String(item._id) === printOnlyUserGrant.id);
    const userPrintAuditCount = memoryStore.jyotishaReportDownloads.length;
    const userPrintActivityCount = memoryStore.activityLogs.length;
    printOnlyAssignmentRecord.printFields = ['birthName', 'birthDateAd'];
    const userPrintResponse = await send(`/users/jyotisha-reports/${report._id}/print?language=en`, { token: printOnlyToken });
    assert.equal(userPrintResponse.status, 200, 'assigned print remains available while global legacy visibility and downloads are disabled');
    assert.match(userPrintResponse.headers.get('content-type'), /application\/pdf/);
    assert.match(userPrintResponse.headers.get('content-disposition'), /^inline;/);
    assert.match(userPrintResponse.headers.get('cache-control'), /no-store/);
    const userPrintPdf = Buffer.from(await userPrintResponse.arrayBuffer());
    assert.ok(userPrintPdf.subarray(0, 8).toString('ascii').startsWith('%PDF-'));
    const userPrintText = spawnSync('pdftotext', ['-', '-'], { input: userPrintPdf, encoding: 'utf8' });
    if (!userPrintText.error) {
      assert.equal(userPrintText.status, 0, userPrintText.stderr);
      assert.match(userPrintText.stdout, /Template Test Person/);
      assert.doesNotMatch(userPrintText.stdout, /14 Apr 1996|birthDateAd/, 'print fields intersect the template print allowlist and omit a field outside it');
    }
    assert.equal(printOnlyAssignmentRecord.downloadsUsed, 0);
    assert.equal(memoryStore.jyotishaReportDownloads.length, userPrintAuditCount, 'printing does not create download audit records');
    assert.equal(memoryStore.activityLogs.length, userPrintActivityCount, 'printing does not create download activity records');
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/print?language=ne`, { token: printOnlyToken })).status, 200, 'print has its own granted-language allowlist');
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/print?language=en_ne`, { token: printOnlyToken })).status, 403, 'supported but unassigned print languages are denied');
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/print?language=fr`, { token: printOnlyToken })).status, 400, 'unsupported print languages are rejected');
    printOnlyAssignmentRecord.printFields = ['birthName'];
    delete printOnlyAssignmentRecord.printFields;
    const legacyAssignmentPrintResponse = await send(`/users/jyotisha-reports/${report._id}/print?language=ne`, { token: printOnlyToken });
    assert.equal(legacyAssignmentPrintResponse.status, 200, 'legacy assignments without printFields fall back to the selected template print fields');
    printOnlyAssignmentRecord.printFields = ['birthName'];

    const expiredGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'user', recipientId: expiredViewer._id, templateId, canView: true, canDownload: false, viewFields: ['birthName', 'charaKarakas'], languages: ['en'], expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() }),
    });
    assert.equal(expiredGrantResponse.status, 201);
    const expiredGrant = (await expiredGrantResponse.json()).data;
    const viewWithoutDignity = (await (await send(`/users/jyotisha-reports/${report._id}`, { token: expiredToken })).json()).data;
    assert.equal(viewWithoutDignity.featureData.planetaryDignity, undefined, 'unselected dignity remains withheld from recipient views');
    assert.ok(viewWithoutDignity.featureData.charaKarakas.every((item) => !Object.hasOwn(item, 'dignityCategory')), 'Chara-only assignments do not carry unselected categories');
    const storedExpiredGrant = memoryStore.jyotishaReportAssignments.find((item) => String(item._id) === expiredGrant.id);
    storedExpiredGrant.expiresAt = new Date(Date.now() - 1000).toISOString();
    assert.deepEqual((await (await send('/users/jyotisha-reports', { token: expiredToken })).json()).data, [], 'expired grants are omitted from recipient lists');
    assert.equal((await send(`/users/jyotisha-reports/${report._id}`, { token: expiredToken })).status, 403, 'expired grants cannot fall through to legacy access');

    const astrologerGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'astrologer', recipientId: astrologer._id, templateId, templateVersion: 2, canView: false, canDownload: true, downloadFields: ['birthName', 'chartD1', 'planetaryDignity', 'charaKarakas', 'vimshottariDasha', 'ashtottariDasha'], languages: ['ne'], downloadLimit: 1 }),
    });
    assert.equal(astrologerGrantResponse.status, 201);
    const astrologerList = (await (await send('/users/jyotisha-reports', { token: astrologerToken })).json()).data;
    assert.equal(astrologerList.length, 1);
    assert.equal(astrologerList[0].access.canView, false);
    assert.equal(astrologerList[0].access.canDownload, true);
    assert.equal(astrologerList[0].featureData, undefined);
    assert.equal(astrologerList[0].input, undefined, 'download-only list entries contain no report fields');
    assert.equal((await send(`/users/jyotisha-reports/${report._id}`, { token: astrologerToken })).status, 403, 'download-only grants do not enable viewing');

    const astrologerViewGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'astrologer', recipientId: astrologer._id, templateId, templateVersion: 2, canView: true, canDownload: true, canPrint: true, viewFields: ['birthName', 'planetaryDignity'], downloadFields: ['birthName', 'chartD1', 'planetaryDignity', 'charaKarakas', 'vimshottariDasha', 'ashtottariDasha'], printFields: ['birthName'], languages: ['ne'], downloadLimit: 1 }),
    });
    assert.equal(astrologerViewGrantResponse.status, 201);
    const astrologerViewedReport = (await (await send(`/users/jyotisha-reports/${report._id}`, { token: astrologerToken })).json()).data;
    assert.equal(astrologerViewedReport.featureData.planetaryDignity.length, 7, 'astrologer views receive the explicitly assigned dignity field');
    assert.equal(astrologerViewedReport.featureData.ashtottariDasha, undefined, 'unselected Ashtottari remains withheld from the astrologer view');
    assert.equal(astrologerViewedReport.featureData.planetaryPositions, undefined, 'dignity does not expose separate raw planetary fields');

    const wrongLanguage = await send(`/users/jyotisha-reports/${report._id}/pdf?language=en`, { token: astrologerToken });
    assert.equal(wrongLanguage.status, 403, 'a supported but unassigned language is denied');
    const invalidLanguage = await send(`/users/jyotisha-reports/${report._id}/pdf?language=fr`, { token: astrologerToken });
    assert.equal(invalidLanguage.status, 400, 'unsupported languages are rejected as invalid input');
    const storedReport = memoryStore.jyotishaReports.find((item) => String(item._id) === String(report._id));
    assert.equal(storedReport.calculationManifest.validation.professionalEphemerisCertified, false, 'the assigned PDF starts from the local uncertified calculation manifest');
    pdfMutationTarget = storedReport;
    originalPdfEngine = storedReport.engine;
    originalPdfDashaPresent = Object.hasOwn(storedReport.featureData, 'vimshottariDasha');
    originalPdfDasha = structuredClone(storedReport.featureData.vimshottariDasha);
    originalPdfPositionsPresent = Object.hasOwn(storedReport.featureData, 'planetaryPositions');
    originalPdfPositions = structuredClone(storedReport.featureData.planetaryPositions);
    storedReport.engine = { ...(storedReport.engine || {}), validation: 'RESTRICTED_ENGINE_VALIDATION_SENTINEL' };
    const d1HouseByPlanet = new Map(storedReport.featureData.d1Chart.houses.flatMap((house) =>
      house.planets.map((planet) => [planet, house])));
    storedReport.featureData.planetaryPositions = [
      ['Sun', 29.125], ['Moon', 12.5], ['Mars', 8.75], ['Mercury', 17.25],
      ['Jupiter', 2.5], ['Venus', 21.125], ['Saturn', 4.75],
    ].map(([name, degreeInSign]) => {
      const house = d1HouseByPlanet.get(name);
      assert.ok(house, `the D1 chart returns ${name}`);
      return {
        name,
        longitude: house.signIndex * 30 + degreeInSign,
        sign: house.sign,
        degreeInSign,
        house: house.house,
      };
    });
    storedReport.featureData.vimshottariDasha = {
      birthMahadashaLord: 'Saturn',
      atBirth: { mahadasha: { lord: 'Saturn', start: '1996-04-14T01:45:00.000Z', end: '2012-04-14T01:45:00.000Z' } },
      ageIndexedTimeline: {
        periods: [{ lord: 'Saturn', start: '1996-04-14T01:45:00.000Z', end: '2012-04-14T01:45:00.000Z', ageStartYears: 0, ageEndYears: 16, antardashas: [] }],
      },
    };
    const assignedPdfResponse = await send(`/users/jyotisha-reports/${report._id}/pdf?language=ne`, { token: astrologerToken });
    assert.equal(assignedPdfResponse.status, 200);
    const assignedPdf = Buffer.from(await assignedPdfResponse.arrayBuffer());
    assert.ok(assignedPdf.subarray(0, 8).toString('ascii').startsWith('%PDF-'));
    const extracted = spawnSync('pdftotext', ['-', '-'], { input: assignedPdf, encoding: 'utf8' });
    if (!extracted.error) {
      assert.equal(extracted.status, 0, extracted.stderr);
      assert.match(extracted.stdout, /Scoped Kundali/);
      assert.doesNotMatch(extracted.stdout, /1996-04-14|birthDateAd|Saved report ID/, 'PDF output excludes fields outside the assignment');
      assert.doesNotMatch(extracted.stdout, /अनुरोधित प्रतिवेदन खण्डका क्षमताहरू|RESTRICTED_ENGINE_VALIDATION_SENTINEL/, 'assigned PDFs omit report capability inventories and engine-validation details');
      assert.match(extracted.stdout, /Saturn/);
      assert.match(extracted.stdout, /आत्मकारक/);
      assert.doesNotMatch(extracted.stdout, /Gender \(user-provided metadata\)|Female/, 'PDF output excludes gender without an explicit download-field grant');
      assert.match(extracted.stdout, /ज्ञा.*कारक/);
      const sunHouse = d1HouseByPlanet.get('Sun');
      assert.match(extracted.stdout, new RegExp(`आत्मकारक.*Sun.*${sunHouse.sign}.*29\\.125°.*समर.*भाव ${sunHouse.house}`));
      assert.match(extracted.stdout, /0\.00–16\.00 years/, 'assigned PDFs retain permitted age-indexed facts');
      assert.match(extracted.stdout, /पेशेवर/);
      assert.match(extracted.stdout, /दशाका ठ्याक्कै/, 'the localized date-omission explanation remains present');
      assert.ok(extracted.stdout.includes(report.featureData.yoginiDasha.birthNakshatraName), 'the assigned PDF includes the saved birth Nakshatra fact');
      assert.match(extracted.stdout, /BPHS अध्याय ३/);
      assert.match(extracted.stdout, /राहु र केतुलाई/);
      assert.match(extracted.stdout, /अष्टोत्तरी दशा|Ashtottari Dasha/, 'the explicitly assigned Ashtottari PDF field is rendered');
      assert.doesNotMatch(extracted.stdout, /14 Apr 1996|14 Apr 2012|2012-04-14|01:45/);
    }
    storedReport.engine = originalPdfEngine;
    if (originalPdfDashaPresent) storedReport.featureData.vimshottariDasha = originalPdfDasha;
    else delete storedReport.featureData.vimshottariDasha;
    if (originalPdfPositionsPresent) storedReport.featureData.planetaryPositions = originalPdfPositions;
    else delete storedReport.featureData.planetaryPositions;
    pdfMutationTarget = null;
    const downloadAudit = memoryStore.jyotishaReportDownloads.find((item) => item.recipientCategory === 'astrologer' && item.assignedTemplateId === templateId);
    assert.equal(downloadAudit.recipientCategory, 'astrologer');
    assert.equal(downloadAudit.assignedTemplateId, templateId);
    assert.equal(downloadAudit.assignedTemplateVersion, 2);
    assert.deepEqual(downloadAudit.includedFields, ['ashtottariDasha', 'birthName', 'charaKarakas', 'chartD1', 'planetaryDignity', 'vimshottariDasha']);
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/pdf?language=ne`, { token: astrologerToken })).status, 403, 'the assigned download quota is enforced after one successful PDF');
    const astrologerAssignmentRecord = memoryStore.jyotishaReportAssignments.find((item) => String(item.recipientId) === String(astrologer._id));
    assert.equal(astrologerAssignmentRecord.downloadsUsed, 1);
    const printAfterQuotaAuditCount = memoryStore.jyotishaReportDownloads.length;
    const printAfterQuotaActivityCount = memoryStore.activityLogs.length;
    const astrologerPrintResponse = await send(`/users/jyotisha-reports/${report._id}/print?language=ne`, { token: astrologerToken });
    assert.equal(astrologerPrintResponse.status, 200, 'printing is independent of the exhausted download quota');
    assert.match(astrologerPrintResponse.headers.get('content-disposition'), /^inline;/);
    const astrologerPrintPdf = Buffer.from(await astrologerPrintResponse.arrayBuffer());
    assert.ok(astrologerPrintPdf.subarray(0, 8).toString('ascii').startsWith('%PDF-'));
    const astrologerPrintText = spawnSync('pdftotext', ['-', '-'], { input: astrologerPrintPdf, encoding: 'utf8' });
    if (!astrologerPrintText.error) {
      assert.equal(astrologerPrintText.status, 0, astrologerPrintText.stderr);
      assert.match(astrologerPrintText.stdout, /Template Test Person/);
      assert.doesNotMatch(astrologerPrintText.stdout, /Dasha|14 Apr 1996|planetarySign/, 'astrologer print output contains only its separate print-field grant');
    }
    assert.equal(astrologerAssignmentRecord.downloadsUsed, 1, 'print does not consume assignment download quota');
    assert.equal(memoryStore.jyotishaReportDownloads.length, printAfterQuotaAuditCount, 'print adds no download audit row');
    assert.equal(memoryStore.activityLogs.length, printAfterQuotaActivityCount, 'print adds no download activity event');

    const guestViewerIssued = (await (await send('/guest/sessions', { method: 'POST', body: {} })).json()).data;
    const guestDownloaderIssued = (await (await send('/guest/sessions', { method: 'POST', body: {} })).json()).data;
    const guestPrinterIssued = (await (await send('/guest/sessions', { method: 'POST', body: {} })).json()).data;
    const guestStrangerIssued = (await (await send('/guest/sessions', { method: 'POST', body: {} })).json()).data;
    for (const guest of [guestViewerIssued, guestDownloaderIssued, guestPrinterIssued, guestStrangerIssued]) assert.ok(guest.credential && guest.guestId);

    const guestViewerGrant = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'guest', recipientId: guestViewerIssued.guestId, templateId, canView: true, canDownload: false, viewFields: ['birthName', 'charaKarakas', 'planetaryDignity'], languages: ['en'] }),
    });
    assert.equal(guestViewerGrant.status, 201);
    const guestViewList = (await (await send('/guest/sessions/reports', { credential: guestViewerIssued.credential })).json()).data;
    assert.equal(guestViewList.length, 1);
    assert.deepEqual(Object.keys(guestViewList[0].featureData.birthSummary), ['name']);
    const guestViewedResponse = await send(`/guest/sessions/reports/${report._id}`, { credential: guestViewerIssued.credential });
    assert.equal(guestViewedResponse.status, 200);
    const guestViewedReport = (await guestViewedResponse.json()).data;
    assert.equal(guestViewedReport.featureData.yoginiDasha, undefined, 'Yogini facts are withheld when the Dasha field is not selected');
    assert.equal(guestViewedReport.featureData.ashtottariDasha, undefined, 'Ashtottari facts are withheld when the assigned view field is not selected');
    assert.equal(guestViewedReport.featureData.charaKarakas.length, 7, 'guest views receive the selected numeric Chara field');
    assert.equal(guestViewedReport.featureData.planetaryDignity.length, 7, 'guest views receive the selected numeric dignity field');
    assert.equal(guestViewedReport.featureData.planetaryPositions, undefined, 'guest views do not receive unselected raw planetary positions');
    assert.equal((await send(`/guest/sessions/reports/${report._id}/pdf`, { credential: guestViewerIssued.credential })).status, 403);

    const guestPrintOnlyGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'guest', recipientId: guestPrinterIssued.guestId, templateId, canView: false, canDownload: false, canPrint: true, printFields: ['birthName'], languages: ['en'] }),
    });
    assert.equal(guestPrintOnlyGrantResponse.status, 201);
    const guestPrintOnlyGrant = (await guestPrintOnlyGrantResponse.json()).data;
    const guestPrintList = (await (await send('/guest/sessions/reports', { credential: guestPrinterIssued.credential })).json()).data;
    assert.equal(guestPrintList.length, 1);
    assert.equal(guestPrintList[0].access.canPrint, true);
    assert.equal(guestPrintList[0].access.canDownload, false);
    assert.equal(guestPrintList[0].featureData, undefined, 'print-only guests do not receive view data in the report list');
    assert.equal((await send(`/guest/sessions/reports/${report._id}/pdf`, { credential: guestPrinterIssued.credential })).status, 403);
    const guestPrintAssignment = memoryStore.jyotishaReportAssignments.find((item) => String(item._id) === guestPrintOnlyGrant.id);
    const guestPrintAuditCount = memoryStore.jyotishaReportDownloads.length;
    const guestPrintActivityCount = memoryStore.activityLogs.length;
    const guestPrintResponse = await send(`/guest/sessions/reports/${report._id}/print?language=en`, { credential: guestPrinterIssued.credential });
    assert.equal(guestPrintResponse.status, 200, 'a guest print assignment works while legacy guest PDF access is disabled');
    assert.match(guestPrintResponse.headers.get('content-disposition'), /^inline;/);
    assert.ok(Buffer.from(await guestPrintResponse.arrayBuffer()).subarray(0, 8).toString('ascii').startsWith('%PDF-'));
    assert.equal(guestPrintAssignment.downloadsUsed, 0);
    assert.equal(memoryStore.jyotishaReportDownloads.length, guestPrintAuditCount, 'guest printing creates no download audit row');
    assert.equal(memoryStore.activityLogs.length, guestPrintActivityCount, 'guest printing creates no download activity event');
    assert.equal((await send(`/guest/sessions/reports/${report._id}/print?language=ne`, { credential: guestPrinterIssued.credential })).status, 403);
    assert.equal((await send(`/guest/sessions/reports/${report._id}/print`, { credential: guestStrangerIssued.credential })).status, 404, 'guest printing still requires report ownership or an active assignment');

    const guestDownloadGrantResponse = await send('/admin/jyotisha-report-assignments', {
      token: adminToken, method: 'POST',
      body: assignmentBody({ reportId: report._id, recipientType: 'guest', recipientId: guestDownloaderIssued.guestId, templateId, templateVersion: 2, canView: false, canDownload: true, downloadFields: ['birthName', 'charaKarakas'], languages: ['ne'], downloadLimit: 1 }),
    });
    assert.equal(guestDownloadGrantResponse.status, 201);
    const guestDownloadList = (await (await send('/guest/sessions/reports', { credential: guestDownloaderIssued.credential })).json()).data;
    assert.equal(guestDownloadList.length, 1);
    assert.equal(guestDownloadList[0].access.canView, false);
    assert.equal(guestDownloadList[0].featureData, undefined);
    assert.equal(guestDownloadList[0].input, undefined);
    assert.equal((await send(`/guest/sessions/reports/${report._id}`, { credential: guestDownloaderIssued.credential })).status, 403);
    assert.deepEqual((await (await send('/guest/sessions/reports', { credential: guestStrangerIssued.credential })).json()).data, []);
    assert.equal((await send(`/guest/sessions/reports/${report._id}`, { credential: guestStrangerIssued.credential })).status, 404);

    const concurrentDownloads = await Promise.all([
      send(`/guest/sessions/reports/${report._id}/pdf?language=ne`, { credential: guestDownloaderIssued.credential }),
      send(`/guest/sessions/reports/${report._id}/pdf?language=ne`, { credential: guestDownloaderIssued.credential }),
    ]);
    const concurrentStatuses = concurrentDownloads.map((response) => response.status);
    assert.equal(concurrentStatuses.filter((status) => status === 200).length, 1, 'concurrent guest requests cannot exceed a one-download assignment quota');
    assert.ok(concurrentStatuses.every((status) => status === 200 || status === 403 || status === 409));
    for (const response of concurrentDownloads) {
      if (response.status !== 200) continue;
      const guestPdf = Buffer.from(await response.arrayBuffer());
      const guestPdfText = spawnSync('pdftotext', ['-', '-'], { input: guestPdf, encoding: 'utf8' });
      if (!guestPdfText.error) {
        assert.equal(guestPdfText.status, 0, guestPdfText.stderr);
        assert.match(guestPdfText.stdout, /सात चर कारक/);
        assert.match(guestPdfText.stdout, /आत्मकारक/);
      }
    }
    assert.equal((await send(`/guest/sessions/reports/${report._id}/pdf?language=ne`, { credential: guestDownloaderIssued.credential })).status, 403, 'a retry after the concurrent request is denied at the quota');
    const guestDownloadAudit = memoryStore.jyotishaReportDownloads.find((item) => item.ownerType === 'guest' && item.guestPublicId === guestDownloaderIssued.guestId);
    assert.equal(guestDownloadAudit.recipientCategory, 'guest');
    assert.equal(guestDownloadAudit.assignedTemplateId, templateId);
    assert.equal(guestDownloadAudit.assignedTemplateVersion, 2);
    assert.deepEqual(guestDownloadAudit.includedFields, ['birthName', 'charaKarakas']);

    const revokeResponse = await send(`/admin/jyotisha-report-assignments/${userGrant.id}`, { token: adminToken, method: 'DELETE' });
    assert.equal(revokeResponse.status, 200);
    assert.deepEqual((await (await send('/users/jyotisha-reports', { token: viewerToken })).json()).data, []);
    assert.equal((await send(`/users/jyotisha-reports/${report._id}`, { token: viewerToken })).status, 403, 'revoked grants cannot fall through to legacy access');

    globalConfig.isVisible = true;
    const ownerList = (await (await send('/users/jyotisha-reports', { token: ownerToken })).json()).data;
    assert.equal(ownerList.length, 1, 'unassigned legacy owner access remains available');
    assert.equal(ownerList[0].featureData.birthSummary.name, birthInput.name);
    assert.equal(ownerList[0].featureData.yoginiDasha, undefined, 'legacy fallback respects the current disabled Dasha access setting');
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/pdf?language=en`, { token: ownerToken })).status, 403, 'legacy PDF access still follows the global download-visibility setting');
    assert.equal((await send(`/users/jyotisha-reports/${report._id}/print?language=en`, { token: ownerToken })).status, 403, 'legacy print access still follows the global PDF visibility setting');
    globalConfig.publicVisibility.pdfDownload = true;
    const legacyPdf = await send(`/users/jyotisha-reports/${report._id}/pdf?language=en`, { token: ownerToken });
    assert.equal(legacyPdf.status, 200, 'legacy owner PDF continues to use global Jyotisha visibility and PDF fields');
    const legacyAudit = memoryStore.jyotishaReportDownloads.find((item) => String(item.report) === String(report._id) && item.recipientCategory === 'user');
    assert.equal(legacyAudit.assignedTemplateId, null, 'legacy download audit identifies that no recipient template was applied');
    assert.ok(legacyAudit.includedFields.includes('birthDateAd'));
    assert.ok(!legacyAudit.includedFields.includes('birthName') && !legacyAudit.includedFields.includes('chartD1'), 'legacy PDF fields continue to follow global content toggles');
    assert.ok(!legacyAudit.includedFields.includes('planetaryDignity'), 'legacy PDFs retain the new field’s off-by-default global fallback');
    const legacyPrintAuditCount = memoryStore.jyotishaReportDownloads.length;
    const legacyPrintActivityCount = memoryStore.activityLogs.length;
    const legacyPrint = await send(`/users/jyotisha-reports/${report._id}/print?language=en`, { token: ownerToken });
    assert.equal(legacyPrint.status, 200, 'legacy owner printing continues to use global Jyotisha visibility and PDF fields');
    assert.match(legacyPrint.headers.get('content-disposition'), /^inline;/);
    const legacyPrintPdf = Buffer.from(await legacyPrint.arrayBuffer());
    assert.ok(legacyPrintPdf.subarray(0, 8).toString('ascii').startsWith('%PDF-'));
    const legacyPrintText = spawnSync('pdftotext', ['-', '-'], { input: legacyPrintPdf, encoding: 'utf8' });
    if (!legacyPrintText.error) {
      assert.equal(legacyPrintText.status, 0, legacyPrintText.stderr);
      assert.doesNotMatch(legacyPrintText.stdout, /Template Test Person|Birth Mahadasha lord:|North Indian house-first layout|House \d+ · Sign:/, 'legacy print follows globally disabled PDF fields');
    }
    assert.equal(memoryStore.jyotishaReportDownloads.length, legacyPrintAuditCount, 'legacy printing creates no download audit row');
    assert.equal(memoryStore.activityLogs.length, legacyPrintActivityCount, 'legacy printing creates no download activity event');

    const adminAssignments = await send(`/admin/jyotisha-report-assignments?reportId=${encodeURIComponent(report._id)}`, { token: adminToken });
    assert.equal(adminAssignments.status, 200);
    const assignmentList = (await adminAssignments.json()).data.items;
    assert.ok(assignmentList.some((item) => item.status === 'revoked' && item.id === userGrant.id));
    assert.ok(assignmentList.some((item) => item.status === 'active' && item.recipientType === 'astrologer' && item.templateVersion === 2));
  } finally {
    if (pdfMutationTarget) {
      pdfMutationTarget.engine = originalPdfEngine;
      if (originalPdfDashaPresent) pdfMutationTarget.featureData.vimshottariDasha = originalPdfDasha;
      else delete pdfMutationTarget.featureData.vimshottariDasha;
      if (originalPdfPositionsPresent) pdfMutationTarget.featureData.planetaryPositions = originalPdfPositions;
      else delete pdfMutationTarget.featureData.planetaryPositions;
    }
    for (const key of collections) memoryStore[key].splice(0, memoryStore[key].length, ...saved[key]);
  }
});
