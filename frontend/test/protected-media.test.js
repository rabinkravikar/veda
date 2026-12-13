import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { hi } from '../src/i18n/locales/hi.js';
import { sa } from '../src/i18n/locales/sa.js';
import { isLocalProtectedMediaPath, protectedMediaApiPath } from '../src/utils/protectedMedia.js';

const articleDetail = readFileSync(new URL('../src/pages/ArticleDetailPage.jsx', import.meta.url), 'utf8');
const adminEditor = readFileSync(new URL('../src/pages/dashboards/AdminContentPanel.jsx', import.meta.url), 'utf8');
const protectedMedia = readFileSync(new URL('../src/components/common/ProtectedMedia.jsx', import.meta.url), 'utf8');
const locales = { en, ne, hi, sa };
const assetPath = '/api/v1/media/123e4567-e89b-42d3-a456-426614174000';

test('protected-media helper accepts only opaque local asset paths and removes the duplicated API prefix', () => {
  assert.equal(isLocalProtectedMediaPath(assetPath), true);
  assert.equal(protectedMediaApiPath(assetPath), '/media/123e4567-e89b-42d3-a456-426614174000');
  assert.equal(isLocalProtectedMediaPath('https://cdn.example.test/file.pdf'), false);
  assert.equal(isLocalProtectedMediaPath('/api/v1/media/not-a-uuid'), false);
  assert.equal(isLocalProtectedMediaPath(`${assetPath}/download`), false);
  assert.equal(protectedMediaApiPath('/api/v1/articles/test'), '/api/v1/articles/test');
});

test('Article editor uploads PDFs to the private media field and public details use protected delivery', () => {
  assert.ok(adminEditor.includes('field="knowledgeDetails.media.pdfUrl"'));
  assert.ok(adminEditor.includes('accept="application/pdf"'));
  assert.ok(adminEditor.includes("setKnowledgeMediaReference('pdfUrl', url)"));
  assert.match(articleDetail, /safeMedia\.pdfUrl && <ProtectedMedia as="a"/);
  assert.match(articleDetail, /loadingLabel=\{t\('articlesPage\.detail\.loadingMedia'\)\}/);
  assert.match(protectedMedia, /apiClient\.get\(apiPath, \{ responseType: 'blob'/);
  assert.match(articleDetail, /target="_blank" rel="noreferrer"/); // PDF opens as a safe blob-backed link
});

test('supporting-PDF and protected-media status labels are present in every supported locale', () => {
  for (const [language, dictionary] of Object.entries(locales)) {
    const detail = dictionary.articlesPage.detail;
    for (const key of ['supportingPdf', 'loadingMedia', 'pdfUnavailable']) {
      assert.equal(typeof detail[key], 'string', `${language}.${key} must be translated`);
      assert.ok(detail[key].trim(), `${language}.${key} must not be empty`);
    }
  }
});
