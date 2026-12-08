import { adToBs, bsToAd } from '@sbmdkl/nepali-date-converter';
import { DateTime } from 'luxon';
import {
  ASTRONOMY_ENGINE_VERSION,
  DEFAULT_LOCATION,
  formatLocalIso,
  formatLocalTime,
  getSiderealLongitudes,
  getSunriseSunset,
  isValidLocalDate,
  localNoonToUtc,
  mod,
  normalizeLocation,
  roundTo,
} from './astronomy.service.js';

const BS_MONTHS = ['Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];
const VARA = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
const YOGAS = ['Vishkumbha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
const TITHI_PARTS = ['Pratipada', 'Dvitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima'];
const KARANA_MOVABLE = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];
const RAHU_KAAL_SEGMENT = [7, 1, 6, 4, 5, 3, 2];
const CACHE = new Map();
const CACHE_LIMIT = 3500;

export const isValidGregorianDate = isValidLocalDate;
export const BS_DATE_CONVERTER = Object.freeze({
  source: '@sbmdkl/nepali-date-converter 2.0.5 (MIT)',
  ranges: Object.freeze({
    ad: Object.freeze({ start: '1921-04-13', end: '2040-12-31' }),
    bs: Object.freeze({ start: '1978-01-01', end: '2099-12-31' }),
  }),
});

export const resolveKundaliBirthDate = (selectedDate, calendar = 'ad') => {
  if (typeof selectedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
    throw new RangeError('Enter the selected birth date in YYYY-MM-DD format.');
  }
  if (calendar === 'ad') {
    if (!isValidGregorianDate(selectedDate)) throw new RangeError('Enter a real Gregorian / AD date in YYYY-MM-DD format.');
    let bikramSambatDate = null;
    try { bikramSambatDate = adToBs(selectedDate); } catch { /* AD date is still calculable when outside the BS conversion table. */ }
    return {
      originalDate: selectedDate,
      originalCalendar: 'ad',
      gregorianDate: selectedDate,
      bikramSambatDate,
      conversionStatus: bikramSambatDate ? 'converted' : 'bs_conversion_out_of_supported_range',
      converter: BS_DATE_CONVERTER.source,
      ranges: BS_DATE_CONVERTER.ranges,
    };
  }
  if (calendar === 'bs') {
    let gregorianDate;
    try { gregorianDate = bsToAd(selectedDate); }
    catch (error) {
      throw new RangeError(`Enter a real Bikram Sambat date within ${BS_DATE_CONVERTER.ranges.bs.start}–${BS_DATE_CONVERTER.ranges.bs.end}. ${error.message}`);
    }
    return {
      originalDate: selectedDate,
      originalCalendar: 'bs',
      gregorianDate,
      bikramSambatDate: selectedDate,
      conversionStatus: 'converted',
      converter: BS_DATE_CONVERTER.source,
      ranges: BS_DATE_CONVERTER.ranges,
    };
  }
  throw new RangeError('Choose Gregorian / AD or Bikram Sambat / BS as the birth-date calendar.');
};

const cacheSet = (key, value) => {
  if (CACHE.size >= CACHE_LIMIT) CACHE.delete(CACHE.keys().next().value);
  CACHE.set(key, value);
  return value;
};

const bsDateFor = (date) => {
  try {
    const value = adToBs(date);
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value || ''));
    if (!match) return null;
    const month = Number(match[2]);
    return {
      year: Number(match[1]),
      month,
      monthName: BS_MONTHS[month - 1] || null,
      day: Number(match[3]),
      source: '@sbmdkl/nepali-date-converter 2.0.5 (MIT)',
    };
  } catch {
    return null;
  }
};

const displayTithi = (index) => {
  const paksha = index < 15 ? 'Shukla' : 'Krishna';
  const name = index === 29 ? 'Amavasya' : TITHI_PARTS[index % 15];
  return { index: index + 1, paksha, name: `${paksha} ${name}`, partName: name };
};

