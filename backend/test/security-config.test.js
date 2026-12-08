import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadEnv = (overrides) => spawnSync(
  process.execPath,
  ['--input-type=module', '-e', "await import('./src/config/env.js')"],
  {
    cwd: backendRoot,
    encoding: 'utf8',
    env: { ...process.env, ...overrides },
  },
);

test('backend rejects missing or legacy JWT secrets outside test mode', () => {
  const missingDevelopment = loadEnv({ NODE_ENV: 'development', JWT_SECRET: '' });
  assert.notEqual(missingDevelopment.status, 0);
  assert.match(missingDevelopment.stderr, /unique JWT_SECRET with at least 32 characters/);

  const legacyDevelopment = loadEnv({
    NODE_ENV: 'development',
    JWT_SECRET: 'veda_dharma_sacred_jwt_secret_dev_key_2026',
  });
  assert.notEqual(legacyDevelopment.status, 0);

  const missingProduction = loadEnv({ NODE_ENV: 'production', JWT_SECRET: '' });
  assert.notEqual(missingProduction.status, 0);

  const validDevelopment = loadEnv({ NODE_ENV: 'development', JWT_SECRET: 'a'.repeat(48) });
  assert.equal(validDevelopment.status, 0, validDevelopment.stderr);

  const testOnly = loadEnv({ NODE_ENV: 'test', JWT_SECRET: '' });
  assert.equal(testOnly.status, 0, testOnly.stderr);
});
