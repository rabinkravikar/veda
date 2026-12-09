import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { backupLocalDatabase } from './backupLocalStore.js';
import {
  listLocalMediaAssets,
  resolveLocalMediaRoot,
  sha256LocalFile,
  verifyLocalMediaAssetFiles,
  withLocalMediaLock,
} from '../services/local-media.service.js';

const thisFile = fileURLToPath(import.meta.url);
const thisDirectory = path.dirname(thisFile);
const BUNDLE_VERSION = 1;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;
const timestamp = () => new Date().toISOString().replaceAll('-', '').replaceAll(':', '').replace(/\.\d{3}Z$/, 'Z');
const isWithin = (candidate, parent) => candidate === parent || candidate.startsWith(`${parent}${path.sep}`);
const overlaps = (left, right) => isWithin(left, right) || isWithin(right, left);
const bundleDefaultDirectory = () => path.join(os.homedir(), '.veda-dharma', 'backups');

const ensurePrivateDirectory = (directory) => {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  try { fs.chmodSync(directory, 0o700); } catch { /* best effort on host filesystems */ }
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`Backup path must be a real directory: ${directory}`);
};

const ensureBundleDestination = (destinationPath) => {
  const destination = path.resolve(destinationPath);
  if (fs.existsSync(destination)) throw new Error(`Destination already exists; refusing to overwrite: ${destination}`);
  const parent = path.dirname(destination);
  ensurePrivateDirectory(parent);
  return { destination, parent };
};

const safeBundleRelativePath = (value) => {
  if (typeof value !== 'string' || value.includes('\\') || path.posix.isAbsolute(value) || value.split('/').some((part) => !part || part === '.' || part === '..')) return false;
  if (value === 'application.sqlite') return true;
  const match = value.match(/^media\/([0-9a-f-]{36})\.(bin|json)$/);
  return Boolean(match && UUID_PATTERN.test(match[1]));
};

