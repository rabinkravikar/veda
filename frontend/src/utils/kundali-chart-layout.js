export const SOUTH_INDIAN_RASHI_POSITIONS = Object.freeze([
  Object.freeze({ row: 1, column: 2 }), // Mesha
  Object.freeze({ row: 1, column: 3 }), // Vrishabha
  Object.freeze({ row: 1, column: 4 }), // Mithuna
  Object.freeze({ row: 2, column: 4 }), // Karka
  Object.freeze({ row: 3, column: 4 }), // Simha
  Object.freeze({ row: 4, column: 4 }), // Kanya
  Object.freeze({ row: 4, column: 3 }), // Tula
  Object.freeze({ row: 4, column: 2 }), // Vrischika
  Object.freeze({ row: 4, column: 1 }), // Dhanu
  Object.freeze({ row: 3, column: 1 }), // Makara
  Object.freeze({ row: 2, column: 1 }), // Kumbha
  Object.freeze({ row: 1, column: 1 }), // Meena
]);

export const NORTH_INDIAN_HOUSE_CELLS = Object.freeze([
  Object.freeze({ house: 1, points: '200,0 300,100 200,200 100,100', center: Object.freeze({ x: 200, y: 78 }) }),
  Object.freeze({ house: 2, points: '0,0 200,0 100,100', center: Object.freeze({ x: 100, y: 34 }) }),
  Object.freeze({ house: 3, points: '0,0 100,100 0,200', center: Object.freeze({ x: 34, y: 100 }) }),
  Object.freeze({ house: 4, points: '0,200 100,100 200,200 100,300', center: Object.freeze({ x: 78, y: 200 }) }),
  Object.freeze({ house: 5, points: '0,200 100,300 0,400', center: Object.freeze({ x: 34, y: 300 }) }),
  Object.freeze({ house: 6, points: '0,400 100,300 200,400', center: Object.freeze({ x: 100, y: 366 }) }),
  Object.freeze({ house: 7, points: '200,400 100,300 200,200 300,300', center: Object.freeze({ x: 200, y: 322 }) }),
  Object.freeze({ house: 8, points: '200,400 300,300 400,400', center: Object.freeze({ x: 300, y: 366 }) }),
  Object.freeze({ house: 9, points: '400,400 300,300 400,200', center: Object.freeze({ x: 366, y: 300 }) }),
  Object.freeze({ house: 10, points: '400,200 300,300 200,200 300,100', center: Object.freeze({ x: 322, y: 200 }) }),
  Object.freeze({ house: 11, points: '400,0 400,200 300,100', center: Object.freeze({ x: 366, y: 100 }) }),
  Object.freeze({ house: 12, points: '200,0 400,0 300,100', center: Object.freeze({ x: 300, y: 34 }) }),
]);

const validHouses = (chart) => (Array.isArray(chart?.houses) ? chart.houses : [])
  .filter((house) => Number.isInteger(house?.house) && house.house >= 1 && house.house <= 12);

export const getNorthIndianChartCells = (chart) => {
  const housesByNumber = new Map(validHouses(chart).map((house) => [house.house, house]));
  return NORTH_INDIAN_HOUSE_CELLS.flatMap((position) => {
    const house = housesByNumber.get(position.house);
    return house ? [{ ...position, ...house }] : [];
  });
};

export const getSouthIndianChartCells = (chart) => {
  const housesByRashi = new Map(validHouses(chart)
    .filter((house) => Number.isInteger(house.signIndex) && house.signIndex >= 0 && house.signIndex < 12)
    .map((house) => [house.signIndex, house]));
  return SOUTH_INDIAN_RASHI_POSITIONS.map((position, signIndex) => {
    const house = housesByRashi.get(signIndex);
    return {
      ...position,
      signIndex,
      rashiNumber: signIndex + 1,
      sign: house?.sign || null,
      house: house?.house ?? null,
      isLagna: Boolean(house?.isLagna),
      planets: Array.isArray(house?.planets) ? house.planets : [],
    };
  });
};
