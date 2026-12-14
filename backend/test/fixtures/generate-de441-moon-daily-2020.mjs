#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const endpoint = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const outputPath = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL('./de441-moon-daily-2020.json', import.meta.url));
const annualFixture = JSON.parse(readFileSync(new URL('./de441-moon-annual-1800-2100.json', import.meta.url), 'utf8'));
const sampleYear = 2020;
const epochs = [];
for (let month = 0; month < 12; month += 1) {
  const daysInMonth = new Date(Date.UTC(sampleYear, month + 1, 0)).getUTCDate();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(Date.UTC(sampleYear, month, day));
    const jdUt = 2440587.5 + date.getTime() / 86400000;
    epochs.push({
      instantUtc: date.toISOString(),
      jdUtInput: jdUt.toFixed(9),
      jdUt: Number(jdUt.toFixed(9)),
      month,
    });
  }
}

const expectedCount = 366;
if (epochs.length !== expectedCount) throw new Error(`Expected ${expectedCount} leap-year epochs, got ${epochs.length}`);

const query = {
  format: 'json',
  COMMAND: '301',
  OBJ_DATA: 'YES',
  MAKE_EPHEM: 'YES',
  EPHEM_TYPE: 'VECTORS',
  CENTER: '500@399',
  VEC_CORR: 'NONE',
  REF_PLANE: 'ECLIPTIC',
  REF_SYSTEM: 'ICRF',
  VEC_TABLE: '1',
  OUT_UNITS: 'AU-D',
  CSV_FORMAT: 'YES',
  VEC_LABELS: 'NO',
  EXTRA_PREC: 'YES',
  TIME_TYPE: 'UT',
  TLIST_TYPE: 'JD',
};

const references = [];
const batches = [];
let apiSignature = null;
let responseHeaders = null;
for (let month = 0; month < 12; month += 1) {
  const batch = epochs.filter((epoch) => epoch.month === month);
  const params = new URLSearchParams({
    ...query,
    TLIST: batch.map((epoch) => `'${epoch.jdUtInput}'`).join(','),
  });
  const url = `${endpoint}?${params.toString()}`;
  if (url.length > 7000) throw new Error(`Month ${month + 1} request URL is unexpectedly long (${url.length} characters)`);

  const response = await fetch(url);
  const responseText = await response.text();
  if (!response.ok) throw new Error(`Horizons HTTP ${response.status} for 2020-${String(month + 1).padStart(2, '0')}: ${responseText.slice(0, 500)}`);
  let payload;
  try {
    payload = JSON.parse(responseText);
  } catch {
    throw new Error(`Horizons returned non-JSON output for 2020-${String(month + 1).padStart(2, '0')}`);
  }
  if (payload.error) throw new Error(`Horizons error for 2020-${String(month + 1).padStart(2, '0')}: ${payload.error}`);
  if (payload.signature?.source !== 'NASA/JPL Horizons API') throw new Error('Horizons response signature did not identify NASA/JPL Horizons API');
  if (apiSignature && (payload.signature.source !== apiSignature.source || payload.signature.version !== apiSignature.version)) throw new Error('Horizons API source or version changed between monthly batches');
  apiSignature ||= { source: payload.signature.source, version: payload.signature.version };

  const result = payload.result || '';
  const targetHeader = result.match(/^Target body name:.*$/m)?.[0]?.trim() || '';
  const centerHeader = result.match(/^Center body name:.*$/m)?.[0]?.trim() || '';
  const outputTypeHeader = result.split('\n').map((line) => line.trim()).find((line) => line.startsWith('Output type')) || '';
  const outputUnitsHeader = result.split('\n').map((line) => line.trim()).find((line) => line.startsWith('Output units')) || '';
  const referenceFrameHeader = result.split('\n').map((line) => line.trim()).find((line) => line.startsWith('Reference frame')) || '';
  const obliquityHeader = result.split('\n').map((line) => line.trim()).find((line) => line.includes('IAU76 obliquity of 84381.448 arcseconds')) || '';
  const geometricCorrectionHeader = result.split('\n').map((line) => line.trim()).find((line) => line.includes('Geometric state vectors have NO corrections or aberrations applied')) || '';
  const icrfAxisHeader = result.split('\n').map((line) => line.trim()).find((line) => /^X-axis\s*: ICRF$/.test(line)) || '';

  if (!/Moon \(301\).*\{source: DE441\}/.test(targetHeader)) throw new Error(`Unexpected Horizons target header: ${targetHeader}`);
  if (!/Earth \(399\).*\{source: DE441\}/.test(centerHeader)) throw new Error(`Unexpected Horizons center header: ${centerHeader}`);
  if (!/GEOMETRIC cartesian states/i.test(outputTypeHeader)) throw new Error(`Unexpected vector output type header: ${outputTypeHeader}`);
  if (!/AU-D/.test(outputUnitsHeader)) throw new Error(`Unexpected output units header: ${outputUnitsHeader}`);
  if (!/Ecliptic of J2000\.0/.test(referenceFrameHeader)) throw new Error(`Unexpected reference frame header: ${referenceFrameHeader}`);
  if (!obliquityHeader || !geometricCorrectionHeader || !icrfAxisHeader) throw new Error('Horizons response omitted expected geometric/ICRF frame metadata');

  const batchHeaders = { targetHeader, centerHeader, outputTypeHeader, outputUnitsHeader, referenceFrameHeader, obliquityHeader, geometricCorrectionHeader, icrfAxisHeader };
  if (responseHeaders && JSON.stringify(batchHeaders) !== JSON.stringify(responseHeaders)) throw new Error('Horizons response metadata changed between monthly batches');
  responseHeaders ||= batchHeaders;

  const block = result.match(/\$\$SOE([\s\S]*?)\$\$EOE/)?.[1];
  if (!block) throw new Error(`Horizons response omitted the ephemeris table for 2020-${String(month + 1).padStart(2, '0')}`);
  const rows = block.trim().split(/\r?\n/).filter(Boolean);
  if (rows.length !== batch.length) throw new Error(`Expected ${batch.length} rows for 2020-${String(month + 1).padStart(2, '0')}, received ${rows.length}`);

  rows.forEach((line, index) => {
    const fields = line.trim().replace(/,$/, '').split(',').map((field) => field.trim());
    if (fields.length !== 5) throw new Error(`Expected JD, date, and three position fields; got ${fields.length} columns in row: ${line}`);
    const [jdUtOutput, horizonsTimestamp, xAu, yAu, zAu] = fields;
    const epoch = batch[index];
    if (Math.abs(Number(jdUtOutput) - epoch.jdUt) > 1e-9) throw new Error(`Horizons returned an unexpected epoch in row ${index + 1} of 2020-${String(month + 1).padStart(2, '0')}`);
    if (!horizonsTimestamp.includes('2020-') || !horizonsTimestamp.endsWith('00:00:00.0000')) throw new Error(`Horizons returned an unexpected timestamp: ${horizonsTimestamp}`);
    if (![xAu, yAu, zAu].every((value) => Number.isFinite(Number(value)))) throw new Error(`Horizons returned a non-finite position: ${line}`);
    references.push({
      instantUtc: epoch.instantUtc,
      jdUtInput: epoch.jdUtInput,
      jdUtOutput,
      horizonsTimestamp,
      xAu,
      yAu,
      zAu,
    });
  });

  batches.push({
    month: `2020-${String(month + 1).padStart(2, '0')}`,
    sampleCount: batch.length,
    firstJdUt: batch[0].jdUtInput,
    lastJdUt: batch.at(-1).jdUtInput,
    requestUrlLengthCharacters: url.length,
  });
}

