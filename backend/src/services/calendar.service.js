import { SEED_CALENDAR_EVENTS } from '../utils/seedData.js';

const BS_MONTHS = [
  { num: 1, en: 'Baishakh', ne: 'बैशाख', hi: 'वैशाख', sa: 'वैशाखः' },
  { num: 2, en: 'Jestha', ne: 'जेठ', hi: 'ज्येष्ठ', sa: 'ज्येष्ठः' },
  { num: 3, en: 'Ashadh', ne: 'असार', hi: 'आषाढ़', sa: 'आषाढः' },
  { num: 4, en: 'Shrawan', ne: 'साउन', hi: 'श्रावण', sa: 'श्रावणः' },
  { num: 5, en: 'Bhadra', ne: 'भदौ', hi: 'भाद्रपद', sa: 'भाद्रपदः' },
  { num: 6, en: 'Ashwin', ne: 'असोज', hi: 'आश्विन', sa: 'आश्विनः' },
  { num: 7, en: 'Kartik', ne: 'कात्तिक', hi: 'कार्तिक', sa: 'कार्तिकः' },
  { num: 8, en: 'Mangsir', ne: 'मंसिर', hi: 'मार्गशीर्ष', sa: 'मार्गशीर्षः' },
  { num: 9, en: 'Poush', ne: 'पुष', hi: 'पौष', sa: 'पौषः' },
  { num: 10, en: 'Magh', ne: 'माघ', hi: 'माघ', sa: 'माघः' },
  { num: 11, en: 'Falgun', ne: 'फागुन', hi: 'फाल्गुन', sa: 'फाल्गुनः' },
  { num: 12, en: 'Chaitra', ne: 'चैत', hi: 'चैत्र', sa: 'चैत्रः' },
];

const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
  'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta',
  'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha',
  'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada',
  'Uttara Bhadrapada', 'Revati',
];

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima / Amavasya',
];

/**
 * Approximate AD -> Bikram Sambat & Panchanga computation when date is not in curated records.
 */
export const computePanchangaForDate = (isoDateStr = new Date().toISOString().slice(0, 10)) => {
  const exactMatch = SEED_CALENDAR_EVENTS.find((ev) => ev.gregorianDate === isoDateStr);
  if (exactMatch) {
    return exactMatch;
  }

  const dateObj = new Date(`${isoDateStr}T06:00:00Z`);
  const gYear = dateObj.getUTCFullYear();
  const gMonth = dateObj.getUTCMonth() + 1;
  const gDay = dateObj.getUTCDate();

  // Bikram Sambat offset (~56 years, 8 months, 15 days ahead of Gregorian)
  const afterMidApril = gMonth > 4 || (gMonth === 4 && gDay >= 14);
  const bsYear = afterMidApril ? gYear + 57 : gYear + 56;
  const bsMonthIdx = ((gMonth + 7) % 12);
  const bsMonthMeta = BS_MONTHS[bsMonthIdx];
  const bsDay = ((gDay + 14) % 30) + 1;

  // Synodic lunar cycle approximation from known new moon reference (2000-01-06 18:14 UTC)
  const synodicDays = 29.53058867;
  const refNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
  const daysSince = (dateObj.getTime() - refNewMoon) / (1000 * 60 * 60 * 24);
  const lunarAge = ((daysSince % synodicDays) + synodicDays) % synodicDays;
  const tithiNumber = Math.min(30, Math.floor((lunarAge / synodicDays) * 30) + 1);
  const paksha = tithiNumber <= 15 ? 'Shukla' : 'Krishna';
  const pakshaIndex = ((tithiNumber - 1) % 15);
  let tithiLabel = `${paksha} ${TITHI_NAMES[pakshaIndex]}`;
  if (tithiNumber === 15) tithiLabel = 'Shukla Purnima';
  if (tithiNumber === 30) tithiLabel = 'Krishna Amavasya';

  const nakIndex = Math.floor(Math.abs(daysSince * 1.012) % 27);
  const nakName = NAKSHATRAS[nakIndex];

  const observances = [];
  if (pakshaIndex === 10) observances.push('Ekadashi');
  if (tithiNumber === 15) observances.push('Purnima');
  if (tithiNumber === 30) observances.push('Amavasya');
  if (pakshaIndex === 12) observances.push('Pradosh');

  return {
    gregorianDate: isoDateStr,
    bikramSambat: {
      year: bsYear,
      month: bsMonthMeta.num,
      monthName: {
        en: bsMonthMeta.en,
        ne: bsMonthMeta.ne,
        hi: bsMonthMeta.hi,
        sa: bsMonthMeta.sa,
      },
      day: bsDay,
    },
    panchanga: {
      tithi: { en: tithiLabel, ne: tithiLabel, hi: tithiLabel, sa: tithiLabel },
      paksha,
      nakshatra: { en: nakName, ne: nakName, hi: nakName, sa: nakName },
      yoga: { en: 'Siddha', ne: 'सिद्ध', hi: 'सिद्ध', sa: 'सिद्धः' },
      karana: { en: 'Bava', ne: 'बव', hi: 'बव', sa: 'बवः' },
      sunrise: '06:42 AM',
      sunset: '05:10 PM',
    },
    specialObservances: observances,
    festivals: [],
    isAuspiciousMuhurta: paksha === 'Shukla' && [2, 5, 10, 11, 15].includes(tithiNumber),
  };
};
