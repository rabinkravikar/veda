import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { spawnSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { signAccessToken } from './helpers/auth.js';
import { GuestSession, JyotishaReportDownload } from '../src/models/index.js';
import { memoryStore } from '../src/utils/seedData.js';
import { JYOTISHA_PDF_CONTENT_DEFAULTS, normalizeJyotishaConfig } from '../src/services/jyotisha-config.service.js';
import { renderJyotishaReportPdf } from '../src/services/jyotisha-pdf.service.js';
import { calculateYoginiDashaFacts } from '../../shared/yogini-dasha.js';
import { calculateAshtottariDashaFacts, LEGACY_ASHTOTTARI_DASHA_RULE_VERSION } from '../../shared/ashtottari-dasha.js';
import { buildCharaKarakas } from '../../shared/jyotisha-chara-karaka.js';
import { calculateParashariCharaDashaSignOrder } from '../../shared/jyotisha-chara-dasha.js';

let server;
let apiRoot;
before(async () => {
  const port = await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.once('error', reject);
  });
  apiRoot = `http://127.0.0.1:${port}/api/v1`;
});
after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); });

const tokenFor = (user) => signAccessToken({
  _id: user._id,
  email: user.email,
  role: user.role,
  fullName: user.fullName,
});
const input = {
  name: 'नाम परीक्षण',
  dateOfBirth: '1996-04-14',
  exactBirthTime: '07:30',
  birthCountry: 'Nepal',
  birthCity: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  elevationMeters: 1400,
  timeZone: 'Asia/Kathmandu',
  chartLayout: 'north_indian',
};
const send = (path, { token, credential, method = 'GET', body } = {}) => fetch(`${apiRoot}${path}`, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(credential ? { 'x-guest-session': credential } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
const isolatedPdfContent = (enabledKeys = []) => Object.fromEntries(
  Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((key) => [key, enabledKeys.includes(key)])
);
const pdfText = (buffer) => {
  const extracted = spawnSync('pdftotext', ['-', '-'], { input: buffer, encoding: 'utf8' });
  if (extracted.error?.code === 'ENOENT') return null;
  assert.equal(extracted.status, 0, extracted.stderr || 'pdftotext could not read the generated PDF');
  return extracted.stdout;
};

test('the limited dignity PDF field defaults off and accepts only an explicit boolean opt-in', () => {
  assert.equal(JYOTISHA_PDF_CONTENT_DEFAULTS.birthGender, false, 'optional gender is off by default');
  assert.equal(JYOTISHA_PDF_CONTENT_DEFAULTS.planetaryDignity, false);
  assert.equal(JYOTISHA_PDF_CONTENT_DEFAULTS.charaKarakas, false, 'the Chara PDF field is opt-in by default');
  assert.equal(JYOTISHA_PDF_CONTENT_DEFAULTS.charaDashaSequence, true, 'the sign-order field follows the existing Dasha PDF setting');
  assert.equal(JYOTISHA_PDF_CONTENT_DEFAULTS.ashtottariDasha, false, 'Ashtottari PDF output is opt-in by default');
  assert.equal(normalizeJyotishaConfig({}).pdfContent.planetaryDignity, false, 'legacy and partial configuration falls back to off');
  assert.equal(normalizeJyotishaConfig({}).pdfContent.birthGender, false, 'legacy and partial configuration cannot enable gender');
  assert.equal(normalizeJyotishaConfig({}).pdfContent.charaDashaSequence, true, 'legacy Dasha PDF setting retains its existing default');
  assert.equal(normalizeJyotishaConfig({}).pdfContent.ashtottariDasha, false, 'legacy and partial settings cannot turn on Ashtottari');
  assert.equal(normalizeJyotishaConfig({ pdfContent: { planetaryDignity: true } }).pdfContent.planetaryDignity, true);
  assert.equal(normalizeJyotishaConfig({ pdfContent: { planetaryDignity: 'true' } }).pdfContent.planetaryDignity, false);
  assert.equal(normalizeJyotishaConfig({ pdfContent: { ashtottariDasha: true } }).pdfContent.ashtottariDasha, true);
  assert.equal(normalizeJyotishaConfig({ pdfContent: { ashtottariDasha: 'true' } }).pdfContent.ashtottariDasha, false);
});

test('optional gender PDF output requires an explicit field grant and a recognized value', async () => {
  const render = (gender, enabledKeys = []) => renderJyotishaReportPdf({
    reportView: { featureData: { birthSummary: { gender } } },
    pdfContent: isolatedPdfContent(enabledKeys), language: 'en', strictFieldsOnly: true,
  });
  const omitted = await render('female');
  assert.deepEqual(omitted.includedFields, [], 'default access omits gender');
  const omittedText = pdfText(omitted.buffer);
  if (omittedText !== null) assert.doesNotMatch(omittedText, /Gender|Female/);

  const selected = await render('female', ['birthGender']);
  assert.deepEqual(selected.includedFields, ['birthGender']);
  const selectedText = pdfText(selected.buffer);
  if (selectedText !== null) assert.match(selectedText, /Gender \(user-provided metadata\): Female/);

  const invalid = await render('untrusted-value', ['birthGender']);
  assert.deepEqual(invalid.includedFields, [], 'unrecognized stored values fail closed');
  const invalidText = pdfText(invalid.buffer);
  if (invalidText !== null) assert.doesNotMatch(invalidText, /untrusted-value/);
});

test('server PDF places the local planetary-method disclosure beside selected returned positions', async () => {
  const rendered = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: [{ name: 'Sun', longitude: 120.5 }] } },
    pdfContent: isolatedPdfContent(['planetaryLongitude']),
    language: 'en',
    strictFieldsOnly: true,
  });
  assert.deepEqual(rendered.includedFields, ['planetaryLongitude']);
  const text = pdfText(rendered.buffer);
  if (text !== null) assert.match(text, /Method: local Drik-style astronomical calculations/);
});

