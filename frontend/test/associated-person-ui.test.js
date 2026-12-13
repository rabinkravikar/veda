import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';

const dashboardPath = new URL('../src/pages/dashboards/AdminDashboardPage.jsx', import.meta.url);
const panelPath = new URL('../src/pages/dashboards/AdminAssociatedPersonsPanel.jsx', import.meta.url);
const userPanelPath = new URL('../src/components/user/AssociatedPersonManager.jsx', import.meta.url);

test('central profile management is Super Admin-only and has server-versioned edit/archive actions', async () => {
  const [dashboard, panel] = await Promise.all([readFile(dashboardPath, 'utf8'), readFile(panelPath, 'utf8')]);
  assert.match(dashboard, /user\?\.role === 'super_admin' && <div id="admin-associated-persons"[\s\S]*?<AdminAssociatedPersonsPanel \/>/);
  assert.match(panel, /apiClient\.get\('\/admin\/associated-persons'/);
  assert.match(panel, /apiClient\.patch\(`\/admin\/associated-persons/);
  assert.match(panel, /apiClient\.delete\(`\/admin\/associated-persons/);
  assert.match(panel, /version: editing\.version/);
  assert.match(panel, /data: \{ version: person\.version \}/);
  assert.match(panel, /\/history`/);
  assert.match(panel, /revision\.actor\?\.fullName/);
  assert.match(panel, /revision\.createdAt/);
  assert.match(panel, /flex flex-wrap/);
  assert.match(panel, /grid gap-3 sm:grid-cols-2 lg:grid-cols-3/);
});

test('associated profile translation keys are complete and calendar labels distinguish AD from BS', async () => {
  const userPanel = await readFile(userPanelPath, 'utf8');
  const keys = [
    'adminAssociatedTitle', 'adminAssociatedDescription', 'adminAssociatedSearch', 'adminAssociatedSearchPlaceholder',
    'adminAssociatedIncludeArchived', 'adminAssociatedLoading', 'adminAssociatedEmpty', 'adminAssociatedError',
    'adminAssociatedArchived', 'adminAssociatedArchive', 'adminAssociatedArchiveConfirm', 'adminAssociatedUpdated',
    'adminAssociatedArchivedNotice', 'adminAssociatedPage', 'adminAssociatedPrevious', 'adminAssociatedNext',
    'adminAssociatedChangedBy', 'associatedLocationUnverified', 'associatedEditAction', 'calendarAd', 'calendarBs', 'genderAnother',
  ];
  for (const key of keys) {
    assert.equal(typeof en.dashboard[key], 'string', `English ${key} exists`);
    assert.ok(en.dashboard[key].trim(), `English ${key} is not empty`);
    assert.equal(typeof ne.dashboard[key], 'string', `Nepali ${key} exists`);
    assert.ok(ne.dashboard[key].trim(), `Nepali ${key} is not empty`);
  }
  assert.match(ne.dashboard.calendarAd, /ग्रेगोरियन/);
  assert.match(ne.dashboard.calendarBs, /विक्रम संवत्/);
  assert.equal(en.dashboard.associatedEditAction, 'Edit');
  assert.equal(ne.dashboard.associatedEditAction, 'सम्पादन');
  assert.match(userPanel, /genderKeys = \{[\s\S]*another_identity: 'genderAnother'/);
  assert.match(userPanel, /calendarKey/);
  assert.match(userPanel, /associatedEditAction/);
  assert.doesNotMatch(userPanel, /t\('dashboard\.edit'\)/);
});
