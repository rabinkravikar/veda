import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadEnv = (overrides) => spawnSync(
  process.execPath,
  ['--input-type=module', '-e', "const { env } = await import('./src/config/env.js'); process.stdout.write(String(env.trustProxyHops))"],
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

test('proxy trust defaults to zero and accepts only an explicit non-negative integer hop count', () => {
  const defaultConfig = loadEnv({ NODE_ENV: 'test', JWT_SECRET: '', TRUST_PROXY_HOPS: '' });
  assert.equal(defaultConfig.status, 0, defaultConfig.stderr);
  assert.equal(defaultConfig.stdout, '0');

  const configured = loadEnv({ NODE_ENV: 'test', JWT_SECRET: '', TRUST_PROXY_HOPS: '2' });
  assert.equal(configured.status, 0, configured.stderr);
  assert.equal(configured.stdout, '2');

  const invalid = loadEnv({ NODE_ENV: 'test', JWT_SECRET: '', TRUST_PROXY_HOPS: '1.5' });
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /TRUST_PROXY_HOPS must be a non-negative integer/);
});
