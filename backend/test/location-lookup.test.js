import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import {
  COUNTRY_LIST_VERSION,
  GeoNamesLocationProvider,
  geonamesLocationProvider,
  listIsoCountries,
  verifyGeoNamesSelectionToken,
} from '../src/services/jyotisha-location.service.js';
import { jyotishaCalculateSchema } from '../src/validators/panchanga-jyotisha.validator.js';

let server;
let apiRoot;

before(async () => {
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${port}/api/v1`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

const send = (path, { method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: body ? { 'content-type': 'application/json' } : {},
  ...(body ? { body: JSON.stringify(body) } : {}),
});

const chartInput = {
  dateOfBirth: '1996-04-14',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
};

const mockResponse = (body) => ({ ok: true, json: async () => body });

test('the country endpoint returns a versioned ISO alpha-2 list and honest provider setup status', async () => {
  const response = await send('/jyotisha/locations/countries');
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.data.countryListVersion, COUNTRY_LIST_VERSION);
  assert.equal(payload.data.items.length, listIsoCountries().length);
  assert.ok(payload.data.items.length > 240);
  assert.ok(payload.data.items.some((country) => country.code === 'NP' && country.name === 'Nepal'));
  assert.ok(payload.data.items.some((country) => country.code === 'AE'));
  assert.ok(payload.data.items.every((country) => /^[A-Z]{2}$/.test(country.code) && /^[A-Z]{3}$/.test(country.alpha3)));
  assert.equal(payload.data.placeLookup.status, geonamesLocationProvider.getStatus().status);
  assert.equal(payload.data.placeLookup.provider, 'GeoNames');
  assert.equal(Object.hasOwn(payload.data.placeLookup, 'username'), false, 'the GeoNames username is never returned');
});

test('place search validates ISO country and minimum query length before reaching the provider', async () => {
  assert.equal((await send('/jyotisha/locations/places?countryCode=XX&query=Ka')).status, 400);
  assert.equal((await send('/jyotisha/locations/places?countryCode=NP&query=K')).status, 400);
  const response = await send('/jyotisha/locations/places?countryCode=NP&query=Ka');
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.status, 'not_configured');
});

test('GeoNames searches are country-filtered, capped, cached, and mint signed selections only from valid provider records', async () => {
  const requests = [];
  const provider = new GeoNamesLocationProvider({
    username: 'unit-test-user',
    now: () => 1_800_000_000_000,
    fetchImpl: async (url) => {
      const requestUrl = new URL(String(url));
      requests.push(requestUrl);
      if (requestUrl.pathname.endsWith('/timezoneJSON')) return mockResponse({ timezoneId: 'Asia/Kathmandu' });
      return mockResponse({ geonames: [
        { geonameId: 1283240, name: 'Kathmandu', toponymName: 'Kathmandu', countryCode: 'NP', lat: '27.7172', lng: '85.324', elevation: '1400', adminName1: 'Bagmati', adminName2: 'Kathmandu', fcl: 'P', fcode: 'PPLC', fcodeName: 'capital' },
        { geonameId: 1261481, name: 'Other country', countryCode: 'IN', lat: '28.6', lng: '77.2' },
        { geonameId: 7, name: 'Bad coordinates', countryCode: 'NP', lat: '500', lng: '85' },
      ] });
    },
  });

  const first = await provider.searchPlaces('np', 'Ka');
  const second = await provider.searchPlaces('NP', 'Ka');
  assert.equal(requests.length, 1, 'identical searches use the in-memory cache');
  assert.equal(first.status, 'ok');
  assert.deepEqual(second.items, first.items);
  assert.equal(first.items.length, 1, 'foreign-country and invalid-coordinate records are discarded');
  assert.equal(first.items[0].displayName, 'Kathmandu, Bagmati, Nepal');
  const params = requests[0].searchParams;
  assert.equal(params.get('country'), 'NP');
  assert.equal(params.get('name_startsWith'), 'Ka');
  assert.deepEqual(params.getAll('featureClass'), ['P', 'A']);
  assert.equal(params.get('maxRows'), '8');
  assert.equal(params.get('username'), 'unit-test-user');
  assert.equal(params.has('dateOfBirth'), false);
  assert.equal(params.has('exactBirthTime'), false);

  const resolvedResponse = await provider.resolvePlaceToken(first.items[0].selectionToken);
  assert.equal(resolvedResponse.status, 'ok');
  assert.equal(resolvedResponse.item.timeZone, 'Asia/Kathmandu');
  assert.equal(resolvedResponse.item.latitude, 27.7172);
  assert.equal(resolvedResponse.item.longitude, 85.324);
  assert.equal(resolvedResponse.item.elevationMeters, 1400);
  assert.equal(resolvedResponse.item.verified, true);
  assert.equal(verifyGeoNamesSelectionToken(resolvedResponse.item.selectionToken).countryCode, 'NP');
  assert.equal(requests.length, 2);
  assert.equal(requests[1].pathname, '/timezoneJSON');
});

test('birth validation ignores forged client coordinates for signed selections and records provenance for both verified and manual input', async () => {
  const provider = new GeoNamesLocationProvider({
    username: 'unit-test-user',
    fetchImpl: async (url) => {
      const requestUrl = new URL(String(url));
      if (requestUrl.pathname.endsWith('/timezoneJSON')) return mockResponse({ timezoneId: 'Asia/Kathmandu' });
      return mockResponse({ geonames: [{ geonameId: 1283240, name: 'Kathmandu', countryCode: 'NP', lat: '27.7172', lng: '85.324', adminName1: 'Bagmati' }] });
    },
  });
  const matches = await provider.searchPlaces('NP', 'Ka');
  const resolved = await provider.resolvePlaceToken(matches.items[0].selectionToken);
  const verified = jyotishaCalculateSchema.safeParse({
    ...chartInput,
    birthCountry: 'United Arab Emirates',
    birthCountryCode: 'NP',
    birthCity: 'Forged client place',
    latitude: 0,
    longitude: 0,
    timeZone: 'UTC',
    birthLocationMode: 'verified',
    birthLocationToken: resolved.item.selectionToken,
  });
  assert.equal(verified.success, true);
  assert.equal(verified.data.birthCountry, 'Nepal');
  assert.equal(verified.data.birthCity, 'Kathmandu');
  assert.equal(verified.data.latitude, 27.7172);
  assert.equal(verified.data.longitude, 85.324);
  assert.equal(verified.data.timeZone, 'Asia/Kathmandu');
  assert.deepEqual(verified.data.birthLocation, {
    schemaVersion: 1,
    source: 'geonames',
    verified: true,
    provider: 'GeoNames',
    providerRecordId: '1283240',
    providerLicense: 'CC BY 4.0',
    providerAttributionUrl: 'https://www.geonames.org/',
    countryCode: 'NP',
    countryName: 'Nepal',
    locality: 'Kathmandu',
    administrativeRegion: 'Bagmati',
    administrativeSubregion: '',
    latitude: 27.7172,
    longitude: 85.324,
    elevationMeters: null,
    elevationSource: 'not_returned_by_place_record',
    timeZone: 'Asia/Kathmandu',
  });

  const manual = jyotishaCalculateSchema.safeParse({
    ...chartInput,
    birthCountryCode: 'np',
    birthLocationMode: 'manual',
  });
  assert.equal(manual.success, true);
  assert.equal(manual.data.birthCountryCode, 'NP');
  assert.equal(manual.data.birthLocation.source, 'manual');
  assert.equal(manual.data.birthLocation.verified, false);

  const legacy = jyotishaCalculateSchema.safeParse(chartInput);
  assert.equal(legacy.success, true, 'existing clients without ISO or provenance fields remain compatible');
  assert.equal(legacy.data.birthLocation.source, 'legacy_unverified');
  assert.equal(legacy.data.birthLocation.verified, false);

  const mismatchedCountry = jyotishaCalculateSchema.safeParse({
    ...chartInput, birthCountryCode: 'IN', birthLocationMode: 'verified', birthLocationToken: resolved.item.selectionToken,
  });
  assert.equal(mismatchedCountry.success, false);
  const clientClaim = jyotishaCalculateSchema.safeParse({ ...chartInput, birthLocation: { verified: true } });
  assert.equal(clientClaim.success, false, 'clients cannot submit provenance objects or a verified boolean');
  const manualWithoutIsoCode = jyotishaCalculateSchema.safeParse({ ...chartInput, birthLocationMode: 'manual' });
  assert.equal(manualWithoutIsoCode.success, false);
});

test('calculation API returns server-derived manual location provenance', async () => {
  const response = await send('/jyotisha/calculate', {
    method: 'POST',
    body: {
      ...chartInput,
      birthCountryCode: 'NP',
      birthRegion: 'Bagmati',
      birthSubregion: 'Kathmandu',
      birthLocationMode: 'manual',
    },
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual(payload.data.birthLocationProvenance, {
    schemaVersion: 1,
    source: 'manual',
    verified: false,
    provider: null,
    providerRecordId: null,
    countryCode: 'NP',
    countryName: 'Nepal',
    locality: 'Kathmandu',
    administrativeRegion: 'Bagmati',
    administrativeSubregion: 'Kathmandu',
    latitude: 27.7172,
    longitude: 85.324,
    elevationMeters: 1400,
    elevationSource: 'user_entered',
    timeZone: 'Asia/Kathmandu',
  });
});

test('tampered or wrong-kind location tokens cannot be resolved or used for calculation', async () => {
  const provider = new GeoNamesLocationProvider({
    username: 'unit-test-user',
    fetchImpl: async () => mockResponse({ geonames: [{ geonameId: 1283240, name: 'Kathmandu', countryCode: 'NP', lat: '27.7172', lng: '85.324' }] }),
  });
  const result = await provider.searchPlaces('NP', 'Ka');
  const token = result.items[0].selectionToken;
  const [payload, signature] = token.split('.');
  const tampered = `${payload}.${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`;
  assert.equal(verifyGeoNamesSelectionToken(tampered), null);
  await assert.rejects(() => provider.resolvePlaceToken(tampered), /Choose a place from the current GeoNames suggestions/);
  assert.equal(verifyGeoNamesSelectionToken(token), null, 'a search-stage place token is not a final calculation selection');
  assert.equal(jyotishaCalculateSchema.safeParse({
    ...chartInput, birthCountryCode: 'NP', birthLocationMode: 'verified', birthLocationToken: tampered,
  }).success, false);
});
