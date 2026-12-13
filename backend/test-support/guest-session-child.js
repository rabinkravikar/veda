import app from '../src/app.js';
import { initializeLocalStore } from '../src/utils/localStore.js';

const password = 'TemporaryPass6';
const birthInput = {
  name: 'Restart Guest',
  dateOfBirth: '1996-04-14',
  birthDateCalendar: 'ad',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
  chartLayout: 'north_indian',
};

const startServer = async () => {
  initializeLocalStore();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  return { server, baseUrl: `http://127.0.0.1:${server.address().port}/api/v1` };
};

const sendJson = async (baseUrl, route, { token, credential, method = 'GET', body } = {}) => fetch(`${baseUrl}${route}`, {
  method,
  headers: {
    ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(credential ? { 'x-guest-session': credential } : {}),
  },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});

const requireStatus = (response, expected, label) => {
  if (response.status !== expected) throw new Error(`${label}: unexpected response status`);
};

const main = async () => {
  const { server, baseUrl } = await startServer();
  let result;
  try {
    if (process.argv[2] === 'save') {
      const sessionResponse = await sendJson(baseUrl, '/guest/sessions', { method: 'POST', body: {} });
      requireStatus(sessionResponse, 201, 'guest session issuance');
      const guest = (await sessionResponse.json()).data;
      const savedResponse = await sendJson(baseUrl, '/guest/sessions/reports', {
        credential: guest.credential,
        method: 'POST',
        body: birthInput,
      });
      requireStatus(savedResponse, 201, 'guest Kundali creation');
      const saved = (await savedResponse.json()).data;
      result = { guestId: guest.guestId, credential: guest.credential, reportId: saved._id, title: saved.title };
    } else if (process.argv[2] === 'reopen') {
      const input = await new Promise((resolve) => process.once('message', resolve));
      if (typeof input?.credential !== 'string' || typeof input?.reportId !== 'string') throw new Error('restart test input missing');
      const listResponse = await sendJson(baseUrl, '/guest/sessions/reports', { credential: input.credential });
      requireStatus(listResponse, 200, 'guest Kundali list after restart');
      const list = (await listResponse.json()).data;
      const openResponse = await sendJson(baseUrl, `/guest/sessions/reports/${encodeURIComponent(input.reportId)}`, { credential: input.credential });
      requireStatus(openResponse, 200, 'guest open Kundali after restart');
      const opened = (await openResponse.json()).data;
      const otherGuestResponse = await sendJson(baseUrl, '/guest/sessions', { method: 'POST', body: {} });
      requireStatus(otherGuestResponse, 201, 'other guest session issuance');
      const otherGuest = (await otherGuestResponse.json()).data;
      const otherGuestListResponse = await sendJson(baseUrl, '/guest/sessions/reports', { credential: otherGuest.credential });
      requireStatus(otherGuestListResponse, 200, 'other guest Kundali list');
      const registrationResponse = await sendJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { fullName: 'Restart Guest', email: 'guest-session-restart-owner@example.test', password, guestSessionCredential: input.credential },
      });
      requireStatus(registrationResponse, 201, 'guest-to-account conversion');
      const account = (await registrationResponse.json()).data;
      const accountListResponse = await sendJson(baseUrl, '/users/jyotisha-reports', { token: account.accessToken });
      requireStatus(accountListResponse, 200, 'converted account Kundali list');
      const accountReports = (await accountListResponse.json()).data;
      const oldGuestAccess = await sendJson(baseUrl, '/guest/sessions/reports', { credential: input.credential });
      result = {
        listCount: list.length,
        restoredId: opened._id,
        restoredTitle: opened.title,
        restoredBirthCity: opened.input?.birthCity,
        d1Restored: Boolean(opened.featureData?.d1Chart),
        otherGuestListCount: (await otherGuestListResponse.json()).data.length,
        converted: account.guestConversion?.converted === true,
        transferredRecords: account.guestConversion?.transferredRecords,
        transferredId: accountReports[0]?._id,
        oldGuestCredentialStatus: oldGuestAccess.status,
      };
    } else {
      throw new Error('unknown persistence-test phase');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.send(result, () => process.exit(0));
};

main().catch(() => {
  if (process.connected) process.send({ error: 'Guest-session persistence helper failed.' }, () => process.exit(1));
  else process.exit(1);
});
