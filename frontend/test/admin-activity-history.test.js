import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { getAdminDashboardNavigation } from '../src/pages/dashboards/adminDashboardNavigation.js';

const pagePath = new URL('../src/pages/dashboards/AdminDashboardPage.jsx', import.meta.url);
const panelPath = new URL('../src/pages/dashboards/AdminActivityHistoryPanel.jsx', import.meta.url);

test('activity-history navigation and panel are available only to Super Admin', async () => {
  const adminIds = getAdminDashboardNavigation('admin').map((item) => item.id);
  const masterIds = getAdminDashboardNavigation('super_admin').map((item) => item.id);
  assert.ok(masterIds.includes('admin-activity-history'));
  assert.ok(!adminIds.includes('admin-activity-history'));

  const page = await readFile(pagePath, 'utf8');
  assert.match(page, /user\?\.role === 'super_admin' && <div id="admin-activity-history"/);
  assert.match(page, /<AdminActivityHistoryPanel\s*\/>/);

  const panel = await readFile(panelPath, 'utf8');
  assert.match(panel, /setError\(/);
  assert.match(panel, /activityEmpty/);
  assert.match(panel, /activityCoverageNote/);
  assert.match(panel, /ACTIVITY_COLUMNS = \['createdAt', 'actorName', 'actorId', 'actorRole', 'action', 'resourceType', 'resourceId', 'assetId', 'targetRecordType', 'targetRecordId', 'targetField', 'changedFields', 'outcome'\]/);
  assert.match(panel, /item\.targetRecordId/);
  assert.match(panel, /item\.assetId/);
  assert.doesNotMatch(panel, /email|password|accessToken|requestBody/i);
});

test('activity history labels its storage source and privacy coverage in English and Nepali', async () => {
  const panel = await readFile(panelPath, 'utf8');
  const en = await readFile(new URL('../src/i18n/locales/en.js', import.meta.url), 'utf8');
  const ne = await readFile(new URL('../src/i18n/locales/ne.js', import.meta.url), 'utf8');
  assert.match(panel, /activitySourceMongo/);
  assert.match(panel, /activitySourceLocal/);
  assert.match(en, /activitySourceMongo: 'MongoDB'/);
  assert.match(en, /activitySourceLocal: 'Local SQLite buffer'/);
  assert.match(en, /request bodies, query strings, IP addresses and credentials/i);
  assert.match(en, /public contact submissions, non-persistent Jyotisha\/numerology calculations and AI-generation requests/);
  assert.match(en, /MongoDB writes retry three times; persistent failures are logged and may leave an event missing/);
  assert.match(ne, /activitySourceLocal: 'स्थानीय SQLite सूची'/);
  assert.match(ne, /अनुरोध सामग्री, query string, IP ठेगाना र प्रमाण-पत्र सुरक्षित हुँदैनन्/);
  assert.match(ne, /सुरक्षित नगरिने ज्योतिष\/अंकशास्त्र गणना र AI उत्पादन अनुरोध/);
  assert.match(ne, /MongoDB लेखाइ तीन पटकसम्म पुनःप्रयास हुन्छ/);
  assert.doesNotMatch(en, /MongoDB-wide audit events are not recorded here/);
  assert.doesNotMatch(ne, /MongoDB का सबै audit घटना यस सूचीमा रेकर्ड हुँदैनन्/);
});
