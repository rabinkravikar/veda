import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  JYOTISHA_QUESTION_CHART_FACTOR_KEYS,
  JYOTISHA_QUESTION_DIVISIONS,
  JYOTISHA_QUESTION_TOPIC_KEYS,
  getAvailableJyotishaQuestionChartFactors,
  getVisibleJyotishaTopicCardKeys,
  routeJyotishaQuestion,
} from '../src/utils/jyotisha-question-routing.js';
import { JYOTISHA_TOPIC_OUTLOOK_KEYS } from '../src/utils/jyotisha-topic-evidence.js';

const expectSupported = (question, topicKey) => {
  const result = routeJyotishaQuestion(question);
  assert.equal(result.status, 'supported');
  assert.deepEqual(result.topicKeys, [topicKey]);
};

test('question routing supports only the existing topic categories in English and Nepali', () => {
  const examples = [
    ['career', 'What does my career theme cover?', 'मेरो करियर'],
    ['career', 'What does my professional prospects theme cover?', 'मेरो पेशागत भविष्यको पठन'],
    ['education', 'What about my education?', 'मेरो पढाइ'],
    ['wealth', 'How does my wealth outlook read?', 'मेरो धन'],
    ['wealth', 'How does my financial stability theme read?', 'मेरो आर्थिक स्थिरताको विषय'],
    ['family', 'Tell me about family and home.', 'मेरो परिवार'],
    ['travel', 'What about travel abroad?', 'मेरो यात्रा'],
    ['spirituality', 'What does dharma indicate as a theme?', 'मेरो धर्म'],
    ['spirituality', 'What does a spiritual path theme cover?', 'मेरो आध्यात्मिक मार्ग'],
    ['relationship', 'Tell me about relationships.', 'मेरो सम्बन्ध'],
    ['relationship', 'What does a marital outlook cover?', 'मेरो वैवाहिक विषय'],
  ];

  for (const [topicKey, englishQuestion, nepaliQuestion] of examples) {
    expectSupported(englishQuestion, topicKey);
    expectSupported(nepaliQuestion, topicKey);
  }

  assert.deepEqual(
    JYOTISHA_QUESTION_TOPIC_KEYS.filter((key) => key !== 'career'),
    JYOTISHA_TOPIC_OUTLOOK_KEYS,
    'all non-career router keys must exactly match existing topic-outlook builders',
  );
  assert.deepEqual(JYOTISHA_QUESTION_TOPIC_KEYS, [
    'career', 'education', 'wealth', 'family', 'travel', 'spirituality', 'relationship',
  ]);
  assert.deepEqual(JYOTISHA_QUESTION_CHART_FACTOR_KEYS, [
    'career_karakas', 'moon_nakshatra', 'vimshottari_current', 'yogini_birth_facts', 'divisional_placements',
    ...JYOTISHA_QUESTION_DIVISIONS.map((division) => `varga_${division.toLowerCase()}`),
  ]);
});

test('Atmakaraka and Nakshatra questions route only to available existing evidence surfaces', () => {
  const availableChartFactors = ['career_karakas', 'moon_nakshatra'];
  for (const question of ['What is my Atmakaraka?', 'My Amatyakaraka', 'मेरो आत्मकारक', 'मेरो अमात्य कारक']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors });
    assert.equal(result.status, 'supported', question);
    assert.deepEqual(result.topicKeys, []);
    assert.deepEqual(result.chartFactorKeys, ['career_karakas']);
  }
  for (const question of ['What does my birth star reference say?', 'My Moon Nakshatra', 'मेरो जन्म नक्षत्र', 'मेरो चन्द्र नक्षत्र']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors });
    assert.equal(result.status, 'supported', question);
    assert.deepEqual(result.chartFactorKeys, ['moon_nakshatra']);
  }

  const missingMoonNakshatra = routeJyotishaQuestion('What is my birth star?', { availableChartFactors: ['career_karakas'] });
  assert.equal(missingMoonNakshatra.status, 'unsupported');
  assert.equal(missingMoonNakshatra.reason, 'chart_factor_unavailable');
  assert.deepEqual(missingMoonNakshatra.unavailableChartFactorKeys, ['moon_nakshatra']);
  assert.equal(routeJyotishaQuestion('What is my Atmakaraka?').reason, 'chart_factor_unavailable');
});

