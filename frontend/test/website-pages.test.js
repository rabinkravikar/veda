import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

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
