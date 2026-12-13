import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { buildAdminArticleMongoFilter, buildAdminArticleMongoPipeline, parseAdminArticleListQuery, readMongoAdminArticlePagination } from '../src/services/admin-article-list.service.js';
import { hasAdminArticlePermission } from '../src/services/article-workspace-access.service.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

const withServer = async (callback) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/v1`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};
const headersFor = (user) => ({ authorization: `Bearer ${signAccessToken(user)}` });
const makeArticle = ({ id, lane = null, moduleType = 'blog', index, titlePrefix, status, updatedAt }) => ({
  _id: id,
  slug: id,
  title: { en: `${titlePrefix} ${String(index).padStart(2, '0')}`, ne: index === 1 ? 'ज्योतिष खोजसूचक' : '' },
  subtitle: { en: `Subtitle ${index}` },
  summary: { en: `Searchable summary ${index}` },
  body: { en: `Private-test body ${index}` },
  moduleType,
  ...(lane ? { newsLane: lane } : {}),
  status,
  updatedAt: new Date(updatedAt).toISOString(),
  createdAt: new Date(updatedAt - 1000).toISOString(),
});

 test('admin article list filters and paginates only records in readable workspaces', async (t) => {
  const previousUsers = [...memoryStore.users];
  const previousArticles = [...memoryStore.articles];
  const astrologyManager = {
    _id: 'admin-article-list-astrology', email: 'article-list-astrology@example.test', fullName: 'Astrology manager', role: 'admin', isActive: true,
    adminAccess: { workspaces: ['astrology-knowledge', 'astrology-news'], permissions: ['content.astrology-knowledge.read', 'content.astrology-news.read'] },
  };
  const astrologyNewsReader = {
    _id: 'admin-article-list-news-reader', email: 'article-list-news@example.test', fullName: 'Astrology news reader', role: 'astrologer', isActive: true,
    adminAccess: { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read'] },
  };
  const articleEditor = {
    _id: 'admin-article-list-general-reader', email: 'article-list-general@example.test', fullName: 'General article reader', role: 'content_editor', isActive: true,
    adminAccess: { workspaces: ['articles'], permissions: ['content.articles.read'] },
  };
  const fixtures = [
    ...Array.from({ length: 12 }, (_, offset) => makeArticle({ id: `article-list-knowledge-${offset + 1}`, moduleType: 'astrology_knowledge', index: offset + 1, titlePrefix: 'Astrology Knowledge', status: offset % 2 ? 'draft' : 'published', updatedAt: Date.UTC(2026, 0, offset + 1) })),
    ...Array.from({ length: 12 }, (_, offset) => makeArticle({ id: `article-list-news-${offset + 1}`, lane: 'astrology_news', index: offset + 1, titlePrefix: 'Astrology News', status: offset % 2 ? 'draft' : 'published', updatedAt: Date.UTC(2026, 1, offset + 1) })),
    ...Array.from({ length: 8 }, (_, offset) => makeArticle({ id: `article-list-general-${offset + 1}`, index: offset + 1, titlePrefix: 'General Article', status: 'draft', updatedAt: Date.UTC(2026, 2, offset + 1) })),
    ...Array.from({ length: 8 }, (_, offset) => makeArticle({ id: `article-list-religious-${offset + 1}`, lane: 'religious_news', index: offset + 1, titlePrefix: 'Religious News', status: 'published', updatedAt: Date.UTC(2026, 3, offset + 1) })),
  ];
  fixtures[0].jyotishaType = 'planet';
  fixtures[0].jyotishaDetails = { systemName: 'Parashara', methodologyName: 'Phala Jyotisha', subjectName: 'Rahu' };
  const legacyDraft = makeArticle({ id: 'article-list-legacy-draft', titlePrefix: 'Legacy Article', index: 1, status: 'draft', updatedAt: Date.UTC(2026, 4, 1) });
  delete legacyDraft.status;
  fixtures.push(legacyDraft);
  const baselineGeneralCount = previousArticles.filter((article) => !['astrology_news', 'religious_news'].includes(article.newsLane) && article.moduleType !== 'astrology_knowledge').length;
  memoryStore.users.push(astrologyManager, astrologyNewsReader, articleEditor);
  memoryStore.articles.push(...fixtures);

  t.after(() => {
    memoryStore.users = previousUsers;
    memoryStore.articles = previousArticles;
  });

  await withServer(async (base) => {
    const combinedPageOneResponse = await fetch(`${base}/admin/articles?scope=astrology&sortBy=title_asc&page=1&pageSize=10`, { headers: headersFor(astrologyManager) });
    assert.equal(combinedPageOneResponse.status, 200);
    const combinedPageOne = await combinedPageOneResponse.json();
    assert.equal(combinedPageOne.data.length, 10);
    assert.deepEqual(combinedPageOne.meta.pagination, { page: 1, pageSize: 10, totalItems: 24, totalPages: 3 });
    assert.ok(combinedPageOne.data.every((article) => article.moduleType === 'astrology_knowledge' || article.newsLane === 'astrology_news'));
    assert.equal(combinedPageOne.data[0].title.en, 'Astrology Knowledge 01', 'title sorting is applied before slicing the page');

    const finalPageResponse = await fetch(`${base}/admin/articles?scope=astrology&sortBy=title_asc&page=3&pageSize=10`, { headers: headersFor(astrologyManager) });
    const finalPage = await finalPageResponse.json();
    assert.equal(finalPage.data.length, 4, 'the final page contains only the remaining authorized results');
    assert.deepEqual(finalPage.meta.pagination, { page: 3, pageSize: 10, totalItems: 24, totalPages: 3 });

    const clampedPageResponse = await fetch(`${base}/admin/articles?scope=astrology&page=999&pageSize=10`, { headers: headersFor(astrologyManager) });
    const clampedPage = await clampedPageResponse.json();
    assert.equal(clampedPage.meta.pagination.page, 3, 'out-of-range pages clamp to the last populated page');
    assert.equal(clampedPage.data.length, 4);

    const newsOnlyResponse = await fetch(`${base}/admin/articles?scope=astrology&pageSize=50`, { headers: headersFor(astrologyNewsReader) });
    const newsOnly = await newsOnlyResponse.json();
    assert.equal(newsOnly.meta.pagination.totalItems, 12);
    assert.ok(newsOnly.data.every((article) => article.newsLane === 'astrology_news'), 'combined Astrology scope never leaks unassigned Knowledge records');

    const unrelatedLaneResponse = await fetch(`${base}/admin/articles?newsLane=religious_news`, { headers: headersFor(astrologyManager) });
    const unrelatedLane = await unrelatedLaneResponse.json();
    assert.deepEqual(unrelatedLane.data, [], 'explicit lane filters intersect with workspace permissions');
    assert.equal(unrelatedLane.meta.pagination.totalItems, 0);

    const generalResponse = await fetch(`${base}/admin/articles?pageSize=50`, { headers: headersFor(articleEditor) });
    const general = await generalResponse.json();
    assert.equal(general.meta.pagination.totalItems, baselineGeneralCount + 9);
    assert.ok(general.data.every((article) => article.moduleType !== 'astrology_knowledge' && !article.newsLane), 'general Articles scope excludes Knowledge and both News workspaces');
    const legacyDraftResponse = await fetch(`${base}/admin/articles?status=draft&pageSize=50`, { headers: headersFor(articleEditor) });
    const legacyDraftPage = await legacyDraftResponse.json();
    assert.ok(legacyDraftPage.data.some((article) => article._id === 'article-list-legacy-draft'), 'legacy records without status remain part of the draft filter');

    const searchResponse = await fetch(`${base}/admin/articles?scope=astrology&search=${encodeURIComponent('ज्योतिष खोजसूचक')}&pageSize=50`, { headers: headersFor(astrologyManager) });
    const search = await searchResponse.json();
    assert.equal(search.meta.pagination.totalItems, 2, 'search covers localized titles across both Astrology workspaces');

    const jyotishaMetadataResponse = await fetch(`${base}/admin/articles?scope=astrology&search=Rahu&pageSize=50`, { headers: headersFor(astrologyManager) });
    const jyotishaMetadata = await jyotishaMetadataResponse.json();
    assert.deepEqual(jyotishaMetadata.data.map((article) => article._id), ['article-list-knowledge-1'], 'search includes typed Jyotisha subject metadata');

    const statusResponse = await fetch(`${base}/admin/articles?scope=astrology&status=published&pageSize=50`, { headers: headersFor(astrologyManager) });
    const published = await statusResponse.json();
    assert.equal(published.meta.pagination.totalItems, 12, 'status filtering occurs before the authorized count');
    assert.ok(published.data.every((article) => article.status === 'published'));

    const normalizedResponse = await fetch(`${base}/admin/articles?scope=astrology&sortBy=not-a-sort&pageSize=1000`, { headers: headersFor(astrologyManager) });
    const normalized = await normalizedResponse.json();
    assert.equal(normalized.meta.pagination.pageSize, 100, 'oversized page sizes are bounded');
    assert.equal(normalized.data.length, 24);
  });

  await withServer(async (base) => {
    for (const path of [
      '/admin/articles?page=0',
      '/admin/articles?page=not-a-number',
      '/admin/articles?status=unknown',
      '/admin/articles?scope=not-a-scope',
      '/admin/articles?scope=astrology&newsLane=religious_news',
      `/admin/articles?search=${encodeURIComponent('x'.repeat(81))}`,
      '/admin/articles?search=%00',
    ]) {
      const response = await fetch(`${base}${path}`, { headers: headersFor(astrologyManager) });
      assert.equal(response.status, 400, `${path} is rejected as an invalid filter`);
    }
  });
});

test('Jivan Darshan admin filtering is module-specific and remains intersected with workspace permissions', async (t) => {
  const previousUsers = [...memoryStore.users];
  const previousArticles = [...memoryStore.articles];
  const articleReader = {
    _id: 'admin-jivan-darshan-reader', email: 'jivan-reader@example.test', fullName: 'Jivan editor', role: 'content_editor', isActive: true,
    adminAccess: { workspaces: ['articles'], permissions: ['content.articles.read'] },
  };
  const astrologyNewsReader = {
    _id: 'admin-jivan-darshan-news-reader', email: 'jivan-news-reader@example.test', fullName: 'News editor', role: 'astrologer', isActive: true,
    adminAccess: { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read'] },
  };
  memoryStore.users.push(articleReader, astrologyNewsReader);
  memoryStore.articles.push(
    makeArticle({ id: 'jivan-darshan-one', moduleType: 'jivan_darshan', index: 1, titlePrefix: 'Saint biography', status: 'draft', updatedAt: Date.UTC(2026, 5, 1) }),
    makeArticle({ id: 'jivan-darshan-two', moduleType: 'jivan_darshan', index: 2, titlePrefix: 'Saint teaching', status: 'published', updatedAt: Date.UTC(2026, 5, 2) }),
    makeArticle({ id: 'jivan-darshan-news-lane', lane: 'astrology_news', index: 3, titlePrefix: 'Not Jivan', status: 'published', updatedAt: Date.UTC(2026, 5, 3) }),
  );
  t.after(() => {
    memoryStore.users = previousUsers;
    memoryStore.articles = previousArticles;
  });

  await withServer(async (base) => {
    const response = await fetch(`${base}/admin/articles?moduleType=jivan_darshan&pageSize=50`, { headers: headersFor(articleReader) });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result.data.map((article) => article._id).sort(), ['jivan-darshan-one', 'jivan-darshan-two']);
    assert.ok(result.data.every((article) => article.moduleType === 'jivan_darshan'));

    const deniedScope = await fetch(`${base}/admin/articles?moduleType=jivan_darshan`, { headers: headersFor(astrologyNewsReader) });
    assert.equal(deniedScope.status, 200);
    assert.deepEqual((await deniedScope.json()).data, [], 'the requested module filter cannot grant Article workspace access');

    const invalidModule = await fetch(`${base}/admin/articles?moduleType=unknown-module`, { headers: headersFor(articleReader) });
    assert.equal(invalidModule.status, 400);
  });
});

test('Mongo Article list populates creator and last-editor account labels', async () => {
  const populatedPaths = [];
  const ArticleModel = {
    countDocuments: async () => 1,
    aggregate: () => ({ collation: () => ({ exec: async () => [{ _id: 'article-with-attribution' }] }) }),
    populate: async (documents, paths) => {
      populatedPaths.push(...paths.map((entry) => entry.path));
      return documents;
    },
  };
  const result = await readMongoAdminArticlePagination({
    ArticleModel,
    filter: { status: 'draft' },
    query: parseAdminArticleListQuery({ pageSize: '10' }),
  });

  assert.deepEqual(result.items, [{ _id: 'article-with-attribution' }]);
  assert.ok(populatedPaths.includes('createdBy'));
  assert.ok(populatedPaths.includes('editedBy'));
});

test('Mongo article query helpers keep scope clauses and pagination bounded before retrieval', () => {
  const user = {
    role: 'admin',
    adminAccess: { workspaces: ['astrology-knowledge', 'astrology-news'], permissions: ['content.astrology-knowledge.read', 'content.astrology-news.read'] },
  };
  const query = parseAdminArticleListQuery({ scope: 'astrology', sortBy: 'title_asc', page: '2', pageSize: '25', search: 'needle' });
  const filter = buildAdminArticleMongoFilter({ user, query, matchingAuthorIds: ['author-id'] });
  const serializedFilter = JSON.stringify(filter);
  assert.match(serializedFilter, /astrology_knowledge/);
  assert.match(serializedFilter, /astrology_news/);
  assert.doesNotMatch(serializedFilter, /"newsLane":"religious_news"/, 'no explicit Religious News record branch is admitted');
  assert.match(serializedFilter, /author-id/);
  const pipeline = buildAdminArticleMongoPipeline({ filter, query, page: 2 });
  assert.ok(pipeline.some((stage) => stage.$skip === 25));
  assert.ok(pipeline.some((stage) => stage.$limit === 25));
  assert.ok(pipeline.some((stage) => stage.$sort?._adminListTitleSort === 1));
  const draftFilter = buildAdminArticleMongoFilter({ user, query: parseAdminArticleListQuery({ status: 'draft' }) });
  assert.match(JSON.stringify(draftFilter), /\$exists/);

  const normalized = parseAdminArticleListQuery({ sortBy: 'unsupported', pageSize: '1000' });
  assert.equal(normalized.sortBy, 'updated_desc');
  assert.equal(normalized.pageSize, 100);
});

test('website-page records are restricted to Super Admin even when an editor manages the Articles workspace', () => {
  const page = { moduleType: 'website_page', newsLane: null };
  const editor = { role: 'content_editor', adminAccess: { workspaces: ['articles'], permissions: ['content.articles.manage'] } };
  const superAdmin = { role: 'super_admin' };
  for (const action of ['read', 'create', 'edit', 'approve', 'publish', 'delete']) {
    assert.equal(hasAdminArticlePermission(editor, page, action), false, `ordinary Article permission cannot grant page ${action}`);
    assert.equal(hasAdminArticlePermission(superAdmin, page, action), true, `Super Admin retains page ${action}`);
  }
  const pageQuery = parseAdminArticleListQuery({ moduleType: 'website_page' });
  const editorFilter = buildAdminArticleMongoFilter({ user: editor, query: pageQuery });
  assert.match(JSON.stringify(editorFilter), /"moduleType":\{"\$ne":"website_page"\}/, 'Mongo query path excludes pages for ordinary editors');
  const superAdminFilter = buildAdminArticleMongoFilter({ user: superAdmin, query: pageQuery });
  assert.match(JSON.stringify(superAdminFilter), /"moduleType":"website_page"/, 'Super Admin can select the page-specific CMS filter');
});
