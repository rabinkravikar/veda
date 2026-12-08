import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';

test('auth routes throttle repeated unsuccessful credential attempts', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  t.after(async () => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/auth/login`;
  const statuses = [];
  let lastResponse;
  for (let attempt = 0; attempt < 11; attempt += 1) {
    lastResponse = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    statuses.push(lastResponse.status);
  }
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(400), 'invalid input is rejected by validation during the allowed attempts');
  assert.equal(statuses[10], 429, 'the next attempt should receive the rate-limit response');
  assert.ok(lastResponse.headers.get('ratelimit-limit') || lastResponse.headers.get('RateLimit-Limit'));
});
