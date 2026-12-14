import app from '../src/app.js';
import { initializeLocalStore } from '../src/utils/localStore.js';

const ownerEmail = 'saved-chart-restart-owner@example.test';
const password = 'TemporaryPass6';
const birthInput = {
  name: 'Restart Owner',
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

const sendJson = async (baseUrl, route, { token, method = 'GET', body } = {}) => fetch(`${baseUrl}${route}`, {
  method,
  headers: {
    ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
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
      const registration = await sendJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { fullName: 'Restart Owner', email: ownerEmail, password },
      });
      requireStatus(registration, 201, 'temporary account registration');
      const account = (await registration.json()).data;
      const savedResponse = await sendJson(baseUrl, '/users/jyotisha-reports', {
        token: account.accessToken,
        method: 'POST',
        body: birthInput,
      });
      requireStatus(savedResponse, 201, 'saved Kundali creation');
      const saved = (await savedResponse.json()).data;
      const layoutUpdateResponse = await sendJson(baseUrl, `/users/jyotisha-reports/${encodeURIComponent(saved._id)}/layout`, {
        token: account.accessToken,
        method: 'PATCH',
        body: { chartLayout: 'south_indian' },
      });
      requireStatus(layoutUpdateResponse, 200, 'saved Kundali layout update before restart');
      const updated = (await layoutUpdateResponse.json()).data;
      if (updated.chartLayout !== 'south_indian' || updated.input?.chartLayout !== 'south_indian') {
        throw new Error('layout update did not return the stored South Indian layout');
      }
      result = { token: account.accessToken, reportId: saved._id, title: saved.title };
    } else if (process.argv[2] === 'reopen') {
      const input = await new Promise((resolve) => process.once('message', resolve));
      if (typeof input?.token !== 'string' || typeof input?.reportId !== 'string') throw new Error('restart test input missing');
      const listResponse = await sendJson(baseUrl, '/users/jyotisha-reports', { token: input.token });
      requireStatus(listResponse, 200, 'owner saved Kundali list after restart');
      const list = (await listResponse.json()).data;
      const listed = list.find((item) => String(item._id) === String(input.reportId));
      const openResponse = await sendJson(baseUrl, `/users/jyotisha-reports/${encodeURIComponent(input.reportId)}`, { token: input.token });
      requireStatus(openResponse, 200, 'owner open saved Kundali after restart');
      const opened = (await openResponse.json()).data;
      const otherRegistration = await sendJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { fullName: 'Other Account', email: 'saved-chart-restart-other@example.test', password },
      });
      requireStatus(otherRegistration, 201, 'second temporary account registration');
      const otherToken = (await otherRegistration.json()).data.accessToken;
      const otherListResponse = await sendJson(baseUrl, '/users/jyotisha-reports', { token: otherToken });
      requireStatus(otherListResponse, 200, 'other account saved Kundali list');
      const otherRead = await sendJson(baseUrl, `/users/jyotisha-reports/${encodeURIComponent(input.reportId)}`, { token: otherToken });
      result = {
        listCount: list.length,
        restoredId: opened._id,
        restoredTitle: opened.title,
        restoredBirthCity: opened.input?.birthCity,
        listedChartLayout: listed?.chartLayout,
        restoredChartLayout: opened.chartLayout,
        restoredInputChartLayout: opened.input?.chartLayout,
        d1Restored: Boolean(opened.featureData?.d1Chart),
        otherListCount: (await otherListResponse.json()).data.length,
        otherReadStatus: otherRead.status,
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
  if (process.connected) process.send({ error: 'Saved Kundali persistence helper failed.' }, () => process.exit(1));
  else process.exit(1);
});
