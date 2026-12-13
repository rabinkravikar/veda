import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { connectDB, getDbStatus } from '../src/config/db.js';
import { isLocalStoreEnabled } from '../src/utils/localStore.js';

test('Mongo startup explicitly creates indexes for template assignment and download audit models', async () => {
  const source = await readFile(new URL('../src/config/db.js', import.meta.url), 'utf8');
  for (const model of ['JyotishaReportTemplate', 'JyotishaReportAssignment', 'JyotishaReportDownload']) {
    assert.match(source, new RegExp(`${model}\\.createIndexes\\(\\)`), `${model} indexes must be created after MongoDB connects`);
  }
});

test('configured MongoDB failure fails closed without initializing a local SQLite store', async () => {
  await assert.rejects(
    connectDB({ mongodbUri: 'mongodb://127.0.0.1:1/veda_dharma_test', serverSelectionTimeoutMS: 100 }),
    /Configured MongoDB is unavailable; startup is blocked/,
  );
  assert.equal(getDbStatus().mode, 'mongodb-unavailable');
  assert.equal(isLocalStoreEnabled(), false);
});
