import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { memoryStore } from './seedData.js';
import { pruneLocalActivityLogs } from '../services/activity-log.service.js';
import { initializePendingBhajanRightsReview, initializePendingRightsReview } from './rights-review-migration.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultDatabasePath = path.resolve(__dirname, '../../data/veda-dharma.sqlite');
let database;
let enabled = false;

const migrateLegacySnapshot = (snapshot) => {
  // Automatic migrations must never infer ownership, demo status, or rights from record IDs or slugs.
  // Keep all existing business and content records unchanged for explicit human review.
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
    if ((snapshot._localStateVersion || 0) < 9) {
      if (!Array.isArray(snapshot.contactInquiries)) snapshot.contactInquiries = [];
      snapshot._localStateVersion = 9;
    }
    if ((snapshot._localStateVersion || 0) < 10) {
      if (!Array.isArray(snapshot.contentTaxonomyNodes)) snapshot.contentTaxonomyNodes = [];
      snapshot._localStateVersion = 10;
    }
    if ((snapshot._localStateVersion || 0) < 11) {
      if (!Array.isArray(snapshot.contentEntitlements)) snapshot.contentEntitlements = [];
      snapshot._localStateVersion = 11;
    }
    if ((snapshot._localStateVersion || 0) < 12) {
      initializePendingRightsReview(snapshot);
      snapshot._localStateVersion = 12;
    }
    if ((snapshot._localStateVersion || 0) < 13) {
      if (!Array.isArray(snapshot.consultationInquiries)) snapshot.consultationInquiries = [];
      snapshot._localStateVersion = 13;
    }
    if ((snapshot._localStateVersion || 0) < 14) {
      if (!Array.isArray(snapshot.articleRevisions)) snapshot.articleRevisions = [];
      snapshot._localStateVersion = 14;
    }
    if ((snapshot._localStateVersion || 0) < 15) {
      if (!Array.isArray(snapshot.homepageModuleOrderRevisions)) snapshot.homepageModuleOrderRevisions = [];
      snapshot._localStateVersion = 15;
    }
    if ((snapshot._localStateVersion || 0) < 16) {
      if (!Array.isArray(snapshot.navigationConfigRevisions)) snapshot.navigationConfigRevisions = [];
      snapshot._localStateVersion = 16;
    }
    if ((snapshot._localStateVersion || 0) < 17) {
      if (!Array.isArray(snapshot.bhajans)) snapshot.bhajans = [];
      snapshot._localStateVersion = 17;
    }
    if ((snapshot._localStateVersion || 0) < 18) {
      if (!Array.isArray(snapshot.adminRoleTemplates)) snapshot.adminRoleTemplates = [];
      snapshot._localStateVersion = 18;
    }
    if ((snapshot._localStateVersion || 0) < 19) {
      initializePendingBhajanRightsReview(snapshot);
      snapshot._localStateVersion = 19;
    }
    if ((snapshot._localStateVersion || 0) < 20) {
      if (!Array.isArray(snapshot.jyotishaReportDownloads)) snapshot.jyotishaReportDownloads = [];
      snapshot._localStateVersion = 20;
    }
    if ((snapshot._localStateVersion || 0) < 21) {
      if (!Array.isArray(snapshot.guestSessions)) snapshot.guestSessions = [];
      snapshot._localStateVersion = 21;
    }
    if ((snapshot._localStateVersion || 0) < 22) {
      if (!Array.isArray(snapshot.associatedPersons)) snapshot.associatedPersons = [];
      if (!Array.isArray(snapshot.associatedPersonRevisions)) snapshot.associatedPersonRevisions = [];
      snapshot._localStateVersion = 22;
    }
    if ((snapshot._localStateVersion || 0) < 23) {
      if (!Array.isArray(snapshot.jyotishaReportTemplates)) snapshot.jyotishaReportTemplates = [];
      if (!Array.isArray(snapshot.jyotishaReportAssignments)) snapshot.jyotishaReportAssignments = [];
      snapshot._localStateVersion = 23;
    }
    for (const [collection, seedValue] of Object.entries(memoryStore)) {
      if (Array.isArray(seedValue) && Array.isArray(snapshot[collection])) {
        memoryStore[collection] = snapshot[collection];
      }
    }
  }

  for (const session of memoryStore.guestSessions) {
    session.writeLockToken = null;
    session.writeLockUntil = null;
    if (!session.pdfAccess || typeof session.pdfAccess !== 'object') {
      session.pdfAccess = { enabled: false, allowedFields: [], expiresAt: null, downloadLimit: null, updatedBy: null, updatedAt: null };
    }
  }

  pruneLocalActivityLogs();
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
  const payload = JSON.stringify({ ...memoryStore, _localStateVersion: 23 });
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
