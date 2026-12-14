import { YOGINI_NAKSHATRA_NAMES } from '../../../shared/yogini-dasha.js';
import { projectReturnedDivisionalChart } from '../../../shared/jyotisha-transit-projection.js';
import { buildValidatedCurrentTransitSnapshot, RASHI_NAMES } from './jyotisha-transit-snapshot.js';
import { getExplorerSelectorData, getReturnedPlanetDivision, getReturnedVargaCharts } from './jyotisha-explorer-data.js';

const PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const VIMSHOTTARI_LORD_ORDER = Object.freeze(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);
const PLANET_NAMES_NE = Object.freeze({ Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मङ्गल', Mercury: 'बुध', Jupiter: 'बृहस्पति', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु' });
const RASHI_LORDS = Object.freeze(['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']);
const RASHI_MODALITIES = Object.freeze([
  { en: 'movable', ne: 'चर (चलायमान)' },
  { en: 'fixed', ne: 'स्थिर' },
  { en: 'dual', ne: 'द्विस्वभाव' },
]);

const PLANET_ASSOCIATIONS = Object.freeze({
  Sun: { en: 'soul', ne: 'आत्मा' },
  Moon: { en: 'mind', ne: 'मन' },
  Mars: { en: 'strength', ne: 'शक्ति' },
  Mercury: { en: 'speech', ne: 'वाणी' },
  Jupiter: { en: 'knowledge', ne: 'ज्ञान' },
  Venus: { en: 'vitality', ne: 'जीवनशक्ति' },
  Saturn: { en: 'hardship', ne: 'कष्ट' },
  Rahu: { en: 'a shared army metaphor for Rahu and Ketu', ne: 'राहु र केतुलाई सँगै समेट्ने सेनाको रूपक' },
  Ketu: { en: 'a shared army metaphor for Rahu and Ketu', ne: 'राहु र केतुलाई सँगै समेट्ने सेनाको रूपक' },
});

const SOURCES = Object.freeze({
  planet: Object.freeze([{
    label: { en: 'BPHS Chapter 3, verses 10–15 · generic graha associations', ne: 'BPHS अध्याय ३, श्लोक १०–१५ · सामान्य ग्रह सम्बन्ध' },
    url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3',
  }]),
  sign: Object.freeze([
    {
      label: { en: 'BPHS Chapter 4, verse 5 and verses 6–24 · sign modality and lords', ne: 'BPHS अध्याय ४, श्लोक ५ र ६–२४ · राशि स्वभाव र स्वामी' },
      url: 'https://saptamatrika.ru/en/bphs/chapter-04-en',
    },
    {
      label: { en: 'Brihat Jataka Chapter 1 · sign taxonomy cross-reference', ne: 'बृहत् जातक अध्याय १ · राशि वर्गीकरणको अर्को सन्दर्भ' },
      url: 'https://www.wisdomlib.org/hinduism/book/brihat-jataka-by-varahamihira-sanskrit-english/d/doc1501536.html',
    },
  ]),
  nakshatra: Object.freeze([{
    label: { en: 'BPHS Chapter 46, verses 12–15 · Vimshottari Nakshatra-lord sequence', ne: 'BPHS अध्याय ४६, श्लोक १२–१५ · विम्शोत्तरी नक्षत्र-स्वामी क्रम' },
    url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46',
  }]),
});

const VIMSHOTTARI_NAKSHATRA_LORD = new Map(YOGINI_NAKSHATRA_NAMES.map((nakshatra, index) => [
  nakshatra,
  VIMSHOTTARI_LORD_ORDER[index % VIMSHOTTARI_LORD_ORDER.length],
]));

const hasReturnedPlanet = (featureData, planet) => {
  const selectedFromChart = Boolean(getReturnedPlanetDivision(featureData, planet));
  if (selectedFromChart) return true;
  const transit = buildValidatedCurrentTransitSnapshot(featureData?.currentTransits);
  return Boolean(transit?.positions.some((item) => item.name === planet));
};

const buildPlanetReference = (featureData, planet) => {
  if (!PLANETS.includes(planet) || !hasReturnedPlanet(featureData, planet)) return null;
  const association = PLANET_ASSOCIATIONS[planet];
  const summary = planet === 'Rahu' || planet === 'Ketu'
    ? {
      en: `BPHS Chapter 3 groups Rahu and Ketu under a shared army metaphor. This is a textual reference, not an individual trait or outcome.`,
      ne: `BPHS अध्याय ३ ले राहु र केतुलाई सेनाको साझा रूपकमा राख्छ। यो शास्त्रीय उल्लेख मात्र हो, व्यक्तिगत गुण वा परिणाम होइन।`,
    }
    : {
      en: `BPHS Chapter 3 gives ${association.en} as a broad traditional association for ${planet}. This is a textual reference, not an individual trait or outcome.`,
      ne: `BPHS अध्याय ३ ले ${PLANET_NAMES_NE[planet]} सँग ${association.ne} को सामान्य परम्परागत सम्बन्ध देखाउँछ। यो शास्त्रीय उल्लेख मात्र हो, व्यक्तिगत गुण वा परिणाम होइन।`,
    };
  return { type: 'planet', subject: planet, summary, sources: SOURCES.planet };
};

