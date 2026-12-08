import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { uploadMediaAsset } from '../src/config/cloudinary.js';
import { memoryStore } from '../src/utils/seedData.js';
import { materialContentFingerprint } from '../src/services/rights-review.service.js';

let server;
let apiRoot;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

const request = (path, { token, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: {
    ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});

const chartInput = {
  name: 'System Journey Seeker',
  dateOfBirth: '1996-04-14',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
  chartLayout: 'north_indian',
};

const attachCurrentRightsReview = (item) => {
  item.rightsReview = {
    status: 'reviewed', reviewerId: 'test-rights-reviewer', reviewedAt: new Date(),
    sourceEdition: 'Test fixture source; not a real edition.',
    licenseBasis: 'Test-only assertion; not legal verification.',
    reviewNote: 'Fixture rights review enables access-control system journey tests.',
    contentFingerprint: materialContentFingerprint(item), history: [],
  };
  return item;
};

test('secure media upload stays unavailable without configured storage and never contacts a provider', async (t) => {
  if (Object.values(env.cloudinary).every(Boolean)) {
    t.skip('storage credentials are configured; this test will not exercise an external provider');
    return;
  }
  await assert.rejects(
    uploadMediaAsset('data:text/plain,local-test-only'),
    (error) => error.statusCode === 503 && error.code === 'MEDIA_NOT_CONFIGURED',
  );
});

test('system journey: register, log in, receive free access, save private reports, and fail closed on paid paths', async () => {
  const collectionKeys = [
    'users', 'memberships', 'paymentRecords', 'scriptures', 'jyotishaReports', 'numerologyReports',
  ];
  const original = Object.fromEntries(collectionKeys.map((key) => [key, [...memoryStore[key]]]));
  const marker = randomUUID();
  const email = `system-${marker}@example.test`;
  const password = 'Ab12C3';
  const freeScripture = {
    _id: `system-public-${marker}`,
    slug: `system-public-${marker}`,
    title: { en: 'System test public scripture' },
    description: { en: 'Temporary fixture only.' },
    tradition: 'Smriti',
    classification: 'Test',
    status: 'published',
    reviewedBy: 'test-reviewer',
    publishedAt: new Date().toISOString(),
    chapters: [{ number: 1, title: { en: 'Test chapter' } }],
    sourceReferences: ['Temporary test fixture; not a real citation.'],
    accessPolicy: { anyOf: ['public'] },
  };
  const premiumScripture = {
    ...freeScripture,
    _id: `system-premium-${marker}`,
    slug: `system-premium-${marker}`,
    title: { en: 'System test restricted scripture' },
    accessPolicy: { anyOf: ['sangha'] },
  };
  const purchaseOnlyScripture = {
    ...freeScripture,
    _id: `system-purchase-${marker}`,
    slug: `system-purchase-${marker}`,
    title: { en: 'System test purchase-only scripture' },
    accessPolicy: { anyOf: ['individual_purchase'] },
  };
  for (const scripture of [freeScripture, premiumScripture, purchaseOnlyScripture]) attachCurrentRightsReview(scripture);

  try {
    memoryStore.scriptures.push(freeScripture, premiumScripture, purchaseOnlyScripture);

    const registration = await request('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'System Journey Seeker',
        email,
        password,
        preferredLanguage: 'ne',
        role: 'super_admin',
        isActive: false,
      },
    });
    assert.equal(registration.status, 201, 'valid registration creates the account');
    const registered = (await registration.json()).data;
    assert.equal(registered.user.email, email);
    assert.equal(registered.user.role, 'user', 'public registration cannot assign a privileged role');
    assert.equal(registered.user.isActive, true);
    assert.equal(registered.user.preferredLanguage, 'ne');
    assert.ok(registered.user.username, 'registration assigns a unique username');
    assert.equal(Object.hasOwn(registered.user, 'passwordHash'), false, 'password hashes are never returned');
    assert.ok(registered.accessToken);
    const userId = registered.user._id;

    const unauthenticatedProfile = await request('/auth/me');
    assert.equal(unauthenticatedProfile.status, 401);
    const currentProfile = await request('/auth/me', { token: registered.accessToken });
    assert.equal(currentProfile.status, 200);
    assert.equal((await currentProfile.json()).data._id, userId);

    const wrongPassword = await request('/auth/login', {
      method: 'POST', body: { email, password: 'not-the-right-password' },
    });
    assert.equal(wrongPassword.status, 401);
    const login = await request('/auth/login', {
      method: 'POST', body: { email: email.toUpperCase(), password },
    });
    assert.equal(login.status, 200, 'registered credentials can log in case-insensitively');
    const loggedIn = (await login.json()).data;
    assert.equal(loggedIn.user._id, userId);
    assert.equal(Object.hasOwn(loggedIn.user, 'passwordHash'), false);
    const token = loggedIn.accessToken;
    const usernameLogin = await request('/auth/login', {
      method: 'POST', body: { identifier: registered.user.username.toUpperCase(), password },
    });
    assert.equal(usernameLogin.status, 200, 'username login is case-insensitive');
    assert.equal((await usernameLogin.json()).data.user._id, userId);

    const membershipResponse = await request('/membership/me', { token });
    assert.equal(membershipResponse.status, 200);
    const membership = (await membershipResponse.json()).data;
    assert.equal(membership.current.planSlug, 'free');
    assert.equal(membership.current.status, 'active');
    assert.equal(membership.current.paymentStatus, 'not_required');
    assert.equal(membership.checkout.enabled, false);

    const plansResponse = await request('/membership/plans');
    assert.equal(plansResponse.status, 200);
    const plans = (await plansResponse.json()).data;
    assert.equal(plans.checkout.enabled, false);
    assert.equal(plans.checkout.status, 'not_configured');
    assert.ok(plans.plans.some((plan) => plan.slug === 'sangha-monthly' && plan.checkoutEnabled === false));

    const beforeSubscribe = {
      membershipCount: memoryStore.memberships.length,
      paymentCount: memoryStore.paymentRecords.length,
    };
    const paidSubscription = await request('/membership/subscribe', {
      token, method: 'POST', body: { planSlug: 'sangha-monthly' },
    });
    assert.equal(paidSubscription.status, 503);
    assert.equal((await paidSubscription.json()).code, 'PAYMENTS_NOT_CONFIGURED');
    assert.equal(memoryStore.memberships.length, beforeSubscribe.membershipCount, 'disabled checkout creates no subscription');
    assert.equal(memoryStore.paymentRecords.length, beforeSubscribe.paymentCount, 'disabled checkout creates no payment');

    const health = await request('/health');
    assert.equal(health.status, 200);
    const integrations = (await health.json()).integrations;
    assert.equal(integrations.payments.enabled, false);
    assert.equal(integrations.payments.status, 'not_configured');
    assert.equal(integrations.voiceVideo.enabled, false);
    assert.equal(integrations.voiceVideo.status, 'not_configured');

    const scriptures = await request('/scriptures', { token });
    assert.equal(scriptures.status, 200);
    const visibleScriptures = (await scriptures.json()).data;
    assert.ok(visibleScriptures.some((item) => item.slug === freeScripture.slug));
    assert.equal(visibleScriptures.some((item) => item.slug === premiumScripture.slug), false);
    assert.equal(visibleScriptures.some((item) => item.slug === purchaseOnlyScripture.slug), false);
    assert.equal((await request(`/scriptures/${premiumScripture.slug}`, { token })).status, 404);
    assert.equal((await request(`/scriptures/${purchaseOnlyScripture.slug}`, { token })).status, 404);

    const publicNumerology = await request('/calendar/numerology/calculate', {
      method: 'POST', body: { fullName: 'Rama', dateOfBirth: '1996-04-14' },
    });
    assert.equal(publicNumerology.status, 200, 'basic numerology remains available without paid services');
    assert.ok((await publicNumerology.json()).data.mulank.number > 0);
    const advancedNumerology = await request('/calendar/numerology/advanced', {
      token, method: 'POST', body: { fullName: 'Rama', dateOfBirth: '1996-04-14' },
    });
    assert.equal(advancedNumerology.status, 403, 'free members cannot access paid advanced numerology');

    const beforeReports = await request('/users/numerology-reports', { token });
    assert.equal(beforeReports.status, 200);
    assert.deepEqual((await beforeReports.json()).data, []);
    const savedNumerologyResponse = await request('/users/numerology-reports', {
      token,
      method: 'POST',
      body: { fullName: 'Rama', dateOfBirth: '1996-04-14', reportType: 'basic', user: 'forged-owner' },
    });
    assert.equal(savedNumerologyResponse.status, 201);
    const savedNumerology = (await savedNumerologyResponse.json()).data;
    assert.equal(savedNumerology.user, userId, 'saved numerology ownership is assigned by the server');
    assert.ok(savedNumerology.basic.mulank.number > 0);

    const forgedChartOwner = await request('/users/jyotisha-reports', {
      token, method: 'POST', body: { ...chartInput, user: 'forged-owner' },
    });
    assert.equal(forgedChartOwner.status, 400, 'strict Kundali input validation rejects client-supplied ownership');
    const savedChartResponse = await request('/users/jyotisha-reports', {
      token, method: 'POST', body: chartInput,
    });
    assert.equal(savedChartResponse.status, 201);
    const savedChart = (await savedChartResponse.json()).data;
    assert.equal(savedChart.user, userId, 'saved Kundali ownership is assigned by the server');
    assert.equal(savedChart.chartLayout, 'north_indian');
    assert.ok(savedChart.featureData?.d1Chart);

    const otherAccountResponse = await request('/auth/register', {
      method: 'POST',
      body: { fullName: 'Other System Seeker', email: `other-${marker}@example.test`, password },
    });
    assert.equal(otherAccountResponse.status, 201);
    const otherToken = (await otherAccountResponse.json()).data.accessToken;
    assert.deepEqual((await (await request('/users/numerology-reports', { token: otherToken })).json()).data, []);
    assert.deepEqual((await (await request('/users/jyotisha-reports', { token: otherToken })).json()).data, []);
    assert.equal((await request(`/users/numerology-reports/${savedNumerology._id}`, { token: otherToken })).status, 404);
    assert.equal((await request(`/users/jyotisha-reports`, { token: otherToken })).status, 200);

    const adminDenied = await request('/admin/overview', { token });
    assert.equal(adminDenied.status, 403, 'a seeker cannot enter Master Admin routes');
  } finally {
    for (const key of collectionKeys) memoryStore[key] = original[key];
  }
});
