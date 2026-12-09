import Busboy from 'busboy';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isMongoConnected } from '../config/db.js';
import { ADMIN_ACCESS_ROLES } from '../config/admin-access.js';
import { Article, Bhajan, Mantra, PujaProcedure, Scripture, Shloka } from '../models/index.js';
import { hasAdminArticlePermission } from './article-workspace-access.service.js';
import { canAccessContent, canAccessShloka } from './access.service.js';
import { isReviewedAndPublished, isReviewedBhajan, isReviewedScripture, isReviewedShloka } from './publication.service.js';
import { memoryStore } from '../utils/seedData.js';
import { ApiError } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const MEDIA_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MEDIA_MAX_TOTAL_BYTES = 5 * 1024 * 1024 * 1024;
export const MEDIA_MAX_PER_UPLOADER_BYTES = 512 * 1024 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;
const PNG_IEND = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

const RECORDS = Object.freeze({
  article: { Model: Article, collection: 'articles' },
  scripture: { Model: Scripture, collection: 'scriptures', workspace: 'scriptures', contentType: 'scripture' },
  mantra: { Model: Mantra, collection: 'mantras', workspace: 'mantras', contentType: 'mantra' },
  bhajan: { Model: Bhajan, collection: 'bhajans', workspace: 'bhajans', contentType: 'bhajan' },
  shloka: { Model: Shloka, collection: 'shlokas', workspace: 'shlokas', contentType: 'shloka' },
  puja: { Model: PujaProcedure, collection: 'pujas', workspace: 'puja-procedures', contentType: 'puja' },
});

const FIELD_POLICIES = Object.freeze({
  article: Object.freeze({
    coverImage: 'image',
    'knowledgeDetails.media.imageUrl': 'image',
    'knowledgeDetails.media.audioUrl': 'audio',
    'knowledgeDetails.media.videoUrl': 'video',
    'knowledgeDetails.media.pdfUrl': 'pdf',
  }),
  scripture: Object.freeze({ coverImage: 'image' }),
  mantra: Object.freeze({ audioPronunciationUrl: 'audio', audioRecitationUrl: 'audio' }),
  bhajan: Object.freeze({ audioUrl: 'audio', videoUrl: 'video', coverImage: 'image', pdfUrl: 'pdf' }),
  shloka: Object.freeze({ audioUrl: 'audio' }),
  puja: Object.freeze({ pdfUrl: 'pdf' }),
});

const RIGHTS_FIELDS = Object.freeze({
  article: Object.freeze({
    coverImage: 'coverImageRights',
    'knowledgeDetails.media.imageUrl': 'knowledgeDetails.media.imageRights',
    'knowledgeDetails.media.audioUrl': 'knowledgeDetails.media.audioRights',
    'knowledgeDetails.media.videoUrl': 'knowledgeDetails.media.videoRights',
    'knowledgeDetails.media.pdfUrl': 'knowledgeDetails.media.pdfRights',
  }),
  mantra: Object.freeze({ audioPronunciationUrl: 'audioPronunciationRights', audioRecitationUrl: 'audioRecitationRights' }),
  bhajan: Object.freeze({ audioUrl: 'audioRights', videoUrl: 'videoRights', coverImage: 'coverImageRights', pdfUrl: 'pdfRights' }),
  shloka: Object.freeze({ audioUrl: 'audioRights' }),
  puja: Object.freeze({ pdfUrl: 'pdfRights' }),
});

const mimeForKind = Object.freeze({
  image: new Set(['image/jpeg', 'image/png']),
  audio: new Set(['audio/mpeg', 'audio/wav', 'audio/ogg']),
  video: new Set(['video/mp4']),
  pdf: new Set(['application/pdf']),
});

export const mediaUrlForId = (assetId) => `/api/v1/media/${assetId}`;

export const resolveLocalMediaRoot = () => path.resolve(
  process.env.VEDA_MEDIA_STORAGE_DIR || path.resolve(__dirname, '../../data/private-media')
);

