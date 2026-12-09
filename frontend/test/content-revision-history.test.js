import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const panelPath = new URL('../src/pages/dashboards/AdminMantraPujaPanel.jsx', import.meta.url);

test('sacred-content CMS exposes server-backed read-only revisions for existing records', async () => {
  const panel = await readFile(panelPath, 'utf8');
  assert.match(panel, /Revision history/);
  assert.match(panel, /ENDPOINTS\[kind\].*\/revisions/);
  assert.match(panel, /Read-only revision history/);
  assert.match(panel, /Restoring a version is not available/);
  assert.match(panel, /historyError/);
  assert.match(panel, /status === 'archived' && !window\.confirm\(/, 'archiving asks for confirmation before changing public visibility');
});
