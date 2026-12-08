import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getNorthIndianChartCells,
  getSouthIndianChartCells,
  NORTH_INDIAN_HOUSE_CELLS,
  SOUTH_INDIAN_RASHI_POSITIONS,
} from '../src/utils/kundali-chart-layout.js';

const RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const chartWithAscendant = (ascendantSignIndex) => ({
  division: 'D1',
  ascendantSignIndex,
  houses: Array.from({ length: 12 }, (_, index) => {
    const house = index + 1;
    const signIndex = (ascendantSignIndex + index) % 12;
    return {
      house,
      signIndex,
      sign: RASHIS[signIndex],
      isLagna: house === 1,
      planets: house === 1 ? ['Sun', 'Mars'] : house === 9 ? ['Jupiter'] : [],
    };
  }),
});

test('North Indian cells use the twelve traditional house positions and preserve Lagna/sign assignments', () => {
  const chart = chartWithAscendant(4);
  const cells = getNorthIndianChartCells(chart);
  assert.equal(cells.length, 12);
  assert.deepEqual(cells.map((cell) => cell.house), Array.from({ length: 12 }, (_, index) => index + 1));
  assert.equal(cells[0].points, '200,0 300,100 200,200 100,100');
  assert.equal(cells[0].sign, 'Simha');
  assert.equal(cells[0].isLagna, true);
  assert.deepEqual(cells[0].planets, ['Sun', 'Mars']);
  assert.equal(cells[6].points, '200,400 100,300 200,200 300,300');
  assert.equal(cells[11].sign, 'Karka');
  assert.equal(new Set(NORTH_INDIAN_HOUSE_CELLS.map((cell) => cell.house)).size, 12);
});

test('South Indian cells keep each Rashi in a fixed square position and derive its house from Lagna', () => {
  const chart = chartWithAscendant(4);
  const cells = getSouthIndianChartCells(chart);
  assert.equal(cells.length, 12);
  assert.deepEqual(SOUTH_INDIAN_RASHI_POSITIONS[0], { row: 1, column: 2 });
  assert.deepEqual(SOUTH_INDIAN_RASHI_POSITIONS[11], { row: 1, column: 1 });
  const mesha = cells.find((cell) => cell.rashiNumber === 1);
  assert.deepEqual({ row: mesha.row, column: mesha.column }, { row: 1, column: 2 });
  assert.equal(mesha.sign, 'Mesha');
  assert.equal(mesha.house, 9);
  assert.equal(mesha.isLagna, false);
  assert.deepEqual(mesha.planets, ['Jupiter']);
  const simha = cells.find((cell) => cell.rashiNumber === 5);
  assert.equal(simha.sign, 'Simha');
  assert.equal(simha.house, 1);
  assert.equal(simha.isLagna, true);
  assert.deepEqual(simha.planets, ['Sun', 'Mars']);
  assert.equal(new Set(cells.map(({ row, column }) => `${row}-${column}`)).size, 12);
});

test('layout helpers fail closed on missing chart data instead of inventing house placements', () => {
  assert.deepEqual(getNorthIndianChartCells(null), []);
  const cells = getSouthIndianChartCells({ houses: [{ house: 1, sign: 'Mesha', planets: ['Sun'] }] });
  assert.equal(cells[0].house, null);
  assert.deepEqual(cells[0].planets, []);
});