const ensurePrivateRoot = () => {
  const root = resolveLocalMediaRoot();
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const rootStat = fs.lstatSync(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('The local media directory must be a real directory, not a symlink.');
  const realRoot = fs.realpathSync(root);
  const publicRoots = [
    path.resolve(__dirname, '../../../frontend/public'),
    path.resolve(__dirname, '../../../frontend/dist'),
    path.resolve(__dirname, '../../public'),
  ];
  for (const publicRoot of publicRoots) {
    let realPublicRoot;
    try { realPublicRoot = fs.realpathSync(publicRoot); } catch { realPublicRoot = publicRoot; }
    if (realRoot === realPublicRoot || realRoot.startsWith(`${realPublicRoot}${path.sep}`)) {
      throw new Error('Local media storage cannot be inside a web-served directory.');
    }
  }
  try { fs.chmodSync(root, 0o700); } catch { /* restrictive permissions remain best effort on host filesystems */ }
  return root;
};

export const withLocalMediaLock = async (callback) => {
  const root = ensurePrivateRoot();
  const lockPath = path.join(root, '.media-store.lock');
  const conflictMessage = () => {
    try {
      const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
      const pid = Number(lock?.pid);
      if (!Number.isSafeInteger(pid) || pid < 1) return 'The local media lock is unreadable; inspect it before removing it and retrying.';
      try {
        process.kill(pid, 0);
        return `Another local media operation is in progress (PID ${pid}); retry after it finishes.`;
      } catch (error) {
        if (error?.code !== 'ESRCH') return `Another local media operation may be in progress (PID ${pid}); retry after confirming its state.`;
        return `A stale local media lock remains for PID ${pid}; confirm that process is stopped, remove ${lockPath}, then retry.`;
      }
    } catch {
      return 'The local media lock is unreadable; inspect it before removing it and retrying.';
    }
  };
  let descriptor;
  try {
    descriptor = fs.openSync(lockPath, 'wx', 0o600);
    fs.writeFileSync(descriptor, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
  } catch (error) {
    if (descriptor !== undefined) {
      try { fs.closeSync(descriptor); } catch { /* lock setup failed */ }
      try { fs.unlinkSync(lockPath); } catch { /* lock cleanup is best effort */ }
    }
    if (error?.code === 'EEXIST') throw new Error(conflictMessage());
    throw error;
  }
  try {
    return await callback(root);
  } finally {
    try { fs.closeSync(descriptor); } catch { /* closed */ }
    try { fs.unlinkSync(lockPath); } catch { /* lock cleanup is best effort */ }
  }
};

const validAssetId = (assetId) => typeof assetId === 'string' && UUID_PATTERN.test(assetId);
const assetPaths = (root, assetId) => {
  if (!validAssetId(assetId)) return null;
  return {
    blobPath: path.join(root, `${assetId}.bin`),
    metadataPath: path.join(root, `${assetId}.json`),
  };
};

const validateMetadata = (metadata, expectedId = '') => {
  if (!metadata || metadata.version !== 1 || !validAssetId(metadata.assetId) || (expectedId && metadata.assetId !== expectedId)) {
    throw new Error('Invalid local media metadata.');
  }
  const record = RECORDS[metadata.recordType];
  const kind = FIELD_POLICIES[metadata.recordType]?.[metadata.field];
  if (!record || !kind || !mimeForKind[kind]?.has(metadata.contentType)) throw new Error('Unsupported local media metadata.');
  if (typeof metadata.recordId !== 'string' || !metadata.recordId || metadata.recordId.length > 128) throw new Error('Invalid local media record binding.');
  if (!Number.isSafeInteger(metadata.size) || metadata.size < 1 || metadata.size > MEDIA_MAX_FILE_BYTES) throw new Error('Invalid local media size.');
  if (typeof metadata.sha256 !== 'string' || !HASH_PATTERN.test(metadata.sha256)) throw new Error('Invalid local media integrity hash.');
  if (typeof metadata.uploaderId !== 'string' || !metadata.uploaderId || metadata.uploaderId.length > 128) throw new Error('Invalid local media uploader.');
  if (typeof metadata.createdAt !== 'string' || !Number.isFinite(Date.parse(metadata.createdAt))) throw new Error('Invalid local media timestamp.');
  return metadata;
};

const readMetadataFile = (root, assetId) => {
  const paths = assetPaths(root, assetId);
  if (!paths) return null;
  try {
    const stat = fs.lstatSync(paths.metadataPath);
    if (!stat.isFile() || stat.isSymbolicLink()) return null;
    const metadata = validateMetadata(JSON.parse(fs.readFileSync(paths.metadataPath, 'utf8')), assetId);
    return { ...paths, metadata };
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
};

const readBytesAt = (descriptor, count, position) => {
  const buffer = Buffer.alloc(count);
  const bytesRead = fs.readSync(descriptor, buffer, 0, count, position);
  return buffer.subarray(0, bytesRead);
};

const isReasonableImageSize = (width, height) => Number.isInteger(width) && Number.isInteger(height) &&
  width > 0 && height > 0 && width <= 8192 && height <= 8192 && width * height <= 20_000_000;

const jpegDimensions = (head) => {
  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 4 <= head.length) {
    if (head[offset] !== 0xff) { offset += 1; continue; }
    while (head[offset] === 0xff) offset += 1;
    const marker = head[offset++];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > head.length) return null;
    const segmentLength = head.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > head.length) return null;
    if (startOfFrame.has(marker)) {
      if (segmentLength < 7) return null;
      return { height: head.readUInt16BE(offset + 3), width: head.readUInt16BE(offset + 5) };
    }
    offset += segmentLength;
  }
  return null;
};

