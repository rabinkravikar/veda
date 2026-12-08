import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { ACTIVITY_RETENTION_DAYS, recordLocalMutationActivity } from '../src/services/activity-log.service.js';
import { backupLocalDatabase } from '../src/utils/backupLocalStore.js';
import { memoryStore } from '../src/utils/seedData.js';

test('local snapshot backup is consistent, private, integrity-checked, and never overwrites', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-local-backup-'));
  const sourcePath = path.join(directory, 'source.sqlite');
  const destinationPath = path.join(directory, 'backup.sqlite');
  const source = new DatabaseSync(sourcePath);
  source.exec('CREATE TABLE application_state (id INTEGER PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)');
  source.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)').run(JSON.stringify({ users: [], marker: 'test snapshot' }), new Date().toISOString());
  source.close();

  try {
    const actualPath = backupLocalDatabase({ sourcePath, destinationPath });
    assert.equal(actualPath, destinationPath);
    assert.equal(statSync(destinationPath).mode & 0o777, 0o600, 'backup file permissions should be private');
    const backup = new DatabaseSync(destinationPath);
    assert.equal(backup.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.equal(JSON.parse(backup.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload).marker, 'test snapshot');
    backup.close();
    assert.throws(() => backupLocalDatabase({ sourcePath, destinationPath }), /already exists/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('local activity events omit personal/request data and retain only the newest bounded records', () => {
  const previous = memoryStore.activityLogs;
  memoryStore.activityLogs = [];
  try {
    const event = recordLocalMutationActivity({
      method: 'PATCH', routeGroup: 'admin', actorRole: 'super_admin', statusCode: 200,
      userId: 'must-not-be-recorded', ip: '192.0.2.1', body: { email: 'must-not-be-recorded' },
    });
    assert.equal(event.type, 'patch:admin');
    assert.equal(event.outcome, 'success');
    assert.deepEqual(Object.keys(event).sort(), ['_id', 'actorRole', 'createdAt', 'method', 'outcome', 'routeGroup', 'type'].sort());
    assert.equal(JSON.stringify(event).includes('must-not-be-recorded'), false);
    assert.equal(JSON.stringify(event).includes('192.0.2.1'), false);
    const scholarEvent = recordLocalMutationActivity({ method: 'PATCH', routeGroup: 'articles', actorRole: 'vedic_scholar', statusCode: 200 });
    assert.equal(scholarEvent.actorRole, 'vedic_scholar');
    assert.equal(recordLocalMutationActivity({ method: 'GET', routeGroup: 'admin', statusCode: 200 }), null);
    for (let index = 0; index < 1005; index += 1) {
      recordLocalMutationActivity({ method: 'POST', routeGroup: 'users', actorRole: 'user', statusCode: 201 });
    }
    assert.equal(memoryStore.activityLogs.length, 1000);
  } finally {
    memoryStore.activityLogs = previous;
  }
});

test('local activity events older than the 90-day retention window are pruned on the next mutation', () => {
  const previous = memoryStore.activityLogs;
  const now = new Date('2026-12-08T10:00:00.000Z');
  memoryStore.activityLogs = [
    { _id: 'old', createdAt: new Date(now.getTime() - (ACTIVITY_RETENTION_DAYS + 1) * 24 * 60 * 60 * 1000).toISOString() },
    { _id: 'retained', createdAt: new Date(now.getTime() - (ACTIVITY_RETENTION_DAYS - 1) * 24 * 60 * 60 * 1000).toISOString() },
  ];
  try {
    recordLocalMutationActivity({ method: 'POST', routeGroup: 'users', actorRole: 'user', statusCode: 201, at: now });
    assert.equal(memoryStore.activityLogs.length, 2);
    assert.equal(memoryStore.activityLogs[1]._id, 'retained');
    assert.equal(memoryStore.activityLogs.some(({ _id }) => _id === 'old'), false);
    assert.equal(memoryStore.activityLogs[0].createdAt, now.toISOString());
  } finally {
    memoryStore.activityLogs = previous;
  }
});
