import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ADMIN_DASHBOARD_NAVIGATION, getAdminDashboardNavigation, hasAdminPermission } from '../src/pages/dashboards/adminDashboardNavigation.js';
import { buildMobileNavigationLinks, DEFAULT_NAVIGATION_STRUCTURE, NAVIGATION_ORDER_IDS, isValidNavigationStructure, normalizeNavigationStructure, orderNavigationItems } from '../src/utils/navigationStructure.js';
import { NAVIGATION_ORDER_IDS as BACKEND_NAVIGATION_ORDER_IDS } from '../../backend/src/config/navigation-structure.js';

const adminDashboardPath = new URL('../src/pages/dashboards/AdminDashboardPage.jsx', import.meta.url);
const navbarPath = new URL('../src/components/common/Navbar.jsx', import.meta.url);

 test('Admin Console section links are unique and each has a stable anchor target', async () => {
  const ids = ADMIN_DASHBOARD_NAVIGATION.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, 'navigation IDs must not collide');
  assert.ok(ADMIN_DASHBOARD_NAVIGATION.every((item) => item.label && item.roles.length > 0));

  const source = await readFile(adminDashboardPath, 'utf8');
  for (const id of ids) {
    assert.ok(source.includes(`id="${id}"`), `missing target for ${id}`);
  }
  assert.match(source, /href=\{`#\$\{item\.id\}`\}/, 'links should use the matching stable target ID');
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

  assert.deepEqual(adminIds, [
    'admin-overview', 'admin-queues', 'admin-practitioner-reviews', 'admin-user-directory',
    'admin-governance', 'admin-articles',
  ]);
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
  assert.ok(getAdminDashboardNavigation('admin').some((item) => item.id === 'admin-queues'), 'unassigned admin keeps legacy role navigation');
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