test('server PDF renders only a validated numeric Chara ranking when its field is selected', async () => {
  const positions = [
    { name: 'Sun', longitude: 29.125, sign: 'Mesha', house: 1 },
    { name: 'Moon', longitude: 12.5, sign: 'Mesha', house: 2 },
    { name: 'Mars', longitude: 8.75, sign: 'Mesha', house: 3 },
    { name: 'Mercury', longitude: 17.25, sign: 'Mesha', house: 4 },
    { name: 'Jupiter', longitude: 2.5, sign: 'Mesha', house: 5 },
    { name: 'Venus', longitude: 21.125, sign: 'Mesha', house: 6 },
    { name: 'Saturn', longitude: 4.75, sign: 'Mesha', house: 7 },
  ];
  const selected = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: positions } },
    pdfContent: isolatedPdfContent(['charaKarakas']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(selected.includedFields, ['charaKarakas']);
  const selectedText = spawnSync('pdftotext', ['-', '-'], { input: selected.buffer, encoding: 'utf8' });
  if (!selectedText.error) {
    assert.equal(selectedText.status, 0, selectedText.stderr);
    assert.match(selectedText.stdout, /Seven Chara Karakas · numeric ranking and optional category/);
    assert.match(selectedText.stdout, /Atmakaraka \(AK\): Sun/);
    assert.match(selectedText.stdout, /Atmakaraka \(AK\): Sun · Mesha · 29\.125° · Whole-sign house 1/);
    assert.match(selectedText.stdout, /Darakaraka \(DK\): Jupiter/);
    assert.match(selectedText.stdout, /Mesha · 29\.125°/);
    assert.match(selectedText.stdout, /Whole-sign house 1/);
    assert.match(selectedText.stdout, /separate dignity field is selected/i);
    assert.match(selectedText.stdout, /not\s+an\s+overall strength or interpretation/i);
    assert.doesNotMatch(selectedText.stdout, /Limited BPHS sign \/ degree category:/, 'Chara-only selection omits dignity categories');
  }

  const selectedWithDignity = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: positions } },
    pdfContent: isolatedPdfContent(['charaKarakas', 'planetaryDignity']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual([...selectedWithDignity.includedFields].sort(), ['charaKarakas', 'planetaryDignity']);
  const selectedWithDignityText = spawnSync('pdftotext', ['-', '-'], { input: selectedWithDignity.buffer, encoding: 'utf8' });
  if (!selectedWithDignityText.error) {
    assert.equal(selectedWithDignityText.status, 0, selectedWithDignityText.stderr);
    assert.match(selectedWithDignityText.stdout, /Atmakaraka \(AK\): Sun[\s\S]{0,300}Limited BPHS sign \/ degree category: Exaltation\s+sign \/ range/);
  }

  const projectedRanking = buildCharaKarakas(positions);
  assert.ok(projectedRanking);
  const assignedViewPdf = await renderJyotishaReportPdf({
    reportView: { featureData: { charaKarakas: projectedRanking } },
    pdfContent: isolatedPdfContent(['charaKarakas']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(assignedViewPdf.includedFields, ['charaKarakas'], 'a validated assigned field renders without raw planetary positions');
  const assignedViewText = spawnSync('pdftotext', ['-', '-'], { input: assignedViewPdf.buffer, encoding: 'utf8' });
  if (!assignedViewText.error) {
    assert.equal(assignedViewText.status, 0, assignedViewText.stderr);
    assert.match(assignedViewText.stdout, /Atmakaraka \(AK\): Sun · Mesha · 29\.125° · Whole-sign house 1/);
  }

  const malformedRanking = structuredClone(projectedRanking);
  malformedRanking[0].role.key = 'Darakaraka';
  const malformedProjectedPdf = await renderJyotishaReportPdf({
    reportView: { featureData: { charaKarakas: malformedRanking } },
    pdfContent: isolatedPdfContent(['charaKarakas']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(malformedProjectedPdf.includedFields, [], 'malformed assigned data does not enter the PDF field audit');

  const absentOption = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: positions } },
    pdfContent: {}, language: 'en', strictFieldsOnly: true,
  });
  assert.equal(absentOption.includedFields.includes('charaKarakas'), false, 'missing config cannot silently turn the field on');
  const absentOptionText = spawnSync('pdftotext', ['-', '-'], { input: absentOption.buffer, encoding: 'utf8' });
  if (!absentOptionText.error) assert.doesNotMatch(absentOptionText.stdout, /Atmakaraka \(AK\):/);

  const omitted = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: positions } },
    pdfContent: isolatedPdfContent(), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(omitted.includedFields, [], 'unselected Chara data does not enter the field audit');
  const omittedText = spawnSync('pdftotext', ['-', '-'], { input: omitted.buffer, encoding: 'utf8' });
  if (!omittedText.error) assert.doesNotMatch(omittedText.stdout, /Atmakaraka \(AK\)|Seven Chara Karakas/);

  const incomplete = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: positions.slice(0, 6) } },
    pdfContent: isolatedPdfContent(['charaKarakas']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(incomplete.includedFields, [], 'incomplete input is never audited as a rendered Chara field');
  const incompleteText = spawnSync('pdftotext', ['-', '-'], { input: incomplete.buffer, encoding: 'utf8' });
  if (!incompleteText.error) {
    assert.equal(incompleteText.status, 0, incompleteText.stderr);
    assert.match(incompleteText.stdout, /seven consistent returned classical-graha positions were\s+unavailable/);
    assert.doesNotMatch(incompleteText.stdout, /Atmakaraka \(AK\):/);
  }

  const tied = positions.map((item) => ({ ...item }));
  tied[1].longitude = 29.125;
  const tiedResult = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: tied } },
    pdfContent: isolatedPdfContent(['charaKarakas']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(tiedResult.includedFields, [], 'tied within-sign degrees do not receive an invented role ranking');
});

test('server PDF renders only a Dasha-gated validated Chara sign order with no invented timing or outcomes', async () => {
  const sequence = calculateParashariCharaDashaSignOrder(10);
  const featureData = {
    birthSummary: { lagna: { signIndex: 10 } },
    vimshottariDasha: { status: 'available' },
    charaDashaSequence: sequence,
  };
  const render = (data = featureData, enabledKeys = ['charaDashaSequence']) => renderJyotishaReportPdf({
    reportView: { featureData: data },
    pdfContent: isolatedPdfContent(enabledKeys), language: 'en', strictFieldsOnly: true,
  });
  const textFrom = (buffer) => {
    const extracted = spawnSync('pdftotext', ['-', '-'], { input: buffer, encoding: 'utf8' });
    if (extracted.error?.code === 'ENOENT') return null;
    assert.equal(extracted.status, 0, extracted.stderr || 'pdftotext could not read the generated PDF');
    return extracted.stdout;
  };

  const selected = await render();
  assert.deepEqual(selected.includedFields, ['charaDashaSequence']);
  assert.equal(selected.templateVersion, 'kundali-facts-v7');
  const selectedText = textFrom(selected.buffer);
  if (selectedText !== null) {
    assert.match(selectedText, /BPHS Chara Dasha · sign order only/);
    assert.match(selectedText, /1\. Aquarius/);
    assert.match(selectedText, /12\. Capricorn/);
    assert.match(selectedText, /direction follows the odd\/even three-sign[\s\S]*pada group of the 9th-house sign/i);
    assert.doesNotMatch(selectedText, /\b(?:18|19|20)\d{2}-\d{2}-\d{2}\b|\bMahadasha\s+(?:at|starts|ends)\b|Prediction:/i);
  }

  const tampered = structuredClone(sequence);
  tampered.periodYears = Array(12).fill(9);
  const rejected = await render({ ...featureData, charaDashaSequence: tampered });
  assert.deepEqual(rejected.includedFields, [], 'unrecognized timing fields make the assigned facts invalid');
  const rejectedText = textFrom(rejected.buffer);
  if (rejectedText !== null) {
    assert.match(rejectedText, /could not be validated against the returned Lagna/);
    assert.doesNotMatch(rejectedText, /1\. Aquarius/);
  }

  const mismatched = await render({ ...featureData, birthSummary: { lagna: { signIndex: 9 } } });
  assert.deepEqual(mismatched.includedFields, [], 'the sign order must bind to the returned Lagna');

  const withoutDashaAccess = await render({
    birthSummary: featureData.birthSummary, charaDashaSequence: sequence,
  });
  assert.deepEqual(withoutDashaAccess.includedFields, [], 'the sign order is hidden without the existing Dasha access marker');

  const unselected = await render(featureData, []);
  assert.deepEqual(unselected.includedFields, [], 'the field remains controlled by the recipient PDF configuration');
});

