import assert from 'node:assert/strict';
import fs, { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import {
  getAuthorizedLocalMediaAsset,
  listLocalMediaAssets,
  MEDIA_MAX_FILE_BYTES,
  uploadLocalMediaAsset,
  withLocalMediaLock,
} from '../src/services/local-media.service.js';
import { materialContentFingerprint } from '../src/services/rights-review.service.js';
import {
  createLocalBackupBundle,
  restoreLocalBackupBundle,
  verifyLocalBackupBundle,
} from '../src/utils/localBackupBundle.js';

const createPng = () => {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(25);
  ihdr.writeUInt32BE(13, 0);
  ihdr.write('IHDR', 4, 'ascii');
  ihdr.writeUInt32BE(1, 8);
  ihdr.writeUInt32BE(1, 12);
  ihdr[16] = 8;
  ihdr[17] = 6;
  const iend = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  return Buffer.concat([signature, ihdr, Buffer.alloc(4), iend]);
};

const createPdf = () => Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'ascii');

const createWav = () => {
  const wav = Buffer.alloc(44);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36, 4);
  wav.write('WAVE', 8, 'ascii');
  wav.write('fmt ', 12, 'ascii');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(0, 40);
  return wav;
};

const createMultipartRequest = ({ file, mime = 'image/png', field = 'coverImage', filename = 'test.png', boundary = 'veda-test-boundary' }) => {
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="field"\r\n\r\n${field}\r\n`, 'utf8'),
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`, 'utf8'),
    file,
    Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'),
  ]);
  const request = Readable.from([body]);
  request.headers = { 'content-type': `multipart/form-data; boundary=${boundary}` };
  return request;
};

const makeArticle = (id) => ({
  _id: id,
  title: { en: 'Local media test article' },
  status: 'draft',
  author: 'author-1',
  reviewedBy: 'reviewer-1',
  publishedAt: new Date().toISOString(),
  coverImage: '',
  coverImageRights: { basis: 'original', translator: 'Test creator' },
  knowledgeDetails: { media: { pdfUrl: '', pdfRights: { basis: 'unknown' } } },
  accessPolicy: { anyOf: ['public'] },
  moduleType: 'blog',
});

const setReviewedFingerprint = (record) => {
  record.rightsReview = {
    status: 'reviewed',
    reviewerId: 'rights-reviewer-1',
    reviewedAt: new Date(),
    sourceEdition: 'Test edition',
    licenseBasis: 'Original test material',
    reviewNote: 'Reviewed for lifecycle test.',
    contentFingerprint: '',
  };
  record.rightsReview.contentFingerprint = materialContentFingerprint(record);
  return record;
};