const inspectFileSignature = (filePath, size) => {
  const descriptor = fs.openSync(filePath, 'r');
  try {
    const head = readBytesAt(descriptor, Math.min(size, 256 * 1024), 0);
    const tail = readBytesAt(descriptor, Math.min(size, 2048), Math.max(0, size - 2048));
    if (head.length >= 24 && head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
      const width = head.readUInt32BE(16);
      const height = head.readUInt32BE(20);
      if (head.toString('ascii', 12, 16) !== 'IHDR' || !isReasonableImageSize(width, height) || !tail.subarray(-PNG_IEND.length).equals(PNG_IEND)) return null;
      return 'image/png';
    }
    if (head.length >= 4 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff && tail.length >= 2 && tail[tail.length - 2] === 0xff && tail[tail.length - 1] === 0xd9) {
      const dimensions = jpegDimensions(head);
      return dimensions && isReasonableImageSize(dimensions.width, dimensions.height) ? 'image/jpeg' : null;
    }
    if (head.length >= 12 && head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WAVE' && head.readUInt32LE(4) + 8 <= size) return 'audio/wav';
    if (head.length >= 4 && head.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg';
    if (head.length >= 3 && head.toString('ascii', 0, 3) === 'ID3') return 'audio/mpeg';
    if (head.length >= 2 && head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && (head[1] & 0x06) !== 0) return 'audio/mpeg';
    if (head.length >= 12 && head.toString('ascii', 4, 8) === 'ftyp') return 'video/mp4';
    if (head.length >= 5 && head.toString('ascii', 0, 5) === '%PDF-' && tail.toString('latin1').includes('%%EOF')) return 'application/pdf';
    return null;
  } finally {
    fs.closeSync(descriptor);
  }
};

const normalizeDeclaredMime = (mime) => ({ 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/mp3': 'audio/mpeg' }[String(mime || '').toLowerCase()] || String(mime || '').toLowerCase());

const parseMultipartUpload = (request, root) => new Promise((resolve, reject) => {
  let parser;
  let tempPath = '';
  let output = null;
  let fileInfo = null;
  let fileCount = 0;
  let slot = '';
  let firstError = null;
  let settled = false;
  let parserFinished = false;
  let fileWritePromise = Promise.resolve();
  const fail = (error) => { if (!firstError) firstError = error; };
  const cleanupTemp = () => {
    if (tempPath) {
      try { fs.unlinkSync(tempPath); } catch { /* file may not have been created */ }
    }
  };
  const toApiError = (error) => error instanceof ApiError ? error : new ApiError(400, 'The media upload could not be read.');
  const settleError = (error) => {
    if (settled) return;
    settled = true;
    firstError ||= error;
    try { output?.destroy(); } catch { /* already closed */ }
    try { if (parser && !parser.destroyed) parser.destroy(); } catch { /* parser already closed */ }
    Promise.resolve(fileWritePromise).catch(() => {}).then(() => {
      cleanupTemp();
      reject(toApiError(firstError));
    });
  };
  try {
    parser = Busboy({
      headers: request.headers,
      limits: { files: 2, fields: 2, parts: 3, fileSize: MEDIA_MAX_FILE_BYTES, fieldSize: 128 },
      highWaterMark: 64 * 1024,
      fileHwm: 64 * 1024,
    });
  } catch {
    reject(new ApiError(400, 'Send one bounded multipart file and its media field name.'));
    return;
  }
  parser.on('field', (name, value, info) => {
    if (name !== 'field' || slot || info?.valueTruncated || !value.trim()) fail(new ApiError(400, 'Provide one supported media field name.'));
    else slot = value.trim();
  });
  parser.on('file', (name, stream, info) => {
    fileCount += 1;
    if (name !== 'file' || fileCount > 1) {
      fail(new ApiError(400, 'Upload exactly one file in the file field.'));
      stream.resume();
      return;
    }
    tempPath = path.join(root, `.upload-${randomUUID()}.tmp`);
    fileInfo = { declaredMime: info?.mimeType || '', tempPath, size: 0 };
    output = fs.createWriteStream(tempPath, { flags: 'wx', mode: 0o600 });
    fileWritePromise = new Promise((fileResolve, fileReject) => {
      stream.on('data', (chunk) => { fileInfo.size += chunk.length; });
      stream.on('limit', () => fail(new ApiError(413, 'The media file exceeds the 25 MB limit.')));
      stream.on('error', (error) => { fileReject(error); settleError(error); });
      output.on('error', (error) => { fileReject(error); settleError(error); });
      output.on('close', () => {
        if (!output.writableFinished) {
          const error = new Error('The temporary media file closed before writing finished.');
          fileReject(error);
          settleError(error);
        }
      });
      output.on('finish', fileResolve);
      stream.pipe(output);
    });
  });
  parser.on('filesLimit', () => fail(new ApiError(400, 'Upload exactly one file.')));
  parser.on('fieldsLimit', () => fail(new ApiError(400, 'Only the media field name is accepted.')));
  parser.on('partsLimit', () => fail(new ApiError(400, 'Upload exactly one file and one field name.')));
  parser.on('error', settleError);
  request.on('error', settleError);
  request.on('aborted', () => settleError(new ApiError(400, 'The media upload was interrupted.')));
  parser.on('close', () => {
    if (!parserFinished) settleError(firstError || new ApiError(400, 'The media upload was interrupted.'));
  });
  parser.on('finish', async () => {
    parserFinished = true;
    try {
      await fileWritePromise;
      if (firstError) throw firstError;
      if (!fileInfo || fileCount !== 1 || !slot) throw new ApiError(400, 'A file and supported media field name are required.');
      if (!fileInfo.size || fileInfo.size > MEDIA_MAX_FILE_BYTES) throw new ApiError(413, 'The media file is empty or exceeds the 25 MB limit.');
      settled = true;
      resolve({ ...fileInfo, field: slot });
    } catch (error) {
      settleError(error);
    }
  });
  request.pipe(parser);
});

const getRecord = async (recordType, recordId) => {
  const config = RECORDS[recordType];
  if (!config || typeof recordId !== 'string' || recordId.length > 128) return null;
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(recordId)) return null;
    return config.Model.findById(recordId).lean();
  }
  return memoryStore[config.collection]?.find((item) => String(item._id) === recordId) || null;
};

const hasAdminSacredPermission = (user, workspace, actions) => {
  if (user?.role === 'super_admin') return true;
  const permissions = user?.adminAccess?.permissions || [];
  const workspaces = user?.adminAccess?.workspaces || [];
  return (workspaces.includes(workspace) && actions.some((action) => permissions.includes(`content.${workspace}.${action}`) || permissions.includes(`content.${workspace}.manage`))) ||
    (workspaces.includes('sacred-content') && actions.some((action) => permissions.includes(`content.sacred-content.${action}`) || permissions.includes('content.sacred-content.manage')));
};

const assertCanUpload = (user, recordType, record) => {
  if (recordType === 'article') {
    if (hasAdminArticlePermission(user, record, 'edit')) return;
  } else {
    const workspace = RECORDS[recordType]?.workspace;
    if (workspace && hasAdminSacredPermission(user, workspace, ['edit'])) return;
  }
  throw new ApiError(403, 'This account cannot upload media to that record.', [], 'ADMIN_WORKSPACE_FORBIDDEN');
};

const canReadAsAdmin = (user, recordType, record) => {
  if (!ADMIN_ACCESS_ROLES.includes(user?.role)) return false;
  if (recordType === 'article') return hasAdminArticlePermission(user, record, 'read') || hasAdminArticlePermission(user, record, 'edit');
  const workspace = RECORDS[recordType]?.workspace;
  return Boolean(workspace && hasAdminSacredPermission(user, workspace, ['read', 'edit']));
};

const fieldValue = (record, field) => field.split('.').reduce((value, key) => value?.[key], record);

const hasCompleteMediaRights = (rights = {}) => {
  const has = (key) => typeof rights?.[key] === 'string' && Boolean(rights[key].trim());
  if (rights?.basis === 'original') return has('translator');
  if (rights?.basis === 'public_domain') return has('sourceReference') && has('publicDomainBasis');
  if (rights?.basis === 'licensed') return has('rightsHolder') && has('licenseName') && (has('licenseUrl') || has('permissionReference'));
  return false;
};

const hasCurrentMediaRights = (recordType, record, field) => {
  const rightsField = RIGHTS_FIELDS[recordType]?.[field];
  return !rightsField || hasCompleteMediaRights(fieldValue(record, rightsField));
};

const recordIsPubliclyDelivered = (recordType, record) => {
  if (recordType === 'article') return record.status === 'published' && Boolean(record.author) && Boolean(record.reviewedBy) && record.knowledgeDetails?.practiceClassification !== 'initiation_restricted';
  if (recordType === 'scripture') return isReviewedScripture(record);
  if (recordType === 'shloka') return isReviewedShloka(record);
  if (recordType === 'bhajan') return isReviewedBhajan(record);
  return isReviewedAndPublished(record);
};

const canReadRecord = async (recordType, record, user, field) => {
  if (canReadAsAdmin(user, recordType, record)) return true;
  if (!recordIsPubliclyDelivered(recordType, record) || !hasCurrentMediaRights(recordType, record, field)) return false;
  const config = RECORDS[recordType];
  if (recordType === 'shloka') return canAccessShloka(record, user, { adminBypass: false });
  return canAccessContent(record, user, config.contentType || 'article', { adminBypass: false });
};

export const uploadLocalMediaAsset = async ({ request, user, recordType, recordId }) => {
  const record = await getRecord(recordType, recordId);
  if (!record) throw new ApiError(404, 'The target content record was not found.');
  assertCanUpload(user, recordType, record);
  const fieldPolicies = FIELD_POLICIES[recordType];
  if (!fieldPolicies) throw new ApiError(400, 'Unsupported media record type.');

  return withLocalMediaLock(async (root) => {
    const assets = listLocalMediaAssets(root);
    let uploaded = null;
    try {
      uploaded = await parseMultipartUpload(request, root);
      const kind = fieldPolicies[uploaded.field];
      if (!kind) throw new ApiError(400, 'That media field is not supported for this record type.');
      const detectedMime = inspectFileSignature(uploaded.tempPath, uploaded.size);
      const declaredMime = normalizeDeclaredMime(uploaded.declaredMime);
      if (!detectedMime || detectedMime !== declaredMime || !mimeForKind[kind].has(detectedMime)) {
        throw new ApiError(415, 'File type, declared MIME, signature, or media field does not match the supported allowlist.');
      }

      const totalBytes = assets.reduce((sum, item) => sum + item.metadata.size, 0);
      const uploaderBytes = assets.reduce((sum, item) => sum + (item.metadata.uploaderId === String(user.id) ? item.metadata.size : 0), 0);
      if (totalBytes + uploaded.size > MEDIA_MAX_TOTAL_BYTES || uploaderBytes + uploaded.size > MEDIA_MAX_PER_UPLOADER_BYTES) {
        throw new ApiError(413, 'Local media storage quota has been reached. Remove unused media or expand the locally managed storage limit.');
      }

      const assetId = randomUUID();
      const hash = createHash('sha256');
      const hashStream = fs.createReadStream(uploaded.tempPath);
      for await (const chunk of hashStream) hash.update(chunk);
      const metadata = {
        version: 1,
        assetId,
        recordType,
        recordId: String(record._id),
        field: uploaded.field,
        contentType: detectedMime,
        size: uploaded.size,
        sha256: hash.digest('hex'),
        uploaderId: String(user.id),
        createdAt: new Date().toISOString(),
      };
      validateMetadata(metadata, assetId);
      const finalBlobPath = path.join(root, `${assetId}.bin`);
      const finalMetadataPath = path.join(root, `${assetId}.json`);
      const metadataTempPath = path.join(root, `.metadata-${assetId}.tmp`);
      fs.writeFileSync(metadataTempPath, JSON.stringify(metadata), { flag: 'wx', mode: 0o600 });
      try {
        fs.linkSync(uploaded.tempPath, finalBlobPath);
        fs.linkSync(metadataTempPath, finalMetadataPath);
        try { fs.chmodSync(finalBlobPath, 0o600); } catch { /* best effort */ }
        try { fs.chmodSync(finalMetadataPath, 0o600); } catch { /* best effort */ }
      } catch (error) {
        try { fs.unlinkSync(finalBlobPath); } catch { /* not created */ }
        try { fs.unlinkSync(finalMetadataPath); } catch { /* not created */ }
        throw error;
      } finally {
        try { fs.unlinkSync(metadataTempPath); } catch { /* already removed */ }
      }
      return { assetId, url: mediaUrlForId(assetId), contentType: detectedMime, size: uploaded.size, field: uploaded.field };
    } finally {
      if (uploaded?.tempPath) {
        try { fs.unlinkSync(uploaded.tempPath); } catch { /* upload cleanup is best effort */ }
      }
    }
  });
};

export const getAuthorizedLocalMediaAsset = async (assetId, user) => {
  if (!validAssetId(assetId)) return null;
  const root = ensurePrivateRoot();
  const stored = readMetadataFile(root, assetId);
  if (!stored) return null;
  const { metadata } = stored;
  const record = await getRecord(metadata.recordType, metadata.recordId);
  if (!record || String(fieldValue(record, metadata.field) || '') !== mediaUrlForId(assetId)) return null;
  if (!(await canReadRecord(metadata.recordType, record, user, metadata.field))) return null;
  const stat = fs.lstatSync(stored.blobPath);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== metadata.size) return null;
  return { metadata, blobPath: stored.blobPath };
};

export const verifyLocalMediaAssetDigest = async (handle, metadata) => {
  if (!handle || !Number.isSafeInteger(metadata?.size) || metadata.size < 1 || !HASH_PATTERN.test(metadata?.sha256 || '')) return false;
  const initialStat = await handle.stat();
  if (!initialStat.isFile() || initialStat.size !== metadata.size) return false;

  const hash = createHash('sha256');
  const buffer = Buffer.allocUnsafe(64 * 1024);
  let offset = 0;
  while (offset < metadata.size) {
    const { bytesRead } = await handle.read(buffer, 0, Math.min(buffer.length, metadata.size - offset), offset);
    if (!bytesRead) return false;
    hash.update(buffer.subarray(0, bytesRead));
    offset += bytesRead;
  }

  const finalStat = await handle.stat();
  return offset === metadata.size && finalStat.isFile() && finalStat.size === metadata.size && hash.digest('hex') === metadata.sha256;
};

const hashFile = async (filePath) => {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(filePath)) hash.update(chunk);
  return hash.digest('hex');
};

