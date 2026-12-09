import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

const withServer = async (callback) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/v1`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const send = (base, path, { token, method = 'GET', body } = {}) => fetch(`${base}${path}`, {
  method,
  headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const eventPayload = () => ({
  gregorianDate: '2027-01-01',
  bikramSambat: {
    year: 2083,
    month: 9,
    monthName: { en: 'Poush', ne: 'पुष', hi: 'पौष', sa: 'पौषः' },
    day: 17,
  },
  panchanga: {
    tithi: { en: 'Pratipada', ne: 'प्रतिपदा', hi: 'प्रतिपदा', sa: 'प्रतिपदा' },
    paksha: 'Shukla',
    nakshatra: { en: 'Ashwini', ne: 'अश्विनी', hi: 'अश्विनी', sa: 'अश्विनी' },
    yoga: { en: '', ne: '', hi: '', sa: '' },
    karana: { en: '', ne: '', hi: '', sa: '' },
    sunrise: '06:38 AM',
    sunset: '05:12 PM',
  },
  specialObservances: ['Festival'],
  festivals: [{ name: { en: 'Test Festival', ne: '', hi: '', sa: '' }, description: { en: 'Test-only source-backed record.', ne: '', hi: '', sa: '' } }],
  isAuspiciousMuhurta: false,
  sourceCitation: '',
});

test('CalendarEvent lifecycle is Master Admin-only, validated, source-reviewed, public-filtered, and preserves legacy records', async () => {
  const previousEvents = memoryStore.calendarEvents;
  const legacyPublished = {
    _id: 'calendar-legacy-verified',
    gregorianDate: '2026-12-20',
    bikramSambat: { year: 2083, month: 9, monthName: { en: 'Poush' }, day: 5 },
    panchanga: { tithi: { en: 'Ekadashi' }, nakshatra: { en: 'Rohini' } },
    specialObservances: ['Ekadashi'],
    festivals: [],
    isAuspiciousMuhurta: false,
    sourceVerified: true,
    sourceCitation: 'Existing reviewed calendar record',
  };
  const existingDraft = { _id: 'calendar-existing-draft', gregorianDate: '2026-12-21', sourceVerified: false, status: 'draft' };
  const existingArchived = { _id: 'calendar-existing-archived', gregorianDate: '2026-12-22', sourceVerified: true, status: 'archived' };
  const protectedSnapshots = structuredClone([legacyPublished, existingDraft, existingArchived]);
  memoryStore.calendarEvents = [legacyPublished, existingDraft, existingArchived];
  const masterId = 'calendar-test-master';
  const masterToken = signAccessToken({ id: masterId, role: 'super_admin' });
  const adminToken = signAccessToken({ id: 'calendar-test-admin', role: 'admin' });

  try {
    await withServer(async (base) => {
      assert.equal((await send(base, '/admin/calendar-events')).status, 401, 'admin calendar list requires authentication');
      assert.equal((await send(base, '/admin/calendar-events', { token: adminToken })).status, 403, 'ordinary admins cannot access this Master Admin lifecycle');

      const publicBefore = await send(base, '/calendar/events');
      assert.equal(publicBefore.status, 200);
      const beforeItems = (await publicBefore.json()).data;
      assert.deepEqual(beforeItems.map((event) => event._id), [legacyPublished._id], 'only the old source-verified record remains public; drafts and archived records are hidden');

      const invalid = eventPayload();
      invalid.gregorianDate = '2027-02-30';
      assert.equal((await send(base, '/admin/calendar-events', { token: masterToken, method: 'POST', body: invalid })).status, 400, 'impossible Gregorian dates are rejected');

      const privilegeEscalation = { ...eventPayload(), status: 'published' };
      assert.equal((await send(base, '/admin/calendar-events', { token: masterToken, method: 'POST', body: privilegeEscalation })).status, 400, 'status cannot be supplied in the authoring payload');
      assert.equal((await send(base, '/admin/calendar-events', { token: adminToken, method: 'POST', body: eventPayload() })).status, 403, 'ordinary admin cannot create calendar events');
      assert.equal((await send(base, '/admin/calendar-events/calendar-event-denied/approve', { token: adminToken, method: 'POST', body: { confirmSourceReviewed: true } })).status, 403, 'ordinary admin cannot approve calendar events');

      const createdResponse = await send(base, '/admin/calendar-events', { token: masterToken, method: 'POST', body: eventPayload() });
      assert.equal(createdResponse.status, 201, await createdResponse.clone().text());
      const created = (await createdResponse.json()).data;
      assert.match(created._id, /^cal_/);
      assert.equal(created.status, 'draft');
      assert.equal(created.sourceVerified, false);
      assert.equal(created.createdBy, masterId);
      const newId = encodeURIComponent(created._id);

      const missingCitation = await send(base, `/admin/calendar-events/${newId}/approve`, { token: masterToken, method: 'POST', body: { confirmSourceReviewed: true } });
      assert.equal(missingCitation.status, 409, 'approval is blocked until a citation is saved');

      const withCitation = { ...eventPayload(), sourceCitation: 'Nepal calendar committee, 2027 annual Panchanga, page 12.' };
      const draftUpdate = await send(base, `/admin/calendar-events/${newId}`, { token: masterToken, method: 'PATCH', body: withCitation });
      assert.equal(draftUpdate.status, 200);
      assert.equal((await draftUpdate.json()).data.status, 'draft');
      const bypassApproval = await send(base, `/admin/calendar-events/${newId}/publish`, { token: masterToken, method: 'POST', body: { confirmPublication: true } });
      assert.equal(bypassApproval.status, 409, 'publication cannot bypass the source-review approval stage');

      const missingReviewConfirmation = await send(base, `/admin/calendar-events/${newId}/approve`, { token: masterToken, method: 'POST', body: {} });
      assert.equal(missingReviewConfirmation.status, 400, 'approval requires an explicit source-review acknowledgement');

      const approvedResponse = await send(base, `/admin/calendar-events/${newId}/approve`, { token: masterToken, method: 'POST', body: { confirmSourceReviewed: true } });
      assert.equal(approvedResponse.status, 200, await approvedResponse.clone().text());
      const approved = (await approvedResponse.json()).data;
      assert.equal(approved.status, 'approved');
      assert.equal(approved.sourceVerified, true);
      assert.equal(approved.approvedBy, masterId);
      assert.ok(approved.approvedAt);
      assert.equal((await (await send(base, '/calendar/events')).json()).data.length, 1, 'approval alone does not publish a calendar event');

      const missingPublishConfirmation = await send(base, `/admin/calendar-events/${newId}/publish`, { token: masterToken, method: 'POST', body: {} });
      assert.equal(missingPublishConfirmation.status, 400, 'publication requires an explicit confirmation after review');

      const publishedResponse = await send(base, `/admin/calendar-events/${newId}/publish`, { token: masterToken, method: 'POST', body: { confirmPublication: true } });
      assert.equal(publishedResponse.status, 200, await publishedResponse.clone().text());
      const published = (await publishedResponse.json()).data;
      assert.equal(published.status, 'published');
      assert.equal(published.sourceVerified, true);
      assert.equal(published.publishedBy, masterId);
      assert.ok(published.publishedAt);
      const publicPublished = await send(base, '/calendar/events');
      const visiblePublishedIds = (await publicPublished.json()).data.map((event) => event._id).sort();
      assert.deepEqual(visiblePublishedIds, [created._id, legacyPublished._id].sort(), 'published verified event is visible alongside legacy source-verified data');

      const editedPayload = { ...withCitation, panchanga: { ...withCitation.panchanga, tithi: { ...withCitation.panchanga.tithi, en: 'Changed Tithi' } } };
      const edited = await send(base, `/admin/calendar-events/${newId}`, { token: masterToken, method: 'PATCH', body: editedPayload });
      assert.equal(edited.status, 200);
      const editedRecord = (await edited.json()).data;
      assert.equal(editedRecord.status, 'draft', 'editing a published event returns it to draft');
      assert.equal(editedRecord.sourceVerified, false, 'editing invalidates prior source verification');
      assert.equal((await (await send(base, '/calendar/events')).json()).data.length, 1, 'edited draft no longer appears publicly');

      const reapproved = await send(base, `/admin/calendar-events/${newId}/approve`, { token: masterToken, method: 'POST', body: { confirmSourceReviewed: true } });
      assert.equal(reapproved.status, 200, 'edited content requires a fresh source review');
      const republished = await send(base, `/admin/calendar-events/${newId}/publish`, { token: masterToken, method: 'POST', body: { confirmPublication: true } });
      assert.equal(republished.status, 200);
      const blockedDelete = await send(base, `/admin/calendar-events/${newId}`, { token: masterToken, method: 'DELETE' });
      assert.equal(blockedDelete.status, 409, 'a public event cannot be hard-deleted');

      const unpublished = await send(base, `/admin/calendar-events/${newId}/unpublish`, { token: masterToken, method: 'POST' });
      assert.equal(unpublished.status, 200);
      const unpublishedRecord = (await unpublished.json()).data;
      assert.equal(unpublishedRecord.status, 'approved', 'unpublishing retains the still-valid source review');
      assert.equal(unpublishedRecord.sourceVerified, true);
      assert.equal((await (await send(base, '/calendar/events')).json()).data.length, 1, 'unpublished event is hidden');

      const publishedAgain = await send(base, `/admin/calendar-events/${newId}/publish`, { token: masterToken, method: 'POST', body: { confirmPublication: true } });
      assert.equal(publishedAgain.status, 200);
      const archived = await send(base, `/admin/calendar-events/${newId}/archive`, { token: masterToken, method: 'POST' });
      assert.equal(archived.status, 200);
      const archivedRecord = (await archived.json()).data;
      assert.equal(archivedRecord.status, 'archived');
      assert.equal(archivedRecord.archivedBy, masterId);
      assert.ok(archivedRecord.archivedAt);
      assert.equal((await (await send(base, '/calendar/events')).json()).data.length, 1, 'archived record is hidden from public calendar');

      const deleted = await send(base, `/admin/calendar-events/${newId}`, { token: masterToken, method: 'DELETE' });
      assert.equal(deleted.status, 200);
      assert.equal((await deleted.json()).data.deleted, true);
      const adminList = await send(base, '/admin/calendar-events', { token: masterToken });
      assert.equal(adminList.status, 200);
      assert.deepEqual((await adminList.json()).data.map((event) => event._id).sort(), [existingDraft._id, existingArchived._id, legacyPublished._id].sort());
    });

    assert.deepEqual(memoryStore.calendarEvents, protectedSnapshots, 'existing legacy, draft, and archived event records were never rewritten');
  } finally {
    memoryStore.calendarEvents = previousEvents;
  }
});