test('private local media upload/read lifecycle enforces validation, attachment, current rights, access, and cleanup', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-media-lifecycle-'));
  const mediaRoot = path.join(directory, 'private-media');
  const previousRoot = process.env.VEDA_MEDIA_STORAGE_DIR;
  const previousArticles = memoryStore.articles;
  const previousScriptures = memoryStore.scriptures;
  const previousShlokas = memoryStore.shlokas;
  const previousMemberships = memoryStore.memberships;
  process.env.VEDA_MEDIA_STORAGE_DIR = mediaRoot;
  const article = makeArticle('article-media-test-1');
  memoryStore.articles = [...previousArticles, article];
  const admin = { id: 'media-admin-1', role: 'super_admin' };
  let imageAsset;
  let pdfAsset;
  let audioAsset;

  try {
    await t.test('accepts bounded PNG upload and keeps the returned opaque asset private until attached', async () => {
      imageAsset = await uploadLocalMediaAsset({
        request: createMultipartRequest({ file: createPng() }),
        user: admin,
        recordType: 'article',
        recordId: article._id,
      });
      assert.match(imageAsset.assetId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      assert.equal(imageAsset.url, `/api/v1/media/${imageAsset.assetId}`);
      assert.equal(imageAsset.contentType, 'image/png');
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, null), null, 'unattached assets must not be delivered');
      const storedBlob = path.join(mediaRoot, `${imageAsset.assetId}.bin`);
      const storedMetadata = path.join(mediaRoot, `${imageAsset.assetId}.json`);
      assert.equal(fs.statSync(storedBlob).mode & 0o777, 0o600);
      assert.equal(fs.statSync(storedMetadata).mode & 0o777, 0o600);
      assert.equal(readdirSync(mediaRoot).some((name) => name.endsWith('.tmp')), false, 'successful uploads leave no temporary file');
    });

    await t.test('accepts a PDF upload for the existing Article supporting-PDF field', async () => {
      pdfAsset = await uploadLocalMediaAsset({
        request: createMultipartRequest({ file: createPdf(), mime: 'application/pdf', field: 'knowledgeDetails.media.pdfUrl', filename: 'supporting.pdf' }),
        user: admin, recordType: 'article', recordId: article._id,
      });
      assert.equal(pdfAsset.contentType, 'application/pdf');
      assert.equal(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, null), null, 'unattached supporting PDFs remain private');
    });

    await t.test('rejects unsupported fields, MIME/signature mismatches, cross-kind files, and files over 25 MB', async () => {
      await assert.rejects(uploadLocalMediaAsset({
        request: createMultipartRequest({ file: createPng(), field: 'unsupportedField' }),
        user: admin, recordType: 'article', recordId: article._id,
      }), /not supported/);
      await assert.rejects(uploadLocalMediaAsset({
        request: createMultipartRequest({ file: createPng(), mime: 'image/jpeg' }),
        user: admin, recordType: 'article', recordId: article._id,
      }), /signature|MIME|type/);
      await assert.rejects(uploadLocalMediaAsset({
        request: createMultipartRequest({ file: createPng(), mime: 'application/pdf' }),
        user: admin, recordType: 'article', recordId: article._id,
      }), /signature|MIME|type/);
      const oversized = Buffer.alloc(MEDIA_MAX_FILE_BYTES + 1);
      await assert.rejects(uploadLocalMediaAsset({
        request: createMultipartRequest({ file: oversized }),
        user: admin, recordType: 'article', recordId: article._id,
      }), /25 MB/);
      assert.equal(listLocalMediaAssets(mediaRoot).length, 2, 'rejected uploads must not leave tracked assets');
      assert.equal(readdirSync(mediaRoot).some((name) => name.endsWith('.tmp')), false, 'rejected uploads must remove partial files');
    });

    await t.test('cleans up a client-aborted upload and releases the operation lock', async () => {
      const request = new PassThrough();
      request.headers = { 'content-type': 'multipart/form-data; boundary=aborted-upload' };
      const pending = uploadLocalMediaAsset({ request, user: admin, recordType: 'article', recordId: article._id });
      await new Promise((resolve) => setImmediate(resolve));
      request.emit('aborted');
      await assert.rejects(pending, /interrupted/);
      assert.equal(readdirSync(mediaRoot).some((name) => name.endsWith('.tmp')), false);
      assert.equal(readdirSync(mediaRoot).includes('.media-store.lock'), false);
      assert.equal(listLocalMediaAssets(mediaRoot).length, 2);
    });

    await t.test('does not steal a stale lock and reports a safe recovery instruction', async () => {
      const lockPath = path.join(mediaRoot, '.media-store.lock');
      writeFileSync(lockPath, JSON.stringify({ pid: 2147483647, startedAt: new Date().toISOString() }), { mode: 0o600 });
      await assert.rejects(withLocalMediaLock(async () => 'unexpected'), /stale local media lock.*confirm that process is stopped/i);
      assert.equal(fs.existsSync(lockPath), true, 'the service must not delete a lock it did not create');
      rmSync(lockPath);
    });

    await t.test('rechecks record attachment, workspace, publication, media rights, premium entitlement, and deletion', async () => {
      article.coverImage = imageAsset.url;
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, null), null, 'draft assets are private');
      assert.equal(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, null), null, 'an unattached PDF remains private');
      const wrongWorkspaceAdmin = {
        id: 'limited-admin-1',
        role: 'admin',
        adminAccess: { workspaces: ['bhajans'], permissions: ['content.bhajans.read'] },
      };
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, wrongWorkspaceAdmin), null, 'wrong-workspace staff cannot read a draft');
      const correctWorkspaceAdmin = {
        id: 'article-admin-1',
        role: 'admin',
        adminAccess: { workspaces: ['articles'], permissions: ['content.articles.read'] },
      };
      assert.ok(await getAuthorizedLocalMediaAsset(imageAsset.assetId, correctWorkspaceAdmin), 'assigned workspace staff may read their draft');

      article.status = 'published';
      article.author = 'author-1';
      article.reviewedBy = 'reviewer-1';
      article.coverImageRights = { basis: 'unknown' };
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, null), null, 'incomplete current rights must block public delivery');
      article.coverImageRights = { basis: 'original', translator: 'Test creator' };
      article.knowledgeDetails.media = { pdfUrl: pdfAsset.url, pdfRights: { basis: 'unknown' } };
      assert.ok(await getAuthorizedLocalMediaAsset(imageAsset.assetId, null), 'published, reviewed, rights-complete media is publicly readable');
      const server = app.listen(0, '127.0.0.1');
      await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
      const mediaUrl = `http://127.0.0.1:${server.address().port}/api/v1/media/${imageAsset.assetId}`;
      const blobPath = path.join(mediaRoot, `${imageAsset.assetId}.bin`);
      const originalBytes = readFileSync(blobPath);
      try {
        const validResponse = await fetch(mediaUrl);
        assert.equal(validResponse.status, 200);
        assert.deepEqual(Buffer.from(await validResponse.arrayBuffer()), createPng());

        const sameLengthCorruption = Buffer.from(originalBytes);
        sameLengthCorruption[sameLengthCorruption.length - 1] ^= 1;
        writeFileSync(blobPath, sameLengthCorruption);
        const corruptedResponse = await fetch(mediaUrl);
        assert.equal(corruptedResponse.status, 404, 'same-size blob tampering must fail the stored SHA-256 check before delivery');
        assert.notDeepEqual(Buffer.from(await corruptedResponse.arrayBuffer()), sameLengthCorruption, 'the error response must not contain corrupted media bytes');

        writeFileSync(blobPath, originalBytes);
        const restoredResponse = await fetch(mediaUrl);
        assert.equal(restoredResponse.status, 200, 'restoring the verified bytes re-enables authorized delivery');
        assert.deepEqual(Buffer.from(await restoredResponse.arrayBuffer()), createPng());
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
      assert.equal(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, null), null, 'incomplete current PDF rights block public delivery');
      article.knowledgeDetails.media.pdfRights = { basis: 'original', translator: 'Test creator' };
      assert.ok(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, null), 'published supporting PDF with complete rights is publicly readable');
      article.coverImage = '';
      article.knowledgeDetails.media.pdfUrl = '';
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, null), null, 'detached media is not readable');
      assert.equal(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, null), null, 'detached PDF is not readable');
      article.coverImage = imageAsset.url;
      article.knowledgeDetails.media.pdfUrl = pdfAsset.url;

      article.accessPolicy = { anyOf: ['premium'] };
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, null), null, 'premium media is not readable without entitlement');
      assert.equal(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, null), null, 'premium PDF is not readable without entitlement');
      const member = { id: 'premium-reader-1', role: 'user' };
      memoryStore.memberships = [...previousMemberships, {
        user: member.id,
        status: 'active',
        planSlug: 'premium_monthly',
        paymentStatus: 'paid',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }];
      assert.ok(await getAuthorizedLocalMediaAsset(imageAsset.assetId, member), 'a current paid premium member can read the attached asset');
      assert.ok(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, member), 'a current paid premium member can read the supporting PDF');
      memoryStore.memberships = previousMemberships;
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, member), null, 'revoked or expired entitlement is rechecked on every read');
      assert.equal(await getAuthorizedLocalMediaAsset(pdfAsset.assetId, member), null, 'PDF entitlement is rechecked on every read');

      memoryStore.articles = memoryStore.articles.filter((record) => record._id !== article._id);
      assert.equal(await getAuthorizedLocalMediaAsset(imageAsset.assetId, correctWorkspaceAdmin), null, 'deleted records cannot authorize media reads');
    });

    await t.test('Shloka audio rechecks publication and the attached Scripture parent access', async () => {
      const scripture = setReviewedFingerprint({
        _id: 'scripture-media-test-1',
        slug: 'media-test-scripture',
        status: 'published',
        reviewedBy: 'reviewer-1',
        publishedAt: new Date(),
        sourceReferences: ['Test edition, chapter 1'],
        chapters: [{ number: 1 }],
        accessPolicy: { anyOf: ['premium'] },
      });
      const shloka = setReviewedFingerprint({
        _id: 'shloka-media-test-1',
        scriptureSlug: scripture.slug,
        status: 'published',
        reviewedBy: 'reviewer-1',
        publishedAt: new Date(),
        sanskritDevanagari: 'ॐ',
        transliterationIAST: 'oṃ',
        translation: { en: 'Test verse' },
        translationRights: { basis: 'original', translator: 'Test translator' },
        sourceReferences: ['Test edition, chapter 1, verse 1'],
        audioUrl: '',
        audioRights: { basis: 'original', translator: 'Test reciter' },
        accessPolicy: { anyOf: ['public'] },
      });
      memoryStore.scriptures = [...previousScriptures, scripture];
      memoryStore.shlokas = [...previousShlokas, shloka];
      audioAsset = await uploadLocalMediaAsset({
        request: createMultipartRequest({ file: createWav(), mime: 'audio/wav', field: 'audioUrl', filename: 'verse.wav' }),
        user: admin, recordType: 'shloka', recordId: shloka._id,
      });
      shloka.audioUrl = audioAsset.url;
      setReviewedFingerprint(shloka);
      assert.equal(await getAuthorizedLocalMediaAsset(audioAsset.assetId, null), null, 'the public Shloka cannot bypass a premium Scripture parent');
      const member = { id: 'premium-reader-shloka', role: 'user' };
      memoryStore.memberships = [...previousMemberships, {
        user: member.id,
        status: 'active',
        planSlug: 'premium_monthly',
        paymentStatus: 'paid',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }];
      assert.ok(await getAuthorizedLocalMediaAsset(audioAsset.assetId, member), 'authorized parent entitlement permits the Shloka media');
      scripture.status = 'draft';
      assert.equal(await getAuthorizedLocalMediaAsset(audioAsset.assetId, member), null, 'unpublishing the parent immediately blocks media delivery');
      memoryStore.memberships = previousMemberships;
      memoryStore.shlokas = previousShlokas;
      memoryStore.scriptures = previousScriptures;
    });

    await t.test('database-plus-media bundle restores cleanly and detects a corrupted asset', async () => {
      const sourcePath = path.join(directory, 'source.sqlite');
      const sourceDb = new DatabaseSync(sourcePath);
      sourceDb.exec('CREATE TABLE application_state (id INTEGER PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)');
      sourceDb.prepare('INSERT INTO application_state (id, payload, updated_at) VALUES (1, ?, ?)').run(JSON.stringify({ marker: 'media lifecycle snapshot' }), new Date().toISOString());
      sourceDb.close();
      const bundlePath = path.join(directory, 'backups', 'complete.bundle');
      await createLocalBackupBundle({ sourcePath, mediaRoot, destinationPath: bundlePath });
      const verified = await verifyLocalBackupBundle(bundlePath);
      assert.ok(verified.manifest.files.some((file) => file.path === 'application.sqlite'));
      assert.ok(verified.manifest.files.some((file) => file.path === `media/${imageAsset.assetId}.bin`));
      assert.ok(verified.manifest.files.some((file) => file.path === `media/${pdfAsset.assetId}.bin`));
      assert.ok(verified.manifest.files.some((file) => file.path === `media/${audioAsset.assetId}.bin`));
      await assert.rejects(createLocalBackupBundle({ sourcePath, mediaRoot, destinationPath: bundlePath }), /already exists/);

      const restored = await restoreLocalBackupBundle({
        bundlePath,
        destinationDirectory: path.join(directory, 'restored'),
        mediaRoot,
      });
      const restoredDb = new DatabaseSync(restored.databasePath);
      assert.equal(JSON.parse(restoredDb.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload).marker, 'media lifecycle snapshot');
      restoredDb.close();
      assert.deepEqual(readFileSync(path.join(restored.mediaDirectory, `${imageAsset.assetId}.bin`)), createPng());
      assert.deepEqual(readFileSync(path.join(restored.mediaDirectory, `${pdfAsset.assetId}.bin`)), createPdf());
      assert.deepEqual(readFileSync(path.join(restored.mediaDirectory, `${audioAsset.assetId}.bin`)), createWav());
      const restoredVerification = await verifyLocalBackupBundle(path.join(directory, 'restored'));
      assert.equal(restoredVerification.manifest.files.length, verified.manifest.files.length);

      const corruptDirectory = path.join(directory, 'corrupt.bundle');
      fs.cpSync(bundlePath, corruptDirectory, { recursive: true, errorOnExist: true });
      writeFileSync(path.join(corruptDirectory, 'media', `${imageAsset.assetId}.bin`), Buffer.from('corrupt'));
      await assert.rejects(verifyLocalBackupBundle(corruptDirectory), /integrity verification failed/);
      await assert.rejects(restoreLocalBackupBundle({
        bundlePath: corruptDirectory,
        destinationDirectory: path.join(directory, 'must-not-restore'),
        mediaRoot,
      }), /integrity verification failed/);
      assert.equal(fs.existsSync(path.join(directory, 'must-not-restore')), false, 'failed restore does not create a partial destination');
    });
  } finally {
    memoryStore.articles = previousArticles;
    memoryStore.scriptures = previousScriptures;
    memoryStore.shlokas = previousShlokas;
    memoryStore.memberships = previousMemberships;
    if (previousRoot === undefined) delete process.env.VEDA_MEDIA_STORAGE_DIR;
    else process.env.VEDA_MEDIA_STORAGE_DIR = previousRoot;
    rmSync(directory, { recursive: true, force: true });
  }
});
