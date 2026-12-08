import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const thisFile = fileURLToPath(import.meta.url);
const thisDirectory = path.dirname(thisFile);
const defaultSourcePath = path.resolve(thisDirectory, '../../data/veda-dharma.sqlite');
const quoteSqlString = (value) => String(value).replaceAll("'", "''");

export const backupLocalDatabase = ({ sourcePath = process.env.VEDA_LOCAL_DB_PATH || defaultSourcePath, destinationPath } = {}) => {
  const source = path.resolve(sourcePath);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
    throw new Error(`Local database not found: ${source}`);
  }
  const sourceRealPath = fs.realpathSync(source);
  const defaultBackupDirectory = path.join(os.homedir(), '.veda-dharma', 'backups');
  const timestamp = new Date().toISOString().replaceAll('-', '').replaceAll(':', '').replace(/\.\d{3}Z$/, 'Z');
  const destination = path.resolve(destinationPath || path.join(defaultBackupDirectory, `veda-dharma-${timestamp}.sqlite`));
  if (destination === source || destination === sourceRealPath) throw new Error('Backup destination must differ from the source database.');
  if (fs.existsSync(destination)) throw new Error(`Backup destination already exists: ${destination}`);

  const destinationDirectory = path.dirname(destination);
  const directoryExisted = fs.existsSync(destinationDirectory);
  fs.mkdirSync(destinationDirectory, { recursive: true, mode: 0o700 });
  if (!directoryExisted) {
    try { fs.chmodSync(destinationDirectory, 0o700); } catch { /* Restrictive permissions are best effort on the host filesystem. */ }
  }

  const temporaryPath = path.join(destinationDirectory, `.${path.basename(destination)}.${randomUUID()}.tmp`);
  const temporarySqlPath = quoteSqlString(temporaryPath);
  const sourceDatabase = new DatabaseSync(source);
  try {
    sourceDatabase.exec(`VACUUM INTO '${temporarySqlPath}'`);
  } finally {
    sourceDatabase.close();
  }

  try {
    const checkDatabase = new DatabaseSync(temporaryPath);
    try {
      const integrity = checkDatabase.prepare('PRAGMA integrity_check').get();
      if (integrity?.integrity_check !== 'ok') throw new Error('SQLite integrity check failed for the backup.');
      const row = checkDatabase.prepare('SELECT payload FROM application_state WHERE id = 1').get();
      if (!row?.payload || !JSON.parse(row.payload) || typeof JSON.parse(row.payload) !== 'object') {
        throw new Error('The database backup does not contain a readable application-state snapshot.');
      }
    } finally {
      checkDatabase.close();
    }
    try { fs.chmodSync(temporaryPath, 0o600); } catch { /* Restrictive permissions are best effort on the host filesystem. */ }
    fs.linkSync(temporaryPath, destination);
    fs.unlinkSync(temporaryPath);
    return destination;
  } catch (error) {
    try { fs.unlinkSync(temporaryPath); } catch { /* No temporary file remains. */ }
    throw error;
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === thisFile) {
  try {
    const destinationPath = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
    const backupPath = backupLocalDatabase({ destinationPath });
    console.log(`Local database backup created and verified: ${backupPath}`);
  } catch (error) {
    console.error(`Local database backup failed: ${error.message}`);
    process.exitCode = 1;
  }
}
