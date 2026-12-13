import { createHmac, timingSafeEqual } from 'node:crypto';
import isoCountries from 'i18n-iso-countries';
import { env } from '../config/env.js';
import { validateTimeZone } from './astronomy.service.js';
import { ApiError } from '../utils/ApiError.js';

export const COUNTRY_LIST_VERSION = 'ISO-3166-1-alpha-2/i18n-iso-countries@7.14.0';
export const GEONAMES_ATTRIBUTION = Object.freeze({
  provider: 'GeoNames',
  url: 'https://www.geonames.org/',
  license: 'Creative Commons Attribution 4.0 (CC BY 4.0)',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
});

const COUNTRY_NAMES = isoCountries.getNames('en', { select: 'official' });
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
const RESOLUTION_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GEO_NAMES_HOURLY_SAFETY_LIMIT = 900;
const GEO_NAMES_DAILY_SAFETY_LIMIT = 9000;
const GEO_NAMES_BASE_URL = 'https://secure.geonames.org/';
const text = (value, maximum = 120) => typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maximum)
  : '';
const toFiniteNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export const getIsoCountryName = (code) => {
  if (typeof code !== 'string') return undefined;
  return COUNTRY_NAMES[code.trim().toUpperCase()];
};

export const isValidIsoCountryCode = (code) => typeof code === 'string'
  && /^[A-Za-z]{2}$/.test(code)
  && Boolean(isoCountries.alpha2ToAlpha3(code.toUpperCase()));

export const listIsoCountries = () => Object.entries(COUNTRY_NAMES)
  .map(([code, name]) => ({ code, name, alpha3: isoCountries.alpha2ToAlpha3(code) }))
  .sort((left, right) => left.name.localeCompare(right.name, 'en'));

const signPayload = (payload) => {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', env.jwtSecret).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
};

const readSignedPayload = (token) => {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [encoded, suppliedSignature] = parts;
  const expected = createHmac('sha256', env.jwtSecret).update(encoded).digest();
  let actual;
  try { actual = Buffer.from(suppliedSignature, 'base64url'); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return payload && typeof payload === 'object' && payload.version === 1 ? payload : null;
  } catch {
    return null;
  }
};

export const verifyGeoNamesSelectionToken = (token) => {
  const payload = readSignedPayload(token);
  if (!payload || payload.tokenType !== 'selection' || payload.provider !== 'GeoNames') return null;
  if (!isValidIsoCountryCode(payload.countryCode) || !getIsoCountryName(payload.countryCode)) return null;
  if (!Number.isFinite(payload.latitude) || payload.latitude < -90 || payload.latitude > 90) return null;
  if (!Number.isFinite(payload.longitude) || payload.longitude < -180 || payload.longitude > 180) return null;
  if (!validateTimeZone(payload.timeZone) || !text(payload.name, 120)) return null;
  return payload;
};

const makePlaceTokenPayload = (record, requestedCountryCode) => {
  const countryCode = text(record?.countryCode, 2).toUpperCase();
  const countryName = getIsoCountryName(countryCode);
  const geonameId = Number(record?.geonameId);
  const latitude = toFiniteNumber(record?.lat);
  const longitude = toFiniteNumber(record?.lng);
  const name = text(record?.toponymName || record?.name, 120);
  if (!countryName || countryCode !== requestedCountryCode || !Number.isSafeInteger(geonameId) || geonameId < 1 || !name) return null;
  if (latitude === null || latitude < -90 || latitude > 90 || longitude === null || longitude < -180 || longitude > 180) return null;
  const elevation = toFiniteNumber(record?.elevation);
  return {
    version: 1,
    tokenType: 'place',
    provider: 'GeoNames',
    geonameId,
    countryCode,
    countryName,
    name,
    administrativeRegion: text(record?.adminName1, 120),
    administrativeSubregion: text(record?.adminName2, 120),
    latitude,
    longitude,
    elevationMeters: elevation !== null && elevation >= -500 && elevation <= 9000 ? elevation : null,
    featureClass: text(record?.fcl, 2),
    featureCode: text(record?.fcode, 12),
    featureLabel: text(record?.fcodeName || record?.fclName, 100),
  };
};

const isGeoNamesError = (body) => Boolean(body?.status && typeof body.status === 'object');
const providerUnavailable = () => new ApiError(503, 'GeoNames place lookup is temporarily unavailable. You can enter the location manually.', [], 'LOCATION_PROVIDER_UNAVAILABLE');

export class GeoNamesLocationProvider {
  constructor({ username = env.geoNamesUsername, fetchImpl = globalThis.fetch, now = Date.now } = {}) {
    this.username = String(username || '').trim();
    this.fetchImpl = fetchImpl;
    this.now = now;
    this.searchCache = new Map();
    this.resolutionCache = new Map();
    this.requestTimes = [];
  }

  getStatus() {
    return {
      provider: GEONAMES_ATTRIBUTION.provider,
      status: this.username ? 'configured' : 'not_configured',
      attribution: GEONAMES_ATTRIBUTION,
      publishedFreeServiceLimits: { requestsPerHour: 1000, requestsPerDay: 10000 },
      note: 'Place searches send only the typed public place query and ISO country code; birth name, date, and birth time are never sent.',
    };
  }

