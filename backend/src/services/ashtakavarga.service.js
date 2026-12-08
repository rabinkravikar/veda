export const ASHTAKAVARGA_PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
export const ASHTAKAVARGA_CONTRIBUTORS = Object.freeze([...ASHTAKAVARGA_PLANETS, 'Lagna']);

const rawRules = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11], Moon: [3, 6, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11], Venus: [6, 7, 12], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11], Moon: [1, 3, 6, 7, 9, 10, 11], Mars: [2, 3, 5, 6, 10, 11], Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 2, 4, 7, 8, 10, 11], Venus: [3, 4, 5, 7, 9, 10, 11], Saturn: [3, 5, 6, 11], Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11], Moon: [3, 6, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12], Venus: [6, 8, 11, 12], Saturn: [1, 4, 7, 8, 9, 10, 11], Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12], Moon: [2, 4, 6, 8, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12], Venus: [1, 2, 3, 4, 5, 8, 9, 11], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11], Moon: [2, 5, 7, 9, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11], Venus: [2, 5, 6, 9, 10, 11], Saturn: [3, 5, 6, 12], Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12], Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12], Mars: [3, 4, 6, 9, 11, 12], Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11], Saturn: [3, 4, 5, 8, 9, 10, 11], Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11], Moon: [3, 6, 11], Mars: [3, 5, 6, 10, 11, 12], Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12], Venus: [6, 11, 12], Saturn: [3, 5, 6, 11], Lagna: [1, 3, 4, 6, 10, 11],
  },
};

const freezeRules = (rules) => Object.freeze(Object.fromEntries(
  Object.entries(rules).map(([planet, contributors]) => [planet, Object.freeze(Object.fromEntries(
    Object.entries(contributors).map(([contributor, houses]) => [contributor, Object.freeze([...houses])])
  ))])
));

export const ASHTAKAVARGA_RULES = freezeRules(rawRules);
export const ASHTAKAVARGA_EXPECTED_TOTALS = Object.freeze({ Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 });
export const ASHTAKAVARGA_SARVA_TOTAL = 337;

const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
const total = (values) => values.reduce((sum, value) => sum + value, 0);

/*
 * Rule tables were cross-checked against inspectable independent tables and code:
 * https://jagannathahora.com/ashtakavarga
 * https://github.com/kunjara/jyotish/blob/master/src/Bala/AshtakaVarga.php
 * https://astrofoxx.files.wordpress.com/2018/11/jyotish_ashtakavarga_m-s-mehta.pdf
 * https://www.thevedichoroscope.com/asthvarga-lessons/asthvarga-lessons-1/
 * https://vedicpupil.in/library/books/prasna-marga/chapter-32
 * The Venus BAV Mars row has a published 4-versus-5 variant. This version uses 4, supported by Prasna Marga Ch. 32,
 * Kunjara's inspectable implementation, and the Jagannatha Hora published sample; some modern tables use 5.
 * These are sign-relative BAV rules only; they do not certify the astronomical positions supplied by the local chart engine.
 */
export const calculateAshtakavargaFromSignIndices = (signIndices) => {
  for (const contributor of ASHTAKAVARGA_CONTRIBUTORS) {
    const signIndex = signIndices?.[contributor];
    if (!Number.isInteger(signIndex) || signIndex < 0 || signIndex > 11) {
      throw new RangeError(`Ashtakavarga requires a sign index from 0 to 11 for ${contributor}.`);
    }
  }

  const bhinnaAshtakavarga = ASHTAKAVARGA_PLANETS.map((planet) => {
    const bySign = Array(12).fill(0);
    const contributingGrahas = ASHTAKAVARGA_CONTRIBUTORS.map((contributor) => {
      const natalSignIndex = signIndices[contributor];
      const binduHouseOffsets = ASHTAKAVARGA_RULES[planet][contributor];
      for (const offset of binduHouseOffsets) bySign[mod(natalSignIndex + offset - 1, 12)] += 1;
      return { name: contributor, natalSignIndex, binduHouseOffsets: [...binduHouseOffsets] };
    });
    const binduTotal = total(bySign);
    if (binduTotal !== ASHTAKAVARGA_EXPECTED_TOTALS[planet]) {
      throw new Error(`Ashtakavarga rule total for ${planet} must be ${ASHTAKAVARGA_EXPECTED_TOTALS[planet]}; got ${binduTotal}.`);
    }
    return { planet, total: binduTotal, bySign, contributors: contributingGrahas };
  });

  const sarvaBySign = Array.from({ length: 12 }, (_, signIndex) =>
    total(bhinnaAshtakavarga.map((entry) => entry.bySign[signIndex]))
  );
  const sarvaTotal = total(sarvaBySign);
  if (sarvaTotal !== ASHTAKAVARGA_SARVA_TOTAL) {
    throw new Error(`Sarvashtakavarga aggregate must be ${ASHTAKAVARGA_SARVA_TOTAL}; got ${sarvaTotal}.`);
  }

  return {
    version: 'parashari-sign-based-bav-v1-house4-variant',
    convention: 'Bhinna Ashtakavarga uses seven planetary contributors plus Lagna; each listed house is a sign-relative offset from that contributor. Sarvashtakavarga is the sum of the seven planetary BAV rows. The Mars-to-Venus BAV offset uses house 4; some published tables use house 5, which moves one bindu between those relative signs without changing Venus’s fixed total. No shodhana, transit interpretation, or prediction is included.',
    bhinnaAshtakavarga,
    sarvashtakavarga: { total: sarvaTotal, bySign: sarvaBySign },
  };
};
