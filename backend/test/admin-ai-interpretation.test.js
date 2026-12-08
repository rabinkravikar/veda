import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { signAccessToken } from './helpers/auth.js';

const startServer = async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/api/v1/admin/ai-interpretation`;
};

const headersFor = (role) => ({
  authorization: `Bearer ${signAccessToken({ _id: `ai-boundary-${role}`, email: `${role}@example.test`, role, fullName: role })}`,
  'content-type': 'application/json',
});

test('AI interpretation status is Master Admin-only and generation stays disabled without an authorized provider', async (t) => {
  const base = await startServer(t);
  const masterHeaders = headersFor('super_admin');

  const statusResponse = await fetch(`${base}/status`, { headers: masterHeaders });
  assert.equal(statusResponse.status, 200);
  const status = (await statusResponse.json()).data;
  assert.equal(status.status, 'not_configured');
  assert.equal(status.providerConfigured, false);
  assert.equal(status.providerAuthorized, false);
  assert.equal(status.generationEnabled, false);
  assert.equal(status.audience, 'master_admin_internal_drafts_only');
  assert.equal(status.userFacingOutputEnabled, false);
  assert.equal(Object.hasOwn(status, 'generatedText'), false);

  for (const role of ['user', 'astrologer', 'admin']) {
    const headers = headersFor(role);
    const deniedStatus = await fetch(`${base}/status`, { headers });
    assert.equal(deniedStatus.status, 403, `${role} must not read Master Admin AI configuration`);

    const deniedGeneration = await fetch(`${base}/generate`, { method: 'POST', headers, body: JSON.stringify({ chart: { fabricated: true } }) });
    assert.equal(deniedGeneration.status, 403, `${role} must not access AI generation`);
  }

  const generationResponse = await fetch(`${base}/generate`, { method: 'POST', headers: masterHeaders, body: JSON.stringify({ chart: { fabricated: true } }) });
  assert.equal(generationResponse.status, 503);
  const unavailable = await generationResponse.json();
  assert.equal(unavailable.code, 'AI_PROVIDER_NOT_CONFIGURED');
  assert.match(unavailable.message, /configured or authorized/i);
  assert.equal(Object.hasOwn(unavailable, 'data'), false);
  assert.equal(Object.hasOwn(unavailable, 'generatedText'), false);
  assert.equal(Object.hasOwn(unavailable, 'interpretation'), false);
});
