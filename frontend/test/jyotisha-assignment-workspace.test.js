import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PDF_FIELD_GROUPS, VIEW_FIELD_GROUPS } from '../src/pages/dashboards/jyotishaAdminConstants.js';
import { openJyotishaPdfForPrinting } from '../src/utils/jyotisha-pdf-actions.js';
import { buildAssignedBirthSummaryModel, selectAllowedReportLanguage, shouldShowJyotishaReportDownload, shouldShowJyotishaReportPrint, shouldShowJyotishaReportView } from '../src/utils/jyotisha-report-access.js';

test('interactive view fields exclude PDF-only identifiers and allow selected numeric facts', () => {
  const viewFields = new Set(VIEW_FIELD_GROUPS.flatMap((group) => group.keys));
  const pdfFields = new Set(PDF_FIELD_GROUPS.flatMap((group) => group.keys));
  assert.equal(viewFields.has('reportDate'), false);
  assert.equal(viewFields.has('reportId'), false);
  assert.equal(viewFields.has('transitNatalSameSign'), false);
  assert.equal(viewFields.has('planetaryDignity'), true, 'the limited dignity category is independently selectable for recipient views');
  assert.equal(viewFields.has('ashtottariDasha'), true, 'Ashtottari is independently selectable for recipient views');
  assert.equal(viewFields.has('birthGender'), true, 'gender can be granted only as an explicit recipient-view field');
  assert.equal(pdfFields.has('reportDate'), true);
  assert.equal(pdfFields.has('reportId'), true);
  assert.equal(pdfFields.has('transitNatalSameSign'), true);
  assert.equal(pdfFields.has('planetaryDignity'), true, 'Master Admins can select the opt-in PDF field too');
  assert.equal(pdfFields.has('ashtottariDasha'), true, 'Ashtottari is an independent PDF field');
  assert.equal(pdfFields.has('birthGender'), true, 'Master Admins can separately control the gender PDF field');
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

test('print permission and print language controls are independent from downloads', async () => {
  const astrologyPage = await readFile(new URL('../src/pages/AstrologyPage.jsx', import.meta.url), 'utf8');
  const userDashboard = await readFile(new URL('../src/pages/dashboards/UserDashboardPage.jsx', import.meta.url), 'utf8');
  const astrologerDashboard = await readFile(new URL('../src/pages/dashboards/PanditDashboardPage.jsx', import.meta.url), 'utf8');
  const templateManager = await readFile(new URL('../src/pages/dashboards/AdminJyotishaTemplateManager.jsx', import.meta.url), 'utf8');
  const printOnly = { access: { canView: false, canDownload: false, canPrint: true } };

  assert.equal(shouldShowJyotishaReportPrint(printOnly, false), true, 'assigned printing is not coupled to global legacy download visibility');
  assert.equal(shouldShowJyotishaReportDownload(printOnly, true), false, 'print-only recipients do not receive download controls');
  assert.equal(shouldShowJyotishaReportPrint({ access: { canPrint: false } }, true), false);
  assert.equal(shouldShowJyotishaReportPrint({ _id: 'legacy' }, false), false);
  assert.match(astrologyPage, /report-download-pdf-language/);
  assert.match(astrologyPage, /report-print-pdf-language/);
  assert.match(astrologyPage, /selectAllowedReportLanguage\(reportPdfLanguage,/);
  assert.match(astrologyPage, /selectAllowedReportLanguage\(reportPrintPdfLanguage,/);
  assert.match(userDashboard, /dashboard-report-language-\$\{id\}/);
  assert.match(userDashboard, /dashboard-report-print-language-\$\{id\}/);
  assert.match(astrologerDashboard, /astrologer-report-language-\$\{id\}/);
  assert.match(astrologerDashboard, /astrologer-report-print-language-\$\{id\}/);
  assert.match(templateManager, /printFields: current\.printFields\.filter\(\(field\) => value\.includes\(field\)\)/);
});

test('print helper reports popup blocking before making a PDF request', async () => {
  let requestCount = 0;
  await assert.rejects(
    openJyotishaPdfForPrinting(() => { requestCount += 1; }, { open: () => null }),
    /Allow pop-ups/,
  );
  assert.equal(requestCount, 0);
});

test('print helper closes its pre-opened tab when the PDF request fails', async () => {
  const tab = { opener: {}, closed: false, location: { replace() {} }, close() { this.closed = true; } };
  const browserWindow = { open: () => tab };
  await assert.rejects(openJyotishaPdfForPrinting(async () => { throw new Error('request failed'); }, browserWindow), /request failed/);
  assert.equal(tab.opener, null);
  assert.equal(tab.closed, true);
});

test('print helper opens an inline PDF Blob in the pre-opened tab and schedules URL cleanup', async () => {
  const replaced = [];
  const timeouts = [];
  const tab = { opener: {}, closed: false, location: { replace: (url) => replaced.push(url) } };
  let blobType = '';
  const browserWindow = {
    open: () => tab,
    URL: {
      createObjectURL(blob) { blobType = blob.type; return 'blob:jyotisha-print'; },
      revokeObjectURL() {},
    },
    setTimeout(callback, delay) { timeouts.push({ callback, delay }); },
  };
  const opened = await openJyotishaPdfForPrinting(async () => new Uint8Array([37, 80, 68, 70]), browserWindow);
  assert.equal(opened, true);
  assert.equal(tab.opener, null);
  assert.equal(blobType, 'application/pdf');
  assert.deepEqual(replaced, ['blob:jyotisha-print']);
  assert.equal(timeouts[0].delay, 10 * 60 * 1000);
});

test('print helper revokes the object URL when the tab closes during the request', async () => {
  let closed = false;
  let revoked = '';
  const tab = { opener: null, get closed() { return closed; }, location: { replace() { throw new Error('closed tab must not navigate'); } } };
  const browserWindow = {
    open: () => tab,
    URL: {
      createObjectURL: () => 'blob:closed-print-tab',
      revokeObjectURL: (url) => { revoked = url; },
    },
    setTimeout() { throw new Error('closed tabs must not schedule cleanup'); },
  };
  const opened = await openJyotishaPdfForPrinting(async () => { closed = true; return new Blob(['%PDF']); }, browserWindow);
  assert.equal(opened, false);
  assert.equal(revoked, 'blob:closed-print-tab');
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
  assert.match(astrologyPage, /birth\.gender \? \[\[copy\.gender, getKundaliGenderLabel/);
});

test('assigned birth-summary display recognizes only canonical gender metadata', () => {
  assert.deepEqual(buildAssignedBirthSummaryModel({ gender: 'female' }).details, [['Gender (user-provided)', 'Female']]);
  assert.deepEqual(buildAssignedBirthSummaryModel({ gender: 'untrusted-value' }).details, []);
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
  assert.match(astrologyPage, /setReportLanguage\(\(current\) => selectAllowedReportLanguage\(current, reportLanguages\(saved\)/);
});
