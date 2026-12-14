import { ASHTOTTARI_DASHA_ORDER, ASHTOTTARI_DASHA_YEARS } from './ashtottari-dasha.js';

export const ASHTOTTARI_PRATYANTARDASHA_RULE_VERSION = 'bphs-ch51-v1-v2-ashtottari-108-v1';

const CYCLE_YEARS = Object.values(ASHTOTTARI_DASHA_YEARS).reduce((sum, years) => sum + years, 0);
const round = (value) => Number(value.toFixed(9));
const rotateOrder = (lord) => {
  const index = ASHTOTTARI_DASHA_ORDER.indexOf(lord);
  return [...ASHTOTTARI_DASHA_ORDER.slice(index), ...ASHTOTTARI_DASHA_ORDER.slice(0, index)];
};

// BPHS Ch. 51.1–2: divide by the Dasha-cycle total and start each level with its parent lord.
export const buildAshtottariPratyantardashaBreakdown = (mahadashaLord) => {
  const mahadashaYears = ASHTOTTARI_DASHA_YEARS[mahadashaLord];
  if (!Number.isFinite(mahadashaYears)) {
    throw new RangeError('Choose one of the eight Ashtottari Mahadasha lords.');
  }

  return rotateOrder(mahadashaLord).map((antardashaLord) => {
    const antardashaYears = mahadashaYears * ASHTOTTARI_DASHA_YEARS[antardashaLord] / CYCLE_YEARS;
    return {
      antardashaLord,
      antardashaDurationYears: round(antardashaYears),
      pratyantardashas: rotateOrder(antardashaLord).map((lord) => ({
        lord,
        durationYears: round(antardashaYears * ASHTOTTARI_DASHA_YEARS[lord] / CYCLE_YEARS),
      })),
    };
  });
};