if (references.length !== expectedCount) throw new Error(`Expected ${expectedCount} total references, got ${references.length}`);
const annualMetadata = annualFixture.metadata;
const fixture = {
  metadata: {
    source: 'NASA/JPL Horizons API',
    sourceUrl: endpoint,
    sourceDocumentationUrl: 'https://ssd-api.jpl.nasa.gov/doc/horizons.html',
    sourceManualUrl: 'https://ssd.jpl.nasa.gov/horizons/manual.html',
    apiSignature,
    request: {
      method: 'GET',
      ...query,
      CENTER: '500@399 (Earth station 500 geocenter relative to Earth body 399)',
      VEC_CORR: 'NONE (geometric state vectors)',
      REF_PLANE: 'ECLIPTIC (Ecliptic of J2000.0)',
      REF_SYSTEM: 'ICRF',
      VEC_TABLE: '1 (position components only)',
      TLIST: 'Individually quoted JD(UT) epochs for each sample; exact inputs are stored per reference row.',
    },
    sampling: {
      startUtc: '2020-01-01T00:00:00.000Z',
      endUtc: '2020-12-31T00:00:00.000Z',
      sampleCount: references.length,
      cadence: 'daily at 00:00:00 UTC (one point per date; discrete samples only)',
      inputTimeScale: 'Horizons TIME_TYPE=UT with TLIST_TYPE=JD',
      batches,
    },
    responseMetadata: responseHeaders,
    horizonsFixedObliquityArcseconds: annualMetadata.horizonsFixedObliquityArcseconds,
    iau2006Bp06Rb: annualMetadata.iau2006Bp06Rb,
    transformToApplicationConvention: [
      'Horizons returns DE441 geometric Moon-minus-Earth position in Ecliptic of J2000.0 with ICRF axes.',
      'Recover ICRF equatorial Cartesian components using the Horizons-reported fixed IAU76 obliquity of 84381.448 arcseconds.',
      'Apply the official IAU 2006 SOFA BP06 RB frame-bias matrix to mean J2000.0, then Astronomy Engine 2.1.19 Rotation_EQJ_ECT at the matching UTC instant to express the reference vector in the application true ecliptic/equinox-of-date convention.',
    ],
    limitations: [
      'This is a finite set of 366 daily point comparisons within calendar year 2020, not continuous coverage or a full-range certification.',
      'It compares the tropical Moon component only; it does not validate the local Lahiri approximation, Dasha timing, other bodies, or prediction eligibility.',
      'The vectors are reference observations generated on demand by the NASA/JPL Horizons API; this fixture generator is not run during ordinary tests.',
    ],
    notes: 'The JPL API permits up to 10,000 discrete TLIST epochs, but URL limits can be lower; one GET is therefore used per calendar month. Each response was checked for Moon/Earth DE441 source labels, geometric output, frame, units, and complete exact epochs.',
  },
  references,
};

writeFileSync(outputPath, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(`Wrote ${references.length} daily DE441 Moon vectors to ${outputPath}`);
console.log(`Horizons API ${apiSignature.version}; 12 monthly GET batches; ${references[0].instantUtc} through ${references.at(-1).instantUtc}`);
