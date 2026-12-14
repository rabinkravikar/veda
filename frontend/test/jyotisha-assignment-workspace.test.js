import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PDF_FIELD_GROUPS, VIEW_FIELD_GROUPS } from '../src/pages/dashboards/jyotishaAdminConstants.js';
import { buildAssignedBirthSummaryModel, selectAllowedReportLanguage, shouldShowJyotishaReportDownload, shouldShowJyotishaReportView } from '../src/utils/jyotisha-report-access.js';

test('interactive view fields exclude PDF-only identifiers and allow selected numeric facts', () => {
  const viewFields = new Set(VIEW_FIELD_GROUPS.flatMap((group) => group.keys));
  const pdfFields = new Set(PDF_FIELD_GROUPS.flatMap((group) => group.keys));
  assert.equal(viewFields.has('reportDate'), false);
  assert.equal(viewFields.has('reportId'), false);
  assert.equal(viewFields.has('transitNatalSameSign'), false);
  assert.equal(viewFields.has('planetaryDignity'), true, 'the limited dignity category is independently selectable for recipient views');
  assert.equal(viewFields.has('ashtottariDasha'), true, 'Ashtottari is independently selectable for recipient views');
  assert.equal(pdfFields.has('reportDate'), true);
  assert.equal(pdfFields.has('reportId'), true);
  assert.equal(pdfFields.has('transitNatalSameSign'), true);
  assert.equal(pdfFields.has('planetaryDignity'), true, 'Master Admins can select the opt-in PDF field too');
  assert.equal(pdfFields.has('ashtottariDasha'), true, 'Ashtottari is an independent PDF field');
});

test('user and astrologer dashboard report actions open the selected saved report', async () => {
  const [userDashboard, astrologerDashboard, astrologyPage, templateManager] = await Promise.all([
    readFile(new URL('../src/pages/dashboards/UserDashboardPage.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/dashboards/PanditDashboardPage.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/AstrologyPage.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/dashboards/AdminJyotishaTemplateManager.jsx', import.meta.url), 'utf8'),
  ]);
  assert.match(userDashboard, /to=\{`\/astrology\?report=\$\{encodeURIComponent\(id\)\}`\}/);
  assert.match(userDashboard, /assigned && report\.access\.canView === true && <Link/);
  assert.match(astrologyPage, /new URLSearchParams\(location\.search\)\.get\('report'\)/);
  assert.match(astrologyPage, /openSavedKundali\(requestedReportId\)/);
  assert.match(astrologerDashboard, /authService\.getMyJyotishaReports\(\)/);
  assert.match(astrologerDashboard, /navigate\(`\/astrology\?report=\$\{encodeURIComponent\(id\)\}`\)/);
  assert.match(astrologerDashboard, /downloadMyJyotishaReportPdf\(id, language\)/);
  assert.match(templateManager, /VIEW_FIELD_GROUPS\.flatMap/);
  assert.match(templateManager, /PDF_FIELD_GROUPS\.flatMap/);
});

test('assigned view and download grants override global flags while legacy reports use the global fallback', async () => {
  const astrologyPage = await readFile(new URL('../src/pages/AstrologyPage.jsx', import.meta.url), 'utf8');
  const viewOnly = { access: { canView: true, canDownload: false } };
  const downloadOnly = { access: { canView: false, canDownload: true } };

  assert.equal(shouldShowJyotishaReportView(viewOnly, false), true);
  assert.equal(shouldShowJyotishaReportDownload(viewOnly, true), false);
  assert.equal(shouldShowJyotishaReportView(downloadOnly, true), false);
  assert.equal(shouldShowJyotishaReportDownload(downloadOnly, false), true);
  assert.equal(shouldShowJyotishaReportView({ _id: 'legacy' }, false), false);
  assert.equal(shouldShowJyotishaReportDownload({ _id: 'legacy' }, true), true);
  assert.match(astrologyPage, /shouldShowJyotishaReportView\(savedReport,/);
  assert.match(astrologyPage, /shouldShowJyotishaReportDownload\(savedReport,/);
});

test('sparse assigned birth summaries render only projected values', async () => {
  const astrologyPage = await readFile(new URL('../src/pages/AstrologyPage.jsx', import.meta.url), 'utf8');
  const sparse = buildAssignedBirthSummaryModel({ name: 'Rabin', lagna: { sign: 'Mesha' }, moonNakshatra: { name: 'Ashwini' } });

  assert.deepEqual(sparse.details, [['Name', 'Rabin']]);
  assert.deepEqual(sparse.lagnaDetails, ['Mesha']);
  assert.deepEqual(sparse.moonDetails, ['Ashwini']);
  assert.deepEqual(sparse.ayanamshaDetails, []);
  assert.deepEqual(buildAssignedBirthSummaryModel(null).details, []);
  assert.match(astrologyPage, /buildAssignedBirthSummaryModel\(summary\)/);
  assert.match(astrologyPage, /data\.birthSummary && <AssignedBirthSummaryCard summary=\{data\.birthSummary\} \/>/);
});

test('assigned report language selection and PDF controls respect the recipient allowlist', async () => {
  const astrologyPage = await readFile(new URL('../src/pages/AstrologyPage.jsx', import.meta.url), 'utf8');
  const nepaliOnly = [{ value: 'ne', label: 'Nepali' }];

  assert.equal(selectAllowedReportLanguage('en_ne', nepaliOnly, 'en'), 'ne');
  assert.equal(selectAllowedReportLanguage('en', nepaliOnly, 'en'), 'ne');
  assert.equal(selectAllowedReportLanguage('ne', nepaliOnly, 'en'), 'ne');
  assert.equal(selectAllowedReportLanguage('en_ne', [], 'en'), 'en');
  assert.match(astrologyPage, /languageOptions=\{reportLanguages\(savedReport\)\}/);
  assert.match(astrologyPage, /languageOptions\.map\(\(option\)/);
  assert.match(astrologyPage, /reportLanguages\(savedReport\)\.length > 0/);
  assert.match(astrologyPage, /!reportLanguages\(savedReport\)\.some\(\(option\) => option\.value === reportLanguage\)/);
});
