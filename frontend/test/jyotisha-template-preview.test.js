import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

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

test('PDF preview opens a browser PDF view and provides a fallback link without changing report download controls', async () => {
  const source = await templateManagerSource();
  assert.match(source, /window\.open\('about:blank', '_blank'\)/);
  assert.match(source, /URL\.createObjectURL\(pdfBlob\)/);
  assert.match(source, /Open the PDF preview again/);
  assert.match(source, /recipient quotas, or customer download history/);
});
