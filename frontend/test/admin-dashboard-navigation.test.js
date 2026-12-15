import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ADMIN_DASHBOARD_NAVIGATION, canManageAstrologyTaxonomy, canReadAstrologyNewsWorkspace, canReadAstrologyWorkspace, getAdminDashboardNavigation, hasAdminArticleAction, hasAdminContentPermission, hasAdminPermission, hasAdminSacredContentAction } from '../src/pages/dashboards/adminDashboardNavigation.js';
import { buildMobileNavigationLinks, DEFAULT_NAVIGATION_STRUCTURE, FOOTER_NAVIGATION_IDS, isWebsitePageNavigationId, NAVIGATION_ORDER_IDS, isValidFooterSections, isValidNavigationStructure, normalizeNavigationStructure, orderNavigationItems } from '../src/utils/navigationStructure.js';
import { getAssignedAdminWorkspaceIds, getDashboardPathForRole, hasAssignedAdminWorkspace } from '../src/utils/dashboardAccess.js';
import { DEFAULT_FOOTER_SECTIONS as BACKEND_DEFAULT_FOOTER_SECTIONS, isFooterNavigationId as isBackendFooterNavigationId, NAVIGATION_ORDER_IDS as BACKEND_NAVIGATION_ORDER_IDS } from '../../backend/src/config/navigation-structure.js';

const adminDashboardPath = new URL('../src/pages/dashboards/AdminDashboardPage.jsx', import.meta.url);
const sacredContentPanelPath = new URL('../src/pages/dashboards/AdminMantraPujaPanel.jsx', import.meta.url);
const astrologyContentPanelPath = new URL('../src/pages/dashboards/AdminContentPanel.jsx', import.meta.url);
const calendarEventsPanelPath = new URL('../src/pages/dashboards/AdminCalendarEventsPanel.jsx', import.meta.url);
const navbarPath = new URL('../src/components/common/Navbar.jsx', import.meta.url);
const dashboardLayoutPath = new URL('../src/layouts/DashboardLayout.jsx', import.meta.url);
const authSlicePath = new URL('../src/features/auth/authSlice.js', import.meta.url);
const authStoragePath = new URL('../src/services/auth-storage.js', import.meta.url);

 test('Admin Console section links are unique and each has a stable anchor target', async () => {
  const ids = ADMIN_DASHBOARD_NAVIGATION.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, 'navigation IDs must not collide');
  assert.ok(ADMIN_DASHBOARD_NAVIGATION.every((item) => item.label && item.roles.length > 0));

  const [source, contentPanelSource, calendarEventsSource] = await Promise.all([readFile(adminDashboardPath, 'utf8'), readFile(astrologyContentPanelPath, 'utf8'), readFile(calendarEventsPanelPath, 'utf8')]);
  for (const id of ids) {
    const targetSource = ['admin-astrology-management', 'admin-astrology-news', 'admin-religious-news', 'admin-jivan-darshan'].includes(id) ? contentPanelSource : id === 'admin-calendar-events' ? calendarEventsSource : source;
    assert.ok(targetSource.includes(`id="${id}"`), `missing target for ${id}`);
  }
  assert.match(source, /href=\{`#\$\{item\.id\}`\}/, 'links should use the matching stable target ID');
});

test('calendar lifecycle console is mounted for Super Admin and requires source review to publish', async () => {
  const [dashboard, panel] = await Promise.all([readFile(adminDashboardPath, 'utf8'), readFile(calendarEventsPanelPath, 'utf8')]);
  assert.match(dashboard, /user\?\.role === 'super_admin' && <AdminCalendarEventsPanel \/>/);
  assert.match(panel, /apiClient\.get\('\/admin\/calendar-events'\)/);
  assert.match(panel, /confirmSourceReviewed: true/);
  assert.match(panel, /confirmPublication: true/);
  assert.match(panel, /status !== 'published'/);
  assert.match(panel, /secure storage is configured/);
});

