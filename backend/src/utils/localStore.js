import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { memoryStore } from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultDatabasePath = path.resolve(__dirname, '../../data/veda-dharma.sqlite');
let database;
let enabled = false;

const legacyDemoIds = new Set([
  'u_superadmin_1', 'u_admin_1', 'u_scholar_1', 'u_pandit_1',
  'u_astrologer_1', 'u_numerologist_1', 'u_editor_1', 'u_seeker_1',
]);
const legacyDemoEmails = new Set([
  'superadmin@vedadharma.org', 'admin@vedadharma.org', 'scholar@vedadharma.org',
  'pandit@vedadharma.org', 'astrologer@vedadharma.org', 'numerologist@vedadharma.org',
  'editor@vedadharma.org', 'seeker@vedadharma.org',
]);
const legacyDemoProfileIds = new Set(['pan_1', 'pan_2', 'pan_3', 'pan_4']);
const legacyDemoBookingIds = new Set(['bkg_demo_1']);
const legacyDemoConsultationIds = new Set(['con_demo_1']);
const legacyDemoNotificationIds = new Set(['notif_1']);
const legacyDemoCalendarIds = new Set(['cal_1', 'cal_2']);
const legacySeedArticleIds = new Set(['art_1', 'art_2', 'art_3', 'art_4']);
const legacySeedMantraIds = new Set(['man_gayatri', 'man_mrityunjaya', 'man_shanti', 'man_ganesha']);
const legacySeedMantraSlugs = new Set(['gayatri-mantra', 'mahamrityunjaya-mantra', 'sahana-vavatu-shanti-mantra', 'vakratunda-mahakaya']);
const legacySeedPujaIds = new Set(['puja_nitya', 'puja_satyanarayana']);
const legacySeedPujaSlugs = new Set(['nitya-panchopachara-puja', 'sri-satyanarayana-vrata-puja']);
const legacySeedShlokaIds = new Set(['shl_gita_2_47', 'shl_gita_4_7', 'shl_isha_1', 'shl_rig_1_1_1']);

const refId = (value) => {
  if (value && typeof value === 'object') return String(value._id ?? value.id ?? '');
  return String(value ?? '');
};
const referencesAny = (item, keys, ids) => keys.some((key) => ids.has(refId(item?.[key])));
const filterArray = (snapshot, key, predicate) => {
  if (Array.isArray(snapshot[key])) snapshot[key] = snapshot[key].filter(predicate);
};

