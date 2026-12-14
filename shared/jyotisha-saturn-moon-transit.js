import { buildValidatedCurrentTransitSnapshot, RASHI_NAMES } from './jyotisha-transit-snapshot.js';
import { projectReturnedDivisionalChart } from './jyotisha-transit-projection.js';

// Common sign-count convention only: Sade Sati uses 12th/1st/2nd; Dhaiya uses 4th/8th from natal Moon.
// This classifies the returned snapshot only. It does not infer transit dates, durations, or outcomes.
// References: Phaladeepika Ch. 26, verses 1 and 22–23, summarized at
// https://jyotishjagat.com/sade-sati and https://www.panchang.now/guides/sade-sati-and-dhaiya
const SADE_SATI_HOUSES = new Set([12, 1, 2]);
const DHAIYA_HOUSES = new Set([4, 8]);
const HOUSE_ORDINALS = Object.freeze(['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th']);
const NEPALI_NUMERALS = Object.freeze(['०', '१', '२', '३', '४', '५', '६', '७', '८', '९', '१०', '११', '१२']);

export const buildCurrentSaturnMoonTransitClassification = (d1Source, transitSource) => {
  const d1 = projectReturnedDivisionalChart(d1Source, 'D1');
  const transit = buildValidatedCurrentTransitSnapshot(transitSource);
  if (!d1 || !transit) return null;

  const moonHouse = d1.houses.find((house) => house.planets.includes('Moon'));
  const saturn = transit.positions.find((planet) => planet.name === 'Saturn');
  if (!moonHouse || !saturn || !Number.isInteger(moonHouse.signIndex) || moonHouse.signIndex < 0 || moonHouse.signIndex > 11) return null;
  const saturnSignIndex = RASHI_NAMES.indexOf(saturn.sign);
  if (saturnSignIndex < 0) return null;

  const relativeHouse = ((saturnSignIndex - moonHouse.signIndex + 12) % 12) + 1;
  const status = SADE_SATI_HOUSES.has(relativeHouse)
    ? 'sade_sati'
    : DHAIYA_HOUSES.has(relativeHouse) ? 'dhaiya' : 'none';

  return {
    status,
    relativeHouse,
    natalMoonSign: moonHouse.sign,
    saturnSign: saturn.sign,
  };
};

export const formatSaturnMoonTransitClassification = (classification) => {
  if (!classification || !['sade_sati', 'dhaiya', 'none'].includes(classification.status)
    || !Number.isInteger(classification.relativeHouse) || classification.relativeHouse < 1 || classification.relativeHouse > 12
    || !RASHI_NAMES.includes(classification.natalMoonSign) || !RASHI_NAMES.includes(classification.saturnSign)) return null;

  const englishLabel = classification.status === 'sade_sati'
    ? 'Sade Sati sign-count'
    : classification.status === 'dhaiya' ? 'Dhaiya sign-count' : 'No Sade Sati/Dhaiya sign-count';
  const nepaliLabel = classification.status === 'sade_sati'
    ? 'साढेसाती राशि-गणना'
    : classification.status === 'dhaiya' ? 'ढैय्या राशि-गणना' : 'साढेसाती/ढैय्या राशि-गणना मिलेन';
  const englishHouse = HOUSE_ORDINALS[classification.relativeHouse];
  const nepaliHouse = `${NEPALI_NUMERALS[classification.relativeHouse]}औँ`;
  return {
    en: `${englishLabel}: Saturn in ${classification.saturnSign} is ${englishHouse} from natal Moon ${classification.natalMoonSign}.`,
    ne: `${nepaliLabel}: जन्म चन्द्र राशि ${classification.natalMoonSign} बाट शनि ${classification.saturnSign} ${nepaliHouse} राशिमा।`,
  };
};
