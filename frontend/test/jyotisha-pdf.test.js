import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildJyotishaPdfHtml } from '../src/utils/jyotisha-pdf.js';

const fixture = {
  birthSummary: {
    name: '<img src=x onerror=alert(1)>',
    birthDateGregorian: '1990-01-02',
    localBirthTime: '12:34',
    city: 'Kathmandu',
    country: 'Nepal',
    coordinates: { latitude: 27.7, longitude: 85.3 },
    timeZone: 'Asia/Kathmandu',
    lagna: { sign: 'Mesha', degreeInSign: 12.5, nakshatra: 'Ashwini', pada: 4 },
  },
  d1Chart: { division: 'D1', houses: [{ house: 1, sign: 'Mesha', isLagna: true, planets: ['Mars'] }], placements: [{ planet: 'Mars', degreeInVarga: 12 }] },
  d9Chart: { division: 'D9', houses: [{ house: 2, sign: 'Vrishabha', isLagna: false, planets: [] }], placements: [] },
  planetaryPositions: [{ name: 'Mars', longitude: 12.5, sign: 'Mesha', degreeInSign: 12.5, house: 1, nakshatra: 'Ashwini', pada: 4 }],
  currentTransits: { calculatedAt: '2026-12-08T00:00:00.000Z', positions: [{ name: 'Mars', longitude: 200, sign: 'Tula', degreeInSign: 20 }] },
};

test('PDF renderer includes only the Admin-selected, returned fields and charts', () => {
  const html = buildJyotishaPdfHtml({
    featureData: fixture,
    engine: { calculationMethod: 'local approximate method', validation: 'Approximate and not ephemeris-certified.' },
    pdfContent: { birthName: true, birthDateAd: false, birthTime: false, chartD1: false, chartD9: true, planetaryLongitude: true, planetarySign: false, currentTransits: false },
    generatedAt: '2026-12-08T12:00:00Z',
  });
  assert.match(html, /D9 · returned house and sign layout/);
  assert.doesNotMatch(html, /D1 · returned house and sign layout/);
  assert.match(html, /Sidereal longitude/);
  assert.doesNotMatch(html, /Birth date · Gregorian/);
  assert.doesNotMatch(html, /12:34/);
  assert.doesNotMatch(html, /Saved transit snapshot|Current transit snapshot/);
  assert.match(html, /Approximate and not ephemeris-certified/);
});

test('PDF renderer never synthesizes data absent from the current access-filtered response', () => {
  const html = buildJyotishaPdfHtml({
    featureData: { birthSummary: { city: 'Kathmandu' } },
    pdfContent: { birthPlace: true, chartD1: true, currentTransits: true, vimshottariDasha: true },
  });
  assert.match(html, /Kathmandu/);
  assert.doesNotMatch(html, /D1 · returned house and sign layout/);
  assert.doesNotMatch(html, /Current transit snapshot/);
  assert.doesNotMatch(html, /Returned Vimshottari periods/);
});

test('PDF renderer escapes user-provided values and identifies browser Save as PDF behavior', () => {
  const html = buildJyotishaPdfHtml({ featureData: fixture, pdfContent: { birthName: true } });
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /Choose “Save as PDF” in the browser print dialog/);
});