test('frontend navigation IDs and groups match the backend-enforced allowlist exactly', () => {
  assert.deepEqual(NAVIGATION_ORDER_IDS, BACKEND_NAVIGATION_ORDER_IDS);
});

test('mobile menu follows configured groups and renders duplicate top-level/dropdown links only once', () => {
  const links = buildMobileNavigationLinks({
    headerOrder: ['home', 'knowledge', 'calendar', 'pandits', 'services'],
    primaryItems: {
      home: { id: 'home', to: '/' }, calendar: { id: 'calendar', to: '/calendar' }, pandits: { id: 'pandits', to: '/pandits' },
    },
    knowledgeItems: [{ id: 'mantras', to: '/mantras' }, { id: 'scriptures', to: '/scriptures' }],
    serviceItems: [{ id: 'pandits', to: '/pandits' }, { id: 'astrology', to: '/astrology' }, { id: 'calendar', to: '/calendar' }],
  });
  assert.deepEqual(links.map((item) => item.id), ['home', 'mantras', 'scriptures', 'calendar', 'pandits', 'astrology']);
  assert.equal(new Set(links.map((item) => item.id)).size, links.length);
});

test('shared navigation retains keyboard focus, Escape dismissal, and mobile disclosure semantics', async () => {
  const source = await readFile(navbarPath, 'utf8');
  assert.ok(source.includes('aria-haspopup="true"'));
  assert.ok(source.includes('aria-expanded={openDropdown === id}'));
  assert.ok(source.includes('onFocus={() => setOpenDropdown(id)}'));
  assert.ok(source.includes('onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpenDropdown(null); }}'));
  assert.ok(source.includes("event.key === 'Escape'"));
  assert.ok(source.includes('onClick={() => setOpenDropdown(id)}'), 'keyboard activation does not immediately close a focus-opened menu');
  assert.ok(source.includes('aria-expanded={mobileOpen}'));
  assert.ok(source.includes('aria-controls="mobile-navigation-drawer"'));
});

test('Admin navigation exposes only panels available to each existing dashboard role', () => {
  const adminIds = getAdminDashboardNavigation('admin').map((item) => item.id);
  const masterIds = getAdminDashboardNavigation('super_admin').map((item) => item.id);
  const practitionerIds = getAdminDashboardNavigation('astrologer').map((item) => item.id);

  assert.deepEqual(adminIds, [], 'unassigned admins see no privileged workspace by default');
  assert.equal(masterIds.length, ADMIN_DASHBOARD_NAVIGATION.length);
  assert.ok(masterIds.includes('admin-ai-interpretation'));
  assert.ok(!adminIds.includes('admin-ai-interpretation'));
  assert.ok(!adminIds.includes('admin-navigation-structure'));
  assert.ok(masterIds.includes('admin-navigation-structure'));
  assert.ok(masterIds.includes('admin-access-control'));
  assert.deepEqual(practitionerIds, []);
});

