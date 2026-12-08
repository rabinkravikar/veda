import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeDashboardActionPath } from '../src/utils/notificationActionPath.js';

test('allows only same-origin dashboard notification destinations', () => {
  assert.equal(safeDashboardActionPath('/dashboard/chat/conversation-123'), '/dashboard/chat/conversation-123');
  assert.equal(safeDashboardActionPath('/dashboard?section=notifications#latest'), '/dashboard?section=notifications#latest');
});

test('rejects external, malformed, or non-dashboard notification destinations', () => {
  for (const value of [
    'https://attacker.example/dashboard/chat/1',
    '//attacker.example/dashboard/chat/1',
    '/\\attacker.example/dashboard/chat/1',
    '/dashboard/../login',
    '/login',
    'javascript:alert(1)',
    '',
    null,
  ]) {
    assert.equal(safeDashboardActionPath(value), '', `should reject ${String(value)}`);
  }
});
