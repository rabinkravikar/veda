import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connectDB, getDbStatus } from '../src/config/db.js';
import { isLocalStoreEnabled } from '../src/utils/localStore.js';

test('configured MongoDB failure fails closed without initializing a local SQLite store', async () => {
  await assert.rejects(
    connectDB({ mongodbUri: 'mongodb://127.0.0.1:1/veda_dharma_test', serverSelectionTimeoutMS: 100 }),
    /Configured MongoDB is unavailable; startup is blocked/,
  );
  assert.equal(getDbStatus().mode, 'mongodb-unavailable');
  assert.equal(isLocalStoreEnabled(), false);
});