test('current Vimshottari, numeric Yogini birth facts, and returned Varga questions route only to matching facts', () => {
  const availableChartFactors = ['vimshottari_current', 'yogini_birth_facts', 'divisional_placements', 'varga_d1', 'varga_d9', 'varga_d10'];
  const supported = [
    ['current Vimshottari', 'What is my current Mahadasha and Antardasha? ', 'मेरो हालको महादशा र अन्तर्दशा'],
    ['Yogini numeric birth facts', 'Show my Yogini Dasha birth balance and sequence', 'मेरो योगिनी जन्म क्रम'],
    ['general returned divisions', 'Show my divisional chart placements', 'मेरो वर्ग कुण्डलीमा ग्रह स्थिति'],
    ['specific returned D1', 'Show my D1 chart placements', 'मेरो राशि कुण्डली'],
    ['specific returned D9', 'Show my D9 placements', 'मेरो नवांश स्थिति'],
    ['specific returned D10', 'Show my Dashamsha chart', 'मेरो दशांश स्थिति'],
  ];
  const expectedFactors = ['vimshottari_current', 'yogini_birth_facts', 'divisional_placements', 'varga_d1', 'varga_d9', 'varga_d10'];
  for (let index = 0; index < supported.length; index += 1) {
    const [label, englishQuestion, nepaliQuestion] = supported[index];
    const expected = expectedFactors[index];
    for (const question of [englishQuestion, nepaliQuestion]) {
      const result = routeJyotishaQuestion(question, { availableChartFactors });
      assert.equal(result.status, 'supported', `${label}: ${question}`);
      assert.deepEqual(result.topicKeys, []);
      assert.deepEqual(result.chartFactorKeys, [expected]);
    }
  }

  const ambiguous = routeJyotishaQuestion('Compare Yogini Dasha and D9 placements', { availableChartFactors });
  assert.equal(ambiguous.status, 'ambiguous');
  assert.equal(ambiguous.reason, 'multiple_chart_factors');
  assert.deepEqual(ambiguous.chartFactorKeys, ['yogini_birth_facts', 'varga_d9']);
});

test('missing returned facts remain unavailable; current Yogini and future Dasha requests never route as current facts', () => {
  const noCurrentVimshottari = routeJyotishaQuestion('What is my current Mahadasha?', { availableChartFactors: ['yogini_birth_facts'] });
  assert.equal(noCurrentVimshottari.reason, 'chart_factor_unavailable');
  assert.deepEqual(noCurrentVimshottari.unavailableChartFactorKeys, ['vimshottari_current']);

  const noYogini = routeJyotishaQuestion('Show my Yogini Dasha sequence');
  assert.equal(noYogini.reason, 'chart_factor_unavailable');
  assert.deepEqual(noYogini.unavailableChartFactorKeys, ['yogini_birth_facts']);

  const noDivisions = routeJyotishaQuestion('Show my divisional chart placements', { availableChartFactors: ['vimshottari_current'] });
  assert.equal(noDivisions.reason, 'chart_factor_unavailable');
  assert.deepEqual(noDivisions.unavailableChartFactorKeys, ['divisional_placements']);

  const missingD9 = routeJyotishaQuestion('Show my D9 placements', { availableChartFactors: ['divisional_placements', 'varga_d1', 'varga_d10'] });
  assert.equal(missingD9.reason, 'chart_factor_unavailable');
  assert.deepEqual(missingD9.unavailableChartFactorKeys, ['varga_d9']);

  for (const question of ['What is my current Yogini Dasha?', 'मेरो हालको योगिनी अवधि के हो?']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors: ['yogini_birth_facts'] });
    assert.equal(result.status, 'unsupported', question);
    assert.equal(result.reason, 'current_yogini_unavailable', question);
  }

  for (const question of ['When is my next Vimshottari Mahadasha?', 'What is the future Yogini Antardasha?', 'Current Antardasha ending soon?', 'How long is my current Mahadasha?', 'मेरो आगामी महादशा कहिले आउँछ?']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors: ['vimshottari_current', 'yogini_birth_facts'] });
    assert.equal(result.status, 'unsupported', question);
    assert.equal(result.reason, 'specific_outcome_or_timing', question);
  }

  const outcome = routeJyotishaQuestion('What will my current Mahadasha bring?', { availableChartFactors: ['vimshottari_current'] });
  assert.equal(outcome.status, 'unsupported');
  assert.equal(outcome.reason, 'specific_outcome_or_timing');
  assert.equal(outcome.chartFactorKeys, undefined);
});