  #reserveCredit() {
    const now = this.now();
    this.requestTimes = this.requestTimes.filter((time) => now - time < 24 * 60 * 60 * 1000);
    const hourlyCount = this.requestTimes.filter((time) => now - time < 60 * 60 * 1000).length;
    if (hourlyCount >= GEO_NAMES_HOURLY_SAFETY_LIMIT || this.requestTimes.length >= GEO_NAMES_DAILY_SAFETY_LIMIT) {
      throw new ApiError(429, 'The location lookup has reached its local safety limit. Try again later or enter the location manually.', [], 'LOCATION_LOOKUP_LIMIT_REACHED');
    }
    this.requestTimes.push(now);
  }

  async #requestJson(service, params) {
    if (!this.username) return null;
    if (typeof this.fetchImpl !== 'function') throw providerUnavailable();
    this.#reserveCredit();
    const url = new URL(service, GEO_NAMES_BASE_URL);
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) value.forEach((item) => url.searchParams.append(key, String(item)));
      else if (value !== undefined && value !== null && value !== '') url.searchParams.append(key, String(value));
    }
    url.searchParams.set('username', this.username);
    let response;
    try {
      response = await this.fetchImpl(url, {
        headers: { accept: 'application/json', 'user-agent': 'VedaDharma/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw providerUnavailable();
      const body = await response.json();
      if (isGeoNamesError(body)) throw providerUnavailable();
      return body;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw providerUnavailable();
    }
  }

  async searchPlaces(countryCode, query) {
    const code = String(countryCode || '').trim().toUpperCase();
    const placeQuery = text(query, 80);
    if (!isValidIsoCountryCode(code)) throw new ApiError(400, 'Choose a valid ISO country code.', [], 'INVALID_COUNTRY_CODE');
    if (placeQuery.length < 2) throw new ApiError(400, 'Type at least two characters to search places.', [], 'LOCATION_QUERY_TOO_SHORT');
    if (!this.username) return { status: 'not_configured', items: [] };

    const cacheKey = `${code}:${placeQuery.toLocaleLowerCase('en')}`;
    const cached = this.searchCache.get(cacheKey);
    if (cached && cached.expiresAt > this.now()) return { status: 'ok', items: cached.items };

    const data = await this.#requestJson('searchJSON', {
      country: code,
      name_startsWith: placeQuery,
      featureClass: ['P', 'A'],
      maxRows: 8,
      style: 'FULL',
      lang: 'en',
      type: 'json',
    });
    const records = Array.isArray(data?.geonames) ? data.geonames : [];
    const seenIds = new Set();
    const items = records.map((record) => makePlaceTokenPayload(record, code))
      .filter((item) => {
        if (!item || seenIds.has(item.geonameId)) return false;
        seenIds.add(item.geonameId);
        return true;
      })
      .slice(0, 8)
      .map((item) => ({
        id: String(item.geonameId),
        name: item.name,
        displayName: [item.name, item.administrativeRegion, item.countryName].filter(Boolean).join(', '),
        countryCode: item.countryCode,
        administrativeRegion: item.administrativeRegion,
        administrativeSubregion: item.administrativeSubregion,
        featureLabel: item.featureLabel || (item.featureClass === 'A' ? 'Administrative area' : 'Populated place'),
        selectionToken: signPayload(item),
      }));
    this.searchCache.set(cacheKey, { expiresAt: this.now() + SEARCH_CACHE_TTL_MS, items });
    return { status: 'ok', items };
  }

  async resolvePlaceToken(placeToken) {
    const place = readSignedPayload(placeToken);
    if (!place || place.tokenType !== 'place' || place.provider !== 'GeoNames'
      || !isValidIsoCountryCode(place.countryCode) || !Number.isFinite(place.latitude)
      || !Number.isFinite(place.longitude) || !Number.isSafeInteger(place.geonameId)) {
      throw new ApiError(400, 'Choose a place from the current GeoNames suggestions, or enter the location manually.', [], 'INVALID_LOCATION_SELECTION');
    }
    if (!this.username) return { status: 'not_configured' };

    const cacheKey = `${place.geonameId}:${place.latitude}:${place.longitude}`;
    const cached = this.resolutionCache.get(cacheKey);
    if (cached && cached.expiresAt > this.now()) return { status: 'ok', item: cached.item };

    const timezoneData = await this.#requestJson('timezoneJSON', { lat: place.latitude, lng: place.longitude, type: 'json' });
    const timeZone = timezoneData?.timezoneId;
    if (!validateTimeZone(timeZone)) throw providerUnavailable();
    const selection = {
      ...place,
      version: 1,
      tokenType: 'selection',
      timeZone,
    };
    const item = {
      geonameId: place.geonameId,
      countryCode: place.countryCode,
      countryName: place.countryName,
      name: place.name,
      administrativeRegion: place.administrativeRegion || '',
      administrativeSubregion: place.administrativeSubregion || '',
      latitude: place.latitude,
      longitude: place.longitude,
      elevationMeters: place.elevationMeters,
      timeZone,
      verified: true,
      provider: GEONAMES_ATTRIBUTION.provider,
      attribution: GEONAMES_ATTRIBUTION,
      selectionToken: signPayload(selection),
    };
    this.resolutionCache.set(cacheKey, { expiresAt: this.now() + RESOLUTION_CACHE_TTL_MS, item });
    return { status: 'ok', item };
  }
}

export const geonamesLocationProvider = new GeoNamesLocationProvider();
