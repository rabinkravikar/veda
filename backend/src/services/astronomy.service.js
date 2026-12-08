import {
  Body,
  Ecliptic,
  EclipticGeoMoon,
  GeoVector,
  Observer,
  SearchRiseSet,
  SiderealTime,
  SunPosition,
} from 'astronomy-engine';
import { DateTime, IANAZone } from 'luxon';

export const ASTRONOMY_ENGINE_VERSION = '2.1.19';
export const DEFAULT_LOCATION = Object.freeze({
  city: 'Kathmandu',
  country: 'Nepal',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
});

export const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
export const roundTo = (value, digits = 4) => Number(Number(value).toFixed(digits));

export const validateTimeZone = (timeZone) =>
  typeof timeZone === 'string' && IANAZone.isValidZone(timeZone);

export const normalizeLocation = (source = {}) => {
  const latitude = Number(source.latitude ?? DEFAULT_LOCATION.latitude);
  const longitude = Number(source.longitude ?? DEFAULT_LOCATION.longitude);
  const elevationMeters = Number(source.elevationMeters ?? source.elevation ?? DEFAULT_LOCATION.elevationMeters);
  const timeZone = String(source.timeZone ?? source.timezone ?? DEFAULT_LOCATION.timeZone).trim();
  const city = String(source.city ?? DEFAULT_LOCATION.city).trim().slice(0, 100);
  const country = String(source.country ?? DEFAULT_LOCATION.country).trim().slice(0, 80);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError('Latitude must be between -90 and 90 degrees.');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError('Longitude must be between -180 and 180 degrees.');
  }
  if (!Number.isFinite(elevationMeters) || elevationMeters < -500 || elevationMeters > 9000) {
    throw new RangeError('Elevation must be between -500 and 9000 metres.');
  }
  if (!validateTimeZone(timeZone)) {
    throw new RangeError('Choose a valid IANA timezone, such as Asia/Kathmandu or Asia/Dubai.');
  }
  return { city, country, latitude, longitude, elevationMeters, timeZone };
};

export const isValidLocalDate = (date) => {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return DateTime.fromISO(date, { zone: 'UTC' }).isValid;
};

export const isValidLocalTime = (time) =>
  typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time);

export const localDateTimeToUtc = (date, time, timeZone) => {
  if (!isValidLocalDate(date)) throw new RangeError('Enter a valid Gregorian date in YYYY-MM-DD format.');
  if (!isValidLocalTime(time)) throw new RangeError('Enter a valid local birth time in HH:mm format.');
  if (!validateTimeZone(timeZone)) throw new RangeError('Choose a valid IANA timezone.');
  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  const local = DateTime.fromISO(`${date}T${normalizedTime}`, { zone: timeZone, setZone: true });
  if (!local.isValid) throw new RangeError('That local birth date/time does not exist in the selected timezone.');
  if (local.toFormat('yyyy-MM-dd HH:mm:ss') !== `${date} ${normalizedTime}`) {
    throw new RangeError('That local birth time does not exist because of a daylight-saving clock change.');
  }
  const possibleOffsets = typeof local.getPossibleOffsets === 'function' ? local.getPossibleOffsets() : [local];
  if (possibleOffsets.length > 1) {
    throw new RangeError('That birth time occurs twice because of a daylight-saving clock change. Choose the correct local time or timezone.');
  }
  return { instant: local.toUTC().toJSDate(), offsetMinutes: local.offset };
};

export const localDateStart = (date, timeZone) => {
  if (!isValidLocalDate(date)) throw new RangeError('Enter a valid Gregorian date in YYYY-MM-DD format.');
  if (!validateTimeZone(timeZone)) throw new RangeError('Choose a valid IANA timezone.');
  const noon = DateTime.fromISO(`${date}T12:00:00`, { zone: timeZone });
  if (!noon.isValid) throw new RangeError('Could not resolve this local date in the selected timezone.');
  return noon.startOf('day');
};

export const localNoonToUtc = (date, timeZone) => {
  const noon = DateTime.fromISO(`${date}T12:00:00`, { zone: timeZone });
  if (!noon.isValid) throw new RangeError('Could not resolve local noon for this date and timezone.');
  return noon.toUTC().toJSDate();
};

export const formatLocalTime = (instant, timeZone) => {
  if (!instant) return null;
  return DateTime.fromJSDate(instant, { zone: timeZone }).toFormat('hh:mm a');
};

export const formatLocalIso = (instant, timeZone) => {
  if (!instant) return null;
  return DateTime.fromJSDate(instant, { zone: timeZone }).toISO({ suppressMilliseconds: true });
};

