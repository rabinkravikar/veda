import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

const startTestServer = async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/api/v1`;
};

const profiles = [
  {
    _id: 'directory-filter-pandit', displayName: 'Acharya Hari', practitionerType: 'pandit',
    title: { en: 'Vedic Priest', ne: 'वैदिक पुरोहित' }, bio: { en: 'Performs Vedic rituals and samskaras' },
    sampradaya: 'Smarta', experienceYears: 20, languagesSpoken: ['Nepali', 'Sanskrit'],
    specializations: ['Griha Pravesh', 'Marriage Ceremony'],
    servicesOffered: [{ name: { en: 'Griha Puja' } }],
    location: { city: 'Dubai', country: 'United Arab Emirates', supportsOnline: true, supportsInPerson: true },
    verificationStatus: 'verified',
  },
  {
    _id: 'directory-filter-acharya', displayName: 'Mira Acharya', practitionerType: 'acharya',
    title: { en: 'Dharma Teacher' }, bio: { en: 'Scriptural study and teaching' },
    sampradaya: 'Vaidika', experienceYears: 12, languagesSpoken: ['Nepali'],
    specializations: ['Scriptural Study'], servicesOffered: [],
    location: { city: 'Kathmandu', country: 'Nepal', supportsOnline: true, supportsInPerson: false },
    verificationStatus: 'verified',
  },
  {
    _id: 'directory-filter-astrologer', displayName: 'Jyoti Sharma', practitionerType: 'astrologer',
    title: { en: 'Jyotisha Consultant' }, bio: { en: 'Vedic chart study' },
    languagesSpoken: ['Hindi'], specializations: ['Jyotisha'], servicesOffered: [],
    location: { city: 'Delhi', country: 'India', supportsOnline: true, supportsInPerson: false },
    verificationStatus: 'verified',
  },
  {
    _id: 'directory-filter-unverified', displayName: 'Unapproved Profile', practitionerType: 'pandit',
    title: { en: 'Vedic Priest' }, bio: { en: 'Vedic rituals' }, sampradaya: 'Smarta', languagesSpoken: ['Nepali'],
    specializations: ['Griha Pravesh'], location: { city: 'Dubai', country: 'United Arab Emirates', supportsOnline: true },
    verificationStatus: 'pending',
  },
];

test('practitioner directory filters verified profiles by type, location, language, service mode, specialization, and text', async (t) => {
  const baseUrl = await startTestServer(t);
  memoryStore.pandits.push(...profiles);
  try {
    const getIds = async (query) => {
      const response = await fetch(`${baseUrl}/pandits?${new URLSearchParams(query)}`);
      assert.equal(response.status, 200);
      return (await response.json()).data.map((profile) => profile._id).sort();
    };

    assert.deepEqual(await getIds({ type: 'pandit', country: 'United Arab Emirates', city: 'dubai', language: 'nepali', mode: 'online' }), ['directory-filter-pandit']);
    assert.deepEqual(await getIds({ type: 'acharya', specialization: 'scriptural' }), ['directory-filter-acharya']);
    assert.deepEqual(await getIds({ sampradaya: 'smarta' }), ['directory-filter-pandit']);
    assert.deepEqual(await getIds({ sampradaya: 'Vaidika' }), ['directory-filter-acharya']);
    assert.deepEqual(await getIds({ q: 'Vedic rituals' }), ['directory-filter-pandit']);
    assert.deepEqual(await getIds({ mode: 'in_person', country: 'United Arab Emirates' }), ['directory-filter-pandit']);
    assert.equal((await getIds({ q: 'unapproved profile' })).length, 0);
  } finally {
    memoryStore.pandits = memoryStore.pandits.filter((profile) => !String(profile._id).startsWith('directory-filter-'));
  }
});

test('profile updates preserve omitted birth details and reject impossible dates/times without exposing password hashes', async (t) => {
  const baseUrl = await startTestServer(t);
  const user = {
    _id: 'profile-update-owner', email: 'profile-owner@example.test', fullName: 'Profile Owner',
    passwordHash: 'never-return-this', phone: '+971500000000', preferredLanguage: 'en',
    birthDetails: { dateOfBirth: '1990-05-12', timeOfBirth: '08:45', placeOfBirth: 'Pokhara', timezone: 'Asia/Kathmandu', gotra: 'Kashyapa' },
  };
  memoryStore.users.push(user);
  const token = signAccessToken({ _id: user._id, email: user.email, role: 'user', fullName: user.fullName });
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  try {
    const updated = await fetch(`${baseUrl}/users/profile`, {
      method: 'PATCH', headers,
      body: JSON.stringify({ preferredLanguage: 'ne', birthDetails: { placeOfBirth: 'Kathmandu' } }),
    });
    assert.equal(updated.status, 200);
    const response = await updated.json();
    assert.equal(response.data.birthDetails.placeOfBirth, 'Kathmandu');
    assert.equal(response.data.birthDetails.dateOfBirth, '1990-05-12');
    assert.equal(response.data.birthDetails.timeOfBirth, '08:45');
    assert.equal(response.data.birthDetails.timezone, 'Asia/Kathmandu');
    assert.equal(response.data.birthDetails.gotra, 'Kashyapa');
    assert.equal(response.data.preferredLanguage, 'ne');
    assert.equal(Object.hasOwn(response.data, 'passwordHash'), false);

    for (const birthDetails of [{ dateOfBirth: '2026-02-30' }, { timeOfBirth: '25:00' }]) {
      const invalid = await fetch(`${baseUrl}/users/profile`, { method: 'PATCH', headers, body: JSON.stringify({ birthDetails }) });
      assert.equal(invalid.status, 400);
    }
  } finally {
    memoryStore.users = memoryStore.users.filter((entry) => entry._id !== user._id);
  }
});