export const listLocalMediaAssets = (rootPath = '') => {
  const root = rootPath ? path.resolve(rootPath) : ensurePrivateRoot();
  const entries = fs.readdirSync(root, { withFileTypes: true });
  const metadataNames = entries.filter((entry) => entry.isFile() && /^[0-9a-f-]{36}\.json$/.test(entry.name)).map((entry) => entry.name).sort();
  const blobNames = entries.filter((entry) => entry.isFile() && /^[0-9a-f-]{36}\.bin$/.test(entry.name)).map((entry) => entry.name).sort();
  const temporaryNames = entries.filter((entry) => entry.name.endsWith('.tmp')).map((entry) => entry.name);
  if (temporaryNames.length) throw new Error('Incomplete local media upload files exist; inspect or remove them before backup.');
  if (metadataNames.length !== blobNames.length) throw new Error('Local media metadata and blob counts do not match.');
  const assets = metadataNames.map((name) => {
    const assetId = name.slice(0, -5);
    const stored = readMetadataFile(root, assetId);
    if (!stored) throw new Error(`Local media metadata is missing or unsafe for ${assetId}.`);
    const blobStat = fs.lstatSync(stored.blobPath);
    if (!blobStat.isFile() || blobStat.isSymbolicLink() || blobStat.size !== stored.metadata.size) throw new Error(`Local media blob is missing or unsafe for ${assetId}.`);
    return { metadata: stored.metadata, metadataPath: stored.metadataPath, blobPath: stored.blobPath };
  });
  const expectedBlobNames = new Set(assets.map(({ metadata }) => `${metadata.assetId}.bin`));
  if (blobNames.some((name) => !expectedBlobNames.has(name))) throw new Error('An untracked local media blob exists; inspect it before backup.');
  return assets;
};

export const sha256LocalFile = hashFile;

export const verifyLocalMediaAssetFiles = async (assets) => {
  for (const { metadata, blobPath, metadataPath } of assets) {
    const blobHash = await hashFile(blobPath);
    if (blobHash !== metadata.sha256) throw new Error(`Local media integrity check failed for ${metadata.assetId}.`);
  }
  return true;
};
