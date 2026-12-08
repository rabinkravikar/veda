import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveApiBaseUrl } from '../src/services/apiBaseUrl.js';

test('API client falls back to a same-origin path rather than the visitor device localhost', () => {
  assert.equal(resolveApiBaseUrl(''), '/api/v1');
  assert.equal(resolveApiBaseUrl(undefined), '/api/v1');
  assert.notEqual(resolveApiBaseUrl(''), 'http://localhost:5050/api/v1');
});

test('API client preserves an explicitly configured deployment API origin', () => {
  assert.equal(resolveApiBaseUrl('https://api.example.test/api/v1'), 'https://api.example.test/api/v1');
  assert.equal(resolveApiBaseUrl('  /custom/api  '), '/custom/api');
});
