import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from '../src/utils/jwt.js';

const headersFor = (id, role) => ({
  authorization: `Bearer ${signAccessToken({ _id: id, email: `${id}@example.test`, role, fullName: id })}`,
  'content-type': 'application/json',
});

test('Master Admin can create/edit linked practitioner profiles with real availability and pending verification', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const root = `http://127.0.0.1:${server.address().port}/api/v1`;

  const originalUsers = [...memoryStore.users];
  const originalProfiles = [...memoryStore.pandits];
  const account = { _id: 'admin-created-pandit-account', fullName: 'Nisha Purohit', email: 'nisha@example.test', role: 'pandit' };
  memoryStore.users.push(account);

  const profilePayload = {
    userId: account._id,
    displayName: 'Nisha Purohit',
    practitionerType: 'pandit',
    title: { en: 'Vedic Priest' },
    bio: { en: 'Performs traditional household samskaras.' },
    qualification: 'Shastri',
    educationalBackground: 'Sanskrit studies',
    traditionalLearning: 'Guru-shishya training in a Vedic pathashala',
    sampradaya: 'Smarta',
    experienceYears: 18,
    languagesSpoken: ['Nepali', 'Sanskrit'],
    specializations: ['Griha Pravesh'],
    avatarUrl: 'https://example.test/nisha.jpg',
    location: {
      country: 'United Arab Emirates', stateProvince: 'Dubai', city: 'Dubai', localArea: 'Al Barsha',
      address: 'Test address', timezone: 'Asia/Dubai', supportsOnline: true, supportsInPerson: true,
    },
    availabilitySlots: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '17:00' }],
    acceptingBookings: true,
    servicesOffered: [{ name: { en: 'Griha Pravesh Puja' }, category: 'griha_pravesh', baseDakshina: 500, currency: 'EUR', durationMinutes: 120, active: true }],
  };

  try {
    const missingTimezone = await fetch(`${root}/admin/pandits`, {
      method: 'POST', headers: headersFor('profile-master-test', 'super_admin'),
      body: JSON.stringify({ ...profilePayload, location: { ...profilePayload.location, timezone: '' } }),
    });
    assert.equal(missingTimezone.status, 400);
    assert.equal(memoryStore.pandits.length, originalProfiles.length);

    const createdResponse = await fetch(`${root}/admin/pandits`, {
      method: 'POST', headers: headersFor('profile-master-test', 'super_admin'), body: JSON.stringify(profilePayload),
    });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    assert.equal(created.verificationStatus, 'pending');
    assert.equal(created.ratingAverage, 0);
    assert.equal(created.servicesOffered[0].baseDakshina, 500);
    assert.equal(created.servicesOffered[0].currency, 'EUR');
    assert.equal(created.location.stateProvince, 'Dubai');
    assert.equal(created.availabilitySlots[0].dayOfWeek, 'Monday');
    const id = created._id;

    const pendingDirectory = await fetch(`${root}/pandits?country=United+Arab+Emirates&stateProvince=Dubai&city=Dubai&area=Al+Barsha`);
    assert.equal(pendingDirectory.status, 200);
    assert.equal((await pendingDirectory.json()).data.some((profile) => profile._id === id), false);

    const invalidSlot = await fetch(`${root}/admin/pandits/${id}`, {
      method: 'PATCH',
      headers: headersFor('profile-master-test', 'super_admin'),
      body: JSON.stringify({ availabilitySlots: [{ dayOfWeek: 'Mon', startTime: '18:00', endTime: '09:00' }] }),
    });
    assert.equal(invalidSlot.status, 400);

    const edited = await fetch(`${root}/admin/pandits/${id}`, {
      method: 'PATCH',
      headers: headersFor('profile-master-test', 'super_admin'),
      body: JSON.stringify({ location: { stateProvince: 'Dubai', localArea: 'Al Barsha South' }, acceptingBookings: false }),
    });
    assert.equal(edited.status, 200);
    const editedProfile = (await edited.json()).data;
    assert.equal(editedProfile.location.city, 'Dubai');
    assert.equal(editedProfile.location.localArea, 'Al Barsha South');
    assert.equal(editedProfile.acceptingBookings, false);
    assert.equal(editedProfile.verificationStatus, 'pending');

    const deniedEdit = await fetch(`${root}/admin/pandits/${id}`, {
      method: 'PATCH', headers: headersFor('ordinary-admin-test', 'admin'), body: JSON.stringify({ acceptingBookings: true }),
    });
    assert.equal(deniedEdit.status, 403);

    const approved = await fetch(`${root}/admin/pandits/${id}/verify`, {
      method: 'PATCH', headers: headersFor('profile-master-test', 'super_admin'), body: JSON.stringify({ verificationStatus: 'verified' }),
    });
    assert.equal(approved.status, 200);
    assert.equal((await approved.json()).data.verificationStatus, 'verified');

    const hierarchical = await fetch(`${root}/pandits?country=United+Arab+Emirates&stateProvince=Dubai&city=Dubai&area=Al+Barsha+South&available=true&category=griha_pravesh`);
    assert.equal(hierarchical.status, 200);
    assert.equal((await hierarchical.json()).data.some((profile) => profile._id === id), false);

    const reenabled = await fetch(`${root}/admin/pandits/${id}`, {
      method: 'PATCH', headers: headersFor('profile-master-test', 'super_admin'), body: JSON.stringify({ acceptingBookings: true }),
    });
    assert.equal(reenabled.status, 200);
    const filtered = await fetch(`${root}/pandits?country=United+Arab+Emirates&stateProvince=Dubai&city=Dubai&area=Al+Barsha+South&available=true&category=griha_pravesh`);
    assert.equal(filtered.status, 200);
    assert.equal((await filtered.json()).data.some((profile) => profile._id === id), true);
  } finally {
    memoryStore.users = originalUsers;
    memoryStore.pandits = originalProfiles;
  }
});