test('server PDF includes only selected, validated numeric Ashtottari facts and never invents dates or forecasts', async () => {
  const facts = calculateAshtottariDashaFacts({ moonLongitude: 70.5, lagnaSignIndex: 0, lagnaLordSignIndex: 1, rahuSignIndex: 4 });
  const render = (ashtottariDasha, enabledKeys = ['ashtottariDasha']) => renderJyotishaReportPdf({
    reportView: { featureData: { ashtottariDasha } },
    pdfContent: isolatedPdfContent(enabledKeys), language: 'en', strictFieldsOnly: true,
  });
  const textFrom = (buffer) => {
    const extracted = spawnSync('pdftotext', ['-', '-'], { input: buffer, encoding: 'utf8' });
    if (extracted.error?.code === 'ENOENT') return null;
    assert.equal(extracted.status, 0, extracted.stderr || 'pdftotext could not read the generated PDF');
    return extracted.stdout;
  };

  const selected = await render({
    ...facts,
    birthMahadashaPratyantardashas: [{ antardashaLord: 'UNTRUSTED_PARENT', pratyantardashas: [{ lord: 'UNTRUSTED_LORD', durationYears: 999 }]}],
  });
  assert.deepEqual(selected.includedFields, ['ashtottariDasha']);
  assert.equal(selected.templateVersion, 'kundali-facts-v7');
  const selectedText = textFrom(selected.buffer);
  if (selectedText !== null) {
    assert.match(selectedText, /Ashtottari Dasha · numeric facts only/);
    assert.match(selectedText, /Birth Moon Nakshatra: Ardra/);
    assert.match(selectedText, /Birth-Mahadasha Antardasha durations/);
    assert.match(selectedText, /major-period years × subperiod-lord years ÷ 108/);
    assert.match(selectedText, /Birth-Mahadasha Pratyantardasha durations/);
    assert.match(selectedText, /Pratyantardasha duration = Antardasha years × subperiod-lord years ÷ 108/);
    assert.match(selectedText, /Sun: Sun 0\.018518519/);
    assert.doesNotMatch(selectedText, /UNTRUSTED_PARENT|UNTRUSTED_LORD/);
    assert.doesNotMatch(selectedText, /\b(?:18|19|20)\d\d-\d\d-\d\d\b|\b\d{2} [A-Z][a-z]{2} \d{4}\b|Period at birth|Period at calculation time|Prediction:/);
  }

  const legacyFacts = {
    ...facts,
    ruleVersion: LEGACY_ASHTOTTARI_DASHA_RULE_VERSION,
    birthMahadashaElapsedYears: facts.birthNakshatraPortionYears * facts.birthNakshatraElapsedFraction,
    birthMahadashaBalanceYears: facts.birthNakshatraPortionYears * (1 - facts.birthNakshatraElapsedFraction),
  };
  const legacy = await render(legacyFacts);
  assert.deepEqual(legacy.includedFields, ['ashtottariDasha']);
  const legacyText = textFrom(legacy.buffer);
  if (legacyText !== null) assert.match(legacyText, /Legacy v1 snapshot: elapsed and balance values cover only the share of the birth Nakshatra/);

  const absentConfig = await render(facts, []);
  assert.deepEqual(absentConfig.includedFields, [], 'an omitted PDF field does not become enabled');
  const absentText = textFrom(absentConfig.buffer);
  if (absentText !== null) assert.doesNotMatch(absentText, /Ashtottari Dasha|Birth-Mahadasha Antardasha/);

  const tampered = structuredClone(facts);
  tampered.birthMahadashaBalanceYears += 1;
  const rejected = await render(tampered);
  assert.deepEqual(rejected.includedFields, [], 'tampered numeric facts do not enter the PDF audit');
  const rejectedText = textFrom(rejected.buffer);
  if (rejectedText !== null) assert.doesNotMatch(rejectedText, /Birth Mahadasha: Sun|Ashtottari Dasha/);

  const notApplicable = calculateAshtottariDashaFacts({ moonLongitude: 70.5, lagnaSignIndex: 0, lagnaLordSignIndex: 1, rahuSignIndex: 2 });
  const notApplicablePdf = await render(notApplicable);
  assert.deepEqual(notApplicablePdf.includedFields, ['ashtottariDasha']);
  const notApplicableText = textFrom(notApplicablePdf.buffer);
  if (notApplicableText !== null) {
    assert.match(notApplicableText, /Not applicable: the BPHS Chapter 46 verse 17 Rahu condition is not met/);
    assert.doesNotMatch(notApplicableText, /108-year Mahadasha order|Birth-Mahadasha Antardasha durations/);
  }
});

test('PDF download audit schema supports exactly one account or guest owner and new guest access defaults off', async () => {
  const report = new mongoose.Types.ObjectId();
  const user = new mongoose.Types.ObjectId();
  const guestSession = new mongoose.Types.ObjectId();
  const common = { report, templateVersion: 'test-v1', language: 'en', includedFields: ['birthName'] };
  await assert.doesNotReject(() => new JyotishaReportDownload({ ...common, ownerType: 'user', user }).validate());
  await assert.doesNotReject(() => new JyotishaReportDownload({ ...common, ownerType: 'guest', guestSession, guestPublicId: 'gst_01234567-89ab-cdef-0123-456789abcdef' }).validate());
  await assert.rejects(() => new JyotishaReportDownload({ ...common, ownerType: 'guest', user }).validate());
  assert.equal(GuestSession.schema.path('pdfAccess').schema.path('enabled').defaultValue, false);
});

