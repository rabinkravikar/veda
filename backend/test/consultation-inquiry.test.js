import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('consultation inquiries stay separate, owner-scoped, and pending in temporary SQLite', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-inquiry-test-'));
  const databasePath = path.join(directory, 'inquiries.sqlite');
  try {
    const child = path.resolve(backendRoot, 'test-support/consultation-inquiry-child.js');
    const run = spawnSync(process.execPath, [child], {
      cwd: backendRoot,
      encoding: 'utf8',
      timeout: 30_000,
      env: { ...process.env, NODE_ENV: 'test', MONGODB_URI: '', VEDA_LOCAL_DB_PATH: databasePath },
    });
    assert.equal(run.status, 0, `inquiry HTTP tests failed: ${run.stderr || run.stdout}`);

    const database = new DatabaseSync(databasePath);
    const snapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
    database.close();
    assert.equal(snapshot._localStateVersion, 17);
    assert.equal(snapshot.consultationInquiries.length, 2);
    for (const item of snapshot.consultationInquiries) {
      assert.equal(item.workflowStatus, 'pending');
      assert.equal(item.paymentStatus, 'awaiting_payment');
      assert.equal(item.paymentProviderStatus, 'not_configured');
      assert.equal(item.assignmentStatus, 'unassigned');
      assert.equal(item.appointmentConfirmed, false);
      assert.equal(item.privacyNoticeVersion, 'consultation-inquiry-v1');
      assert.ok(item.privacyAcknowledgedAt);
    }
    const reviewed = snapshot.consultationInquiries.find((item) => item.reviewHistory.length);
    assert.ok(reviewed);
    assert.equal(reviewed.reviewHistory[0].reviewerId, 'inquiry-master');
    assert.equal(snapshot.consultations.length, 0);
    assert.equal(snapshot.paymentRecords.length, 0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
