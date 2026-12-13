import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');


test('SQLite legacy migration preserves every saved record regardless of legacy-looking IDs or slugs', () => {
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
    associatedPersons: [{ _id: 'ap-existing', owner: 'owner-user-real', name: 'Preserved profile', version: 2, isDeleted: false }],
    associatedPersonRevisions: [{ _id: 'apr-existing', person: 'ap-existing', owner: 'owner-user-real', version: 2, action: 'updated', snapshot: { name: 'Preserved profile' } }],
    pandits: [{ _id: 'pan_1', user: 'u_superadmin_1' }, { _id: 'owner-pandit', user: 'owner-user-real' }],
    memberships: [{ _id: 'owner-membership', user: 'owner-user-real' }],
    bookings: [{ _id: 'bkg_demo_1' }, { _id: 'owner-booking', seeker: 'owner-user-real' }],
    consultations: [{ _id: 'con_demo_1' }, { _id: 'owner-consultation', seeker: 'owner-user-real' }],
    notifications: [{ _id: 'notif_1', recipient: 'u_superadmin_1' }, { _id: 'owner-notification', recipient: 'owner-user-real' }],
    calendarEvents: [{ _id: 'cal_1' }, { _id: 'owner-event' }],
    paymentRecords: [{ _id: 'owner-payment', user: 'owner-user-real' }],
    activityLogs: [
      { _id: 'owner-log', user: 'owner-user-real', createdAt: new Date().toISOString() },
      { _id: 'legacy-looking-log', user: 'u_seeker_1', createdAt: new Date().toISOString() },
    ],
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
    scriptures: [{ _id: 'owner-scripture', slug: 'preserve-scripture', status: 'published', reviewedBy: 'legacy-reviewer', publishedAt: '2025-05-01T12:00:00.000Z', title: { en: 'Preserved title' } }],
    mantras: [
      { _id: 'man_gayatri', slug: 'owner-created-slug', status: 'draft', text: 'preserve record' },
      { _id: 'owner-mantra', slug: 'gayatri-mantra', status: 'published', text: 'preserve slug collision' },
    ],
    pujas: [
      { _id: 'puja_nitya', slug: 'owner-created-puja', status: 'draft', steps: ['preserve record'] },
      { _id: 'owner-puja', slug: 'nitya-panchopachara-puja', status: 'published', steps: ['preserve slug collision'] },
    ],
    shlokas: [{ _id: 'shl_gita_2_47', status: 'draft', sanskrit: 'preserve record' }],
    bhajans: [{ _id: 'legacy-bhajan', slug: 'preserve-bhajan', status: 'draft', lyrics: 'preserve record' }, { _id: 'reviewed-bhajan', slug: 'already-reviewed-bhajan', status: 'published', rightsReview: { status: 'reviewed', reviewerId: 'human-reviewer', sourceEdition: 'Existing edition' } }],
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

    assert.equal(migrated._localStateVersion, 22);
    for (const key of ['users', 'associatedPersons', 'associatedPersonRevisions', 'pandits', 'memberships', 'bookings', 'consultations', 'notifications', 'calendarEvents', 'paymentRecords', 'activityLogs', 'numerologyReports', 'jyotishaReports', 'numerologyConfigs', 'articles']) {
      assert.deepEqual(migrated[key], snapshot[key], `${key} records must remain unchanged`);
    }
    assert.deepEqual(migrated.users.map((user) => user._id), ['u_superadmin_1', 'owner-user-real']);
    assert.deepEqual(migrated.pandits.map((profile) => profile._id), ['pan_1', 'owner-pandit']);
    assert.deepEqual(migrated.bookings.map((booking) => booking._id), ['bkg_demo_1', 'owner-booking']);
    assert.deepEqual(migrated.consultations.map((item) => item._id), ['con_demo_1', 'owner-consultation']);
    assert.deepEqual(migrated.notifications.map((item) => item._id), ['notif_1', 'owner-notification']);
    assert.deepEqual(migrated.memberships.map((item) => item._id), ['owner-membership']);
    assert.deepEqual(migrated.paymentRecords.map((item) => item._id), ['owner-payment']);
    assert.deepEqual(migrated.membershipAdminAuditLogs, []);
    assert.deepEqual(migrated.contactInquiries, []);
    assert.deepEqual(migrated.contentTaxonomyNodes, []);
    assert.deepEqual(migrated.contentEntitlements, []);
    assert.deepEqual(migrated.consultationInquiries, []);
    assert.deepEqual(migrated.homepageModuleOrderRevisions, []);
    assert.deepEqual(migrated.navigationConfigRevisions, []);
    assert.deepEqual(migrated.activityLogs.map((record) => record._id), ['owner-log', 'legacy-looking-log']);
    assert.deepEqual(migrated.calendarEvents.map((event) => event._id), ['cal_1', 'owner-event']);
    assert.deepEqual(migrated.numerologyReports.map((report) => report._id), ['num-owner-report', 'num-demo-report']);
    assert.deepEqual(migrated.jyotishaReports.map((report) => report._id), ['jy-owner-report', 'jy-demo-report']);
    assert.deepEqual(migrated.numerologyConfigs, [{ configKey: 'default', isVisible: false, displayPrice: 25, currency: 'AED' }]);
    assert.equal(migrated.articles.find((article) => article._id === 'art_1').status, 'published');
    assert.equal(migrated.articles.find((article) => article._id === 'art_1').author, 'demo-author');
    assert.equal(migrated.articles.find((article) => article._id === 'art_1').verifiedBy, 'demo-reviewer');
    assert.equal(migrated.articles.find((article) => article._id === 'owner-article').status, 'published');
    const bhajansWithoutReview = migrated.bhajans.map(({ rightsReview, ...record }) => record);
    const originalBhajansWithoutReview = snapshot.bhajans.map(({ rightsReview, ...record }) => record);
    assert.deepEqual(bhajansWithoutReview, originalBhajansWithoutReview, 'Bhajan content, IDs, and publication state stay unchanged');
    assert.equal(migrated.bhajans[0].rightsReview.status, 'pending');
    assert.equal(migrated.bhajans[0].rightsReview.history[0].actorId, 'system:migration-v19');
    assert.deepEqual(migrated.bhajans[1].rightsReview, snapshot.bhajans[1].rightsReview, 'an existing human rights-review record is preserved exactly');
    for (const collection of ['scriptures', 'mantras', 'pujas', 'shlokas']) {
      const withoutRightsReview = migrated[collection].map(({ rightsReview, ...record }) => record);
      assert.deepEqual(withoutRightsReview, snapshot[collection], `${collection} content and pre-existing publication fields must be preserved`);
      for (const record of migrated[collection]) {
        assert.equal(record.rightsReview.status, 'pending');
        assert.equal(record.rightsReview.reviewerId, '');
        assert.equal(record.rightsReview.reviewedAt, null);
        assert.equal(record.rightsReview.history[0].eventType, 'created');
        assert.equal(record.rightsReview.history[0].actorId, 'system:migration-v12');
      }
    }
    assert.equal(migrated.scriptures[0].status, 'published', 'migration must not rewrite legacy publication state');
    assert.equal(migrated.scriptures[0].reviewedBy, 'legacy-reviewer');
    assert.equal(migrated.scriptures[0].publishedAt, '2025-05-01T12:00:00.000Z');
    assert.equal(statSync(databasePath).mode & 0o777, 0o600);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('SQLite startup prunes activity events outside the retention window before persisting', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-activity-retention-'));
  const databasePath = path.join(directory, 'activity.sqlite');
  const now = Date.now();
  const oldEvent = { _id: 'old-event', createdAt: new Date(now - 91 * 24 * 60 * 60 * 1000).toISOString() };
  const currentEvent = { _id: 'current-event', createdAt: new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString() };
  const db = new DatabaseSync(databasePath);
  db.exec('CREATE TABLE application_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)');
  db.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)')
    .run(JSON.stringify({ _localStateVersion: 9, activityLogs: [oldEvent, currentEvent] }), new Date(now).toISOString());
  db.close();

  try {
    const localStoreUrl = new URL('../src/utils/localStore.js', import.meta.url).href;
    const script = `import { initializeLocalStore } from ${JSON.stringify(localStoreUrl)}; initializeLocalStore();`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: backendRoot,
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'test', VEDA_LOCAL_DB_PATH: databasePath },
    });
    assert.equal(run.status, 0, `local store startup failed: ${run.stderr || run.stdout}`);
    const migratedDb = new DatabaseSync(databasePath);
    const migrated = JSON.parse(migratedDb.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
    migratedDb.close();
    assert.deepEqual(migrated.activityLogs, [currentEvent]);
    assert.deepEqual(migrated.associatedPersons, []);
    assert.deepEqual(migrated.associatedPersonRevisions, []);
    assert.equal(migrated._localStateVersion, 22);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('in-app notification creation is persisted in the local SQLite snapshot', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-notification-persistence-'));
  const databasePath = path.join(directory, 'notifications.sqlite');
  try {
    const localStoreUrl = new URL('../src/utils/localStore.js', import.meta.url).href;
    const notificationServiceUrl = new URL('../src/services/notification.service.js', import.meta.url).href;
    const script = `import { initializeLocalStore } from ${JSON.stringify(localStoreUrl)};
import { createInAppNotification } from ${JSON.stringify(notificationServiceUrl)};
initializeLocalStore();
const notice = await createInAppNotification({ recipient: 'notification-persistence-owner', type: 'consultation_update', title: { en: 'Assignment', ne: 'जिम्मेवारी' }, message: { en: 'A specialist was assigned.', ne: 'विशेषज्ञ तोकियो।' } });
if (!notice) throw new Error('Notification was not created');`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: backendRoot,
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'test', MONGODB_URI: '', VEDA_LOCAL_DB_PATH: databasePath },
    });
    assert.equal(run.status, 0, `notification persistence process failed: ${run.stderr || run.stdout}`);

    const database = new DatabaseSync(databasePath);
    const stored = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
    database.close();
    const notice = stored.notifications.find((item) => item.recipient === 'notification-persistence-owner');
    assert.ok(notice);
    assert.equal(notice.type, 'consultation_update');
    assert.equal(notice.isRead, false);
    assert.equal(notice.title.en, 'Assignment');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('SQLite local snapshot persists explicit admin workspace assignments without rewriting legacy users', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-admin-access-persistence-'));
  const databasePath = path.join(directory, 'access.sqlite');
  try {
    const localStoreUrl = new URL('../src/utils/localStore.js', import.meta.url).href;
    const accessServiceUrl = new URL('../src/services/admin-access.service.js', import.meta.url).href;
    const seedDataUrl = new URL('../src/utils/seedData.js', import.meta.url).href;
    const script = `import { initializeLocalStore } from ${JSON.stringify(localStoreUrl)};
import { assignAdminAccess } from ${JSON.stringify(accessServiceUrl)};
import { memoryStore } from ${JSON.stringify(seedDataUrl)};
initializeLocalStore();
const legacy = { _id: 'legacy-unassigned-admin', fullName: 'Legacy Admin', email: 'legacy@example.test', role: 'admin', isActive: true };
const scoped = { _id: 'scoped-admin-persist', fullName: 'Scoped Admin', email: 'scoped@example.test', role: 'admin', isActive: true };
memoryStore.users.push(legacy, scoped);
await assignAdminAccess({ accountId: scoped._id, actorId: 'master-persist-id', workspaceIds: ['articles'], permissionIds: ['content.articles.read'] });`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: backendRoot,
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'test', MONGODB_URI: '', VEDA_LOCAL_DB_PATH: databasePath },
    });
    assert.equal(run.status, 0, `assignment persistence process failed: ${run.stderr || run.stdout}`);

    const database = new DatabaseSync(databasePath);
    const snapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
    database.close();
    const legacyUser = snapshot.users.find((item) => item._id === 'legacy-unassigned-admin');
    const scopedUser = snapshot.users.find((item) => item._id === 'scoped-admin-persist');
    assert.ok(legacyUser);
    assert.equal(legacyUser.adminAccess, undefined, 'legacy account stays unassigned and keeps role defaults');
    assert.deepEqual(scopedUser.adminAccess.permissions, ['content.articles.read']);
    assert.deepEqual(scopedUser.adminAccess.workspaces, ['articles']);
    assert.equal(scopedUser.adminAccess.assignedBy, 'master-persist-id');
    assert.ok(scopedUser.adminAccess.updatedAt);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
