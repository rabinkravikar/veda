import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { FIELD_LABELS, VIEW_FIELD_GROUPS } from '../src/pages/dashboards/jyotishaAdminConstants.js';
import { getJyotishaReportCopy } from '../src/utils/jyotisha-report-preview.js';

const templateManagerSource = () => readFile(new URL('../src/pages/dashboards/AdminJyotishaTemplateManager.jsx', import.meta.url), 'utf8');

test('Super Admin PDF preview requires a persisted draft, saved report, enabled language, and selected PDF fields', async () => {
  const source = await templateManagerSource();
  assert.match(source, /selectedTemplate\?\.status === 'draft' && !draftHasUnsavedChanges/);
  assert.match(source, /selectedTemplate\.permissions\?\.canDownload !== false && selectedTemplate\.pdfFields\?\.length/);
  assert.match(source, /params: \{ reportId: previewReportId\.trim\(\), language: previewLanguage \}/);
  assert.match(source, /versions\/\$\{selectedTemplate\.version\}\/preview/);
  assert.match(source, /responseType: 'blob'/);
  assert.match(source, /Save draft changes first/);
});

test('numeric dignity is an independently selectable assigned-view field with bilingual scope copy', () => {
  assert.ok(VIEW_FIELD_GROUPS.flatMap((group) => group.keys).includes('planetaryDignity'));
  assert.match(FIELD_LABELS.planetaryDignity, /numeric facts only/);
  for (const language of ['en', 'ne', 'en_ne']) {
    const copy = getJyotishaReportCopy(language);
    assert.ok(copy.planetaryDignityTitle);
    assert.ok(copy.planetaryDignityDisclosure);
  }
});

test('PDF preview opens a browser PDF view and provides a fallback link without changing report download controls', async () => {
  const source = await templateManagerSource();
  assert.match(source, /window\.open\('about:blank', '_blank'\)/);
  assert.match(source, /URL\.createObjectURL\(pdfBlob\)/);
  assert.match(source, /Open the PDF preview again/);
  assert.match(source, /recipient quotas, or customer download history/);
});
