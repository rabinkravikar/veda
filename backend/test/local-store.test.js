import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');


test('SQLite legacy migration removes only confirmed demo records and preserves owner data', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-dharma-test-'));
  const databasePath = path.join(directory, 'test.sqlite');
  const db = new DatabaseSync(databasePath);
  db.exec(`CREATE TABLE application_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  const snapshot = {
    _localStateVersion: 3,
    users: [
      { _id: 'u_superadmin_1', email: 'superadmin@vedadharma.org', fullName: 'Legacy Demo' },
      { _id: 'owner-user-real', email: 'owner@example.test', fullName: 'Real Owner' },
    ],
    pandits: [{ _id: 'pan_1', user: 'u_superadmin_1' }, { _id: 'owner-pandit', user: 'owner-user-real' }],
    memberships: [{ _id: 'owner-membership', user: 'owner-user-real' }],
    bookings: [{ _id: 'bkg_demo_1' }, { _id: 'owner-booking', seeker: 'owner-user-real' }],
    consultations: [{ _id: 'con_demo_1' }, { _id: 'owner-consultation', seeker: 'owner-user-real' }],
    notifications: [{ _id: 'notif_1', recipient: 'u_superadmin_1' }, { _id: 'owner-notification', recipient: 'owner-user-real' }],
    calendarEvents: [{ _id: 'cal_1' }, { _id: 'owner-event' }],
    paymentRecords: [{ _id: 'owner-payment', user: 'owner-user-real' }],
    activityLogs: [{ _id: 'owner-log', user: 'owner-user-real' }],
    numerologyReports: [
      { _id: 'num-owner-report', user: 'owner-user-real', reportType: 'basic', title: 'Owner report' },
      { _id: 'num-demo-report', user: 'u_seeker_1', reportType: 'basic', title: 'Demo report' },
    ],
    jyotishaReports: [
      { _id: 'jy-owner-report', user: 'owner-user-real', title: 'Owner chart' },
      { _id: 'jy-demo-report', user: 'u_seeker_1', title: 'Demo chart' },
    ],
    numerologyConfigs: [{ configKey: 'default', isVisible: false, displayPrice: 25, currency: 'AED' }],
    articles: [
      { _id: 'art_1', status: 'published', author: 'demo-author', verifiedBy: 'demo-reviewer', isScholarVerified: true },
      { _id: 'owner-article', status: 'published', author: 'owner-user-real', reviewedBy: 'reviewer', isScholarVerified: true },
    ],
  };
  db.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)').run(JSON.stringify(snapshot), new Date().toISOString());
  db.close();

  try {
    const localStoreUrl = new URL('../src/utils/localStore.js', import.meta.url).href;
    const script = `import { initializeLocalStore } from ${JSON.stringify(localStoreUrl)}; initializeLocalStore();`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: backendRoot,
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'test', VEDA_LOCAL_DB_PATH: databasePath },
    });
    assert.equal(run.status, 0, `migration process failed: ${run.stderr || run.stdout}`);

    const migratedDb = new DatabaseSync(databasePath);
    const result = migratedDb.prepare('SELECT payload FROM application_state WHERE id = 1').get();
    const migrated = JSON.parse(result.payload);
    migratedDb.close();

    assert.equal(migrated._localStateVersion, 8);
    assert.deepEqual(migrated.users.map((user) => user._id), ['owner-user-real']);
    assert.deepEqual(migrated.pandits.map((profile) => profile._id), ['owner-pandit']);
    assert.deepEqual(migrated.bookings.map((booking) => booking._id), ['owner-booking']);
    assert.deepEqual(migrated.consultations.map((item) => item._id), ['owner-consultation']);
    assert.deepEqual(migrated.notifications.map((item) => item._id), ['owner-notification']);
    assert.deepEqual(migrated.memberships.map((item) => item._id), ['owner-membership']);
    assert.deepEqual(migrated.paymentRecords.map((item) => item._id), ['owner-payment']);
    assert.deepEqual(migrated.membershipAdminAuditLogs, []);
    assert.deepEqual(migrated.calendarEvents.map((event) => event._id), ['owner-event']);
    assert.deepEqual(migrated.numerologyReports.map((report) => report._id), ['num-owner-report']);
    assert.equal(migrated.numerologyReports[0].user, 'owner-user-real');
    assert.deepEqual(migrated.jyotishaReports.map((report) => report._id), ['jy-owner-report']);
    assert.equal(migrated.jyotishaReports[0].user, 'owner-user-real');
    assert.deepEqual(migrated.numerologyConfigs, [{ configKey: 'default', isVisible: false, displayPrice: 25, currency: 'AED' }]);
    assert.equal(migrated.articles.find((article) => article._id === 'art_1').status, 'draft');
    assert.equal(migrated.articles.find((article) => article._id === 'art_1').author, undefined);
    assert.equal(migrated.articles.find((article) => article._id === 'owner-article').status, 'published');
    assert.equal(statSync(databasePath).mode & 0o777, 0o600);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