test('validated report evidence determines available factor choices and filters unknown divisions', () => {
  const careerEvidence = {
    charaKarakas: [{ role: 'Atmakaraka' }, { role: 'Amatyakaraka' }],
    dasha: {
      asOf: '2026-12-14T12:00:00.000Z',
      currentSnapshotStatus: 'valid',
      current: { mahadasha: { lord: 'Jupiter' }, antardasha: { lord: 'Mars' }, pratyantardasha: { lord: 'Venus' } },
    },
    yoginiDasha: {
      birthMahadashaLord: 'Venus', birthMahadashaBalanceYears: 2.5,
      mahadashaSequence: Array(8).fill({ lord: 'Venus' }),
      birthMahadashaAntardashas: Array(8).fill({ lord: 'Venus' }),
    },
  };
  const available = getAvailableJyotishaQuestionChartFactors({
    careerEvidence,
    currentMoonNakshatra: 'Rohini',
    returnedDivisions: ['D1', 'D9', 'D9', 'D10', 'D99', 'invented'],
  });
  assert.deepEqual(available, [
    'career_karakas', 'moon_nakshatra', 'vimshottari_current', 'yogini_birth_facts',
    'divisional_placements', 'varga_d1', 'varga_d9', 'varga_d10',
  ]);

  const missingSnapshot = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: { ...careerEvidence, dasha: { ...careerEvidence.dasha, asOf: null, currentSnapshotStatus: 'unverifiable' } },
    returnedDivisions: ['D9'],
  });
  assert.equal(missingSnapshot.includes('vimshottari_current'), false);
  assert.equal(missingSnapshot.includes('yogini_birth_facts'), true, 'birth-anchored facts remain available when the Vimshottari report section exists');

  const noDashaSection = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: { ...careerEvidence, dasha: null },
    returnedDivisions: [],
  });
  assert.equal(noDashaSection.includes('yogini_birth_facts'), false, 'the Yogini facts section is nested in the report Dasha section');
  assert.equal(noDashaSection.some((key) => key.startsWith('varga_') || key === 'divisional_placements'), false);
  assert.equal(getAvailableJyotishaQuestionChartFactors({ careerEvidence: { ...careerEvidence, charaKarakas: [{ role: 'Atmakaraka' }] } }).includes('career_karakas'), false);
});

test('a single topic plus one chart factor stays supported, but multiple targets remain explicit choices', () => {
  const combined = routeJyotishaQuestion('How do my Atmakaraka and career prospects relate?', {
    availableChartFactors: ['career_karakas'],
  });
  assert.equal(combined.status, 'supported');
  assert.deepEqual(combined.topicKeys, ['career']);
  assert.deepEqual(combined.chartFactorKeys, ['career_karakas']);

  const multiple = routeJyotishaQuestion('Compare Atmakaraka, career, and financial stability.', {
    availableChartFactors: ['career_karakas'],
  });
  assert.equal(multiple.status, 'ambiguous');
  assert.equal(multiple.reason, 'multiple_targets');
  assert.deepEqual(multiple.topicKeys, ['career', 'wealth']);
  assert.deepEqual(multiple.chartFactorKeys, ['career_karakas']);
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(multiple, 'wealth'), ['wealth']);
});

test('topic-card filtering requires a unique match or explicit valid choice', () => {
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(null), ['family', 'travel', 'spirituality', 'relationship', 'education', 'wealth']);
  const education = routeJyotishaQuestion('Tell me about education.');
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(education, 'education'), ['education']);
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(education), []);

  const ambiguous = routeJyotishaQuestion('Compare career and education.');
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(ambiguous), []);
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(ambiguous, 'education'), ['education']);
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(ambiguous, 'family'), []);
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(ambiguous, 'career'), []);

  const unsupportedScope = routeJyotishaQuestion('Will my relationship last?');
  assert.equal(unsupportedScope.status, 'unsupported');
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(unsupportedScope), []);
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(unsupportedScope, 'relationship'), ['relationship']);

  const unknown = routeJyotishaQuestion('What is my lucky color?');
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(unknown), []);
  assert.deepEqual(getVisibleJyotishaTopicCardKeys(unknown, 'relationship'), []);
});

test('multiple matched topics are reported as ambiguous and are not auto-selected', () => {
  const result = routeJyotishaQuestion('Please compare my education and career themes.');
  assert.equal(result.status, 'ambiguous');
  assert.equal(result.reason, 'multiple_topics');
  assert.deepEqual(result.topicKeys, ['career', 'education']);

  const pilgrimage = routeJyotishaQuestion('Tell me about pilgrimage themes.');
  assert.equal(pilgrimage.status, 'ambiguous');
  assert.deepEqual(pilgrimage.topicKeys, ['travel', 'spirituality']);
});

