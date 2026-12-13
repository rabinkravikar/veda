import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const files = {
  service: new URL('../src/services/authService.js', import.meta.url),
  panel: new URL('../src/pages/dashboards/ActivityHistoryPanel.jsx', import.meta.url),
  userDashboard: new URL('../src/pages/dashboards/UserDashboardPage.jsx', import.meta.url),
  practitionerDashboard: new URL('../src/pages/dashboards/PanditDashboardPage.jsx', import.meta.url),
  english: new URL('../src/i18n/locales/en.js', import.meta.url),
  nepali: new URL('../src/i18n/locales/ne.js', import.meta.url),
};

test('authenticated activity-history panel is wired into seeker and practitioner dashboards with all UI states', async () => {
  const [service, panel, userDashboard, practitionerDashboard] = await Promise.all([
    readFile(files.service, 'utf8'), readFile(files.panel, 'utf8'),
    readFile(files.userDashboard, 'utf8'), readFile(files.practitionerDashboard, 'utf8'),
  ]);
  assert.match(service, /getMyActivityHistory:\s*\(\)\s*=>\s*apiClient\.get\('\/users\/activity-history'\)/);
  assert.match(panel, /authService\.getMyActivityHistory\(\)/);
  assert.match(panel, /role="status"/);
  assert.match(panel, /role="alert"/);
  assert.match(panel, /activityHistoryEmpty/);
  assert.match(panel, /activityHistoryDescription/);
  assert.match(userDashboard, /<ActivityHistoryPanel\s+accountId=\{user\?\._id\s*\|\|\s*user\?\.id\}/);
  assert.match(practitionerDashboard, /<ActivityHistoryPanel\s+accountId=\{user\?\._id\s*\|\|\s*user\?\.id\}/);
});

test('personal activity panel renders only safe labels and has English and Nepali copy', async () => {
  const [panel, english, nepali] = await Promise.all([
    readFile(files.panel, 'utf8'), readFile(files.english, 'utf8'), readFile(files.nepali, 'utf8'),
  ]);
  assert.doesNotMatch(panel, /actorId|actorName|resourceId|changedFields|requestBody|accessToken/i);
  for (const source of [english, nepali]) {
    assert.match(source, /activityHistoryTitle:/);
    assert.match(source, /activityHistoryDescription:/);
    assert.match(source, /activityHistoryLoading:/);
    assert.match(source, /activityHistoryLoadError:/);
    assert.match(source, /activityHistoryEmpty:/);
    assert.match(source, /activityHistoryRetry:/);
    assert.match(source, /activityHistoryCompleted:/);
    assert.match(source, /activityHistoryFailed:/);
  }
  assert.match(english, /retained for up to 90 days/i);
  assert.match(nepali, /९० दिन/);
});
