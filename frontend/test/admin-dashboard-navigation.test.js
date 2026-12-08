import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ADMIN_DASHBOARD_NAVIGATION, getAdminDashboardNavigation } from '../src/pages/dashboards/adminDashboardNavigation.js';

const adminDashboardPath = new URL('../src/pages/dashboards/AdminDashboardPage.jsx', import.meta.url);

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
  assert.deepEqual(practitionerIds, []);
});