test('server PDF dignity is opt-in, classifies only validated returned positions, and audits only an emitted field', async () => {
  const featureData = { planetaryPositions: [
    { name: 'Sun', longitude: 10, sign: 'Mesha', degreeInSign: 10 },
    { name: 'Moon', longitude: 33, sign: 'Vrishabha', degreeInSign: 3 },
    { name: 'Rahu', longitude: 30, sign: 'Vrishabha', degreeInSign: 0 },
  ] };
  const defaultPdf = await renderJyotishaReportPdf({
    reportView: { featureData }, pdfContent: {}, language: 'en', strictFieldsOnly: true,
  });
  assert.equal(defaultPdf.includedFields.includes('planetaryDignity'), false, 'an omitted field stays off on direct render inputs');
  const defaultText = spawnSync('pdftotext', ['-', '-'], { input: defaultPdf.buffer, encoding: 'utf8' });
  if (!defaultText.error) {
    assert.equal(defaultText.status, 0, defaultText.stderr);
    assert.doesNotMatch(defaultText.stdout, /Limited BPHS sign \/ degree category|Moolatrikona/);
  }

  const selected = await renderJyotishaReportPdf({
    reportView: { featureData }, pdfContent: isolatedPdfContent(['planetaryDignity']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(selected.includedFields, ['planetaryDignity']);
  const selectedText = spawnSync('pdftotext', ['-', '-'], { input: selected.buffer, encoding: 'utf8' });
  if (!selectedText.error) {
    assert.equal(selectedText.status, 0, selectedText.stderr);
    assert.match(selectedText.stdout, /Limited BPHS sign \/ degree category/);
    assert.match(selectedText.stdout, /Moolatrikona/);
    assert.match(selectedText.stdout, /not an overall strength or affliction assessment/);
    assert.match(selectedText.stdout, /Rahu and Ketu are not classified/);
  }

  const invalid = await renderJyotishaReportPdf({
    reportView: { featureData: { planetaryPositions: [{ name: 'Sun', longitude: 130, sign: 'Mesha', degreeInSign: 10 }] } },
    pdfContent: isolatedPdfContent(['planetaryDignity']), language: 'en', strictFieldsOnly: true,
  });
  assert.deepEqual(invalid.includedFields, [], 'invalid sign/longitude pairs do not enter the PDF field audit');
  const invalidText = spawnSync('pdftotext', ['-', '-'], { input: invalid.buffer, encoding: 'utf8' });
  if (!invalidText.error) {
    assert.equal(invalidText.status, 0, invalidText.stderr);
    assert.match(invalidText.stdout, /valid returned sign\/degree positions were unavailable/);
    assert.doesNotMatch(invalidText.stdout, /Moolatrikona/);
  }
});


test('server PDF enforces ownership and current access, honors selected fields, records audit, and embeds Nepali text', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousDownloads = [...memoryStore.jyotishaReportDownloads];
  const previousActivityLogs = memoryStore.activityLogs;
  const owner = { _id: 'jy-pdf-owner', email: 'pdf-owner@example.test', role: 'user', fullName: 'PDF Owner', isActive: true };
  const other = { _id: 'jy-pdf-other', email: 'pdf-other@example.test', role: 'user', fullName: 'Other User', isActive: true };
  const admin = { _id: 'jy-pdf-admin', email: 'pdf-admin@example.test', role: 'super_admin', fullName: 'PDF Admin', isActive: true };
  memoryStore.users.push(owner, other, admin);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default',
    isVisible: true,
    featureAccess: {
      basicKundali: 'free', basicPlanetaryPositions: 'free', d1Chart: 'free',
      bhavaAndGrahaDrishti: 'paid', vimshottariDasha: 'paid',
    },
    pdfContent: isolatedPdfContent(['birthName', 'birthDateAd', 'reportDate', 'chartD1', 'planetarySign', 'planetaryHouse', 'vimshottariDasha']),
    publicVisibility: { pdfDownload: true },
  });
  memoryStore.activityLogs = [];
  try {
    assert.ok(JyotishaReportDownload.schema.path('includedFields'), 'download audit model stores the field keys included in each PDF');
    const createdResponse = await send('/users/jyotisha-reports', { token: tokenFor(owner), method: 'POST', body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    assert.equal(created.reportCapabilitySnapshot.sections.length, 11);
    assert.equal(created.featureData.vimshottariDasha, undefined, 'paid Dasha is not returned to a user without verified premium entitlement');
    assert.equal(created.featureData.yoginiDasha, undefined, 'paid Yogini facts follow the same existing Dasha entitlement');
    assert.ok(created.featureData.planetaryPositions.every((planet) => !Object.hasOwn(planet, 'house')), 'paid house data is absent from the saved-report view');

    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf`)).status, 401, 'download requires authentication');
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf`, { token: tokenFor(other) })).status, 404, 'another account cannot download the report');
    assert.equal(memoryStore.jyotishaReportDownloads.length, 0, 'rejected downloads are not recorded as successful events');
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf?language=fr`, { token: tokenFor(owner) })).status, 400);
    assert.equal(memoryStore.activityLogs.filter((event) => event.action === 'report_pdf_downloaded').length, 0, 'denied or invalid requests do not create a successful-download event');

    const response = await send(`/users/jyotisha-reports/${created._id}/pdf?language=ne`, { token: tokenFor(owner) });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/pdf/);
    assert.match(response.headers.get('content-disposition'), /attachment; filename="veda-dharma-kundali-/);
    assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
    const pdf = Buffer.from(await response.arrayBuffer());
    assert.ok(pdf.subarray(0, 8).toString('ascii').startsWith('%PDF-'), 'response is a PDF document');
    assert.ok(pdf.toString('latin1').includes('/ToUnicode'), 'embedded font includes a Unicode character map');

    const extracted = spawnSync('pdftotext', ['-layout', '-', '-'], { input: pdf, encoding: 'utf8' });
    if (extracted.error?.code === 'ENOENT') {
      assert.ok(pdf.toString('latin1').includes('/FontFile2'), 'the PDF embeds the bundled TrueType Devanagari font');
    } else {
      assert.equal(extracted.status, 0, extracted.stderr || 'pdftotext could not read the generated PDF');
      assert.match(extracted.stdout, /नाम परीक्षण/, 'Nepali birth name is present and extractable');
      assert.match(extracted.stdout, /जन्म/, 'Nepali PDF labels are present and extractable');
      assert.match(extracted.stdout, /खण्डका क्षमताहरू/, 'the PDF discloses its section-capability inventory in Nepali');
      assert.match(extracted.stdout, /उपाय योजना/, 'an unconfigured remedy section is explicitly disclosed');
      assert.doesNotMatch(extracted.stdout, /Saved report ID|Vimshottari|Whole-sign house/, 'disabled fields and currently inaccessible paid sections are omitted');
      assert.match(extracted.stdout, /D1/, 'the enabled and accessible D1 chart is included');
      assert.match(extracted.stdout, /H1\s/, 'the North Indian diagram labels returned house 1');
      assert.match(extracted.stdout, /H12\s/, 'the North Indian diagram labels returned house 12');
    }

    assert.equal(memoryStore.jyotishaReportDownloads.length, 1);
    assert.deepEqual(memoryStore.jyotishaReportDownloads[0].includedFields, ['birthDateAd', 'birthName', 'chartD1', 'planetarySign', 'reportDate']);
    assert.equal(memoryStore.jyotishaReportDownloads[0].language, 'ne');
    assert.equal(memoryStore.jyotishaReportDownloads[0].report, created._id);
    assert.equal(memoryStore.jyotishaReportDownloads[0].status, 'success');
    const downloadEvent = memoryStore.activityLogs.find((event) => event.actorId === owner._id && event.action === 'report_pdf_downloaded');
    assert.ok(downloadEvent);
    assert.equal(downloadEvent.type, 'get:users');
    assert.equal(downloadEvent.resourceId, created._id);
    assert.doesNotMatch(JSON.stringify(downloadEvent), /1996-04-14|07:30|Kathmandu|नाम परीक्षण/, 'the activity event contains no birth or PDF content');
    const historyResponse = await send('/users/activity-history', { token: tokenFor(owner) });
    assert.equal(historyResponse.status, 200);
    const historyItems = (await historyResponse.json()).data.items;
    assert.ok(historyItems.some((item) => item.action === 'report_pdf_downloaded'));
    assert.ok(historyItems.every((item) => !Object.hasOwn(item, 'actorId') && !Object.hasOwn(item, 'resourceId')));
    assert.doesNotMatch(JSON.stringify(historyItems), /1996-04-14|07:30|Kathmandu|नाम परीक्षण/);

    const forbiddenAudit = await send('/admin/jyotisha-report-downloads', { token: tokenFor(owner) });
    assert.equal(forbiddenAudit.status, 403, 'only Master Admin roles can inspect download audit records');
    const auditResponse = await send('/admin/jyotisha-report-downloads', { token: tokenFor(admin) });
    assert.equal(auditResponse.status, 200);
    const audit = (await auditResponse.json()).data.items[0];
    assert.equal(audit.userEmail, owner.email);
    assert.equal(audit.reportId, created._id);
    assert.deepEqual(audit.includedFields, ['birthDateAd', 'birthName', 'chartD1', 'planetarySign', 'reportDate']);
    assert.equal(Object.hasOwn(audit, 'birthDate'), false, 'audit records do not expose birth details');

    memoryStore.jyotishaConfigs[0].publicVisibility.pdfDownload = false;
    assert.equal((await send(`/users/jyotisha-reports/${created._id}/pdf`, { token: tokenFor(owner) })).status, 403, 'global PDF visibility switch is enforced server-side');
    assert.equal(memoryStore.jyotishaReportDownloads.length, 1, 'disabled requests do not create successful-download audit rows');
    assert.equal(memoryStore.activityLogs.filter((event) => event.action === 'report_pdf_downloaded').length, 1, 'a later failed download attempt does not create another event');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length, ...previousDownloads);
    memoryStore.activityLogs = previousActivityLogs;
  }
});


test('PDF shows exact Dasha dates only when the calculation manifest explicitly certifies the ephemeris', async () => {
  const start = '1996-04-14T01:45:00.000Z';
  const end = '2012-04-14T01:45:00.000Z';
  const featureData = {
    birthSummary: { timeZone: 'Asia/Kathmandu' },
    vimshottariDasha: {
      birthMahadashaLord: 'Saturn',
      birthMahadashaBalanceYears: '13.25',
      atBirth: { mahadasha: { lord: 'Saturn', start, end } },
      ageIndexedTimeline: {
        periods: [{ lord: 'Saturn', start, end, ageStartYears: 0, ageEndYears: 16, antardashas: [] }],
      },
    },
    yoginiDasha: calculateYoginiDashaFacts(6, 0.25),
  };
  const render = (certified) => renderJyotishaReportPdf({
    reportView: {
      calculationManifest: { validation: { professionalEphemerisCertified: certified } },
      featureData,
    },
    pdfContent: isolatedPdfContent(['vimshottariDasha']),
    language: 'en',
  });

  const unverified = await render(false);
  assert.deepEqual(unverified.includedFields, ['vimshottariDasha'], 'the allowed Dasha facts remain included in the field audit');
  const unverifiedText = spawnSync('pdftotext', ['-', '-'], { input: unverified.buffer, encoding: 'utf8' });
  assert.equal(unverifiedText.status, 0, unverifiedText.stderr || 'pdftotext could not read the generated PDF');
  assert.match(unverifiedText.stdout, /Saturn/);
  assert.match(unverifiedText.stdout, /0\.00–16\.00 years/, 'age-indexed facts remain available');
  assert.match(unverifiedText.stdout, /Vimshottari age ranges use 365\.2425-day calculation years/);
  assert.match(unverifiedText.stdout, /Exact Dasha dates are omitted/);
  assert.match(unverifiedText.stdout, /Yogini Dasha/);
  assert.match(unverifiedText.stdout, /Birth Moon Nakshatra: Ardra/);
  assert.match(unverifiedText.stdout, /major-period years × subperiod-lord years ÷ 36/);
  assert.doesNotMatch(unverifiedText.stdout, /14 Apr 1996|14 Apr 2012|1996-04-14|2012-04-14/);

  const hidden = await renderJyotishaReportPdf({
    reportView: { calculationManifest: { validation: { professionalEphemerisCertified: false } }, featureData },
    pdfContent: isolatedPdfContent(),
    language: 'en',
    strictFieldsOnly: true,
  });
  assert.deepEqual(hidden.includedFields, [], 'the disabled existing Dasha field excludes both Dasha systems');
  const hiddenText = spawnSync('pdftotext', ['-', '-'], { input: hidden.buffer, encoding: 'utf8' });
  assert.equal(hiddenText.status, 0, hiddenText.stderr || 'pdftotext could not read the generated PDF');
  assert.doesNotMatch(hiddenText.stdout, /Birth Moon Nakshatra: Ardra|Birth-Mahadasha Antardasha durations/);

  const verified = await render(true);
  assert.deepEqual(verified.includedFields, ['vimshottariDasha']);
  const verifiedText = spawnSync('pdftotext', ['-', '-'], { input: verified.buffer, encoding: 'utf8' });
  assert.equal(verifiedText.status, 0, verifiedText.stderr || 'pdftotext could not read the generated PDF');
  assert.match(verifiedText.stdout, /14 Apr 1996/);
  assert.match(verifiedText.stdout, /14 Apr 2012/);
  assert.match(verifiedText.stdout, /Vimshottari age ranges use 365\.2425-day calculation years/, 'ephemeris date certification does not hide the separate Dasha-timing accuracy limit');
  assert.doesNotMatch(verifiedText.stdout, /Exact Dasha dates are omitted/);
});

test('server PDF returns a conflict and writes no audit event when all configured fields are disabled', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousDownloads = [...memoryStore.jyotishaReportDownloads];
  const previousActivityLogs = memoryStore.activityLogs;
  const owner = { _id: 'jy-pdf-empty-owner', email: 'pdf-empty@example.test', role: 'user', fullName: 'Empty PDF Owner', isActive: true };
  memoryStore.users.push(owner);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default', isVisible: true,
    featureAccess: { basicKundali: 'free', d1Chart: 'free' },
    pdfContent: isolatedPdfContent(),
    publicVisibility: { pdfDownload: true },
  });
  memoryStore.activityLogs = [];
  try {
    const createdResponse = await send('/users/jyotisha-reports', { token: tokenFor(owner), method: 'POST', body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;
    const response = await send(`/users/jyotisha-reports/${created._id}/pdf`, { token: tokenFor(owner) });
    assert.equal(response.status, 409);
    assert.equal(memoryStore.jyotishaReportDownloads.length, 0);
    assert.equal(memoryStore.activityLogs.filter((event) => event.action === 'report_pdf_downloaded').length, 0, 'a PDF-generation conflict creates no download event');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length, ...previousDownloads);
    memoryStore.activityLogs = previousActivityLogs;
  }
});

test('server PDF honors South Indian fixed-Rashi chart layout and places signs in canonical cells', async () => {
  const signs = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
  const ascendantSignIndex = 4;
  const houses = Array.from({ length: 12 }, (_, index) => {
    const house = index + 1;
    const signIndex = (ascendantSignIndex + index) % 12;
    return {
      house, signIndex, sign: signs[signIndex], isLagna: house === 1,
      planets: house === 9 ? ['Jupiter'] : [],
    };
  });
  const { buffer, includedFields } = await renderJyotishaReportPdf({
    reportView: { _id: 'south-layout-test', chartLayout: 'south_indian', featureData: { d1Chart: { division: 'D1', houses } } },
    pdfContent: isolatedPdfContent(['chartD1']),
    language: 'en',
  });
  assert.deepEqual(includedFields, ['chartD1']);

  const extracted = spawnSync('pdftotext', ['-bbox', '-', '-'], { input: buffer, encoding: 'utf8' });
  if (extracted.error?.code === 'ENOENT') {
    assert.ok(buffer.toString('latin1').includes('/FontFile2'), 'the PDF embeds the chart fonts');
    return;
  }
  assert.equal(extracted.status, 0, extracted.stderr || 'pdftotext could not read the generated PDF');
  const plainText = extracted.stdout.replace(/<[^>]+>/g, ' ');
  assert.match(plainText, /South\s+Indian\s+fixed-sign\s+layout/);
  const firstX = (sign) => {
    const escaped = sign.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = extracted.stdout.match(new RegExp(`<word xMin="([\\d.]+)" yMin="([\\d.]+)" xMax="[\\d.]+" yMax="[\\d.]+">${escaped}<\\/word>`));
    assert.ok(match, `the PDF includes ${sign}`);
    return { x: Number(match[1]), y: Number(match[2]) };
  };
  const meena = firstX('Meena');
  const mesha = firstX('Mesha');
  const vrishabha = firstX('Vrishabha');
  const mithuna = firstX('Mithuna');
  assert.ok(meena.x < mesha.x && mesha.x < vrishabha.x && vrishabha.x < mithuna.x, 'the first South Indian row follows fixed-sign order: Meena, Mesha, Vrishabha, Mithuna');
  assert.ok([mesha, vrishabha, mithuna].every((position) => Math.abs(position.y - meena.y) < 2), 'the four fixed top-row signs share a row');

  const northDefault = await renderJyotishaReportPdf({
    reportView: { _id: 'north-default-test', featureData: { d1Chart: { division: 'D1', houses } } },
    pdfContent: isolatedPdfContent(['chartD1']),
    language: 'en',
  });
  const northExtracted = spawnSync('pdftotext', ['-bbox', '-', '-'], { input: northDefault.buffer, encoding: 'utf8' });
  assert.equal(northExtracted.status, 0, northExtracted.stderr || 'pdftotext could not read the default-layout PDF');
  const northPlainText = northExtracted.stdout.replace(/<[^>]+>/g, ' ');
  assert.match(northPlainText, /North\s+Indian\s+house-first\s+layout/);
  assert.doesNotMatch(northPlainText, /South\s+Indian\s+fixed-sign\s+layout/);
});

test('guest PDF downloads require a Super Admin field grant and enforce guest ownership, expiry, and quota', async () => {
  const previousUsers = [...memoryStore.users];
  const previousReports = [...memoryStore.jyotishaReports];
  const previousConfigs = [...memoryStore.jyotishaConfigs];
  const previousDownloads = [...memoryStore.jyotishaReportDownloads];
  const previousGuestSessions = [...memoryStore.guestSessions];
  const admin = { _id: 'jy-guest-pdf-admin', email: 'guest-pdf-admin@example.test', role: 'super_admin', fullName: 'PDF Admin', isActive: true };
  const ordinary = { _id: 'jy-guest-pdf-user', email: 'guest-pdf-user@example.test', role: 'user', fullName: 'Ordinary User', isActive: true };
  memoryStore.users.push(admin, ordinary);
  memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length);
  memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length);
  memoryStore.guestSessions.splice(0, memoryStore.guestSessions.length);
  memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, {
    configKey: 'default', isVisible: true,
    featureAccess: { basicKundali: 'free', basicPlanetaryPositions: 'free', d1Chart: 'free' },
    pdfContent: isolatedPdfContent(['birthName', 'chartD1']),
    publicVisibility: { pdfDownload: true },
  });

  try {
    const issued = await send('/guest/sessions', { method: 'POST', body: {} });
    assert.equal(issued.status, 201);
    const guest = (await issued.json()).data;
    const guestSession = memoryStore.guestSessions.find((item) => item.publicId === guest.guestId);
    assert.equal(guestSession.pdfAccess.enabled, false, 'new sessions cannot download PDFs until an Admin explicitly grants access');
    const createdResponse = await send('/guest/sessions/reports', { method: 'POST', credential: guest.credential, body: input });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).data;

    assert.equal((await send(`/guest/sessions/reports/${created._id}/pdf`, { credential: guest.credential })).status, 403);
    assert.equal((await send(`/admin/guest-sessions/${guest.guestId}/pdf-access`, { token: tokenFor(ordinary) })).status, 403, 'ordinary users cannot inspect Admin guest assignments');
    assert.equal((await send(`/admin/guest-sessions/${guest.guestId}/pdf-access`, { token: tokenFor(ordinary), method: 'PATCH', body: { enabled: true, allowedFields: ['birthName'] } })).status, 403, 'ordinary users cannot grant guest PDF access');

    const invalidGrant = await send(`/admin/guest-sessions/${guest.guestId}/pdf-access`, {
      token: tokenFor(admin), method: 'PATCH', body: { enabled: true, allowedFields: ['birthName', 'otherUsersChart'] },
    });
    assert.equal(invalidGrant.status, 400, 'unsupported PDF fields are rejected');
    const assignmentResponse = await send(`/admin/guest-sessions/${guest.guestId}/pdf-access`, {
      token: tokenFor(admin), method: 'PATCH',
      body: { enabled: true, allowedFields: ['birthName', 'chartD1'], expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), downloadLimit: 1 },
    });
    assert.equal(assignmentResponse.status, 200, (await assignmentResponse.clone().text()).slice(0, 500));
    const assignment = (await assignmentResponse.json()).data;
    assert.equal(assignment.pdfAccess.enabled, true);
    assert.deepEqual(assignment.pdfAccess.allowedFields.sort(), ['birthName', 'chartD1']);
    assert.equal(Object.hasOwn(assignment, 'credential'), false, 'Admin lookup never returns the secret guest credential');

    const otherGuest = (await (await send('/guest/sessions', { method: 'POST', body: {} })).json()).data;
    await send(`/admin/guest-sessions/${otherGuest.guestId}/pdf-access`, {
      token: tokenFor(admin), method: 'PATCH', body: { enabled: true, allowedFields: ['birthName'] },
    });
    assert.equal((await send(`/guest/sessions/reports/${created._id}/pdf`, { credential: otherGuest.credential })).status, 404, 'one guest cannot download another guest session\'s report');

    const pdfResponse = await send(`/guest/sessions/reports/${created._id}/pdf?language=ne`, { credential: guest.credential });
    assert.equal(pdfResponse.status, 200, (await pdfResponse.clone().text()).slice(0, 500));
    assert.match(pdfResponse.headers.get('content-type'), /application\/pdf/);
    assert.equal(memoryStore.jyotishaReportDownloads.length, 1);
    const auditRecord = memoryStore.jyotishaReportDownloads[0];
    assert.equal(auditRecord.ownerType, 'guest');
    assert.equal(auditRecord.guestPublicId, guest.guestId);
    assert.deepEqual(auditRecord.includedFields, ['birthName', 'chartD1']);
    assert.equal(auditRecord.language, 'ne');

    const quotaDenied = await send(`/guest/sessions/reports/${created._id}/pdf`, { credential: guest.credential });
    assert.equal(quotaDenied.status, 403, 'a configured one-download limit is enforced server-side');
    assert.equal(memoryStore.jyotishaReportDownloads.length, 1, 'denied downloads are not written as successful audit records');

    guestSession.pdfAccess.expiresAt = new Date(Date.now() - 1000).toISOString();
    const expiredGrant = await send(`/guest/sessions/reports/${created._id}/pdf`, { credential: guest.credential });
    assert.equal(expiredGrant.status, 403, 'an expired Admin assignment is revoked even if the guest session remains active');

    const auditResponse = await send('/admin/jyotisha-report-downloads', { token: tokenFor(admin) });
    assert.equal(auditResponse.status, 200);
    const adminAudit = (await auditResponse.json()).data.items[0];
    assert.equal(adminAudit.ownerType, 'guest');
    assert.equal(adminAudit.guestId, guest.guestId);
    assert.equal(adminAudit.reportId, created._id);
    assert.deepEqual(adminAudit.includedFields, ['birthName', 'chartD1']);
    assert.equal(Object.hasOwn(adminAudit, 'birthDate'), false, 'guest download audit contains no birth details');
  } finally {
    memoryStore.users.splice(0, memoryStore.users.length, ...previousUsers);
    memoryStore.jyotishaReports.splice(0, memoryStore.jyotishaReports.length, ...previousReports);
    memoryStore.jyotishaConfigs.splice(0, memoryStore.jyotishaConfigs.length, ...previousConfigs);
    memoryStore.jyotishaReportDownloads.splice(0, memoryStore.jyotishaReportDownloads.length, ...previousDownloads);
    memoryStore.guestSessions.splice(0, memoryStore.guestSessions.length, ...previousGuestSessions);
  }
});


test('server PDF gates D1-derived transit facts and independently audits a validated same-sign comparison', async () => {
  const malformedTransit = {
    calculatedAt: '2026-12-08T00:00:00.000Z',
    positions: [{ name: 'Mars', longitude: 999, sign: 'Invented', degreeInSign: 77, motionDirection: 'stationary', marker: 'MALFORMED_TRANSIT_SENTINEL' }],
  };
  const render = (currentTransits, d1Chart, enabledKeys = ['currentTransits'], language = 'en') => renderJyotishaReportPdf({
    reportView: { _id: 'isolated-transit-validation-test', featureData: { currentTransits, ...(d1Chart ? { d1Chart } : {}) } },
    pdfContent: isolatedPdfContent(enabledKeys),
    language,
  });
  const textFrom = (buffer) => {
    const extracted = spawnSync('pdftotext', ['-', '-'], { input: buffer, encoding: 'utf8' });
    if (extracted.error?.code === 'ENOENT') return null;
    assert.equal(extracted.status, 0, extracted.stderr || 'pdftotext could not read the generated PDF');
    return extracted.stdout;
  };

  const omitted = await render(malformedTransit);
  assert.deepEqual(omitted.includedFields, [], 'invalid transit data is not recorded as included in the download audit');
  const omittedText = textFrom(omitted.buffer);
  if (omittedText !== null) {
    assert.match(omittedText, /did not pass validation and was omitted/);
    assert.doesNotMatch(omittedText, /MALFORMED_TRANSIT_SENTINEL|Invented|999|stationary/);
  } else {
    assert.ok(omitted.buffer.toString('latin1').includes('/FontFile2'), 'the PDF embeds the chart fonts');
  }

  const signs = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
  const names = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const validTransit = {
    calculatedAt: '2026-12-08T00:00:00.000Z',
    note: 'UNTRUSTED_TRANSIT_NOTE',
    positions: names.map((name, index) => {
      const longitude = 1.25 + index * 41.25;
      const signIndex = Math.floor(longitude / 30);
      const dailyMotionDegPerDay = name === 'Sun' ? 0.985647 : name === 'Saturn' ? -0.055555 : undefined;
      return {
        name,
        longitude,
        signIndex,
        sign: signs[signIndex],
        degreeInSign: Math.round((longitude - signIndex * 30) * 1000) / 1000,
        dailyMotionDegPerDay,
        motionDirection: name === 'Sun' ? 'direct' : name === 'Moon' ? 'stationary' : name === 'Saturn' ? 'retrograde' : undefined,
        interpretation: 'UNTRUSTED_TRANSIT_INTERPRETATION',
      };
    }),
  };
  const validD1 = {
    division: 'D1',
    ascendantSignIndex: 0,
    ascendantSign: 'Mesha',
    houses: signs.map((sign, index) => ({
      house: index + 1,
      signIndex: index,
      sign,
      isLagna: index === 0,
      planets: names[index] ? [names[index]] : [],
    })),
  };
  const included = await render(validTransit, validD1, ['currentTransits', 'chartD1', 'transitNatalSameSign', 'planetaryDailyMotion']);
  assert.deepEqual(included.includedFields, ['chartD1', 'currentTransits', 'planetaryDailyMotion', 'transitNatalSameSign']);
  const includedText = textFrom(included.buffer);
  if (includedText !== null) {
    assert.match(includedText, /Returned transit snapshot/);
    assert.match(includedText, /Saturn/);
    assert.match(includedText, /retrograde/);
    assert.match(includedText, /Whole-sign houses are numeric sign counts/);
    assert.match(includedText, /D1 Lagna sign: Mesha/);
    assert.match(includedText, /D1 Moon sign: Vrishabha/);
    assert.match(includedText, /Transit house\s+from Lagna:\s+1/);
    assert.match(includedText, /Transit house\s+from Moon:\s+12/);
    assert.match(includedText, /Natal planets in the same sign:\s*Sun/);
    assert.match(includedText, /Same-sign matches compare validated signs only/);
    assert.match(includedText, /Saturn \/ natal Moon sign-count at this transit snapshot/);
    assert.match(includedText, /Dhaiya sign-count:\s+Saturn in Dhanu is 8th from natal Moon Vrishabha\./);
    assert.match(includedText, /Common sign-count convention only/);
    assert.match(includedText, /No dates, durations, or outcomes are inferred/);
    assert.match(includedText, /Daily motion estimate \(°\/day\): 0\.985647/);
    assert.match(includedText, /centered 24-hour differences of locally calculated sidereal longitudes/);
    assert.doesNotMatch(includedText, /UNTRUSTED_TRANSIT_NOTE|UNTRUSTED_TRANSIT_INTERPRETATION|stationary/);
  } else {
    assert.ok(included.buffer.toString('latin1').includes('/FontFile2'), 'the PDF embeds the chart fonts');
  }

  const withoutD1 = await render(validTransit);
  const withoutD1Text = textFrom(withoutD1.buffer);
  if (withoutD1Text !== null) {
    assert.match(withoutD1Text, /D1 is not enabled for this PDF/);
    assert.match(withoutD1Text, /Unavailable because D1 is not enabled for this PDF or validated natal Moon and Saturn transit signs are unavailable/);
    assert.doesNotMatch(withoutD1Text, /Dhaiya sign-count:\s+Saturn in Dhanu/);
    assert.doesNotMatch(withoutD1Text, /Transit house\s+from Lagna:|Transit house\s+from Moon:|Natal planets in the same sign:/);
    assert.doesNotMatch(withoutD1Text, /Daily motion estimate \(°\/day\):|0\.985647|-0\.055555/, 'transit motion speed is hidden when its independent PDF field is disabled');
  }

  const includedNepali = await render(validTransit, validD1, ['currentTransits', 'chartD1'], 'ne');
  const includedNepaliText = textFrom(includedNepali.buffer);
  if (includedNepaliText !== null) {
    assert.match(includedNepaliText, /ढै\s*य्या रािश-गणना/);
    assert.match(includedNepaliText, /सामान्य रािश-गणना परम्परा मात्र/);
    assert.match(includedNepaliText, /िमित, अविध वा पिरणाम िनकािलँदैन/);
  }

  const withoutD1Permission = await render(validTransit, validD1, ['currentTransits', 'transitNatalSameSign']);
  assert.deepEqual(withoutD1Permission.includedFields, ['currentTransits']);
  const withoutD1PermissionText = textFrom(withoutD1Permission.buffer);
  if (withoutD1PermissionText !== null) {
    assert.doesNotMatch(withoutD1PermissionText, /Transit house\s+from Lagna:|Transit house\s+from Moon:|Natal planets in the same sign:/);
    assert.match(withoutD1PermissionText, /natal same-sign comparison is unavailable/);
  }

  const withoutComparisonPermission = await render(validTransit, validD1, ['currentTransits', 'chartD1']);
  assert.deepEqual(withoutComparisonPermission.includedFields, ['chartD1', 'currentTransits']);
  const withoutComparisonText = textFrom(withoutComparisonPermission.buffer);
  if (withoutComparisonText !== null) assert.doesNotMatch(withoutComparisonText, /Natal planets in the same sign:|natal same-sign comparison is unavailable/);

  const withoutTransitPermission = await render(validTransit, validD1, ['chartD1', 'transitNatalSameSign']);
  assert.deepEqual(withoutTransitPermission.includedFields, ['chartD1']);
  const withoutTransitText = textFrom(withoutTransitPermission.buffer);
  if (withoutTransitText !== null) assert.doesNotMatch(withoutTransitText, /Returned transit snapshot|Natal planets in the same sign:/);

  const invalidMotion = structuredClone(validTransit);
  invalidMotion.positions.find(({ name }) => name === 'Sun').dailyMotionDegPerDay = Number.POSITIVE_INFINITY;
  delete invalidMotion.positions.find(({ name }) => name === 'Saturn').dailyMotionDegPerDay;
  const invalidMotionOutput = await render(invalidMotion, validD1, ['currentTransits', 'planetaryDailyMotion']);
  assert.deepEqual(invalidMotionOutput.includedFields, ['currentTransits'], 'non-finite or missing speed is omitted from the audit field set');
  const invalidMotionText = textFrom(invalidMotionOutput.buffer);
  if (invalidMotionText !== null) assert.doesNotMatch(invalidMotionText, /Daily motion estimate \(°\/day\):|0\.985647|-0\.055555/);

  const invalidD1 = structuredClone(validD1);
  invalidD1.houses[0].sign = 'Invented';
  const withInvalidD1 = await render(validTransit, invalidD1, ['currentTransits', 'chartD1', 'transitNatalSameSign']);
  const withInvalidD1Text = textFrom(withInvalidD1.buffer);
  if (withInvalidD1Text !== null) {
    assert.match(withInvalidD1Text, /validated D1\s+references are unavailable/);
    assert.doesNotMatch(withInvalidD1Text, /Transit house\s+from Lagna:|Transit house\s+from Moon:|Natal planets in the same sign:/);
  }
});