export const getSunriseSunset = (date, sourceLocation = DEFAULT_LOCATION) => {
  const location = normalizeLocation(sourceLocation);
  const observer = new Observer(location.latitude, location.longitude, location.elevationMeters);
  const start = localDateStart(date, location.timeZone).toUTC().toJSDate();
  const riseEvent = SearchRiseSet(Body.Sun, observer, +1, start, 1);
  const sunrise = riseEvent?.date instanceof Date ? riseEvent.date : null;
  const sunriseLocalDate = sunrise
    ? DateTime.fromJSDate(sunrise, { zone: location.timeZone }).toISODate()
    : null;
  const matchingSunrise = sunriseLocalDate === date ? sunrise : null;
  const setEvent = matchingSunrise
    ? SearchRiseSet(Body.Sun, observer, -1, matchingSunrise, 1)
    : null;
  const sunset = setEvent?.date instanceof Date ? setEvent.date : null;
  const sunsetLocalDate = sunset
    ? DateTime.fromJSDate(sunset, { zone: location.timeZone }).toISODate()
    : null;

  return {
    sunrise: matchingSunrise,
    sunset: sunsetLocalDate === date ? sunset : null,
    observer,
  };
};

export const julianDate = (instant) => 2440587.5 + instant.getTime() / 86400000;

// A transparent linear Lahiri/Chitrapaksha approximation, anchored at J2000.
// It is not a replacement for the Swiss Ephemeris' full ayanamsha implementation.
export const getLahiriAyanamshaDegrees = (instant) => {
  const centuries = (julianDate(instant) - 2451545.0) / 36525;
  const j2000Degrees = 23 + 51 / 60 + 25.532 / 3600;
  const annualPrecessionArcSeconds = 50.290966;
  return mod(j2000Degrees + centuries * 100 * annualPrecessionArcSeconds / 3600, 360);
};

export const getMeanLunarNodeLongitude = (instant) => {
  const centuries = (julianDate(instant) - 2451545.0) / 36525;
  return mod(
    125.0445479 - 1934.1362891 * centuries + 0.0020754 * centuries ** 2 + centuries ** 3 / 467441 - centuries ** 4 / 60616000,
    360,
  );
};

export const getTropicalLongitudes = (instant) => {
  const sun = SunPosition(instant).elon;
  const moon = EclipticGeoMoon(instant).lon;
  const planetBodies = [
    ['Mercury', Body.Mercury],
    ['Venus', Body.Venus],
    ['Mars', Body.Mars],
    ['Jupiter', Body.Jupiter],
    ['Saturn', Body.Saturn],
  ];
  const positions = { Sun: sun, Moon: moon };
  for (const [name, body] of planetBodies) {
    positions[name] = Ecliptic(GeoVector(body, instant, true)).elon;
  }
  const rahu = getMeanLunarNodeLongitude(instant);
  positions.Rahu = rahu;
  positions.Ketu = mod(rahu + 180, 360);
  return positions;
};

export const getSiderealLongitudes = (instant) => {
  const ayanamsha = getLahiriAyanamshaDegrees(instant);
  const tropical = getTropicalLongitudes(instant);
  return {
    ayanamsha,
    positions: Object.fromEntries(Object.entries(tropical).map(([name, longitude]) => [name, mod(longitude - ayanamsha, 360)])),
    tropical,
  };
};

export const getSiderealDailyMotion = (instant, halfWindowHours = 12) => {
  if (!(instant instanceof Date) || !Number.isFinite(instant.getTime())) {
    throw new RangeError('Sidereal motion requires a valid instant.');
  }
  if (!Number.isFinite(halfWindowHours) || halfWindowHours <= 0 || halfWindowHours > 24) {
    throw new RangeError('The motion sampling half-window must be greater than 0 and no more than 24 hours.');
  }

  const halfWindowMs = halfWindowHours * 60 * 60 * 1000;
  const before = getSiderealLongitudes(new Date(instant.getTime() - halfWindowMs)).positions;
  const after = getSiderealLongitudes(new Date(instant.getTime() + halfWindowMs)).positions;
  const elapsedDays = halfWindowHours / 12;
  return Object.fromEntries(Object.entries(before).map(([name, longitude]) => {
    const shortestAngularDelta = mod(after[name] - longitude + 180, 360) - 180;
    return [name, roundTo(shortestAngularDelta / elapsedDays, 6)];
  }));
};

export const getLocalSiderealDegrees = (instant, longitude) =>
  mod(SiderealTime(instant) * 15 + longitude, 360);
