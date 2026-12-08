import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { getAdminDashboardNavigation } from '../src/pages/dashboards/adminDashboardNavigation.js';

const pagePath = new URL('../src/pages/dashboards/AdminDashboardPage.jsx', import.meta.url);
const panelPath = new URL('../src/pages/dashboards/AdminActivityHistoryPanel.jsx', import.meta.url);

test('activity-history navigation and panel are available only to Super Admin', async () => {
  const adminIds = getAdminDashboardNavigation('admin').map((item) => item.id);
  const masterIds = getAdminDashboardNavigation('super_admin').map((item) => item.id);
  assert.ok(masterIds.includes('admin-activity-history'));
  assert.ok(!adminIds.includes('admin-activity-history'));

  const page = await readFile(pagePath, 'utf8');
  assert.match(page, /user\?\.role === 'super_admin' && <div id="admin-activity-history"/);
  assert.match(page, /<AdminActivityHistoryPanel\s*\/>/);

  const panel = await readFile(panelPath, 'utf8');
  assert.match(panel, /setError\(/);
  assert.match(panel, /activityEmpty/);
  assert.match(panel, /activityCoverageNote/);
  assert.match(panel, /ACTIVITY_COLUMNS = \['createdAt', 'actorId', 'actorRole', 'type', 'routeGroup', 'outcome'\]/);
  assert.doesNotMatch(panel, /email|password|accessToken|requestBody/i);
});
