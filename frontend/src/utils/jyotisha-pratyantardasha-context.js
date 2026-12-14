const DASHA_LORDS = new Set(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);

const uniqueD1HouseForPlanet = (chart, planet) => {
  const matches = chart?.houses?.filter((house) => Array.isArray(house.planets) && house.planets.includes(planet)) || [];
  return matches.length === 1 ? matches[0] : null;
};

const unavailable = Object.freeze({
  en: 'No validated current Pratyantardasha chart context is available. The conditional theme uses Mahadasha/Antardasha D1 links only; no Pratyantardasha result is inferred.',
  ne: 'मान्य हालको प्रत्यन्तर्दशा कुण्डली-सन्दर्भ उपलब्ध छैन। सशर्त विषयमा महादशा/अन्तर्दशाका D1 सम्बन्ध मात्र प्रयोग हुन्छन्; प्रत्यन्तर्दशाको फल अनुमान गरिँदैन।',
});

/**
 * Describe only the validated current Pratyantardasha lord's returned D1 facts.
 * This context is deliberately excluded from the Mahadasha/Antardasha topic trigger.
 */
export const buildCurrentPratyantardashaContext = (report) => {
  const period = report?.vimshottariDasha?.current?.pratyantardasha;
  const d1 = report?.divisionalCharts?.find((chart) => chart.division === 'D1');
  if (!period || !DASHA_LORDS.has(period.lord) || !d1) return unavailable;

  const positions = Array.isArray(report.planetaryPositions)
    ? report.planetaryPositions.filter((position) => position?.name === period.lord)
    : [];
  const position = positions.length === 1 ? positions[0] : null;
  const placement = uniqueD1HouseForPlanet(d1, period.lord);
  const validPada = Number.isInteger(position?.pada) && position.pada >= 1 && position.pada <= 4;
  if (!position || typeof position.sign !== 'string' || !position.sign.trim()
    || typeof position.nakshatra !== 'string' || !position.nakshatra.trim()
    || !placement || typeof placement.sign !== 'string' || !placement.sign.trim()
    || placement.sign !== position.sign
    || (position.house != null && position.house !== placement.house)
    || (position.pada != null && !validPada)) return unavailable;

  const padaEn = validPada ? ` Pada ${position.pada}` : '';
  const padaNe = validPada ? ` पाद ${position.pada}` : '';
  return {
    en: `Pratyantardasha context only: ${period.lord} is in ${position.sign} / ${position.nakshatra}${padaEn}, D1 House ${placement.house}. The conditional theme above uses Mahadasha/Antardasha D1 links only; this Pratyantardasha does not activate or alter it, and no Pratyantardasha outcome is inferred.`,
    ne: `प्रत्यन्तर्दशा सन्दर्भ मात्र: ${period.lord} ${position.sign} राशि / ${position.nakshatra} नक्षत्र${padaNe}, D1 भाव ${placement.house} मा छ। माथिको सशर्त विषयमा महादशा/अन्तर्दशाका D1 सम्बन्ध मात्र प्रयोग हुन्छन्; यस प्रत्यन्तर्दशाले विषय सक्रिय वा परिवर्तन गर्दैन र यसको फल अनुमान गरिँदैन।`,
  };
};