const migrateLegacySnapshot = (snapshot) => {
  const removedUserIds = new Set((snapshot.users || [])
    .filter((user) => legacyDemoIds.has(refId(user._id)) || legacyDemoEmails.has(String(user.email || '').toLowerCase()))
    .map((user) => refId(user._id)));
  for (const id of legacyDemoIds) removedUserIds.add(id);

  filterArray(snapshot, 'users', (user) => !removedUserIds.has(refId(user._id)) && !legacyDemoEmails.has(String(user.email || '').toLowerCase()));
  filterArray(snapshot, 'pandits', (profile) =>
    !legacyDemoProfileIds.has(refId(profile._id)) && !referencesAny(profile, ['user', 'userId', 'owner'], removedUserIds));
  filterArray(snapshot, 'memberships', (membership) =>
    !referencesAny(membership, ['user', 'userId', 'owner'], removedUserIds));
  filterArray(snapshot, 'bookings', (booking) =>
    !legacyDemoBookingIds.has(refId(booking._id)) &&
    !referencesAny(booking, ['seeker', 'user', 'userId', 'panditProfile', 'practitioner', 'panditId', 'practitionerId'], new Set([...removedUserIds, ...legacyDemoProfileIds])));
  filterArray(snapshot, 'consultations', (consultation) =>
    !legacyDemoConsultationIds.has(refId(consultation._id)) &&
    !referencesAny(consultation, ['seeker', 'user', 'userId', 'practitioner', 'practitionerId'], new Set([...removedUserIds, ...legacyDemoProfileIds])));
  filterArray(snapshot, 'notifications', (notification) =>
    !legacyDemoNotificationIds.has(refId(notification._id)) &&
    !referencesAny(notification, ['recipient', 'user', 'userId'], removedUserIds));
  filterArray(snapshot, 'numerologyReports', (report) =>
    !referencesAny(report, ['user', 'userId', 'owner'], removedUserIds));
  filterArray(snapshot, 'jyotishaReports', (report) =>
    !referencesAny(report, ['user', 'userId', 'owner'], removedUserIds));
  filterArray(snapshot, 'calendarEvents', (event) => !legacyDemoCalendarIds.has(refId(event._id)));
  filterArray(snapshot, 'mantras', (item) => !legacySeedMantraIds.has(refId(item._id)) && !legacySeedMantraSlugs.has(String(item.slug || '')));
  filterArray(snapshot, 'pujas', (item) => !legacySeedPujaIds.has(refId(item._id)) && !legacySeedPujaSlugs.has(String(item.slug || '')));
  filterArray(snapshot, 'shlokas', (item) => !legacySeedShlokaIds.has(refId(item._id)));
  filterArray(snapshot, 'paymentRecords', (record) =>
    !referencesAny(record, ['user', 'userId', 'seeker', 'membership'], removedUserIds));
  filterArray(snapshot, 'activityLogs', (record) =>
    !referencesAny(record, ['user', 'userId', 'actor', 'actorId'], removedUserIds));

  if (Array.isArray(snapshot.articles)) {
    snapshot.articles = snapshot.articles.map((article) => {
      if (!legacySeedArticleIds.has(refId(article._id))) return article;
      const cleaned = { ...article, status: 'draft', isScholarVerified: false, authorName: 'Unattributed editorial draft' };
      delete cleaned.verifiedBy;
      delete cleaned.author;
      return cleaned;
    });
  }
  snapshot._localStateVersion = 7;
};

export const initializeLocalStore = () => {
  if (database) return process.env.VEDA_LOCAL_DB_PATH || defaultDatabasePath;

  const databasePath = path.resolve(process.env.VEDA_LOCAL_DB_PATH || defaultDatabasePath);
  const directory = path.dirname(databasePath);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(directory, 0o700);
  } catch {
    // The database can still be used if the host does not permit chmod.
  }

  database = new DatabaseSync(databasePath);
  database.exec(`
    PRAGMA journal_mode = DELETE;
    PRAGMA synchronous = FULL;
    PRAGMA trusted_schema = OFF;
    CREATE TABLE IF NOT EXISTS application_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const saved = database.prepare('SELECT payload FROM application_state WHERE id = 1').get();
  if (saved?.payload) {
    const snapshot = JSON.parse(saved.payload);
    if ((snapshot._localStateVersion || 0) < 7) migrateLegacySnapshot(snapshot);
    if ((snapshot._localStateVersion || 0) < 8) {
      if (!Array.isArray(snapshot.membershipAdminAuditLogs)) snapshot.membershipAdminAuditLogs = [];
      snapshot._localStateVersion = 8;
    }
    for (const [collection, seedValue] of Object.entries(memoryStore)) {
      if (Array.isArray(seedValue) && Array.isArray(snapshot[collection])) {
        memoryStore[collection] = snapshot[collection];
      }
    }
  }

  enabled = true;
  persistLocalStore();
  try {
    fs.chmodSync(databasePath, 0o600);
  } catch {
    // File permissions depend on the host filesystem; the parent directory is private.
  }
  return databasePath;
};

export const persistLocalStore = () => {
  if (!enabled || !database) return false;
  const payload = JSON.stringify({ ...memoryStore, _localStateVersion: 8 });
  database
    .prepare(
      `INSERT INTO application_state (id, payload, updated_at)
       VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
    )
    .run(payload, new Date().toISOString());
  return true;
};

export const isLocalStoreEnabled = () => enabled;