const getMarkers = (tithiIndex, sankranti, weekday) => {
  const markers = [];
  if (tithiIndex === 10 || tithiIndex === 25) markers.push({ id: 'ekadashi', name: 'Ekadashi', kind: 'calculated_tithi', convention: 'Tithi present at local sunrise; vrata observance can differ by regional rules.' });
  if (tithiIndex === 14) markers.push({ id: 'purnima', name: 'Purnima', kind: 'calculated_tithi' });
  if (tithiIndex === 29) markers.push({ id: 'amavasya', name: 'Amavasya', kind: 'calculated_tithi' });
  if (tithiIndex === 3 || tithiIndex === 18) markers.push({ id: 'chaturthi', name: `${tithiIndex < 15 ? 'Shukla' : 'Krishna'} Chaturthi`, kind: 'calculated_tithi' });
  if (tithiIndex === 12 || tithiIndex === 27) markers.push({ id: 'pradosh', name: 'Pradosh tithi (Trayodashi)', kind: 'calculated_tithi', convention: 'A tithi marker only; local evening-vrata rules are not resolved.' });
  if (tithiIndex === 28) markers.push({ id: 'shivaratri', name: 'Masa Shivaratri (Krishna Chaturdashi)', kind: 'calculated_tithi', convention: 'Monthly tithi marker, not an editorial Mahashivaratri announcement.' });
  if (sankranti) markers.push({ id: 'sankranti', name: `${sankranti} Sankranti`, kind: 'calculated_solar_ingress', convention: 'Solar sidereal sign changed between consecutive local sunrises; Punya Kala is not calculated.' });
  if (markers.some((item) => ['ekadashi', 'purnima', 'amavasya', 'chaturthi', 'pradosh', 'shivaratri'].includes(item.id))) {
    markers.push({ id: 'vrata-candidate', name: 'Vrata day candidate', kind: 'calculated_tithi', convention: 'Confirm with the local temple or a regional Panchanga before observing.' });
  }
  return markers;
};

const calculateDaylightWindows = (sunrise, sunset, timeZone, weekday) => {
  if (!sunrise || !sunset || sunset <= sunrise) return { rahuKaal: null, muhurta: null };
  const dayMilliseconds = sunset.getTime() - sunrise.getTime();
  const segment = RAHU_KAAL_SEGMENT[weekday];
  const rahuStart = new Date(sunrise.getTime() + dayMilliseconds * segment / 8);
  const rahuEnd = new Date(sunrise.getTime() + dayMilliseconds * (segment + 1) / 8);
  const solarNoon = new Date((sunrise.getTime() + sunset.getTime()) / 2);
  return {
    rahuKaal: { start: formatLocalTime(rahuStart, timeZone), end: formatLocalTime(rahuEnd, timeZone), startIso: formatLocalIso(rahuStart, timeZone), endIso: formatLocalIso(rahuEnd, timeZone) },
    muhurta: {
      brahma: { start: formatLocalTime(new Date(sunrise.getTime() - 96 * 60000), timeZone), end: formatLocalTime(new Date(sunrise.getTime() - 48 * 60000), timeZone) },
      abhijit: { start: formatLocalTime(new Date(solarNoon.getTime() - 24 * 60000), timeZone), end: formatLocalTime(new Date(solarNoon.getTime() + 24 * 60000), timeZone) },
      convention: 'Traditional 48-minute Brahma/Abhijit windows; local traditions may use different rules.',
    },
  };
};

const previousDate = (date) => DateTime.fromISO(date, { zone: 'UTC' }).minus({ days: 1 }).toISODate();

const computeAtSunrise = (date, location, sunTimes) => {
  const calculationInstant = sunTimes.sunrise || localNoonToUtc(date, location.timeZone);
  const { positions, ayanamsha } = getSiderealLongitudes(calculationInstant);
  const elongation = mod(positions.Moon - positions.Sun, 360);
  const tithiIndex = Math.floor(elongation / 12);
  const nakshatraIndex = Math.min(26, Math.floor(positions.Moon / (360 / 27)));
  const nakshatraSpan = 360 / 27;
  const nakshatraPada = Math.floor((positions.Moon - nakshatraIndex * nakshatraSpan) / (nakshatraSpan / 4)) + 1;
  const yogaIndex = Math.floor(mod(positions.Moon + positions.Sun, 360) / (360 / 27));
  const karanaIndex = Math.floor(elongation / 6);
  const karana = karanaIndex === 0
    ? 'Kimstughna'
    : karanaIndex === 57
      ? 'Shakuni'
      : karanaIndex === 58
        ? 'Chatushpada'
        : karanaIndex === 59
          ? 'Naga'
          : KARANA_MOVABLE[(karanaIndex - 1) % KARANA_MOVABLE.length];
  const weekday = DateTime.fromISO(`${date}T12:00:00`, { zone: location.timeZone }).weekday % 7;
  return {
    calculationInstant,
    panchanga: {
      tithi: displayTithi(tithiIndex).name,
      tithiIndex: tithiIndex + 1,
      paksha: displayTithi(tithiIndex).paksha,
      vara: VARA[weekday],
      weekdayIndex: weekday,
      nakshatra: NAKSHATRAS[nakshatraIndex],
      nakshatraIndex: nakshatraIndex + 1,
      nakshatraPada,
      yoga: YOGAS[yogaIndex],
      yogaIndex: yogaIndex + 1,
      karana,
      karanaIndex: karanaIndex + 1,
      sunRashiIndex: Math.floor(positions.Sun / 30) + 1,
      ayanamshaDegrees: roundTo(ayanamsha, 5),
    },
  };
};

