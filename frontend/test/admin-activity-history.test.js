import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { getAdminDashboardNavigation } from '../src/pages/dashboards/adminDashboardNavigation.js';

const pagePath = new URL('../src/pages/dashboards/AdminDashboardPage.jsx', import.meta.url);
const panelPath = new URL('../src/pages/dashboards/AdminActivityHistoryPanel.jsx', import.meta.url);
const astrologyPagePath = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);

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

  const astrologyPage = await readFile(astrologyPagePath, 'utf8');
  assert.match(astrologyPage, /Guest activity history \/ अतिथि गतिविधि इतिहास/);
  assert.match(astrologyPage, /Birth details and the guest credential are not included in this history/);
  assert.match(astrologyPage, /GUEST_ACTIVITY_LABELS/);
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
  assert.match(en, /Authenticated basic and advanced numerology calculations are also recorded with actor, route\/action, timestamp, and outcome only; birth data, request bodies, and calculation results are never stored/);
  assert.match(en, /includes successful login\/logout and excludes other authentication endpoints, public contact submissions, non-persistent Jyotisha calculations, AI-generation requests, other read-only routes\/downloads/);
  assert.match(en, /Account Jyotisha saved-report list\/open and successful PDF-download events are also recorded/);
  assert.match(en, /Guest session creation, credential-verified Kundali save\/list\/open\/delete, successful guest PDF downloads, and guest account conversion are also recorded/);
  assert.match(en, /MongoDB writes retry three times; persistent failures are logged and may leave an event missing/);
  assert.match(en, /Review retained API activity events and supported changes/);
  assert.match(ne, /activitySourceLocal: 'स्थानीय SQLite सूची'/);
  assert.match(ne, /अनुरोध सामग्री, query string, IP ठेगाना र प्रमाण-पत्र सुरक्षित हुँदैनन्/);
  assert.match(ne, /प्रमाणित आधारभूत र उन्नत अंकशास्त्र गणनामा कर्ता, मार्ग\/कार्य, समय र नतिजा मात्र अभिलेख हुन्छ/);
  assert.match(ne, /खाताका ज्योतिषीय सुरक्षित प्रतिवेदन सूची\/खोल्ने र सफल PDF डाउनलोड पनि अभिलेख हुन्छन्/);
  assert.match(ne, /अतिथि सत्र सिर्जना, प्रमाणित कुण्डली बचत\/सूची\/खोल्ने\/मेट्ने, सफल अतिथि PDF डाउनलोड र अतिथि खाता रूपान्तरणका घटना पनि अभिलेख हुन्छन्/);
  assert.match(ne, /सुरक्षित API गतिविधि र परिवर्तन घटना नयाँदेखि पुरानोसम्म/);
  assert.match(ne, /MongoDB लेखाइ तीन पटकसम्म पुनःप्रयास हुन्छ/);
  assert.doesNotMatch(en, /MongoDB-wide audit events are not recorded here/);
  assert.doesNotMatch(ne, /MongoDB का सबै audit घटना यस सूचीमा रेकर्ड हुँदैनन्/);
});
