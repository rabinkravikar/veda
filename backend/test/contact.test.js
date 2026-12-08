import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import app from '../src/app.js';
import { initializeLocalStore } from '../src/utils/localStore.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';

test('contact inquiries are validated, persisted, and visible only to administrators', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-contact-api-'));
  const databasePath = path.join(directory, 'contact.sqlite');
  process.env.VEDA_LOCAL_DB_PATH = databasePath;
  initializeLocalStore();
  const admin = { _id: 'contact-master-fixture', fullName: 'Contact Master', email: 'contact-master@example.test', role: 'super_admin', isActive: true };
  const delegatedAdmin = { _id: 'contact-admin-fixture', fullName: 'Contact Admin', email: 'contact-admin@example.test', role: 'admin', isActive: true };
  const member = { _id: 'contact-user-fixture', fullName: 'Contact User', email: 'contact-user@example.test', role: 'user', isActive: true };
  memoryStore.users.push(admin, delegatedAdmin, member);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const auth = (user) => ({ authorization: `Bearer ${signAccessToken({ _id: user._id, email: user.email, role: user.role, fullName: user.fullName })}`, 'content-type': 'application/json' });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    memoryStore.users = memoryStore.users.filter((user) => user !== admin && user !== delegatedAdmin && user !== member);
    memoryStore.contactInquiries = memoryStore.contactInquiries.filter((item) => !['seeker@example.test', 'second@example.test'].includes(item.email));
    rmSync(directory, { recursive: true, force: true });
  });

  const invalid = await fetch(`${base}/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'A', email: 'not-an-email', subject: 'unknown', message: 'x' }) });
  assert.equal(invalid.status, 400);
  const submitted = await fetch(`${base}/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Seeker Name', email: 'SEEKER@example.test', subject: 'general_support', message: 'Please help with a booking question.' }) });
  assert.equal(submitted.status, 201);
  const submittedBody = await submitted.json();
  assert.equal(submittedBody.data.status, 'received');
  assert.match(submittedBody.message, /Email notifications are not configured/);
  assert.equal(Object.hasOwn(submittedBody.data, 'email'), false);
  const secondSubmission = await fetch(`${base}/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Second Sender', email: 'second@example.test', subject: 'general_support', message: 'A second test inquiry for pagination.' }) });
  assert.equal(secondSubmission.status, 201);
  assert.equal((await fetch(`${base}/contact/admin`, { headers: auth(member) })).status, 403);
  assert.equal((await fetch(`${base}/contact/admin`, { headers: auth(delegatedAdmin) })).status, 403, 'ordinary admins must not see contact PII');

  const inbox = await fetch(`${base}/contact/admin`, { headers: auth(admin) });
  assert.equal(inbox.status, 200);
  const firstPage = (await inbox.json()).data;
  assert.equal(firstPage.items.length, 2);
  assert.equal(firstPage.total, 2);
  assert.equal(firstPage.hasMore, false);
  assert.equal(firstPage.items[1].email, 'seeker@example.test');
  const paged = await fetch(`${base}/contact/admin?page=2&limit=1`, { headers: auth(admin) });
  assert.equal(paged.status, 200);
  const secondPage = (await paged.json()).data;
  assert.equal(secondPage.items.length, 1);
  assert.equal(secondPage.hasMore, false);
  const update = await fetch(`${base}/contact/admin/${firstPage.items[0]._id}/status`, { method: 'PATCH', headers: auth(admin), body: JSON.stringify({ status: 'in_review' }) });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).data.status, 'in_review');

  const database = new DatabaseSync(databasePath);
  const snapshot = JSON.parse(database.prepare('SELECT payload FROM application_state WHERE id = 1').get().payload);
  database.close();
  assert.equal(snapshot._localStateVersion, 11);
  assert.equal(snapshot.contactInquiries.find((item) => item.email === 'second@example.test').status, 'in_review');
});
