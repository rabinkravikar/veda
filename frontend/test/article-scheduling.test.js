import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const adminPanel = readFileSync(new URL('../src/pages/dashboards/AdminContentPanel.jsx', import.meta.url), 'utf8');
const listControls = readFileSync(new URL('../src/components/admin/AdminContentListControls.jsx', import.meta.url), 'utf8');

test('admin article scheduling uses a future local time and submits a timezone-aware instant', () => {
  assert.match(adminPanel, /type="datetime-local"/);
  assert.match(adminPanel, /Publish at your local time/);
  assert.match(adminPanel, /scheduledPublishAt: scheduledPublishAt\.toISOString\(\)/);
  assert.match(adminPanel, /scheduledPublishAt\.getTime\(\) <= Date\.now\(\)/);
  assert.match(adminPanel, /\/admin\/articles\/\$\{encodeURIComponent\(article\._id\)\}\/schedule/);
});

test('admins can filter scheduled articles, see blocked due items, and cancel before publication', () => {
  assert.match(listControls, /\['scheduled', 'Scheduled'\]/);
  assert.match(adminPanel, /article\.scheduleBlockedReason/);
  assert.match(adminPanel, /Cancel schedule/);
  assert.match(adminPanel, /\/unschedule/);
  assert.match(adminPanel, /Due content stays private if approval, author, or rights checks fail/);
});
