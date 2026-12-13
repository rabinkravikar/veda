const DIVISION_NUMBERS = Object.freeze({
  D1: 1,
  D2: 2,
  D3: 3,
  D4: 4,
  D7: 7,
  D9: 9,
  D10: 10,
  D12: 12,
  D16: 16,
  D20: 20,
  D24: 24,
  D27: 27,
  D30: 30,
  D40: 40,
  D45: 45,
  D60: 60,
});

const subjectFilter = (value) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 180
  ? { jyotishaSubjectName: value.trim() }
  : null;
const numberFilter = (value, minimum, maximum) => Number.isInteger(value) && value >= minimum && value <= maximum ? value : null;

export const getJyotishaKnowledgeLinkQueries = ({ selection, featureData, currentChart, division } = {}) => {
  const queries = [];
  const seen = new Set();
  const add = (jyotishaType, details) => {
    const query = { moduleType: 'astrology_knowledge', jyotishaType, ...details };
    const key = JSON.stringify(query);
    if (!seen.has(key)) {
      seen.add(key);
      queries.push(query);
    }
  };
  const addSubject = (jyotishaType, value) => {
    const filter = subjectFilter(value);
    if (filter) add(jyotishaType, filter);
  };
  const addHouse = (value) => {
    const houseNumber = numberFilter(value, 1, 12);
    if (houseNumber !== null) add('house', { jyotishaHouseNumber: houseNumber });
  };
  const addPada = (subjectName, value) => {
    const filter = subjectFilter(subjectName);
    const padaNumber = numberFilter(value, 1, 4);
    if (filter && padaNumber !== null) add('pada', { ...filter, jyotishaPadaNumber: padaNumber });
  };

  if (selection?.type === 'planet') {
    const natalPositions = Array.isArray(featureData?.planetaryPositions) ? featureData.planetaryPositions : [];
    const natal = natalPositions.find((planet) => planet?.name === selection.planet) || null;
    const returnedInChart = Array.isArray(currentChart?.placements)
      ? currentChart.placements.some((placement) => placement?.planet === selection.planet)
      : false;
    const chartPlacement = Array.isArray(currentChart?.placements)
      ? currentChart.placements.find((placement) => placement?.planet === selection.planet)
      : null;
    const chartHouse = Array.isArray(currentChart?.houses)
      ? currentChart.houses.find((house) => Array.isArray(house?.planets) && house.planets.includes(selection.planet))
      : null;
    if (natal || returnedInChart || chartHouse) addSubject('planet', selection.planet);
    if (chartPlacement || chartHouse) {
      addSubject('rashi', chartPlacement?.sign || chartHouse?.sign);
      addHouse(chartHouse?.house);
    }
    if (natal) {
      addSubject('rashi', natal.sign);
      addHouse(natal.house);
      addSubject('nakshatra', natal.nakshatra);
      addPada(natal.nakshatra, natal.pada);
    }
  } else if (selection?.type === 'sign') {
    const matchingHouses = Array.isArray(currentChart?.houses)
      ? currentChart.houses.filter((house) => house?.sign === selection.sign)
      : [];
    if (matchingHouses.length) addSubject('rashi', selection.sign);
    for (const house of matchingHouses) addHouse(house.house);
  } else if (selection?.type === 'house') {
    const matchingHouse = Array.isArray(currentChart?.houses)
      ? currentChart.houses.find((house) => Number(house?.house) === Number(selection.house))
      : null;
    if (matchingHouse) {
      addHouse(matchingHouse.house);
      addSubject('rashi', matchingHouse.sign);
    }
  } else if (selection?.type === 'nakshatra') {
    const matchingPlanets = Array.isArray(featureData?.planetaryPositions)
      ? featureData.planetaryPositions.filter((planet) => planet?.nakshatra === selection.nakshatra)
      : [];
    const birth = featureData?.birthSummary || {};
    const returnedInBirth = birth.moonNakshatra?.name === selection.nakshatra || birth.lagna?.nakshatra === selection.nakshatra;
    if (matchingPlanets.length || returnedInBirth) addSubject('nakshatra', selection.nakshatra);
    const birthPadas = [
      ...(birth.moonNakshatra?.name === selection.nakshatra ? [birth.moonNakshatra.pada] : []),
      ...(birth.lagna?.nakshatra === selection.nakshatra ? [birth.lagna.pada] : []),
    ];
    const padas = [...new Set([...matchingPlanets.map((planet) => planet?.pada), ...birthPadas].filter((pada) => numberFilter(pada, 1, 4) !== null))];
    for (const pada of padas) addPada(selection.nakshatra, pada);
  }

  const divisionName = currentChart?.division;
  const divisionIsCurrent = typeof division !== 'string' || division === divisionName;
  const vargaNumber = divisionIsCurrent ? DIVISION_NUMBERS[divisionName] : null;
  if (vargaNumber) add('divisional_chart', { jyotishaVargaNumber: vargaNumber });
  return queries;
};
