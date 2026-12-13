import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { safeMediaReference } from '../src/utils/safeMediaReference.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const appRouter = read('../src/routes/AppRouter.jsx');
const articleDetail = read('../src/pages/ArticleDetailPage.jsx');
const contentService = read('../src/services/contentService.js');
const adminContent = read('../src/pages/dashboards/AdminContentPanel.jsx');
const footer = read('../src/components/common/Footer.jsx');
const adminNavigation = read('../src/pages/dashboards/AdminNavigationConfigPanel.jsx');
const navigationHook = read('../src/hooks/usePublicNavigationStructure.js');

test('website pages use their dedicated route, API endpoint, and canonical URL', () => {
  assert.match(appRouter, /path="\/pages\/:slug" element=\{<ArticleDetailPage websitePage \/>\}/);
  assert.match(contentService, /getWebsitePageBySlug: \(slug\) => apiClient\.get\(`\/knowledge\/pages\/\$\{encodeURIComponent\(slug\)\}`\)/);
  assert.match(articleDetail, /websitePage \? contentService\.getWebsitePageBySlug\(slug\) : contentService\.getArticleBySlug\(slug\)/);
  assert.match(articleDetail, /websitePage \? '\/pages' : '\/articles'/);
  assert.match(articleDetail, /ogType: websitePage \? 'website' : 'article'/);
  assert.match(articleDetail, /!websitePage && <KnowledgeDetails/);
});

test('website pages reuse the Article CMS and expose creation/filtering only to Super Admin', () => {
  assert.match(adminContent, /const canCreateWebsitePages = role === 'super_admin'/);
  assert.match(adminContent, /canCreateWebsitePages \? \['website_page'\]/);
  assert.match(adminContent, /New website page/);
  assert.match(adminContent, /Show website pages/);
  assert.match(adminContent, /value="website_page">Website Pages/);
  assert.match(adminContent, /\/pages\/&lt;slug&gt;/);
});

test('published public Website Pages can be selected in the footer without accepting arbitrary links', () => {
  assert.match(navigationHook, /websitePages: Array\.isArray\(response\.data\?\.websitePages\)/);
  assert.match(adminNavigation, /data\.websitePages\.filter\(\(page\) => isWebsitePageNavigationId\(page\?\.id\)\)/);
  assert.match(adminNavigation, /websitePages\.map\(\(page\) => page\.id\)/);
  assert.match(footer, /websitePagesById\.get\(id\)/);
  assert.match(footer, /`\/pages\/\$\{page\.slug\}`/);
});

test('Website Pages render existing rights-checked media without revealing restricted page content', () => {
  assert.match(articleDetail, /function KnowledgeMedia\(\{ media, t \}\)/);
  assert.match(articleDetail, /websitePage && !isInitiationRestricted && <KnowledgeMedia media=\{details\.media\} t=\{t\} \/>/);
  assert.match(articleDetail, /const imageSource = websitePage \? \(isInitiationRestricted \? '' : article\.coverImage\)/);
  for (const element of ['img', 'audio', 'video', 'a']) {
    assert.match(articleDetail, new RegExp(`<ProtectedMedia as="${element}"`));
  }
  assert.match(articleDetail, /articlesPage\.detail\.embeddedMedia/);
  assert.match(adminContent, /embedded image\/audio\/video\/PDF media/);
});

test('public media references allow HTTPS and same-site paths only', () => {
  assert.equal(safeMediaReference('https://cdn.example.test/page-image.jpg'), 'https://cdn.example.test/page-image.jpg');
  assert.equal(safeMediaReference('/api/v1/media/123e4567-e89b-42d3-a456-426614174000'), '/api/v1/media/123e4567-e89b-42d3-a456-426614174000');
  for (const value of ['javascript:alert(1)', 'http://cdn.example.test/image.jpg', '//attacker.example/image.jpg', 'https://user:pass@cdn.example.test/image.jpg', '/\\\\attacker.example/image.jpg']) {
    assert.equal(safeMediaReference(value), '', `${value} must not be delivered as media`);
  }
});
