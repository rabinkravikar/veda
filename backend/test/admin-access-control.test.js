import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { getAdminAccessRequirement } from '../src/config/admin-access.js';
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
const tokenFor = (user) => signAccessToken(user);
const send = (base, path, { token, method = 'GET', body } = {}) => fetch(`${base}${path}`, {
  method,
  headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test('sacred-content routes map to module-specific actions while retaining shared legacy grants', () => {
  const routes = [
    ['GET', '/sacred/scriptures', 'scriptures', 'read'],
    ['GET', '/sacred/mantras', 'mantras', 'read'],
    ['GET', '/sacred/bhajans', 'bhajans', 'read'],
    ['GET', '/sacred/shlokas', 'shlokas', 'read'],
    ['GET', '/sacred/puja-procedures', 'puja-procedures', 'read'],
    ['GET', '/sacred/bhajans/example/revisions', 'bhajans', 'read'],
    ['POST', '/sacred/bhajans', 'bhajans', 'create'],
    ['PATCH', '/sacred/bhajans/example', 'bhajans', 'edit'],
    ['PATCH', '/sacred/bhajans/example/rights-review', 'bhajans', 'approve'],
    ['PATCH', '/sacred/bhajans/example/review', 'bhajans', 'publish'],
    ['DELETE', '/sacred/bhajans/example', 'bhajans', 'delete'],
  ];
  for (const [method, path, moduleId, action] of routes) {
    const requirement = getAdminAccessRequirement(method, path);
    assert.deepEqual(requirement.anyOf.map((item) => item.permissionId), [`content.${moduleId}.${action}`, `content.${moduleId}.manage`, `content.sacred-content.${action}`, 'content.sacred-content.manage'], `${method} ${path} accepts its exact module action, its module manager, or a legacy broad grant`);
    assert.equal(requirement.anyOf[0].workspaceId, moduleId);
    assert.equal(requirement.anyOf[1].workspaceId, moduleId);
    assert.ok(requirement.anyOf.slice(2).every((item) => item.workspaceId === 'sacred-content'));
  }
});

test('Astrology taxonomy endpoints use a separate branch-management capability', () => {
  for (const [method, path] of [
    ['GET', '/taxonomy/astrology'],
    ['POST', '/taxonomy/astrology'],
    ['PATCH', '/taxonomy/astrology/reorder'],
    ['PATCH', '/taxonomy/astrology/example-node'],
    ['DELETE', '/taxonomy/astrology/example-node'],
  ]) {
    assert.deepEqual(getAdminAccessRequirement(method, path), {
      permissionId: 'content.astrology-taxonomy.manage', workspaceId: 'astrology-taxonomy',
    }, `${method} ${path} is limited to Astrology taxonomy managers`);
  }
  assert.deepEqual(getAdminAccessRequirement('GET', '/taxonomy'), { permissionId: 'content.taxonomy.manage', workspaceId: 'taxonomy' }, 'the existing whole-taxonomy endpoint remains separate');
});

test('Jyotisha template, assignment, and download-audit routes map to the Astrology workspace', () => {
  const routes = [
    ['GET', '/jyotisha-templates'],
    ['POST', '/jyotisha-templates'],
    ['PATCH', '/jyotisha-templates/jyt_example/versions/2'],
    ['POST', '/jyotisha-templates/jyt_example/versions/2/publish'],
    ['GET', '/jyotisha-report-assignments'],
    ['POST', '/jyotisha-report-assignments'],
    ['DELETE', '/jyotisha-report-assignments/jya_example'],
    ['GET', '/jyotisha-report-downloads'],
  ];
  for (const [method, path] of routes) {
    assert.deepEqual(getAdminAccessRequirement(method, path), {
      permissionId: 'admin.astrology.manage', workspaceId: 'astrology',
    }, `${method} ${path} uses the existing Jyotisha workspace mapping`);
  }
});

test('sacred category-option reads use exact Mantra/Puja workspace grants', () => {
  for (const moduleId of ['mantras', 'puja-procedures']) {
    const requirement = getAdminAccessRequirement('GET', `/sacred/category-options/${moduleId}`);
    assert.deepEqual(requirement.anyOf.map((item) => item.permissionId), [
      `content.${moduleId}.read`, `content.${moduleId}.create`, `content.${moduleId}.edit`, `content.${moduleId}.manage`,
      'content.sacred-content.read', 'content.sacred-content.create', 'content.sacred-content.edit', 'content.sacred-content.manage',
    ]);
  }
  assert.equal(getAdminAccessRequirement('GET', '/sacred/category-options/bhajans'), null);
});
test('sacred taxonomy topic-option reads use exact workspace grants', () => {
  for (const moduleId of ['scriptures', 'mantras', 'bhajans', 'shlokas', 'puja-procedures']) {
    const requirement = getAdminAccessRequirement('GET', `/sacred/taxonomy-topics/${moduleId}`);
    assert.deepEqual(requirement.anyOf.map((item) => item.permissionId), [
      `content.${moduleId}.read`, `content.${moduleId}.create`, `content.${moduleId}.edit`, `content.${moduleId}.manage`,
      'content.sacred-content.read', 'content.sacred-content.create', 'content.sacred-content.edit', 'content.sacred-content.manage',
    ]);
    assert.ok(requirement.anyOf.slice(0, 4).every((item) => item.workspaceId === moduleId));
    assert.ok(requirement.anyOf.slice(4).every((item) => item.workspaceId === 'sacred-content'));
  }
  assert.equal(getAdminAccessRequirement('GET', '/sacred/taxonomy-topics/unknown'), null);
});

test('Master Admin can assign an admin account to a limited workspace and permission set', async () => {
  const previousUsers = [...memoryStore.users];
  const previousArticles = [...memoryStore.articles];
  const previousArticleRevisions = [...(memoryStore.articleRevisions || [])];
  const master = { _id: 'access-test-master', email: 'access-master@example.test', fullName: 'Access Master', role: 'super_admin', isActive: true, adminAccess: { permissions: [], workspaces: [] } };
  const legacyAdmin = { _id: 'access-test-legacy-admin', email: 'legacy-admin@example.test', fullName: 'Legacy Admin', role: 'admin', isActive: true };
  const scopedAdmin = { _id: 'access-test-scoped-admin', email: 'scoped-admin@example.test', fullName: 'Scoped Admin', role: 'admin', isActive: true };
  const member = { _id: 'access-test-member', email: 'member@example.test', fullName: 'Member', role: 'user', isActive: true };
  const astrologer = { _id: 'access-test-astrologer', email: 'astrologer@example.test', fullName: 'Astrologer Editor', role: 'astrologer', isActive: true };
  memoryStore.users.push(master, legacyAdmin, scopedAdmin, member, astrologer);
  memoryStore.articles.push(
    { _id: 'access-astro-news', slug: 'access-astro-news', title: { en: 'Astrology news' }, newsLane: 'astrology_news', moduleType: 'blog', status: 'draft', author: 'access-test-astrologer', sourceReferences: ['Test source record'], contentRights: { basis: 'original', translator: 'Test editor' } },
    { _id: 'access-religious-news', slug: 'access-religious-news', title: { en: 'Religious news' }, newsLane: 'religious_news', moduleType: 'blog', status: 'draft' },
    { _id: 'access-astrology-knowledge', slug: 'access-astrology-knowledge', title: { en: 'Astrology knowledge' }, moduleType: 'astrology_knowledge', status: 'draft' },
  );
  try {
    const masterToken = tokenFor(master);
    const legacyToken = tokenFor(legacyAdmin);
    const scopedToken = tokenFor(scopedAdmin);
    const astrologerToken = tokenFor(astrologer);

    await withServer(async (base) => {
      assert.equal((await send(base, '/admin/overview', { token: masterToken })).status, 200, 'Master Admin bypasses an empty personal assignment');
      assert.equal((await send(base, '/admin/overview', { token: legacyToken })).status, 403, 'unassigned admins are denied by default');
      assert.equal((await send(base, '/admin/articles', { token: legacyToken })).status, 403, 'unassigned admin content access is denied until assigned');

      const catalogResponse = await send(base, '/admin/access-control/catalog', { token: masterToken });
      assert.equal(catalogResponse.status, 200);
      const catalog = (await catalogResponse.json()).data;
      assert.deepEqual(catalog.workspaces.map((item) => item.id), ['overview', 'queues', 'articles', 'astrology-knowledge', 'astrology-taxonomy', 'astrology-news', 'religious-news', 'sacred-content', 'scriptures', 'mantras', 'bhajans', 'shlokas', 'puja-procedures']);
      assert.ok(catalog.permissions.some((item) => item.id === 'content.articles.read'));
      assert.ok(catalog.permissions.some((item) => item.id === 'content.articles.approve'));
      assert.ok(catalog.permissions.some((item) => item.id === 'content.articles.publish'));
      assert.ok(catalog.permissions.some((item) => item.id === 'content.articles.manage'));
      assert.ok(catalog.permissions.some((item) => item.id === 'content.astrology-news.read'));
      assert.ok(catalog.permissions.some((item) => item.id === 'content.astrology-news.manage'));
      assert.ok(catalog.permissions.some((item) => item.id === 'content.astrology-taxonomy.manage'));
      assert.ok(catalog.permissions.some((item) => item.id === 'content.religious-news.read'));
      for (const action of ['read', 'create', 'edit', 'approve', 'publish', 'delete']) assert.ok(catalog.permissions.some((item) => item.id === `content.sacred-content.${action}`), `catalog exposes sacred-content ${action}`);
      for (const moduleId of ['scriptures', 'mantras', 'bhajans', 'shlokas', 'puja-procedures']) {
        for (const action of ['read', 'create', 'edit', 'approve', 'publish', 'delete', 'manage']) assert.ok(catalog.permissions.some((item) => item.id === `content.${moduleId}.${action}`), `catalog exposes ${moduleId} ${action}`);
      }
      assert.ok(!catalog.permissions.some((item) => item.id === 'admin.users.manage'), 'ordinary admin cannot be granted Master Admin-only powers');

      const assigned = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['articles'], permissionIds: ['content.articles.read', 'content.articles.create'], assignmentTitle: 'Article editor' },
      });
      assert.equal(assigned.status, 200);
      const assignedAccount = (await assigned.json()).data;
      assert.equal(assignedAccount.adminAccess.assignedBy, master._id);
      assert.equal(assignedAccount.adminAccess.assignmentTitle, 'Article editor');
      assert.deepEqual(assignedAccount.adminAccess.permissions, ['content.articles.read', 'content.articles.create']);
      const currentAccess = await send(base, '/admin/access-control/me', { token: scopedToken });
      assert.equal(currentAccess.status, 200);
      assert.equal((await currentAccess.json()).data.adminAccess.assignmentTitle, 'Article editor', 'authenticated access projection includes assignment display metadata');

      const generalArticles = await send(base, '/admin/articles', { token: scopedToken });
      assert.equal(generalArticles.status, 200, 'assigned article workspace works without reissuing token');
      const generalArticleIds = (await generalArticles.json()).data.map((item) => item._id);
      assert.ok(!generalArticleIds.includes('access-astro-news') && !generalArticleIds.includes('access-religious-news') && !generalArticleIds.includes('access-astrology-knowledge'), 'general Articles access cannot list other workspaces');
      const generalDraft = { slug: 'access-general-create', title: { en: 'General draft' }, body: { en: 'Test-only draft.' } };
      const createdGeneralDraft = await send(base, '/admin/articles', { token: scopedToken, method: 'POST', body: generalDraft });
      assert.equal(createdGeneralDraft.status, 201, await createdGeneralDraft.clone().text());
      const crossScopeDraft = await send(base, '/admin/articles', { token: scopedToken, method: 'POST', body: { ...generalDraft, slug: 'access-general-cross-lane', newsLane: 'astrology_news' } });
      assert.equal(crossScopeDraft.status, 403, 'the general Articles assignment cannot create Astrology News');
      assert.equal((await send(base, '/admin/overview', { token: scopedToken })).status, 403, 'missing permission blocks overview');
      assert.equal((await send(base, '/admin/queues', { token: scopedToken })).status, 403, 'missing workspace blocks queues');
      assert.equal((await send(base, '/admin/unmapped-route', { token: scopedToken })).status, 403, 'unmapped admin routes fail closed for assigned accounts');

      const scopedAstrologerAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['astrology-news'], permissionIds: ['content.astrology-news.read', 'content.astrology-news.create', 'content.astrology-news.approve'] },
      });
      assert.equal(scopedAstrologerAssignment.status, 200, await scopedAstrologerAssignment.clone().text());
      const astrologyRecords = await send(base, '/admin/articles?newsLane=astrology_news', { token: astrologerToken });
      assert.equal(astrologyRecords.status, 200);
      assert.deepEqual((await astrologyRecords.json()).data.map((item) => item._id), ['access-astro-news']);
      const astrologerDraft = { slug: 'access-astrology-news-create', title: { en: 'Astrology News draft' }, body: { en: 'Test-only draft.' }, newsLane: 'astrology_news' };
      const createdAstrologyDraft = await send(base, '/admin/articles', { token: astrologerToken, method: 'POST', body: astrologerDraft });
      assert.equal(createdAstrologyDraft.status, 201, await createdAstrologyDraft.clone().text());
      const approvedAstrologyArticle = await send(base, '/admin/articles/access-astro-news/approve', { token: astrologerToken, method: 'PATCH', body: {} });
      assert.equal(approvedAstrologyArticle.status, 200, await approvedAstrologyArticle.clone().text());
      assert.equal((await approvedAstrologyArticle.json()).data.status, 'approved');
      const deniedPublishWithoutCapability = await send(base, '/admin/articles/access-astro-news/publish', { token: astrologerToken, method: 'PATCH', body: {} });
      assert.equal(deniedPublishWithoutCapability.status, 403, 'approval does not imply publication permission');
      const astrologerPublishAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['astrology-news'], permissionIds: ['content.astrology-news.read', 'content.astrology-news.create', 'content.astrology-news.approve', 'content.astrology-news.publish'] },
      });
      assert.equal(astrologerPublishAssignment.status, 200);
      const publishedAstrologyArticle = await send(base, '/admin/articles/access-astro-news/publish', { token: astrologerToken, method: 'PATCH', body: {} });
      assert.equal(publishedAstrologyArticle.status, 200, await publishedAstrologyArticle.clone().text());
      assert.equal((await publishedAstrologyArticle.json()).data.status, 'published');
      const unpublishedAstrologyArticle = await send(base, '/admin/articles/access-astro-news/unpublish', { token: astrologerToken, method: 'PATCH', body: {} });
      assert.equal(unpublishedAstrologyArticle.status, 200, await unpublishedAstrologyArticle.clone().text());
      assert.equal((await unpublishedAstrologyArticle.json()).data.status, 'approved');
      const crossLaneDraft = await send(base, '/admin/articles', { token: astrologerToken, method: 'POST', body: { ...astrologerDraft, slug: 'access-religious-news-create', newsLane: 'religious_news' } });
      assert.equal(crossLaneDraft.status, 403, 'an Astrology News assignment cannot create Religious News');
      const otherLaneRecords = await send(base, '/admin/articles?newsLane=religious_news', { token: astrologerToken });
      assert.deepEqual((await otherLaneRecords.json()).data, [], 'the astrologer cannot view religious news assigned to another team');
      const crossLaneWrite = await send(base, '/admin/articles/access-religious-news', { token: astrologerToken, method: 'PATCH', body: { title: { en: 'Cross-lane attempt' } } });
      assert.equal(crossLaneWrite.status, 403, 'write actions require their own assigned scope/action');
      const astrologyManagerAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['astrology-news'], permissionIds: ['content.astrology-news.manage'] },
      });
      assert.equal(astrologyManagerAssignment.status, 200, await astrologyManagerAssignment.clone().text());
      const managedAstrologyList = await send(base, '/admin/articles?newsLane=astrology_news', { token: astrologerToken });
      assert.equal(managedAstrologyList.status, 200);
      assert.ok((await managedAstrologyList.json()).data.every((item) => item.newsLane === 'astrology_news'), 'module Manage can view only records in its assigned lane');
      const managedReligiousList = await send(base, '/admin/articles?newsLane=religious_news', { token: astrologerToken });
      assert.deepEqual((await managedReligiousList.json()).data, [], 'Astrology News Manage does not reveal Religious News');
      const managedAstrologyDraft = await send(base, '/admin/articles', { token: astrologerToken, method: 'POST', body: { ...astrologerDraft, slug: 'access-managed-astrology-news-create' } });
      assert.equal(managedAstrologyDraft.status, 201, await managedAstrologyDraft.clone().text());
      const managedCrossLaneDraft = await send(base, '/admin/articles', { token: astrologerToken, method: 'POST', body: { ...astrologerDraft, slug: 'access-managed-religious-news-create', newsLane: 'religious_news' } });
      assert.equal(managedCrossLaneDraft.status, 403, 'Astrology News Manage cannot create Religious News');
      const managedCrossLaneWrite = await send(base, '/admin/articles/access-religious-news', { token: astrologerToken, method: 'PATCH', body: { title: { en: 'Cross-lane manage attempt' } } });
      assert.equal(managedCrossLaneWrite.status, 403, 'Astrology News Manage cannot edit an existing Religious News record');
      const scopedKnowledgeAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['astrology-knowledge'], permissionIds: ['content.astrology-knowledge.read', 'content.astrology-knowledge.edit'] },
      });
      assert.equal(scopedKnowledgeAssignment.status, 200);
      const crossWorkspaceMove = await send(base, '/admin/articles/access-astrology-knowledge', { token: astrologerToken, method: 'PATCH', body: { moduleType: 'blog' } });
      assert.equal(crossWorkspaceMove.status, 403, 'an edit cannot move a scoped article into a workspace the editor cannot edit');
      const astrologyTaxonomyAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['astrology-taxonomy'], permissionIds: ['content.astrology-taxonomy.manage'] },
      });
      assert.equal(astrologyTaxonomyAssignment.status, 200, await astrologyTaxonomyAssignment.clone().text());
      assert.equal((await send(base, '/admin/taxonomy/astrology', { token: astrologerToken })).status, 200, 'the assigned astrologer can access the Astrology-only taxonomy endpoint');
      assert.equal((await send(base, '/admin/taxonomy', { token: astrologerToken })).status, 403, 'the assigned astrologer still cannot access the full taxonomy');
      const sacredContentAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['sacred-content'], permissionIds: ['content.sacred-content.manage'] },
      });
      assert.equal(sacredContentAssignment.status, 200, await sacredContentAssignment.clone().text());
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken })).status, 200, 'assigned astrologer can use the sacred-content workspace');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry', { token: astrologerToken, method: 'PATCH', body: { slug: 'legacy-manage-edit' } })).status, 404, 'legacy manage still authorizes sacred-content edits');

      const setSacredPermissions = (permissionIds) => send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['sacred-content'], permissionIds },
      });
      const readOnlySacred = await setSacredPermissions(['content.sacred-content.read']);
      assert.equal(readOnlySacred.status, 200, await readOnlySacred.clone().text());
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken })).status, 200, 'read grants still allow the assigned list');
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken, method: 'POST', body: {} })).status, 403, 'read alone cannot create');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry', { token: astrologerToken, method: 'PATCH', body: { slug: 'attempted-edit' } })).status, 403, 'read alone cannot edit');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/rights-review', { token: astrologerToken, method: 'PATCH', body: { status: 'pending', note: 'Keep this review pending.' } })).status, 403, 'read alone cannot approve a rights review');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/review', { token: astrologerToken, method: 'PATCH', body: { status: 'published' } })).status, 403, 'read alone cannot publish');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry', { token: astrologerToken, method: 'DELETE' })).status, 403, 'read alone cannot delete');

      const missingReadDependency = await setSacredPermissions(['content.sacred-content.create']);
      assert.equal(missingReadDependency.status, 400, 'write actions cannot be assigned without the required read grant');
      const createOnly = await setSacredPermissions(['content.sacred-content.read', 'content.sacred-content.create']);
      assert.equal(createOnly.status, 200);
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken, method: 'POST', body: {} })).status, 400, 'create grant reaches payload validation rather than being denied by access control');
      const editOnly = await setSacredPermissions(['content.sacred-content.read', 'content.sacred-content.edit']);
      assert.equal(editOnly.status, 200);
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry', { token: astrologerToken, method: 'PATCH', body: { slug: 'edit-check' } })).status, 404, 'edit grant reaches the record lookup');
      const approveOnly = await setSacredPermissions(['content.sacred-content.read', 'content.sacred-content.approve']);
      assert.equal(approveOnly.status, 200);
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/rights-review', { token: astrologerToken, method: 'PATCH', body: { status: 'pending', note: 'Keep this review pending.' } })).status, 404, 'approve grant reaches the rights-review handler');
      const publishOnly = await setSacredPermissions(['content.sacred-content.read', 'content.sacred-content.publish']);
      assert.equal(publishOnly.status, 200);
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/review', { token: astrologerToken, method: 'PATCH', body: { status: 'published' } })).status, 404, 'publish grant reaches the publication handler');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/review', { token: astrologerToken, method: 'PATCH', body: { status: 'invalid-transition' } })).status, 400, 'publish access is checked by route while status validation remains in the handler pipeline');
      const deleteOnly = await setSacredPermissions(['content.sacred-content.read', 'content.sacred-content.delete']);
      assert.equal(deleteOnly.status, 200);
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry', { token: astrologerToken, method: 'DELETE' })).status, 404, 'delete grant reaches the deletion handler');

      const moduleScopedAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['bhajans'], permissionIds: ['content.bhajans.read', 'content.bhajans.create'] },
      });
      assert.equal(moduleScopedAssignment.status, 200, await moduleScopedAssignment.clone().text());
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken })).status, 200, 'the exact module read grant reaches its list route');
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken, method: 'POST', body: {} })).status, 400, 'the exact module create grant reaches handler validation');
      for (const moduleId of ['scriptures', 'mantras', 'shlokas', 'puja-procedures']) {
        assert.equal((await send(base, `/admin/sacred/${moduleId}`, { token: astrologerToken })).status, 403, `${moduleId} is isolated from a Bhajan-only assignment`);
      }
      assert.equal((await send(base, '/admin/sacred/mantras', { token: astrologerToken, method: 'POST', body: {} })).status, 403, 'a Bhajan create grant cannot create a Mantra');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/review', { token: astrologerToken, method: 'PATCH', body: { status: 'published' } })).status, 403, 'module read/create permissions do not imply publishing');
      const moduleMissingRead = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['bhajans'], permissionIds: ['content.bhajans.create'] },
      });
      assert.equal(moduleMissingRead.status, 400, 'module write actions require that module read grant');
      const moduleManageAssignment = await send(base, `/admin/access-control/accounts/${astrologer._id}`, {
        token: masterToken, method: 'PUT', body: { workspaceIds: ['bhajans'], permissionIds: ['content.bhajans.manage'] },
      });
      assert.equal(moduleManageAssignment.status, 200, await moduleManageAssignment.clone().text());
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken })).status, 200, 'module Manage includes View within its workspace');
      assert.equal((await send(base, '/admin/sacred/bhajans', { token: astrologerToken, method: 'POST', body: {} })).status, 400, 'module Manage reaches the Add validation pipeline');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry', { token: astrologerToken, method: 'PATCH', body: { slug: 'manage-edit-check' } })).status, 404, 'module Manage reaches the Edit handler');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/rights-review', { token: astrologerToken, method: 'PATCH', body: { status: 'pending', note: 'Manage test.' } })).status, 404, 'module Manage reaches the Approve handler');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry/review', { token: astrologerToken, method: 'PATCH', body: { status: 'published' } })).status, 404, 'module Manage reaches the Publish handler');
      assert.equal((await send(base, '/admin/sacred/bhajans/missing-entry', { token: astrologerToken, method: 'DELETE' })).status, 404, 'module Manage reaches the Delete handler');
      assert.equal((await send(base, '/admin/sacred/mantras', { token: astrologerToken })).status, 403, 'Bhajan Manage does not grant access to Mantras');
      assert.equal((await send(base, '/admin/sacred/mantras', { token: astrologerToken, method: 'POST', body: {} })).status, 403, 'Bhajan Manage does not grant cross-module creation');

      const queueAssignment = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['queues'], permissionIds: ['admin.queues.read', 'admin.queues.manage'] },
      });
      assert.equal(queueAssignment.status, 200);
      const queueWrite = await send(base, '/admin/queues/booking/missing-record', {
        token: scopedToken,
        method: 'PATCH',
        body: { status: 'confirmed' },
      });
      assert.equal(queueWrite.status, 404, 'the existing queue handler is reached after permission checks');

      const invalidCapability = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['users'], permissionIds: ['admin.users.manage'] },
      });
      assert.equal(invalidCapability.status, 400);
      const workspaceWithoutPermission = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['navigation'], permissionIds: [] },
      });
      assert.equal(workspaceWithoutPermission.status, 400, 'a workspace without an explicit matching permission cannot be assigned');
      const missingDependency = await send(base, `/admin/access-control/accounts/${scopedAdmin._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: ['articles'], permissionIds: ['content.articles.edit'] },
      });
      assert.equal(missingDependency.status, 400);
      const nonAdminTarget = await send(base, `/admin/access-control/accounts/${member._id}`, {
        token: masterToken,
        method: 'PUT',
        body: { workspaceIds: [], permissionIds: [] },
      });
      assert.equal(nonAdminTarget.status, 409);
      const ordinaryUser = await send(base, '/admin/access-control/accounts', { token: tokenFor(member) });
      assert.equal(ordinaryUser.status, 403);

      const changedRole = await send(base, `/admin/users/${scopedAdmin._id}/role`, {
        token: masterToken,
        method: 'PATCH',
        body: { role: 'astrologer' },
      });
      assert.equal(changedRole.status, 200);
      assert.equal(scopedAdmin.role, 'astrologer');
      assert.equal(scopedAdmin.adminAccess, undefined, 'role downgrade clears permissions the new role cannot receive');
      assert.equal((await send(base, '/admin/queues', { token: tokenFor(scopedAdmin) })).status, 403, 'the downgraded account cannot retain queue access');
    });
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.articles.splice(0, memoryStore.articles.length, ...previousArticles);
    memoryStore.articleRevisions = previousArticleRevisions;
  }
});