test('specific outcome and timing questions are unsupported even when a broad topic matches', () => {
  const jobTiming = routeJyotishaQuestion('Will I get a job next year?');
  assert.equal(jobTiming.status, 'unsupported');
  assert.equal(jobTiming.reason, 'specific_outcome_or_timing');
  assert.deepEqual(jobTiming.topicKeys, ['career']);

  const marriageTiming = routeJyotishaQuestion('मेरो विवाह कहिले हुन्छ?');
  assert.equal(marriageTiming.status, 'unsupported');
  assert.equal(marriageTiming.reason, 'specific_outcome_or_timing');
  assert.deepEqual(marriageTiming.topicKeys, ['relationship']);

  const promotion = routeJyotishaQuestion('What does my career promotion look like?');
  assert.equal(promotion.status, 'unsupported');
  assert.equal(promotion.reason, 'specific_outcome_or_timing');
  assert.deepEqual(promotion.topicKeys, ['career']);

  const nakshatraOutcome = routeJyotishaQuestion('What will my Nakshatra bring next year?', {
    availableChartFactors: ['moon_nakshatra'],
  });
  assert.equal(nakshatraOutcome.status, 'unsupported');
  assert.equal(nakshatraOutcome.reason, 'specific_outcome_or_timing');
  assert.equal(nakshatraOutcome.chartFactorKeys, undefined);

  const futureEvents = routeJyotishaQuestion('What future events are indicated for my Nakshatra?', {
    availableChartFactors: ['moon_nakshatra'],
  });
  assert.equal(futureEvents.status, 'unsupported');
  assert.equal(futureEvents.reason, 'specific_outcome_or_timing');

  const marriageOutcome = routeJyotishaQuestion('What is my marriage outcome?');
  assert.equal(marriageOutcome.status, 'unsupported');
  assert.equal(marriageOutcome.reason, 'specific_outcome_or_timing');
  assert.deepEqual(marriageOutcome.topicKeys, ['relationship']);

  const nepaliOutcome = routeJyotishaQuestion('मेरो नक्षत्रले के परिणाम दिन्छ? कस्तो हुनेछ?', {
    availableChartFactors: ['moon_nakshatra'],
  });
  assert.equal(nepaliOutcome.status, 'unsupported');
  assert.equal(nepaliOutcome.reason, 'specific_outcome_or_timing');
});

test('unknown topics, empty input, and excessive length fail closed', () => {
  assert.deepEqual(routeJyotishaQuestion('What is my lucky color?'), {
    status: 'unsupported',
    reason: 'no_supported_topic',
    topicKeys: [],
  });
  assert.deepEqual(routeJyotishaQuestion('   '), {
    status: 'empty',
    reason: 'empty',
    topicKeys: [],
  });
  assert.deepEqual(routeJyotishaQuestion('x'.repeat(501)), {
    status: 'unsupported',
    reason: 'question_too_long',
    topicKeys: [],
  });
  assert.equal(routeJyotishaQuestion('An unhealthy outlook?').reason, 'no_supported_topic', 'partial-word matches do not create a topic');
});

test('premium topic UI submits through local routing, filters existing cards, and exposes accessible status feedback', async () => {
  const source = await readFile(new URL('../src/components/domain/JyotishaTopicOutlooks.jsx', import.meta.url), 'utf8');
  assert.match(source, /routeJyotishaQuestion\(question, \{ availableChartFactors \}\)/);
  assert.match(source, /<form onSubmit=\{handleRouteQuestion\}/);
  assert.match(source, /outlooks\?\.\[key\]/);
  assert.match(source, /role="status" aria-live="polite"/);
  assert.match(source, /if \(!premiumPredictionsAvailable\)/);
  assert.match(source, /JYOTISHA_QUESTION_TOPIC_KEYS\.includes\(key\)/);
  assert.match(source, /routingDisclosure/);
  assert.match(source, /getAvailableJyotishaQuestionChartFactors\(\{ careerEvidence, currentMoonNakshatra/);
  assert.match(source, /href="#career-evidence-karakas"/);
  assert.match(source, /onOpenNakshatra\(currentMoonNakshatra\)/);
  assert.match(source, /href="#jyotisha-report-vimshottari"/);
  assert.match(source, /href="#jyotisha-report-yogini"/);
  assert.match(source, /onOpenDivision\(division\)/);
  assert.match(source, /approximate and not professionally certified/);
  assert.match(source, /does not establish a current Yogini timeline/);

  const explorer = await readFile(new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url), 'utf8');
  assert.match(explorer, /buildJyotishaQueryReference\(featureData, \{ type: 'nakshatra', nakshatra \}, \{ premiumPredictionsAvailable \}\)/);
  assert.match(explorer, /return reference\?\.type === 'nakshatra' && reference\.subject === nakshatra \? nakshatra : null/);
  assert.match(explorer, /onOpenNakshatra=\{\(nakshatra\) => setSelection\(\{ type: 'nakshatra', nakshatra \}\)\}/);
  assert.match(explorer, /careerEvidence=\{careerEvidence\} currentMoonNakshatra=\{routedMoonNakshatra\} returnedDivisions=\{charts\.map/);

  const astrologyPage = await readFile(new URL('../src/pages/AstrologyPage.jsx', import.meta.url), 'utf8');
  assert.match(astrologyPage, /id="jyotisha-report-vimshottari"/);
  assert.match(astrologyPage, /id="jyotisha-report-yogini"/);
});