export const computePanchangaForDate = (date = new Date().toISOString().slice(0, 10), sourceLocation = DEFAULT_LOCATION) => {
  if (!isValidGregorianDate(date)) {
    return { available: false, status: 'invalid_date', requestedDate: null, message: 'Enter a valid Gregorian date in YYYY-MM-DD format.' };
  }
  const location = normalizeLocation(sourceLocation);
  const key = `${date}|${location.latitude}|${location.longitude}|${location.elevationMeters}|${location.timeZone}`;
  if (CACHE.has(key)) return structuredClone(CACHE.get(key));

  const sunTimes = getSunriseSunset(date, location);
  const { calculationInstant, panchanga } = computeAtSunrise(date, location, sunTimes);
  const priorSunTimes = getSunriseSunset(previousDate(date), location);
  const priorInstant = priorSunTimes.sunrise || localNoonToUtc(previousDate(date), location.timeZone);
  const priorSunLongitude = getSiderealLongitudes(priorInstant).positions.Sun;
  const signNames = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
  const currentSunLongitude = getSiderealLongitudes(calculationInstant).positions.Sun;
  const previousSolarSign = Math.floor(priorSunLongitude / 30);
  const currentSolarSign = Math.floor(currentSunLongitude / 30);
  const sankranti = previousSolarSign === currentSolarSign ? null : signNames[currentSolarSign];
  const daylight = calculateDaylightWindows(sunTimes.sunrise, sunTimes.sunset, location.timeZone, panchanga.weekdayIndex);
  const observances = getMarkers(panchanga.tithiIndex - 1, sankranti, panchanga.weekdayIndex);
  const bikramSambat = bsDateFor(date);
  const result = {
    available: true,
    status: 'calculated',
    requestedDate: date,
    gregorianDate: date,
    bikramSambat,
    location,
    panchanga: {
      ...panchanga,
      sunrise: formatLocalTime(sunTimes.sunrise, location.timeZone),
      sunset: formatLocalTime(sunTimes.sunset, location.timeZone),
      sunriseIso: formatLocalIso(sunTimes.sunrise, location.timeZone),
      sunsetIso: formatLocalIso(sunTimes.sunset, location.timeZone),
      sunriseAvailable: Boolean(sunTimes.sunrise),
      sunsetAvailable: Boolean(sunTimes.sunset),
      rahuKaal: daylight.rahuKaal,
      muhurta: daylight.muhurta,
      observances,
      sourceType: 'calculated_astronomical_data',
    },
    observances,
    editorialFestivals: [],
    calculation: {
      engine: `Astronomy Engine ${ASTRONOMY_ENGINE_VERSION} (MIT)`,
      panchangaRule: 'Tithi, Nakshatra, Yoga and Karana evaluated at local sunrise; local-noon fallback is explicitly used where sunrise is unavailable.',
      ayanamsha: 'Linear Lahiri/Chitrapaksha approximation anchored at J2000; not the full Swiss Ephemeris implementation.',
      sunEvents: 'Astronomy Engine topocentric SearchRiseSet for the supplied coordinates and elevation.',
      festivalPolicy: 'Astronomical observance markers are computed; named festival announcements are editorial records and are not inferred from tithi alone.',
      timeFormat: '12-hour AM/PM in the selected IANA timezone.',
      limitations: [
        'Festival and vrata dates can vary by regional tradition; calculated tithi markers are not official festival announcements.',
        'The local engine and Lahiri approximation have not been independently certified against a Nepal government or temple Panchanga.',
        ...(!bikramSambat ? ['Bikram Sambat conversion is unavailable for this date; the installed converter dataset covers Gregorian dates from 1921-04-13 through 2040-12-31.'] : []),
        ...(!sunTimes.sunrise ? ['No sunrise was found for this local date; tithi is evaluated at local noon and sunrise-dependent timings are omitted.'] : []),
      ],
    },
  };
  return structuredClone(cacheSet(key, result));
};

export const computePanchangaRange = (startDate, endDate, sourceLocation = DEFAULT_LOCATION, maxDays = 366) => {
  if (!isValidGregorianDate(startDate) || !isValidGregorianDate(endDate)) {
    throw new RangeError('Enter startDate and endDate as valid Gregorian dates in YYYY-MM-DD format.');
  }
  const start = DateTime.fromISO(startDate, { zone: 'UTC' });
  const end = DateTime.fromISO(endDate, { zone: 'UTC' });
  const count = Math.floor(end.diff(start, 'days').days) + 1;
  if (count < 1 || count > maxDays) throw new RangeError(`Date range must contain between 1 and ${maxDays} days.`);
  const location = normalizeLocation(sourceLocation);
  return Array.from({ length: count }, (_, index) =>
    computePanchangaForDate(start.plus({ days: index }).toISODate(), location));
};