test('explicit admin assignments filter navigation and require both permission and workspace', () => {
  const assignment = { workspaces: ['articles'], permissions: ['content.articles.read'] };
  assert.deepEqual(getAdminDashboardNavigation('admin', assignment).map((item) => item.id), ['admin-articles']);
  assert.equal(hasAdminPermission('admin', assignment, 'content.articles.read', 'articles'), true);
  assert.equal(hasAdminPermission('admin', assignment, 'content.articles.edit', 'articles'), false);
  assert.equal(hasAdminPermission('admin', assignment, 'content.articles.read', 'overview'), false);
  assert.deepEqual(getAdminDashboardNavigation('admin'), [], 'unassigned admin does not retain legacy privileged navigation');
  const astrologyNewsAssignment = { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read'] };
  assert.equal(canReadAstrologyNewsWorkspace('astrologer', astrologyNewsAssignment), true);
  assert.equal(canReadAstrologyWorkspace('astrologer', astrologyNewsAssignment), false, 'Astrology News access does not expose the Astrology Knowledge entry');
  assert.deepEqual(getAdminDashboardNavigation('astrologer', astrologyNewsAssignment).map((item) => item.id), ['admin-astrology-news', 'admin-articles'], 'Astrology News access exposes its dedicated entry and scoped editorial workspace');
  const religiousNewsAssignment = { workspaces: ['religious-news'], permissions: ['content.religious-news.read'] };
  assert.deepEqual(getAdminDashboardNavigation('admin', religiousNewsAssignment).map((item) => item.id), ['admin-religious-news', 'admin-articles'], 'Religious News access exposes its dedicated section and scoped editorial workspace');
  assert.equal(getAdminDashboardNavigation('astrologer', { workspaces: ['religious-news'], permissions: [] }).length, 0, 'workspace without permission does not expose Religious News');
  assert.equal(hasAdminContentPermission('astrologer', religiousNewsAssignment, 'astrology-news', 'read'), false, 'Religious News access does not grant Astrology News');
  assert.equal(canReadAstrologyWorkspace('astrologer', { workspaces: ['astrology-news'], permissions: [] }), false, 'workspace without read access does not expose Astrology management');
  assert.equal(canReadAstrologyWorkspace('astrologer', assignment), false, 'general article access alone does not expose Astrology management');
  const astrologyKnowledgeAssignment = { workspaces: ['astrology-knowledge'], permissions: ['content.astrology-knowledge.read'] };
  assert.deepEqual(getAdminDashboardNavigation('astrologer', astrologyKnowledgeAssignment).map((item) => item.id), ['admin-astrology-management', 'admin-articles']);
  const astrologyTaxonomyAssignment = { workspaces: ['astrology-taxonomy'], permissions: ['content.astrology-taxonomy.manage'] };
  assert.equal(canManageAstrologyTaxonomy('astrologer', astrologyTaxonomyAssignment), true);
  assert.equal(canManageAstrologyTaxonomy('astrologer', { workspaces: ['astrology-taxonomy'], permissions: [] }), false);
  assert.deepEqual(getAdminDashboardNavigation('astrologer', astrologyTaxonomyAssignment).map((item) => item.id), ['admin-astrology-taxonomy']);
  const sacredContentAssignment = { workspaces: ['sacred-content'], permissions: ['content.sacred-content.manage'] };
  assert.deepEqual(getAdminDashboardNavigation('astrologer', sacredContentAssignment).map((item) => item.id), ['admin-sacred-content'], 'assigned astrologers see the sacred-content workspace they can manage');
  assert.deepEqual(getAdminDashboardNavigation('content_editor', { workspaces: ['sacred-content'], permissions: [] }), [], 'workspace presence without its permission does not reveal sacred-content navigation');
  const bhajanReader = { workspaces: ['bhajans'], permissions: ['content.bhajans.read'] };
  assert.deepEqual(getAssignedAdminWorkspaceIds(bhajanReader), ['bhajans']);
  assert.equal(getDashboardPathForRole('astrologer', bhajanReader), '/dashboard/admin');
  assert.deepEqual(getAdminDashboardNavigation('astrologer', bhajanReader).map((item) => item.id), ['admin-sacred-content']);
  assert.equal(hasAdminSacredContentAction('astrologer', bhajanReader, 'read'), true);
  assert.equal(hasAdminSacredContentAction('astrologer', bhajanReader, 'read', 'bhajans'), true);
  assert.equal(hasAdminSacredContentAction('astrologer', bhajanReader, 'read', 'mantras'), false, 'module-specific reads do not reveal another sacred-content module');
  assert.equal(hasAdminSacredContentAction('astrologer', bhajanReader, 'create', 'bhajans'), false, 'read does not imply module creation');
  const bhajanEditor = { workspaces: ['bhajans'], permissions: ['content.bhajans.read', 'content.bhajans.create'] };
  assert.equal(hasAdminSacredContentAction('astrologer', bhajanEditor, 'create', 'bhajans'), true);
  assert.equal(hasAdminSacredContentAction('astrologer', bhajanEditor, 'create', 'mantras'), false);
  const bhajanManager = { workspaces: ['bhajans'], permissions: ['content.bhajans.manage'] };
  for (const action of ['read', 'create', 'edit', 'approve', 'publish', 'delete']) {
    assert.equal(hasAdminSacredContentAction('astrologer', bhajanManager, action, 'bhajans'), true, `Manage includes ${action} for Bhajans`);
    assert.equal(hasAdminSacredContentAction('astrologer', bhajanManager, action, 'mantras'), false, `Bhajan Manage does not include ${action} for Mantras`);
  }
  assert.deepEqual(getAdminDashboardNavigation('astrologer', bhajanManager).map((item) => item.id), ['admin-sacred-content']);
});

test('Astrology taxonomy UI reuses the editor with branch-specific routes and an isolated dashboard entry', async () => {
  const [dashboard, panel] = await Promise.all([
    readFile(adminDashboardPath, 'utf8'),
    readFile(new URL('../src/pages/dashboards/AdminTaxonomyPanel.jsx', import.meta.url), 'utf8'),
  ]);
  assert.match(dashboard, /canManageAstrologyTaxonomy && <div id="admin-astrology-taxonomy"[\s\S]*?<AdminTaxonomyPanel scope="astrology" \/>/);
  assert.match(dashboard, /user\?\.role === 'super_admin' && <div id="admin-taxonomy"[\s\S]*?<AdminTaxonomyPanel \/>/, 'the full taxonomy editor remains Master Admin-only');
  assert.match(panel, /taxonomyEndpoint = isAstrologyScope \? '\/admin\/taxonomy\/astrology' : '\/admin\/taxonomy'/);
  assert.match(panel, /other taxonomy sections cannot be viewed or changed here/);
  assert.match(panel, /isAstrologyScope && draft\.level === 'section' && !editingId \? 'astrology'/, 'new Astrology roots use the canonical branch slug');
});

test('sacred-content action grants are individually enforced in navigation and the editor UI', async () => {
  const readOnly = { workspaces: ['sacred-content'], permissions: ['content.sacred-content.read'] };
  assert.deepEqual(getAdminDashboardNavigation('astrologer', readOnly).map((item) => item.id), ['admin-sacred-content']);
  assert.equal(hasAdminSacredContentAction('astrologer', readOnly, 'read'), true);
  for (const action of ['create', 'edit', 'approve', 'publish', 'delete']) assert.equal(hasAdminSacredContentAction('astrologer', readOnly, action), false, `${action} is not inherited from read access`);
  const editor = { workspaces: ['sacred-content'], permissions: ['content.sacred-content.read', 'content.sacred-content.edit'] };
  assert.equal(hasAdminSacredContentAction('astrologer', editor, 'edit'), true);
  assert.equal(hasAdminSacredContentAction('astrologer', editor, 'publish'), false);
  const legacy = { workspaces: ['sacred-content'], permissions: ['content.sacred-content.manage'] };
  for (const action of ['read', 'create', 'edit', 'approve', 'publish', 'delete']) assert.equal(hasAdminSacredContentAction('astrologer', legacy, action), true, 'legacy manage assignments retain full access');
  assert.equal(hasAdminSacredContentAction('astrologer', legacy, 'delete', 'puja-procedures'), true, 'legacy grants continue authorizing each new module scope');

  const astrologyPanel = await readFile(astrologyContentPanelPath, 'utf8');
  assert.match(astrologyPanel, /id="admin-astrology-management"/, 'the direct dashboard entry lands on a focused Astrology content area');
  assert.match(astrologyPanel, /value="astrology">Astrology Knowledge & News/, 'the focused view can filter the existing Astrology records');
  assert.match(astrologyPanel, /canCreateAstrologyKnowledge &&/, 'Astrology Knowledge creation remains permission-gated');
  assert.match(astrologyPanel, /id="admin-religious-news"/, 'the direct Religious News entry has a dedicated section target');
  assert.match(astrologyPanel, /window\.location\.hash === '#admin-religious-news'/, 'opening the section filters the existing CMS to the Religious News lane');
  assert.match(astrologyPanel, /canCreateReligiousNews &&/, 'Religious News draft creation remains permission-gated');
  assert.match(astrologyPanel, /id="admin-astrology-news"/, 'the direct Astrology News entry has a dedicated section target');
  assert.match(astrologyPanel, /window\.location\.hash === '#admin-astrology-news'/, 'opening the section filters the existing CMS to the Astrology News lane');
  assert.match(astrologyPanel, /canCreateAstrologyNews &&/, 'Astrology News draft creation remains permission-gated');
  assert.match(astrologyPanel, /id="admin-jivan-darshan"/, 'Jivan Darshan has a direct CMS section');
  assert.match(astrologyPanel, /window\.location\.hash === '#admin-jivan-darshan'/, 'the direct Jivan Darshan entry filters the existing CMS');
  assert.match(astrologyPanel, /canCreateJivanDarshan &&/, 'Jivan Darshan draft creation remains permission-gated');
  assert.match(astrologyPanel, /const showLaneFilter = \(value\) => \{\s*setLaneFilter\(value\);\s*setModuleTypeFilter\('all'\);/, 'switching to an Astrology or News lane clears any stale module filter');
  assert.match(astrologyPanel, /onClick=\{\(\) => showLaneFilter\('astrology_news'\)\}/);
  assert.match(astrologyPanel, /onClick=\{\(\) => showLaneFilter\('religious_news'\)\}/);
  assert.match(astrologyPanel, /onClick=\{showJivanDarshanFilter\}/, 'Jivan Darshan has a dedicated module filter');
  const panel = await readFile(sacredContentPanelPath, 'utf8');
  assert.match(panel, /\(canCreate \|\| \(editingId && canEdit\)\)/, 'only create/edit users receive the editor form');
  assert.match(panel, /workspaceId: 'bhajans'/, 'each sacred-content type has an independent workspace scope');
  assert.match(panel, /visibleKinds\.map\(/, 'tabs expose only modules with explicit read access');
  assert.match(panel, /const visibleRecords = canRead && recordsKind === kind \? records : \[\]/, 'records from a previously selected or unauthorized module stay hidden');
  assert.match(panel, /canApprove && selectedRightsRecord/, 'rights-review tools require approval permission');
  assert.match(panel, /canPublish && record\.status !== 'published'/, 'publication actions require publish permission');
  assert.match(panel, /canDelete && record\.status !== 'published'/, 'delete actions require delete permission');
});

test('article actions require the exact record workspace, not a generic Articles permission fallback', () => {
  const generalOnly = {
    workspaces: ['articles', 'astrology-news'],
    permissions: ['content.articles.read', 'content.articles.edit', 'content.astrology-news.read'],
  };
  assert.equal(hasAdminArticleAction('admin', generalOnly, { moduleType: 'blog' }, 'edit'), true);
  assert.equal(hasAdminArticleAction('admin', generalOnly, { moduleType: 'jivan_darshan' }, 'edit'), true, 'Jivan Darshan reuses general Article permissions for its own records');
  assert.equal(hasAdminArticleAction('admin', generalOnly, { newsLane: 'astrology_news', moduleType: 'blog' }, 'edit'), false);
  assert.equal(hasAdminArticleAction('admin', generalOnly, { newsLane: 'religious_news', moduleType: 'blog' }, 'edit'), false);
  assert.equal(hasAdminArticleAction('admin', generalOnly, { moduleType: 'astrology_knowledge' }, 'edit'), false);
  const newsOnly = { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read', 'content.astrology-news.edit'] };
  assert.equal(hasAdminArticleAction('astrologer', newsOnly, { moduleType: 'jivan_darshan' }, 'edit'), false, 'Astrology News permission does not grant Jivan Darshan record access');
  const astrologyEditor = {
    ...generalOnly,
    permissions: [...generalOnly.permissions, 'content.astrology-news.edit'],
  };
  assert.equal(hasAdminArticleAction('astrologer', astrologyEditor, { newsLane: 'astrology_news' }, 'edit'), true);
  const legacyReviewer = { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read', 'content.astrology-news.review'] };
  assert.equal(hasAdminArticleAction('astrologer', legacyReviewer, { newsLane: 'astrology_news' }, 'approve'), true);
  assert.equal(hasAdminArticleAction('astrologer', legacyReviewer, { newsLane: 'astrology_news' }, 'publish'), false, 'legacy review permission cannot publish');
  const separatePublisher = { workspaces: ['astrology-news'], permissions: ['content.astrology-news.read', 'content.astrology-news.approve', 'content.astrology-news.publish'] };
  assert.equal(hasAdminArticleAction('astrologer', separatePublisher, { newsLane: 'astrology_news' }, 'approve'), true);
  assert.equal(hasAdminArticleAction('astrologer', separatePublisher, { newsLane: 'astrology_news' }, 'publish'), true);
  const astrologyNewsManager = { workspaces: ['astrology-news'], permissions: ['content.astrology-news.manage'] };
  for (const action of ['read', 'create', 'edit', 'approve', 'publish', 'delete']) {
    assert.equal(hasAdminArticleAction('astrologer', astrologyNewsManager, { newsLane: 'astrology_news' }, action), true, `Astrology News Manage includes ${action}`);
    assert.equal(hasAdminArticleAction('astrologer', astrologyNewsManager, { newsLane: 'religious_news' }, action), false, `Astrology News Manage does not include ${action} for Religious News`);
  }
  const astrologyManagerNavigation = getAdminDashboardNavigation('astrologer', astrologyNewsManager).map((item) => item.id);
  assert.ok(astrologyManagerNavigation.includes('admin-astrology-news'), 'Manage opens the assigned Astrology News workspace');
  assert.ok(astrologyManagerNavigation.includes('admin-articles'), 'Manage opens the shared editorial interface with scoped records');
});

test('scoped content Manage enables editor actions only within its assigned workspace', async () => {
  const articleManager = { workspaces: ['articles'], permissions: ['content.articles.manage'] };
  assert.equal(hasAdminContentPermission('admin', articleManager, 'articles', 'create'), true);
  assert.equal(hasAdminContentPermission('admin', articleManager, 'articles', 'edit'), true);
  assert.equal(hasAdminContentPermission('admin', articleManager, 'articles', 'read'), true);
  assert.equal(hasAdminContentPermission('admin', articleManager, 'articles', 'manage'), true);
  assert.equal(hasAdminContentPermission('admin', articleManager, 'astrology-news', 'create'), false);

  const newsManager = { workspaces: ['astrology-news'], permissions: ['content.astrology-news.manage'] };
  assert.equal(hasAdminContentPermission('astrologer', newsManager, 'astrology-news', 'create'), true);
  assert.equal(hasAdminContentPermission('astrologer', newsManager, 'religious-news', 'create'), false);

  const panel = await readFile(astrologyContentPanelPath, 'utf8');
  assert.match(panel, /hasContentPermission = \(scope, action\) => hasAdminContentPermission/);
  assert.match(panel, /const canCreate = \['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'\]\.some\(\(scope\) => \{\s*return hasContentPermission\(scope, 'create'\);/);
  assert.match(panel, /const canEdit = \['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'\]\.some\(\(scope\) => hasContentPermission\(scope, 'edit'\)\)/);
});

test('footer sections use unique allowlisted pages and legacy navigation migration preserves order', () => {
  assert.ok(FOOTER_NAVIGATION_IDS.includes('religion-news'));
  assert.ok(FOOTER_NAVIGATION_IDS.includes('jivan-darshan'));
  const shastraSection = DEFAULT_NAVIGATION_STRUCTURE.footerSections.find((section) => section.id === 'shastra-sadhana');
  const backendShastraSection = BACKEND_DEFAULT_FOOTER_SECTIONS.find((section) => section.id === 'shastra-sadhana');
  assert.ok(['religion-news', 'jivan-darshan'].every((id) => shastraSection.itemIds.includes(id)), 'Dharmik News and Jivan Darshan are linked under Shastra & Sadhana');
  assert.deepEqual(shastraSection, backendShastraSection, 'frontend and backend defaults keep the same Shastra & Sadhana grouping');
  const pageId = 'website-page--about-the-founder';
  assert.equal(isWebsitePageNavigationId(pageId), true);
  assert.equal(isBackendFooterNavigationId(pageId), true, 'backend and frontend accept the same safe dynamic page ID');
  assert.equal(isWebsitePageNavigationId('website-page--x'), false, 'dynamic IDs must contain a valid CMS slug');
  const customFooter = [{ id: 'saint-stories', title: { en: 'Saint stories', ne: 'सन्तका कथा', hi: 'संत कथाएँ', sa: 'सन्तकथाः' }, itemIds: ['religion-news', 'jivan-darshan', pageId] }];
  assert.equal(isValidFooterSections(customFooter), true);
  assert.equal(isValidFooterSections([{ ...customFooter[0], itemIds: ['jivan-darshan', 'jivan-darshan'] }]), false, 'one public page cannot be duplicated');
  assert.equal(isValidFooterSections([{ ...customFooter[0], itemIds: ['https://outside.example'] }]), false, 'arbitrary external destinations are rejected');

  const legacyKnowledgeOrder = NAVIGATION_ORDER_IDS.knowledgeOrder.filter((id) => !['jivan-darshan', 'astrology-news'].includes(id)).reverse();
  const legacy = {
    headerOrder: [...NAVIGATION_ORDER_IDS.headerOrder],
    knowledgeOrder: legacyKnowledgeOrder,
    servicesOrder: [...NAVIGATION_ORDER_IDS.servicesOrder],
    sidebarOrder: [...NAVIGATION_ORDER_IDS.sidebarOrder],
  };
  const expected = [...legacyKnowledgeOrder];
  expected.splice(expected.indexOf('religion-news') + 1, 0, 'jivan-darshan');
  expected.splice(expected.indexOf('jivan-darshan') + 1, 0, 'astrology-news');
  const migrated = normalizeNavigationStructure(legacy);
  assert.deepEqual(migrated.knowledgeOrder, expected, 'new public pages are added without reordering the existing links');
  assert.deepEqual(migrated.footerSections, DEFAULT_NAVIGATION_STRUCTURE.footerSections, 'legacy settings receive safe default footer sections');
});

test('public navigation config accepts only complete permutations and preserves all fixed items on fallback', () => {
  assert.equal(isValidNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE), true);
  const changed = { ...normalizeNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE), headerOrder: [...NAVIGATION_ORDER_IDS.headerOrder].reverse() };
  assert.equal(isValidNavigationStructure(changed), true);
  assert.equal(isValidNavigationStructure({ ...changed, href: 'javascript:alert(1)' }), false);
  assert.equal(isValidNavigationStructure({ ...changed, knowledgeOrder: ['scriptures'] }), false);
  assert.deepEqual(normalizeNavigationStructure({ headerOrder: ['invented-route'] }), normalizeNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE));

  const items = [{ id: 'a', to: '/a' }, { id: 'b', to: '/b' }, { id: 'c', to: '/c' }];
  assert.deepEqual(orderNavigationItems(items, ['c', 'a', 'b']).map((item) => item.id), ['c', 'a', 'b']);
  assert.deepEqual(orderNavigationItems(items, ['c', 'missing']).map((item) => item.id), ['c', 'a', 'b'], 'unknown or missing IDs cannot hide any existing link');
});

test('assigned staff can enter the admin console and see only matching assigned workspaces', async () => {
  const assigned = { workspaces: ['articles', 'astrology-news'], permissions: ['content.articles.read', 'content.astrology-news.edit'] };
  assert.equal(hasAssignedAdminWorkspace(assigned), true);
  assert.deepEqual(getAssignedAdminWorkspaceIds(assigned), ['articles', 'astrology-news']);
  assert.equal(getDashboardPathForRole('astrologer', assigned), '/dashboard/admin');
  assert.equal(getDashboardPathForRole('astrologer', null), '/dashboard/practitioner');
  assert.equal(getDashboardPathForRole('admin', null), '/dashboard/practitioner');
  assert.equal(getDashboardPathForRole('super_admin', null), '/dashboard/admin');
  assert.equal(hasAssignedAdminWorkspace({ workspaces: ['articles'], permissions: ['content.astrology-news.read'] }), false, 'a permission for a different workspace cannot expose the admin console');

  const [navbarSource, layoutSource, adminSource, authSliceSource, authStorageSource] = await Promise.all([
    readFile(navbarPath, 'utf8'), readFile(dashboardLayoutPath, 'utf8'), readFile(adminDashboardPath, 'utf8'), readFile(authSlicePath, 'utf8'), readFile(authStoragePath, 'utf8'),
  ]);
  assert.equal((navbarSource.match(/getDashboardPathForRole\(user\.role, user\.adminAccess\)/g) || []).length, 2);
  assert.match(layoutSource, /assignedWorkspaceIds\.map/);
  assert.match(layoutSource, /if \(item\.id === 'admin-console'\) return canOpenAdminConsole/);
  assert.match(adminSource, /hasAssignedAdminWorkspace\(effectiveAdminAccess\)/);
  assert.match(adminSource, /noAssignedWorkspaceTitle/);
  assert.match(layoutSource, /dispatch\(fetchCurrentAdminAccess\(userId\)\)/);
  assert.match(layoutSource, /window\.addEventListener\('focus', refreshAssignment\)/);
  assert.match(authSliceSource, /fetchCurrentAdminAccess\.fulfilled/);
  assert.match(authSliceSource, /localStorage\.setItem\(AUTH_USER_KEY, JSON\.stringify\(state\.user\)\)/);
  assert.match(authStorageSource, /export const AUTH_USER_KEY = 'vd_user';/);
  assert.match(adminSource, /const effectiveAdminAccess = user\?\.adminAccess \?\? null/);
});

test('Super Admin has direct Astrologer Desk access through the existing protected practitioner route', async () => {
  const [layoutSource, routerSource] = await Promise.all([
    readFile(dashboardLayoutPath, 'utf8'),
    readFile(new URL('../src/routes/AppRouter.jsx', import.meta.url), 'utf8'),
  ]);
  assert.match(layoutSource, /id: 'astrologer-desk',[\s\S]*?to: '\/dashboard\/practitioner',[\s\S]*?label: t\('shell\.dashboard\.astrologerDesk'\)/);
  assert.match(layoutSource, /id: 'astrologer-desk',[\s\S]*?roles: \['super_admin'\]/);
  assert.match(layoutSource, /sidebarOrder\.splice\(practitionerDeskIndex < 0 \? sidebarOrder\.length : practitionerDeskIndex \+ 1, 0, 'astrologer-desk'\)/);
  assert.match(layoutSource, /key=\{item\.id\}/, 'the shortcut and existing desk route have distinct stable navigation keys');
  assert.match(routerSource, /path="practitioner"[\s\S]*?'super_admin'[\s\S]*?<PanditDashboardPage \/>/);
});