const buildSignReference = (featureData, selection) => {
  const signIndex = RASHI_NAMES.indexOf(selection.sign);
  if (signIndex < 0) return null;
  const matches = getReturnedVargaCharts(featureData).flatMap((candidate) => {
    const chart = projectReturnedDivisionalChart(candidate, candidate.division);
    if (!chart || (selection.division && chart.division !== selection.division)) return [];
    return (Array.isArray(chart.houses) ? chart.houses : [])
      .filter((house) => house?.sign === selection.sign)
      .map((house) => ({ chart, house }));
  });
  if (!matches.length) return null;

  const contradictoryHouseIndex = matches.some(({ house }) => house.signIndex !== undefined
    && house.signIndex !== null
    && (!Number.isInteger(house.signIndex) || house.signIndex !== signIndex));
  const expectedLord = RASHI_LORDS[signIndex];
  const contradictoryReturnedLord = (Array.isArray(featureData?.planetaryPositions) ? featureData.planetaryPositions : [])
    .some((position) => position?.sign === selection.sign && position.signLord && position.signLord !== expectedLord);
  if (contradictoryHouseIndex || contradictoryReturnedLord) return null;

  const modality = RASHI_MODALITIES[signIndex % RASHI_MODALITIES.length];
  return {
    type: 'sign',
    subject: selection.sign,
    summary: {
      en: `BPHS Chapter 4 classifies ${selection.sign} as a ${modality.en} sign and gives ${expectedLord} as its ruler. This is a source reference, not a personal outcome.`,
      ne: `BPHS अध्याय ४ अनुसार ${selection.sign} ${modality.ne} राशि हो र यसको स्वामी ${PLANET_NAMES_NE[expectedLord]} हो। यो शास्त्रीय सन्दर्भ हो, व्यक्तिगत परिणाम होइन।`,
    },
    sources: SOURCES.sign,
  };
};

const buildNakshatraReference = (featureData, nakshatra) => {
  const expectedLord = VIMSHOTTARI_NAKSHATRA_LORD.get(nakshatra);
  if (!expectedLord) return null;
  const returned = getExplorerSelectorData(featureData).nakshatras.some((item) => item.name === nakshatra);
  if (!returned) return null;

  const positions = Array.isArray(featureData?.planetaryPositions) ? featureData.planetaryPositions : [];
  const selectedNakshatraPositions = positions.filter((position) => position?.nakshatra === nakshatra);
  const returnedLords = selectedNakshatraPositions
    .map((position) => position?.nakshatraLord)
    .filter((lord) => typeof lord === 'string' && lord.length > 0);
  const birthMarkers = [featureData?.birthSummary?.moonNakshatra, featureData?.birthSummary?.lagna]
    .filter((marker) => marker?.nakshatra === nakshatra || marker?.name === nakshatra)
    .flatMap((marker) => [marker.nakshatraLord, marker.lord])
    .filter((lord) => typeof lord === 'string' && lord.length > 0);
  if ([...returnedLords, ...birthMarkers].some((lord) => lord !== expectedLord)) return null;

  return {
    type: 'nakshatra',
    subject: nakshatra,
    lord: expectedLord,
    summary: {
      en: `BPHS Chapter 46 assigns ${expectedLord} as the Vimshottari lord of ${nakshatra}. This is a sequence reference only, not a personal trait or outcome.`,
      ne: `BPHS अध्याय ४६ अनुसार ${nakshatra} को विम्शोत्तरी स्वामी ${PLANET_NAMES_NE[expectedLord]} हो। यो दशा-क्रमको सन्दर्भ मात्र हो, व्यक्तिगत गुण वा परिणाम होइन।`,
    },
    sources: SOURCES.nakshatra,
  };
};

// Content is only produced after the parent passes the server-confirmed entitlement.
export const buildJyotishaQueryReference = (featureData, selection, { premiumPredictionsAvailable = false } = {}) => {
  if (premiumPredictionsAvailable !== true || !featureData || !selection || typeof selection !== 'object') return null;
  if (selection.type === 'planet') return buildPlanetReference(featureData, selection.planet);
  if (selection.type === 'sign') return buildSignReference(featureData, selection);
  if (selection.type === 'nakshatra') return buildNakshatraReference(featureData, selection.nakshatra);
  return null;
};
