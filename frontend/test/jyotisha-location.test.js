import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const pagePath = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);
const pageSource = await readFile(pagePath, 'utf8');

test('Jyotisha birth form follows Country → Place → Date → Time and supports searchable ISO countries', () => {
  const country = pageSource.indexOf('1. Country (ISO 3166-1 alpha-2)');
  const place = pageSource.indexOf('2. Place search');
  const date = pageSource.indexOf('Date of birth (');
  const time = pageSource.indexOf('Exact local birth time');
  assert.ok(country >= 0 && country < place && place < date && date < time);
  assert.match(pageSource, /getJyotishaCountries\(\)/);
  assert.match(pageSource, /countrySearch/);
  assert.match(pageSource, /country\.name\} \(\{country\.code\}\)/);
});

test('location search is country-scoped, uses server resolution, attribution, and does not claim manual entries are verified', () => {
  assert.match(pageSource, /searchJyotishaPlaces\(\{ countryCode: birth\.birthCountryCode, query \}\)/);
  assert.match(pageSource, /resolveJyotishaPlace\(\{ selectionToken: suggestion\.selectionToken \}\)/);
  assert.match(pageSource, /GeoNames suggestions need an optional GeoNames username/);
  assert.match(pageSource, /Manual location · unverified/);
  assert.match(pageSource, /format-checked but not geocoded/);
  assert.match(pageSource, /https:\/\/www\.geonames\.org\//);
  assert.match(pageSource, /not the name, birth date, or birth time/);
  assert.match(pageSource, /birthLocationToken: selected\.selectionToken/);
  assert.match(pageSource, /savedInput\.birthLocationToken/);
});

test('location changes do not remove gender details or Kundali matching controls', () => {
  assert.match(pageSource, /Gender \(optional; not used in chart calculation or interpretation\)/);
  assert.match(pageSource, /contentService\.calculateJyotisha\(input\)/, 'the optional metadata is passed with the calculation request');
  assert.doesNotMatch(pageSource, /gender: _gender, \.\.\.calculationRequest/);
  assert.match(pageSource, /<JyotishaKundaliMatching/);
  assert.match(pageSource, /gender: birth\.gender/);
});