const walkFiles = (root, relative = '') => {
  const current = path.join(root, relative);
  const result = [];
  for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
    const rel = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Backup bundle contains a symbolic link: ${rel}`);
    if (entry.isDirectory()) result.push(...walkFiles(root, rel));
    else if (entry.isFile()) result.push(rel);
    else throw new Error(`Backup bundle contains an unsupported filesystem entry: ${rel}`);
  }
  return result;
};

const verifySqlite = (databasePath) => {
  const { DatabaseSync } = requireSqlite();
  const database = new DatabaseSync(databasePath);
  try {
    const integrity = database.prepare('PRAGMA integrity_check').get();
    if (integrity?.integrity_check !== 'ok') throw new Error('SQLite integrity check failed.');
    const row = database.prepare('SELECT payload FROM application_state WHERE id = 1').get();
    if (!row?.payload || !JSON.parse(row.payload) || typeof JSON.parse(row.payload) !== 'object') {
      throw new Error('The database snapshot does not contain readable application state.');
    }
  } finally {
    database.close();
  }
};

const requireSqlite = () => ({ DatabaseSync: process.getBuiltinModule('node:sqlite').DatabaseSync });

export const verifyLocalBackupBundle = async (bundlePath) => {
  const root = path.resolve(bundlePath);
  const rootStat = fs.lstatSync(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('Backup bundle must be a real directory.');
  const manifestPath = path.join(root, 'manifest.json');
  const manifestStat = fs.lstatSync(manifestPath);
  if (!manifestStat.isFile() || manifestStat.isSymbolicLink()) throw new Error('Backup manifest is missing or unsafe.');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest?.format !== 'veda-dharma-local-bundle' || manifest.version !== BUNDLE_VERSION || !Array.isArray(manifest.files)) throw new Error('Unsupported or invalid local backup manifest.');
  const expectedPaths = new Set();
  for (const item of manifest.files) {
    if (!safeBundleRelativePath(item?.path) || expectedPaths.has(item.path) || !Number.isSafeInteger(item.size) || item.size < 0 || !HASH_PATTERN.test(item.sha256 || '')) {
      throw new Error('Backup manifest contains an unsafe or invalid file entry.');
    }
    expectedPaths.add(item.path);
  }
  if (!expectedPaths.has('application.sqlite')) throw new Error('Backup manifest does not include the SQLite database.');
  const actualPaths = new Set(walkFiles(root).filter((relative) => relative !== 'manifest.json'));
  if (actualPaths.size !== expectedPaths.size || [...actualPaths].some((relative) => !expectedPaths.has(relative))) {
    throw new Error('Backup bundle files do not match the integrity manifest.');
  }
  for (const entry of manifest.files) {
    const filePath = path.join(root, ...entry.path.split('/'));
    const stat = fs.lstatSync(filePath);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== entry.size || await sha256LocalFile(filePath) !== entry.sha256) {
      throw new Error(`Backup integrity verification failed for ${entry.path}.`);
    }
  }
  verifySqlite(path.join(root, 'application.sqlite'));
  return { manifest, bundlePath: root };
};

const describeTree = async (root) => {
  const relativePaths = walkFiles(root).filter((relative) => relative !== 'manifest.json').sort();
  const files = [];
  for (const relative of relativePaths) {
    const filePath = path.join(root, ...relative.split('/'));
    const stat = fs.lstatSync(filePath);
    files.push({ path: relative, size: stat.size, sha256: await sha256LocalFile(filePath) });
  }
  return files;
};

const commitStagedDirectoryWithoutOverwrite = (stagingPath, destinationPath, fileEntries) => {
  fs.mkdirSync(destinationPath, { mode: 0o700 });
  try {
    for (const { path: relative } of fileEntries) {
      const targetPath = path.join(destinationPath, ...relative.split('/'));
      if (relative.startsWith('media/')) ensurePrivateDirectory(path.dirname(targetPath));
      fs.linkSync(path.join(stagingPath, ...relative.split('/')), targetPath);
      try { fs.chmodSync(targetPath, 0o600); } catch { /* best effort on host filesystems */ }
    }
    fs.linkSync(path.join(stagingPath, 'manifest.json'), path.join(destinationPath, 'manifest.json'));
    try { fs.chmodSync(path.join(destinationPath, 'manifest.json'), 0o600); } catch { /* best effort */ }
  } catch (error) {
    fs.rmSync(destinationPath, { recursive: true, force: true });
    throw error;
  }
};

export const createLocalBackupBundle = async ({ sourcePath, mediaRoot = resolveLocalMediaRoot(), destinationPath } = {}) => {
  const destinationInfo = ensureBundleDestination(destinationPath || path.join(bundleDefaultDirectory(), `veda-dharma-${timestamp()}.bundle`));
  const resolvedMediaRoot = path.resolve(mediaRoot);
  if (overlaps(destinationInfo.destination, resolvedMediaRoot)) throw new Error('Backup destination must not overlap the live private-media directory.');
  const stagingPath = path.join(destinationInfo.parent, `.${path.basename(destinationInfo.destination)}.${randomUUID()}.staging`);
  fs.mkdirSync(stagingPath, { mode: 0o700 });
  try {
    const result = await withLocalMediaLock(async (root) => {
      const assets = listLocalMediaAssets(root);
      await verifyLocalMediaAssetFiles(assets);
      const databasePath = path.join(stagingPath, 'application.sqlite');
      backupLocalDatabase({ ...(sourcePath ? { sourcePath } : {}), destinationPath: databasePath });
      const mediaDirectory = path.join(stagingPath, 'media');
      fs.mkdirSync(mediaDirectory, { mode: 0o700 });
      for (const asset of assets) {
        for (const source of [asset.blobPath, asset.metadataPath]) {
          const target = path.join(mediaDirectory, path.basename(source));
          fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL);
          try { fs.chmodSync(target, 0o600); } catch { /* best effort */ }
        }
      }
      const files = await describeTree(stagingPath);
      const manifest = {
        format: 'veda-dharma-local-bundle',
        version: BUNDLE_VERSION,
        createdAt: new Date().toISOString(),
        database: 'application.sqlite',
        mediaDirectory: 'media',
        files,
      };
      fs.writeFileSync(path.join(stagingPath, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 });
      return { files };
    });
    await verifyLocalBackupBundle(stagingPath);
    commitStagedDirectoryWithoutOverwrite(stagingPath, destinationInfo.destination, result.files);
    fs.rmSync(stagingPath, { recursive: true, force: true });
    await verifyLocalBackupBundle(destinationInfo.destination);
    return destinationInfo.destination;
  } catch (error) {
    fs.rmSync(stagingPath, { recursive: true, force: true });
    throw error;
  }
};

export const restoreLocalBackupBundle = async ({ bundlePath, destinationDirectory, mediaRoot = resolveLocalMediaRoot() } = {}) => {
  if (!bundlePath || !destinationDirectory) throw new Error('Provide a verified bundle path and a new restore directory.');
  const source = path.resolve(bundlePath);
  const destinationInfo = ensureBundleDestination(destinationDirectory);
  const resolvedMediaRoot = path.resolve(mediaRoot);
  if (overlaps(destinationInfo.destination, source) || overlaps(destinationInfo.destination, resolvedMediaRoot)) {
    throw new Error('Restore destination must be a new location that does not overlap the bundle or live private-media directory.');
  }
  const verified = await verifyLocalBackupBundle(source);
  const stagingPath = path.join(destinationInfo.parent, `.${path.basename(destinationInfo.destination)}.${randomUUID()}.staging`);
  fs.mkdirSync(stagingPath, { mode: 0o700 });
  try {
    for (const { path: relative } of verified.manifest.files) {
      const target = path.join(stagingPath, ...relative.split('/'));
      if (relative.startsWith('media/')) ensurePrivateDirectory(path.dirname(target));
      fs.copyFileSync(path.join(source, ...relative.split('/')), target, fs.constants.COPYFILE_EXCL);
      try { fs.chmodSync(target, 0o600); } catch { /* best effort */ }
    }
    fs.writeFileSync(path.join(stagingPath, 'manifest.json'), fs.readFileSync(path.join(source, 'manifest.json')), { flag: 'wx', mode: 0o600 });
    await verifyLocalBackupBundle(stagingPath);
    commitStagedDirectoryWithoutOverwrite(stagingPath, destinationInfo.destination, verified.manifest.files);
    fs.rmSync(stagingPath, { recursive: true, force: true });
    await verifyLocalBackupBundle(destinationInfo.destination);
    return { destinationDirectory: destinationInfo.destination, databasePath: path.join(destinationInfo.destination, 'application.sqlite'), mediaDirectory: path.join(destinationInfo.destination, 'media'), manifest: verified.manifest };
  } catch (error) {
    fs.rmSync(stagingPath, { recursive: true, force: true });
    throw error;
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === thisFile) {
  const [, , commandOrPath] = process.argv;
  try {
    if (commandOrPath === 'restore') {
      const result = await restoreLocalBackupBundle({ bundlePath: process.argv[3], destinationDirectory: process.argv[4] });
      console.log(`Local restore verified in a new location: ${result.destinationDirectory}`);
      console.log(`Database: ${result.databasePath}`);
      console.log(`Media: ${result.mediaDirectory}`);
    } else if (commandOrPath === '--database' || (commandOrPath && commandOrPath !== '--bundle')) {
      const destinationPath = commandOrPath === '--database' ? process.argv[3] : commandOrPath;
      const backupPath = backupLocalDatabase({ ...(destinationPath ? { destinationPath: path.resolve(destinationPath) } : {}) });
      console.log(`Local database-only snapshot created and verified: ${backupPath}`);
    } else {
      const destinationPath = commandOrPath === '--bundle' && process.argv[3] ? path.resolve(process.argv[3]) : undefined;
      const backupPath = await createLocalBackupBundle({ destinationPath });
      console.log(`Local database-and-media backup bundle created and verified: ${backupPath}`);
    }
  } catch (error) {
    console.error(`Local backup/recovery operation failed: ${error.message}`);
    process.exitCode = 1;
  }
}
