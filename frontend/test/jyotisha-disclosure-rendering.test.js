import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JYOTISHA_PLANETARY_METHOD_ACCURACY, JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY } from '../../shared/jyotisha-disclosures.js';
import { getJyotishaReportCopy, localizeReportText } from '../src/utils/jyotisha-report-preview.js';

const source = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');

test('shared method and Dasha accuracy disclosures state the current limits in English and Nepali', () => {
  assert.match(JYOTISHA_PLANETARY_METHOD_ACCURACY.en, /local Drik-style astronomical calculations/);
  assert.match(JYOTISHA_PLANETARY_METHOD_ACCURACY.en, /linear mean \(no-nutation\) Lahiri\/Chitrapaksha approximation anchored at J2000/);
  assert.match(JYOTISHA_PLANETARY_METHOD_ACCURACY.en, /not independently certified across the supported date range/);
  assert.match(JYOTISHA_PLANETARY_METHOD_ACCURACY.en, /Sparse tropical-Moon reference samples do not validate intervening instants, other bodies, full-range Lahiri accuracy, or Dasha timing/);
  assert.match(JYOTISHA_PLANETARY_METHOD_ACCURACY.ne, /J2000/);
  assert.match(JYOTISHA_PLANETARY_METHOD_ACCURACY.ne, /स्वतन्त्र रूपमा प्रमाणित छैन/);
  assert.match(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.en, /365\.2425-day calculation years/);
  assert.match(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.en, /Moon-position input and resulting Dasha timing have not been independently validated/);
  assert.match(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.ne, /३६५\.२४२५-दिनका गणना-वर्ष/);
  assert.match(localizeReportText(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY, 'ne'), /व्यावसायिक इफेमेरिससँग स्वतन्त्र रूपमा प्रमाणित गरिएको छैन/);
  assert.equal(getJyotishaReportCopy('en').dashaAccuracyDisclosure, JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.en);
  assert.equal(getJyotishaReportCopy('ne').dashaAccuracyDisclosure, JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY.ne);
});

test('Kundali, saved-report, premium Dasha period cards, and timeline render accuracy copy independently of exact-date gating', () => {
  const page = source('../src/pages/AstrologyPage.jsx');
  const explorer = source('../src/components/domain/JyotishaInteractiveExplorer.jsx');
  const career = source('../src/components/domain/JyotishaCareerEvidence.jsx');
  const relationship = source('../src/components/domain/JyotishaRelationshipEvidence.jsx');
  const premiumOutlook = source('../src/components/domain/JyotishaTopicOutlooks.jsx');

  assert.match(page, /\{copy\.planetaryCalculationDisclosure\}/, 'standalone Kundali values show the method note');
  assert.match(page, /\{reportCopy\.planetaryCalculationDisclosure\}/, 'saved-report values show the method note');
  assert.match(page, /\{copy\.dashaAccuracyDisclosure\}<\/p>\s*\{!report\.dashaDatesAvailable &&/, 'saved report Dasha accuracy remains visible when exact dates are enabled');
  assert.match(page, /\{reportCopy\.dashaAccuracyDisclosure\} \{!exactDashaDatesAvailable && reportCopy\.dashaDatesWithheld\}/, 'saved-report current Dasha card retains the accuracy note with exact dates');
  assert.match(explorer, /\{dashaText\('accuracyUnverified', language\)\}<\/p>\s*\{!exactDashaDatesAvailable &&/, 'interactive timeline accuracy note is unconditional while date-withheld copy is conditional');
  assert.match(explorer, /details\.currentDashaRoles\.length > 0 && <>[\s\S]{0,500}dashaText\('accuracyUnverified', language\)[\s\S]{0,500}period\.start/, 'selected-planet Dasha summary discloses accuracy beside exact period values');
  assert.match(career, /localizeReportText\(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY, language\)/, 'premium career timing cards carry the Dasha-specific accuracy note');
  assert.match(relationship, /localizeReportText\(JYOTISHA_VIMSHOTTARI_TIMING_ACCURACY, language\)/, 'premium relationship timing cards carry the Dasha-specific accuracy note');
  assert.match(premiumOutlook, /local ephemeris is approximate and not professionally certified; exact period dates remain withheld/);
  assert.match(premiumOutlook, /local ephemeris is approximate and not professionally certified; exact period boundaries remain hidden/);
});
