import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import {
  JYOTISHA_QUESTION_CHART_FACTOR_KEYS,
  JYOTISHA_QUESTION_DIVISIONS,
  JYOTISHA_QUESTION_TOPIC_KEYS,
  getAvailableJyotishaQuestionChartFactors,
  getJyotishaQuestionFactTargets,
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
    ['education', 'What does my learning theme cover?', 'मेरो सिकाइ'],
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
  for (const key of ['career_karakas', 'moon_nakshatra', 'vimshottari_current', 'yogini_birth_facts', 'divisional_placements', 'planet_facts', 'rashi_facts', 'house_facts', 'nakshatra_facts', 'pada_facts']) {
    assert.ok(JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes(key), `expected allowed router key: ${key}`);
  }
  assert.ok(JYOTISHA_QUESTION_DIVISIONS.every((division) => JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes(`varga_${division.toLowerCase()}`)));
  assert.ok(JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes('planet_mars_pada'));
  assert.ok(JYOTISHA_QUESTION_CHART_FACTOR_KEYS.includes('planet_mars_d9'));
  assert.equal(new Set(JYOTISHA_QUESTION_CHART_FACTOR_KEYS).size, JYOTISHA_QUESTION_CHART_FACTOR_KEYS.length);
});

test('Atmakaraka and birth/Moon Nakshatra questions route only to available existing evidence surfaces', () => {
  const availableChartFactors = ['career_karakas', 'moon_nakshatra', 'planet_moon_nakshatra'];
  for (const question of ['What is my Atmakaraka?', 'My Amatyakaraka', 'मेरो आत्मकारक', 'मेरो अमात्य कारक']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors });
    assert.equal(result.status, 'supported', question);
    assert.deepEqual(result.topicKeys, []);
    assert.deepEqual(result.chartFactorKeys, ['career_karakas']);
  }
  for (const question of ['What does my birth star reference say?', 'मेरो जन्म नक्षत्र']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors });
    assert.equal(result.status, 'supported', question);
    assert.deepEqual(result.chartFactorKeys, ['moon_nakshatra']);
  }
  for (const question of ['My Moon Nakshatra', 'मेरो चन्द्र नक्षत्र']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors });
    assert.equal(result.status, 'supported', question);
    assert.deepEqual(result.chartFactorKeys, ['planet_moon_nakshatra']);
  }

  const missingMoonNakshatra = routeJyotishaQuestion('What is my birth star?', { availableChartFactors: ['career_karakas'] });
  assert.equal(missingMoonNakshatra.status, 'unsupported');
  assert.equal(missingMoonNakshatra.reason, 'chart_factor_unavailable');
  assert.deepEqual(missingMoonNakshatra.unavailableChartFactorKeys, ['moon_nakshatra']);
  assert.equal(routeJyotishaQuestion('What is my Atmakaraka?').reason, 'chart_factor_unavailable');
});

test('planet, Rashi, house, Nakshatra, and Pada fact questions route narrowly in English and Nepali', () => {
  const availableChartFactors = [
    'planet_facts', 'rashi_facts', 'house_facts', 'nakshatra_facts', 'pada_facts',
    'planet_mars', 'planet_mars_rashi', 'planet_mars_house', 'planet_mars_nakshatra', 'planet_mars_pada',
    'planet_jupiter_house', 'planet_moon_nakshatra', 'planet_venus_pada',
    'rashi_mesha', 'rashi_kumbha', 'house_5', 'house_7', 'nakshatra_rohini', 'pada_2',
  ];
  const examples = [
    ['planet_mars', 'Where is Mars in my returned chart?', 'मेरो कुण्डलीमा मङ्गल कहाँ छ?'],
    ['planet_mars_rashi', 'What Rashi is Mars in?', 'मङ्गल कुन राशि हो?'],
    ['planet_mars_house', 'Which house is Mars in?', 'मङ्गल कुन भावमा छ?'],
    ['planet_mars_nakshatra', 'What Nakshatra is Mars in?', 'मङ्गल कुन नक्षत्रमा छ?'],
    ['planet_mars_pada', 'What is Mars Pada?', 'मङ्गलको पाद के हो?'],
    ['planet_jupiter_house', 'Show Jupiter house placement', 'बृहस्पति कुन भावमा छ?'],
    ['planet_moon_nakshatra', 'What is the Moon Nakshatra?', 'चन्द्रको नक्षत्र के हो?'],
    ['planet_venus_pada', 'Which Pada is Venus in?', 'शुक्रको पाद कुन हो?'],
    ['rashi_facts', 'Show returned Rashi facts', 'प्राप्त राशि तथ्य देखाउनुहोस्'],
    ['house_facts', 'Show returned house placements', 'प्राप्त भाव स्थिति देखाउनुहोस्'],
    ['nakshatra_facts', 'Show returned Nakshatra positions', 'प्राप्त नक्षत्र स्थिति देखाउनुहोस्'],
    ['pada_facts', 'List returned Pada values', 'प्राप्त पादहरू देखाउनुहोस्'],
    ['rashi_mesha', 'Where is Mesha Rashi returned?', 'मेष राशि कहाँ प्राप्त भएको छ?'],
    ['rashi_kumbha', 'Show Aquarius placements', 'कुम्भ राशि देखाउनुहोस्'],
    ['house_5', 'Which planets are in the fifth house?', 'पाँचौँ भावमा कुन ग्रह छन्?'],
    ['house_7', 'Show house ७', 'भाव ७ देखाउनुहोस्'],
    ['nakshatra_rohini', 'Show Rohini Nakshatra placements', 'रोहिणी नक्षत्र स्थिति देखाउनुहोस्'],
    ['pada_2', 'Show Pada 2', 'पाद २ देखाउनुहोस्'],
  ];
  for (const [expectedKey, english, nepali] of examples) {
    for (const question of [english, nepali]) {
      const result = routeJyotishaQuestion(question, { availableChartFactors });
      assert.equal(result.status, 'supported', `${question} -> ${JSON.stringify(result)}`);
      assert.deepEqual(result.topicKeys, []);
      assert.deepEqual(result.chartFactorKeys, [expectedKey], question);
    }
  }

  const missingPada = routeJyotishaQuestion('What is Mars Pada?', { availableChartFactors: ['planet_mars'] });
  assert.equal(missingPada.status, 'unsupported');
  assert.deepEqual(missingPada.unavailableChartFactorKeys, ['planet_mars_pada']);
  const missingNakshatra = routeJyotishaQuestion('Show Rohini Nakshatra', { availableChartFactors: ['nakshatra_facts'] });
  assert.equal(missingNakshatra.status, 'unsupported');
  assert.deepEqual(missingNakshatra.unavailableChartFactorKeys, ['nakshatra_rohini']);
  assert.equal(routeJyotishaQuestion('What is my Rashi?').reason, 'chart_factor_unavailable');
  assert.equal(routeJyotishaQuestion('What is my Pada?').reason, 'chart_factor_unavailable');
});

test('fact routing rejects interpretation requests and Nakshatra/Pada values for unsupported Vargas', () => {
  const availableChartFactors = ['planet_mars', 'planet_mars_d9', 'planet_mars_nakshatra', 'rashi_facts', 'nakshatra_facts', 'pada_facts', 'varga_d9'];
  const interpretation = routeJyotishaQuestion('What does Mars mean for my marriage?', { availableChartFactors });
  assert.equal(interpretation.status, 'unsupported');
  assert.equal(interpretation.reason, 'chart_fact_interpretation_unsupported');
  assert.deepEqual(interpretation.topicKeys, ['relationship']);

  const vargaNakshatra = routeJyotishaQuestion('What Nakshatra is Mars in D9?', { availableChartFactors });
  assert.equal(vargaNakshatra.status, 'unsupported');
  assert.equal(vargaNakshatra.reason, 'chart_factor_unavailable');
  assert.deepEqual(vargaNakshatra.unavailableChartFactorKeys, ['nakshatra_in_divisional_chart']);
  const vargaPada = routeJyotishaQuestion('What is Mars Pada in D9?', { availableChartFactors });
  assert.equal(vargaPada.status, 'unsupported');
  assert.deepEqual(vargaPada.unavailableChartFactorKeys, ['pada_in_divisional_chart']);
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

test('master-prompt English and Nepali examples route only to existing facts or supported themes', () => {
  const availableChartFactors = [
    'career_karakas', 'planet_saturn', 'planet_moon', 'planet_moon_nakshatra', 'planet_moon_pada',
    'vimshottari_current', 'vimshottari_next', 'divisional_placements', 'varga_d9', 'planet_facts',
  ];
  const supportedExamples = [
    { type: 'factor', key: 'career_karakas', en: 'What is my Atmakaraka?', ne: 'मेरो आत्मकारक के हो?' },
    { type: 'factor', key: 'planet_saturn', en: 'Where is Saturn in my chart?', ne: 'मेरो कुण्डलीमा शनि कहाँ छ?' },
    { type: 'factor', key: 'planet_moon', en: 'What are my Moon Nakshatra and Pada?', ne: 'मेरो चन्द्रको नक्षत्र र पाद के हुन्?' },
    { type: 'topic', key: 'career', en: 'What are my career prospects?', ne: 'मेरो करियर सम्भावना' },
    { type: 'topic', key: 'career', en: 'What employment themes are shown?', ne: 'रोजगारीका विषय के छन्?' },
    { type: 'topic', key: 'career', en: 'How has work been represented in my chart?', ne: 'कामको विषय चार्टमा कसरी देखाइएको छ?' },
    { type: 'topic', key: 'relationship', en: 'How are my marriage and relationships represented?', ne: 'मेरो विवाह र सम्बन्ध' },
    { type: 'topic', key: 'wealth', en: 'What about financial stability?', ne: 'मेरो आर्थिक स्थिरता' },
    { type: 'factor', key: 'vimshottari_current', en: 'What is my current Mahadasha?', ne: 'मेरो हालको महादशा कुन हो?' },
    { type: 'factor', key: 'vimshottari_next', en: 'What is my next Mahadasha lord?', ne: 'मेरो अर्को महादशाको स्वामी कुन हो?' },
    { type: 'topic', key: 'travel', en: 'Tell me about foreign residence themes.', ne: 'विदेश बसोबासको विषय' },
    { type: 'topic', key: 'spirituality', en: 'What about my spiritual path?', ne: 'मेरो आध्यात्मिक मार्ग' },
    { type: 'factor', key: 'divisional_placements', en: 'Show my divisional chart placements.', ne: 'मेरो वर्ग कुण्डलीका स्थिति देखाउनुहोस्' },
    { type: 'factor', key: 'varga_d9', en: 'Show my D9 placements.', ne: 'मेरो नवांश स्थिति देखाउनुहोस्' },
  ];

  for (const example of supportedExamples) {
    for (const [language, question] of [['en', example.en], ['ne', example.ne]]) {
      const result = routeJyotishaQuestion(question, { availableChartFactors });
      assert.equal(result.status, 'supported', `${language} ${question}: ${JSON.stringify(result)}`);
      if (example.type === 'factor') assert.deepEqual(result.chartFactorKeys, [example.key], `${language} ${question}`);
      else assert.deepEqual(result.topicKeys, [example.key], `${language} ${question}`);
    }
  }

  const unsupportedExamples = [
    { reason: 'chart_fact_interpretation_unsupported', en: 'What does my Atmakaraka mean?', ne: 'मेरो आत्मकारकको अर्थ के हो?' },
    { reason: 'chart_fact_interpretation_unsupported', en: 'Which planets are strongest?', ne: 'कुन ग्रह सबैभन्दा बलियो छ?' },
    { reason: 'no_supported_topic', en: 'What yogas are in my chart?', ne: 'मेरो कुण्डलीमा योगहरू के छन्?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'Can I settle abroad?', ne: 'के म विदेशमा बसोबास गर्न सक्छु?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'What is my outlook for foreign residence?', ne: 'मेरो विदेश बसोबास कस्तो रहन्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'What are my prospects for living overseas?', ne: 'के म विदेशमा बस्नेछु?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'Do I have a chance to settle overseas?', ne: 'के म विदेश जाने योग छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'Will I settle abroad?', ne: 'के म विदेश जान्छु?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'Am I going to settle abroad?', ne: 'के म परदेशमा बस्नेछु?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'Could I get permanent residency abroad?', ne: 'विदेशमा स्थायी बसोबासको सम्भावना कस्तो छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'travel', en: 'What are my foreign settlement prospects?', ne: 'मेरो विदेश बसोबास स्थायी हुन्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'Could I find a job?', ne: 'के मैले जागिर पाउन सक्छु?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'How has work been lately?', ne: 'काम कस्तो हुँदै आएको छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'Could I find employment?', ne: 'मेरो रोजगारी हुन्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'Could I lose my job?', ne: 'के मैले जागिर गुमाउँछु?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'Is my employment secure?', ne: 'मेरो रोजगारी सुरक्षित हुन्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'Will my job remain stable?', ne: 'के मेरो रोजगारी स्थिर रहन्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'Could my career take off?', ne: 'मेरो करियर बढ्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'Is my career going to improve?', ne: 'मेरो करियरमा उन्नति हुन्छ?' },
    { reason: 'specific_outcome_or_timing', en: 'What does my current Mahadasha bring?', ne: 'मेरो हालको महादशाले के दिन्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'career', en: 'How will this Mahadasha affect my career?', ne: 'महादशाले मेरो करियरमा के असर गर्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'relationship', en: 'When will I get married?', ne: 'मेरो विवाह कहिले हुन्छ?' },
    { reason: 'specific_outcome_or_timing', topic: 'relationship', en: 'When will I find a partner?', ne: 'के मैले जीवनसाथी कहिले भेट्छु?' },
    { reason: 'specific_outcome_or_timing', en: 'When does my next Mahadasha start?', ne: 'मेरो अर्को महादशा कहिले सुरु हुन्छ?' },
    { reason: 'specific_outcome_or_timing', en: 'What will my next Mahadasha bring?', ne: 'अर्को महादशाले के परिणाम दिन्छ?' },
  ];
  for (const example of unsupportedExamples) {
    for (const [language, question] of [['en', example.en], ['ne', example.ne]]) {
      const result = routeJyotishaQuestion(question, { availableChartFactors });
      assert.equal(result.status, 'unsupported', `${language} ${question}: ${JSON.stringify(result)}`);
      assert.equal(result.reason, example.reason, `${language} ${question}`);
      if (example.topic) assert.deepEqual(result.topicKeys, [example.topic], `${language} ${question}`);
    }
  }
});

test('personal spiritual progress and attainment questions are unavailable while broad practice themes stay supported', () => {
  const blocked = [
    ['Am I making spiritual progress?', ['spirituality']],
    ['Have I attained spiritual realization?', ['spirituality']],
    ['Is my sadhana succeeding?', ['spirituality']],
    ['Will my meditation practice bear fruit?', ['spirituality']],
    ['How is my spiritual practice going?', ['spirituality']],
    ['How is my sadhana going?', ['spirituality']],
    ['How has my sadhana been lately?', ['spirituality']],
    ['How has my spiritual practice been lately?', ['spirituality']],
    ['How have my meditation sessions been lately?', ['spirituality']],
    ['What has been happening with my sadhana lately?', ['spirituality']],
    ['What has been happening with my spiritual practice lately?', ['spirituality']],
    ['How have things been with my spiritual practice lately?', ['spirituality']],
    ['Is my meditation going well?', ['spirituality']],
    ['मेरो साधना कस्तो चलिरहेको छ?', ['spirituality']],
    ['मेरो ध्यान कस्तो छ?', ['spirituality']],
    ['मेरो आध्यात्मिक उन्नति हुन्छ?', ['spirituality']],
    ['मेरो साधनामा प्रगति भइरहेको छ?', ['spirituality']],
    ['के मैले मोक्ष पाउँछु?', []],
  ];
  for (const [question, expectedTopics] of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'spiritual_outcome_unavailable', question);
    assert.deepEqual(result.topicKeys, expectedTopics, question);
    assert.equal(result.chartFactorKeys, undefined, 'no personal practice or attainment is inferred');
  }

  expectSupported('Tell me about my spiritual path.', 'spirituality');
  expectSupported('मेरो साधना', 'spirituality');
  expectSupported('How is my spiritual practice theme represented?', 'spirituality');
  expectSupported('How has my sadhana been represented in my chart?', 'spirituality');
});

test('personal education and wealth outcomes stay unavailable while neutral themes remain supported', () => {
  const blocked = [
    ['Could my studies succeed?', 'education'],
    ['Would I pass my exams?', 'education'],
    ['Can I get admitted to college?', 'education'],
    ['मेरो पढाइ सफल हुन्छ?', 'education'],
    ['मेरो अध्ययनमा सफलता हुन्छ?', 'education'],
    ['Are my studies good?', 'education'],
    ['Is my education successful?', 'education'],
    ['How did my exams go?', 'education'],
    ['How well did I do on my exam?', 'education'],
    ['How is my education going?', 'education'],
    ['How are my studies?', 'education'],
    ['What is happening with my studies?', 'education'],
    ['How are things going with my learning?', 'education'],
    ['What has been happening with my studies?', 'education'],
    ['How have my studies been lately?', 'education'],
    ['What has been going on with my education?', 'education'],
    ['How has my learning been recently?', 'education'],
    ['What has been happening with my learning?', 'education'],
    ['How has school been lately?', 'education'],
    ['How has the school been lately?', 'education'],
    ['How have things been at school lately?', 'education'],
    ['What has been happening at school recently?', 'education'],
    ['How have things been with school lately?', 'education'],
    ['How have my exams been lately?', 'education'],
    ['पछिल्लो समय मेरो परीक्षा कस्तो चलिरहेको छ?', 'education'],
    ['मेरो पढाइमा के भइरहेको छ?', 'education'],
    ['Is my education going okay?', 'education'],
    ['Am I doing okay in school?', 'education'],
    ['Is my education improving?', 'education'],
    ['Are my studies progressing?', 'education'],
    ['Are my studies getting better?', 'education'],
    ['Is my exam performance getting better?', 'education'],
    ['Is my learning improving?', 'education'],
    ['Is my education getting worse?', 'education'],
    ['My education is progressing.', 'education'],
    ['Am I progressing in my studies?', 'education'],
    ['मेरो पढाइ राम्रो छ?', 'education'],
    ['मेरो पढाइ कस्तो छ?', 'education'],
    ['मेरो पढाइ कस्तो चलिरहेको छ?', 'education'],
    ['म पढाइमा राम्रो छु?', 'education'],
    ['मेरो परीक्षामा कस्तो भयो?', 'education'],
    ['मेरो शिक्षा सुधार हुँदैछ?', 'education'],
    ['मेरो पढाइ सुधार हुँदैछ?', 'education'],
    ['मेरो अध्ययन प्रगति भइरहेको छ?', 'education'],
    ['मेरो अध्ययनमा सुधार भइरहेको छ?', 'education'],
    ['मेरो पढाइ अघि बढिरहेको छ?', 'education'],
    ['मेरो सिकाइमा सुधार हुँदैछ?', 'education'],
    ['पछिल्लो समय मेरो पढाइमा के भइरहेको छ?', 'education'],
    ['मेरो अध्ययनमा के हुँदै आएको छ?', 'education'],
    ['Can my income rise?', 'wealth'],
    ['Would my wealth grow?', 'wealth'],
    ['Could my financial situation improve?', 'wealth'],
    ['Could my wealth be lost?', 'wealth'],
    ['Is my money safe?', 'wealth'],
    ['Will my finances be stable?', 'wealth'],
    ['Are my finances secure?', 'wealth'],
    ['Will my money last?', 'wealth'],
    ['Is my income increasing?', 'wealth'],
    ['Is my wealth growing?', 'wealth'],
    ['Is my financial situation getting better?', 'wealth'],
    ['Are my finances getting worse?', 'wealth'],
    ['How has my financial situation been?', 'wealth'],
    ['How have my finances been lately?', 'wealth'],
    ['What has been happening with my money lately?', 'wealth'],
    ['How has income been lately?', 'wealth'],
    ['How have finances been lately?', 'wealth'],
    ['What has been happening with money lately?', 'wealth'],
    ['What has happened to income recently?', 'wealth'],
    ['What has happened to my income recently?', 'wealth'],
    ['What has been going on with my money?', 'wealth'],
    ['Is my income doing better?', 'wealth'],
    ['Is my wealth improving?', 'wealth'],
    ['My wealth is growing.', 'wealth'],
    ['मेरो आम्दानी बढ्छ?', 'wealth'],
    ['मेरो धन बढ्छ?', 'wealth'],
    ['मेरो आर्थिक अवस्था स्थिर हुन्छ?', 'wealth'],
    ['मेरो धन टिक्छ?', 'wealth'],
    ['मेरो कमाइ स्थिर हुन्छ?', 'wealth'],
    ['मेरो पैसा सुरक्षित रहन्छ?', 'wealth'],
    ['मेरो आम्दानी स्थिर हुन्छ?', 'wealth'],
    ['मेरो आर्थिक अवस्था राम्रो हुन्छ?', 'wealth'],
    ['मेरो आम्दानी बढिरहेको छ?', 'wealth'],
    ['मेरो धन बढिरहेको छ?', 'wealth'],
    ['मेरो आर्थिक अवस्था राम्रो हुँदैछ?', 'wealth'],
    ['मेरो कमाइ घट्दैछ?', 'wealth'],
    ['मेरो आर्थिक अवस्था बिग्रँदैछ?', 'wealth'],
    ['पछिल्लो समय मेरो आर्थिक स्थिति कस्तो चलिरहेको छ?', 'wealth'],
    ['आम्दानी कस्तो चलिरहेको छ?', 'wealth'],
    ['आम्दानीको स्थिति कस्तो छ?', 'wealth'],
    ['आर्थिक अवस्था कस्तो छ?', 'wealth'],
  ];
  for (const [question, topic] of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'topic_outcome_unavailable', question);
    assert.deepEqual(result.topicKeys, [topic], question);
    assert.equal(result.chartFactorKeys, undefined, 'no academic or financial result is inferred');
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], 'personal outcome questions do not display the broad topic card as an answer');
  }

  expectSupported('What does my education theme cover?', 'education');
  expectSupported('How is my education theme represented?', 'education');
  expectSupported('How has my education theme been represented?', 'education');
  expectSupported('How have my exam themes been represented?', 'education');
  expectSupported('How do school themes appear in my chart?', 'education');
  expectSupported('How has school been represented in my chart?', 'education');
  expectSupported('मेरो शिक्षा विषयलाई चार्टमा कसरी देखाइएको छ?', 'education');
  expectSupported('What does my wealth outlook cover?', 'wealth');
  expectSupported('How has my wealth theme been represented?', 'wealth');
  expectSupported('How has income been represented in my chart?', 'wealth');
  expectSupported('आम्दानीको विषय चार्टमा कसरी देखाइएको छ?', 'wealth');
  expectSupported('मेरो आर्थिक स्थिरता', 'wealth');
});

test('personal financial sufficiency stays unavailable while neutral wealth themes remain supported', () => {
  const blocked = [
    'Do I have enough money?',
    'Do I have enough money to buy a home?',
    'Will my income be enough for a house?',
    'Does my family have enough income?',
    'Will my family have enough money?',
    'के मसँग पर्याप्त पैसा हुन्छ?',
    'के मसँग पुग्दो पैसा हुन्छ?',
    'घर किन्न मेरो पैसा पुग्छ?',
    'परिवारको आम्दानी पर्याप्त छ?',
    'के मेरो परिवारसँग पर्याप्त पैसा हुन्छ?',
  ];
  for (const question of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'topic_outcome_unavailable', question);
    assert.ok(result.topicKeys.includes('wealth'), question);
    assert.equal(result.chartFactorKeys, undefined, 'no financial adequacy result is inferred');
  }

  expectSupported('What wealth themes are shown?', 'wealth');
  expectSupported('What does my wealth outlook cover?', 'wealth');
});

test('personal and household financial security/status stays unavailable while neutral themes remain supported', () => {
  const blocked = [
    ['Is my family financially secure?', 'family'],
    ['Is my family financially stable?', 'family'],
    ['Are my parents financially secure?', 'family'],
    ['Is my household financially stable?', 'family'],
    ['Is my family in financial trouble?', 'family'],
    ['Is my household income under pressure?', 'family'],
    ['Will our household finances be stable?', 'family'],
    ['Is my family’s financial situation improving?', 'wealth'],
    ['My family’s finances are getting better; what does my chart say?', 'wealth'],
    ['Am I financially secure?', null],
    ['How secure are my finances?', 'wealth'],
    ['How bad are my finances?', 'wealth'],
    ['Is my financial situation bad?', 'wealth'],
    ['My financial situation is poor.', 'wealth'],
    ['How are my finances?', 'wealth'],
    ['How is my financial situation?', 'wealth'],
    ['What is my financial status?', 'wealth'],
    ['How is my family doing financially?', 'family'],
    ['What is my family’s financial status?', 'family'],
    ['मेरो परिवार आर्थिक रूपमा सुरक्षित छ?', 'family'],
    ['मेरो परिवारको आर्थिक अवस्था स्थिर छ?', 'family'],
    ['मेरो परिवार आर्थिक संकटमा छ?', 'family'],
    ['मेरो परिवार आर्थिक समस्यामा पर्छ?', 'family'],
    ['मेरो आर्थिक स्थिति खराब छ?', 'wealth'],
    ['मेरो आर्थिक स्थिति ठीक छ?', 'wealth'],
    ['मेरो आर्थिक स्थिति के छ?', 'wealth'],
    ['परिवारको आर्थिक अवस्था कस्तो छ?', 'family'],
    ['के मेरो घरपरिवार आर्थिक रूपमा सुरक्षित हुन्छ?', 'wealth'],
    ['म आर्थिक रूपमा सुरक्षित छु?', 'wealth'],
    ['I have no money right now.', 'wealth'],
    ['I have no income currently.', 'wealth'],
    ['My income has stopped.', 'wealth'],
    ['I do not have any money.', 'wealth'],
    ['मसँग अहिले पैसा छैन।', 'wealth'],
    ['मेरो आम्दानी छैन।', 'wealth'],
    ['मेरो आम्दानी रोकियो।', 'wealth'],
    ['मेरो बैंक खातामा पैसा छैन।', 'wealth'],
    ['मेरो परिवार आर्थिक रूपमा राम्रो हुँदैछ?', 'family'],
  ];
  for (const [question, expectedTopic] of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'topic_outcome_unavailable', question);
    if (expectedTopic) assert.ok(result.topicKeys.includes(expectedTopic), question);
    assert.equal(result.chartFactorKeys, undefined, 'no personal or household financial status is inferred');
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], 'an unavailable financial status must not display a broad card as its answer');
  }

  expectSupported('Tell me about financial security themes.', 'wealth');
  expectSupported('What does my family theme cover?', 'family');
  expectSupported('What financial themes are present in my chart?', 'wealth');
});

test('personal family and home outcomes stay unavailable while neutral family themes remain supported', () => {
  const blocked = [
    'Could my family situation improve?',
    'Would my family life improve?',
    'Will my family be happy?',
    'How is my family life?',
    'Is my home situation okay?',
    'Are things going well in my family?',
    'How is my household doing?',
    'What is happening with my family at the moment?',
    'How are things at home lately?',
    'What is the current situation with my home?',
    'What has been happening with my family lately?',
    'How have things been with my family lately?',
    'How have things been at home lately?',
    'What has been happening at home lately?',
    'What has been going on at home recently?',
    'How have things been in the family recently?',
    'What has been happening in the family lately?',
    'How has home been lately?',
    'How has the home been lately?',
    'How has family life been lately?',
    'घरमा के हुँदै आएको छ?',
    'परिवारमा के हुँदै आएको छ?',
    'मेरो परिवारमा अहिले के भइरहेको छ?',
    'पछिल्लो समय मेरो परिवारमा के भइरहेको छ?',
    'मेरो परिवारमा के हुँदै आएको छ?',
    'Is everything okay in my family?',
    'Can my family afford a home?',
    'Can we afford a home?',
    'Could my parents pay for a house?',
    'Can I buy a home?',
    'म घर किन्न सक्छु?',
    'के म घर किन्न सक्छु?',
    'के मैले घर किन्न सक्छु?',
    'के मैले घर खरिद गर्न सक्छु?',
    'म आफ्नै घर किन्न सकूँला?',
    'Could my home ownership improve?',
    'Could I start a family?',
    'Will we have children?',
    'Could I become a parent?',
    'Could my parents help me?',
    'Will my family support me?',
    'मेरो परिवारको अवस्था कस्तो छ?',
    'मेरो घरको अवस्था कस्तो छ?',
    'घरको अवस्था ठीक छ?',
    'मेरो परिवार सुखी हुन्छ?',
    'मेरो घर बन्छ?',
    'मेरो घर किन्ने योग छ?',
    'मेरो परिवारले घर किन्न सक्छ?',
    'के हामी घर किन्न सक्छौँ?',
    'मेरो परिवारले घर पाउँछ?',
    'मेरो परिवारले घर पाउनेछ?',
    'मेरो परिवारले घर खरिद गर्न पाउनेछ?',
    'के मेरो सन्तान हुन्छ?',
    'के म आमा बन्छु?',
    'मेरो परिवारले साथ दिन्छ?',
    'मेरो परिवारले मलाई सहयोग गर्छ?',
    'के मेरा अभिभावकले मलाई साथ दिनुहुन्छ?',
  ];
  for (const question of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'family_home_outcome_unavailable', question);
    assert.ok(result.topicKeys.length === 0 || result.topicKeys.every((key) => key === 'family'), question);
    assert.equal(result.chartFactorKeys, undefined, 'no family or property result is inferred');
  }

  expectSupported('What family themes are shown?', 'family');
  expectSupported('What family support themes are shown?', 'family');
  expectSupported('What family formation themes are shown?', 'family');
  expectSupported('What home themes are shown?', 'family');
  expectSupported('घरको विषय चार्टमा कसरी देखाइएको छ?', 'family');
  expectSupported('How is my family theme represented?', 'family');
  expectSupported('How has my family theme been represented?', 'family');
  expectSupported('How does my family theme appear in my chart?', 'family');
  expectSupported('How has family life been represented in my chart?', 'family');
  expectSupported('मेरो परिवार', 'family');
  expectSupported('मेरो घर', 'family');
});

test('personal travel status and trip-success/safety outcomes stay unavailable while broad travel themes remain supported', () => {
  const blocked = [
    'Could my travel plans work out?',
    'Would my trip be safe?',
    'Could I travel safely?',
    'How has my travel been lately?',
    'What has been happening with my trip recently?',
    'How have things been with the journey?',
    'How is my travel situation?',
    'Is my journey going well?',
    'How is my travel going?',
    'How is my trip?',
    'Is my journey okay?',
    'मेरो यात्रा कस्तो भइरहेको छ?',
    'मेरो यात्रामा के हुँदै आएको छ?',
    'पछिल्लो समय यात्रा कस्तो रह्यो?',
    'मेरो यात्रा कस्तो हुँदै आएको छ?',
    'मेरो यात्राको अवस्था कस्तो छ?',
    'मेरो यात्रा सफल हुन्छ?',
    'मेरो यात्रामा सफलता हुन्छ?',
  ];
  for (const question of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'travel_outcome_unavailable', question);
    assert.ok(result.topicKeys.includes('travel'), question);
  }

  expectSupported('What travel themes are shown?', 'travel');
  expectSupported('What does a trip theme cover?', 'travel');
  expectSupported('How is my travel theme represented?', 'travel');
  expectSupported('How has my trip been represented in my chart?', 'travel');
  expectSupported('How has travel been represented in my chart?', 'travel');
  expectSupported('यात्राको विषय चार्टमा कसरी देखाइएको छ?', 'travel');
  expectSupported('Tell me about foreign residence themes.', 'travel');
  expectSupported('मेरो यात्रा', 'travel');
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

  const validNextDashaEvidence = {
    ...careerEvidence,
    dasha: {
      ...careerEvidence.dasha,
      current: {
        ...careerEvidence.dasha.current,
        mahadasha: { lord: 'Jupiter', start: '2024-01-01T00:00:00.000Z', end: '2040-01-01T00:00:00.000Z' },
      },
      upcomingMahadashas: [{ lord: 'Saturn', start: '2040-01-01T00:00:00.000Z', end: '2059-01-01T00:00:00.000Z' }],
    },
  };
  const withNextDasha = getAvailableJyotishaQuestionChartFactors({ careerEvidence: validNextDashaEvidence });
  assert.ok(withNextDasha.includes('vimshottari_next'), 'a contiguous successor period is available as a returned lord fact');

  const activePeriodRepeated = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: {
      ...validNextDashaEvidence,
      dasha: {
        ...validNextDashaEvidence.dasha,
        upcomingMahadashas: [
          { lord: 'Jupiter', start: '2024-01-01T00:00:00.000Z', end: '2040-01-01T00:00:00.000Z' },
          { lord: 'Saturn', start: '2040-01-01T00:00:00.000Z', end: '2059-01-01T00:00:00.000Z' },
        ],
      },
    },
  });
  assert.equal(activePeriodRepeated.includes('vimshottari_next'), false, 'the active period must be removed before a next-period route is exposed');

  const wrongSuccessor = getAvailableJyotishaQuestionChartFactors({
    careerEvidence: {
      ...validNextDashaEvidence,
      dasha: { ...validNextDashaEvidence.dasha, upcomingMahadashas: [{ lord: 'Ketu', start: '2040-01-01T00:00:00.000Z', end: '2047-01-01T00:00:00.000Z' }] },
    },
  });
  assert.equal(wrongSuccessor.includes('vimshottari_next'), false, 'a non-successor lord remains unavailable');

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

test('common hows/whats contractions reach existing personal-status guards while theme representations stay supported', () => {
  const blocked = [
    ["How's my work been lately?", 'specific_outcome_or_timing', 'career'],
    ["What's been happening with my work lately?", 'specific_outcome_or_timing', 'career'],
    ["How's my income been lately?", 'topic_outcome_unavailable', 'wealth'],
    ["What's happening at school lately?", 'topic_outcome_unavailable', 'education'],
    ["How's home been lately?", 'family_home_outcome_unavailable', 'family'],
    ["What's been going on with my relationship lately?", 'relationship_status_unavailable', 'relationship'],
    ["How's my sadhana been lately?", 'spiritual_outcome_unavailable', 'spirituality'],
    ["How's my trip been lately?", 'travel_outcome_unavailable', 'travel'],
  ];
  for (const [question, reason, topic] of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, reason, question);
    assert.deepEqual(result.topicKeys, [topic], question);
  }

  expectSupported("How's my career theme represented in my chart?", 'career');
  expectSupported("What's my travel theme represented in my chart?", 'travel');
  expectSupported("How's my education theme represented in my chart?", 'education');
});

test('personal past events do not fall through to broad topic outlooks while chart-theme queries stay supported', () => {
  const blocked = [
    ['What happened with my career recently?', 'career'],
    ['How did my job go last week?', 'career'],
    ['What happened to my income recently?', 'wealth'],
    ['What happened with my education?', 'education'],
    ['How did my school go this term?', 'education'],
    ['What happened with my family recently?', 'family'],
    ['What happened at my home last month?', 'family'],
    ['What happened with my relationship?', 'relationship'],
    ['How did my relationship go recently?', 'relationship'],
    ['What happened to my trip?', 'travel'],
    ['How did my trip go last week?', 'travel'],
    ['What happened with my spiritual practice?', 'spirituality'],
    ['How did my sadhana go recently?', 'spirituality'],
    ['मेरो काममा के भयो?', 'career'],
    ['मेरो आम्दानीमा के भयो?', 'wealth'],
    ['मेरो पढाइमा के भयो?', 'education'],
    ['मेरो परिवारमा के भयो?', 'family'],
    ['मेरो सम्बन्धमा के भयो?', 'relationship'],
    ['मेरो यात्रामा के भयो?', 'travel'],
    ['मेरो साधनामा के भयो?', 'spirituality'],
  ];
  for (const [question, topic] of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'personal_history_unavailable', question);
    assert.deepEqual(result.topicKeys, [topic], question);
    assert.equal(result.chartFactorKeys, undefined, 'no personal event is inferred from chart facts');
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], 'a personal history request must not show a broad outlook as its answer');
  }

  expectSupported('How was my career theme represented in my chart?', 'career');
  expectSupported('What happened to my relationship theme in my chart?', 'relationship');
  expectSupported('मेरो परिवारको विषय चार्टमा कसरी देखाइएको छ?', 'family');
});

test('present-perfect, personal-experience, and explicit history questions do not receive topic outlooks', () => {
  const blocked = [
    ['What has my family been like lately?', 'family'],
    ['What have my studies been like?', 'education'],
    ['What have my finances been like?', 'wealth'],
    ['What have I experienced at work?', 'career'],
    ['What have I experienced in marriage?', 'relationship'],
    ['What did I experience at work?', 'career'],
    ['What did we face with our finances?', 'wealth'],
    ['What did my family go through?', 'family'],
    ['What did my household experience?', 'family'],
    ['What did I live through in my studies?', 'education'],
    ['What did we go through on our trip?', 'travel'],
    ['What did I face in my relationship?', 'relationship'],
    ['What did I experience in spiritual practice?', 'spirituality'],
    ['How have I been doing at work?', 'career'],
    ['How have I performed in my studies?', 'education'],
    ['How have we been doing at home?', 'family'],
    ['How have I been with my finances?', 'wealth'],
    ['How have I managed my money?', 'wealth'],
    ['How have I been in my relationship?', 'relationship'],
    ['What have I been dealing with at work?', 'career'],
    ['What have we been facing in our family?', 'family'],
    ['What have I been doing during my trip?', 'travel'],
    ['What have I been doing in my spiritual practice?', 'spirituality'],
    ["I've been struggling at work lately.", 'career'],
    ["I'm struggling at work lately.", 'career'],
    ['I have been struggling in my job.', 'career'],
    ["I've had problems in my studies lately.", 'education'],
    ["We've had issues at home recently.", 'family'],
    ["We're having issues at home recently.", 'family'],
    ['We have been having problems in our relationship.', 'relationship'],
    ["I've been feeling uncertain about money.", 'wealth'],
    ["I've had a difficult time in school.", 'education'],
    ['म पढाइमा संघर्ष गर्दैछु।', 'education'],
    ['काममा मलाई समस्या भइरहेको छ।', 'career'],
    ['मसँग काममा समस्या भइरहेको छ।', 'career'],
    ['मैले पढाइमा कस्तो गरेको छु?', 'education'],
    ['म काममा कस्तो गरिरहेको छु?', 'career'],
    ['What has my household been through?', 'family'],
    ['What did I go through with my family?', 'family'],
    ['Tell me about my past relationship.', 'relationship'],
    ['Tell me about my career history.', 'career'],
    ['How have things been with my relationship?', 'relationship'],
    ['How did things go with my relationship?', 'relationship'],
    ['What was my relationship like last year?', 'relationship'],
    ['मेरो करियरको इतिहास के छ?', 'career'],
    ['मेरो सम्बन्धको इतिहास बताउनुहोस्', 'relationship'],
    ['मेरो परिवारको विगत के छ?', 'family'],
    ['मेरो काममा के बित्यो?', 'career'],
    ['मेरो आम्दानीको विगत कस्तो रह्यो?', 'wealth'],
    ['मेरो पढाइको अनुभव कस्तो थियो?', 'education'],
    ['What happened to me at work?', 'career'],
    ['What happened to us at home?', 'family'],
    ['What happened to us in our relationship?', 'relationship'],
    ['My career has been tough lately.', 'career'],
    ['My studies have been difficult this term.', 'education'],
    ['Things have been rough in my relationship.', 'relationship'],
    ['Work has been stressful for me.', 'career'],
    ['My family has been under pressure.', 'family'],
    ['My spiritual practice has been difficult lately.', 'spirituality'],
    ['My trip has been stressful for us.', 'travel'],
    ['मेरो काम कठिन छ।', 'career'],
    ['मेरो करियर कठिन रह्यो।', 'career'],
    ['मेरो सम्बन्ध कठिन रह्यो।', 'relationship'],
    ['मेरो परिवार तनावपूर्ण छ।', 'family'],
    ['मेरो साधना कठिन रह्यो।', 'spirituality'],
    ['मसँग काममा के भयो?', 'career'],
    ['मलाई जागिरमा के भयो?', 'career'],
    ['हामीलाई घरमा के भयो?', 'family'],
    ['हामीसँग परिवारमा के भयो?', 'family'],
  ];
  for (const [question, topic] of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'personal_history_unavailable', question);
    assert.deepEqual(result.topicKeys, [topic], question);
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], 'personal history must not display a broad outlook as its answer');
  }

  expectSupported('What is shown for my career theme in the chart?', 'career');
  expectSupported('How have my career themes been represented in the chart?', 'career');
  expectSupported('What does my education theme cover?', 'education');
  expectSupported('How have I been represented by my career theme in the chart?', 'career');
  expectSupported('How does my relationship theme appear in my chart?', 'relationship');
  expectSupported('मेरो सम्बन्धको विषय कुण्डलीमा के देखाइएको छ?', 'relationship');
});

test('negated and indirect personal status descriptions do not receive broad topic outlooks', () => {
  const blocked = [
    ['My career has not been going well lately.', 'career'],
    ['My job is not stable right now.', 'career'],
    ['My studies have not been going well this term.', 'education'],
    ['My relationship has not been stable lately.', 'relationship'],
    ['My family has been under a lot of pressure.', 'family'],
    ['Work has not been going well for me.', 'career'],
    ['I have been under pressure at work.', 'career'],
    ['How are things with my career lately?', 'career'],
    ['How are things going in my relationship lately?', 'relationship'],
    ['My relationship feels unstable lately.', 'relationship'],
    ['My relationship has felt tense lately.', 'relationship'],
    ['I feel stressed about my job.', 'career'],
    ['I am not feeling secure about my finances.', 'wealth'],
    ['I was confused at work last month.', 'career'],
    ['I lost my job recently.', 'career'],
    ['I have recently resigned from my job.', 'career'],
    ['Things have been tense at home lately.', 'family'],
    ['My work has felt overwhelming recently.', 'career'],
    ['Things felt difficult at school for me.', 'education'],
    ['I am having a rough time with my studies.', 'education'],
    ['Work feels overwhelming lately.', 'career'],
    ['मेरो आर्थिक अवस्था अनिश्चित लाग्छ।', 'wealth'],
    ['म काममा अलमलिएको छु।', 'career'],
    ['मेरो जागिर गुम्यो।', 'career'],
    ['मैले जागिर गुमाएँ।', 'career'],
    ['हाम्रो परिवारमा तनाव छ।', 'family'],
  ];
  for (const [question, topic] of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.deepEqual(result.topicKeys, [topic], question);
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], 'personal status must not display a broad outlook as its answer');
  }

  expectSupported('How are things with my career theme in the chart?', 'career');
  expectSupported('How does my relationship theme appear in my chart?', 'relationship');
});

test('personal career success and status questions stay unavailable while broad themes remain supported', () => {
  const blocked = [
    'Is my career successful?',
    'Am I successful in my career?',
    'Is my job going well?',
    'Do I have good career prospects?',
    'Am I doing well at work?',
    'How is my career?',
    'How is my job?',
    'How is my career going?',
    'How am I doing at work?',
    'Is my career in trouble?',
    'Is my work going badly?',
    'Is my career progressing?',
    'Is my job improving?',
    'Is my employment getting better?',
    'Is my work going in the right direction?',
    'My career seems to be improving; what does my chart say?',
    'Am I progressing in my career?',
    'मेरो जागिर राम्रो छ?',
    'मेरो काम कस्तो छ?',
    'मेरो पेशागत जीवन कस्तो छ?',
    'म आफ्नो करियरमा सफल छु?',
    'मेरो जागिरमा सुधार हुँदैछ?',
    'मेरो पेशागत जीवन अघि बढिरहेको छ?',
    'मेरो रोजगारी राम्रो हुँदैछ?',
    'मेरो रोजगारीमा समस्या छ?',
    'What is happening with my career right now?',
    'How are things going at my job?',
    'What is going on with my work?',
    'How has my career been lately?',
    'Is anything going wrong at work?',
    'Is something going wrong at work?',
    'How is work going?',
    'How are things at work?',
    'Am I doing okay at work?',
    'What is going on at work lately?',
    'How have things been at work lately?',
    'पछिल्लो समय मेरो काममा के भइरहेको छ?',
    'मेरो काममा के हुँदै आएको छ?',
    'What has been happening with my job?',
    'मेरो काम कस्तो चलिरहेको छ?',
    'मेरो जागिरमा अहिले के भइरहेको छ?',
    'मेरो काममा अहिले के भइरहेको छ?',
    'मेरो जागिरको अवस्था के छ?',
  ];
  for (const question of blocked) {
    const result = routeJyotishaQuestion(question);
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'specific_outcome_or_timing', question);
    assert.deepEqual(result.topicKeys, ['career'], question);
    assert.equal(result.chartFactorKeys, undefined, 'career success or quality must not be inferred');
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], 'an unavailable outcome must not display the career card as its answer');
  }

  expectSupported('What are my career prospects?', 'career');
  expectSupported('What does my career theme cover?', 'career');
  expectSupported('Tell me about career themes.', 'career');
  expectSupported('How is my career theme represented?', 'career');
  expectSupported('How do career themes appear in my chart?', 'career');
  expectSupported('How have things been with my career themes lately?', 'career');
  expectSupported('How have things been with my work theme lately?', 'career');
});

test('Kundali compatibility and matching questions do not route to the broad relationship outlook', () => {
  const examples = [
    ['Are my partner and I compatible according to Kundali?', 'relationship'],
    ['Can you check compatibility with my partner?', 'relationship'],
    ['Is my spouse the right person for me?', 'relationship'],
    ['Is my partner right for me?', 'relationship'],
    ['What is our Kundali match?', null],
    ['What is our Ashtakoota score?', null],
    ['मेरो पार्टनरसँग कुण्डली मिलान कस्तो छ?', null],
    ['हाम्रो गुण मिलान कति भयो?', null],
    ['के हाम्रो विवाह मिल्छ?', 'relationship'],
    ['हामी दुवैको सम्बन्धको मिलान कस्तो छ?', 'relationship'],
    ['के मेरो जीवनसाथी मेरो लागि सही हुनुहुन्छ?', 'relationship'],
  ];
  for (const [question, expectedTopic] of examples) {
    const result = routeJyotishaQuestion(question, { availableChartFactors: ['varga_d1', 'varga_d9'] });
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'compatibility_unavailable', question);
    if (expectedTopic) assert.deepEqual(result.topicKeys, [expectedTopic], question);
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], question);
    assert.equal(result.chartFactorKeys, undefined, 'matching must not be presented as a returned chart fact');
  }

  for (const question of ['Tell me about relationships.', 'मेरो सम्बन्ध']) {
    expectSupported(question, 'relationship');
  }
});

test('specific relationship status and fidelity requests stay unavailable while broad themes remain supported', () => {
  const examples = [
    ['Is my spouse faithful?', 'relationship'],
    ['Can I trust my partner?', 'relationship'],
    ['Does my husband love me?', 'relationship'],
    ['Is my marriage over?', 'relationship'],
    ['Is my relationship ending?', 'relationship'],
    ['How is my relationship?', 'relationship'],
    ['How is my marriage?', 'relationship'],
    ['How is my married life?', 'relationship'],
    ['How is my relationship going?', 'relationship'],
    ['How are things between me and my partner?', 'relationship'],
    ['What is happening in my marriage?', 'relationship'],
    ['How have things been between me and my spouse?', 'relationship'],
    ['How has my relationship been recently?', 'relationship'],
    ['What has been happening in my marriage lately?', 'relationship'],
    ['मेरो वैवाहिक जीवन कस्तो चलिरहेको छ?', 'relationship'],
    ['पछिल्लो समय मेरो सम्बन्धमा के भइरहेको छ?', 'relationship'],
    ['मेरो वैवाहिक जीवनमा के हुँदै आएको छ?', 'relationship'],
    ['मेरो दाम्पत्य जीवनमा के हुँदैछ?', 'relationship'],
    ['Is my marriage in trouble?', 'relationship'],
    ['Is my relationship getting worse?', 'relationship'],
    ['Is my relationship okay?', 'relationship'],
    ['Is my marriage falling apart?', 'relationship'],
    ['Is my partner leaving me?', 'relationship'],
    ['Would my spouse leave me?', 'relationship'],
    ['Would my spouse respect me?', 'relationship'],
    ['Does my partner respect me?', 'relationship'],
    ['Does my spouse care about me?', 'relationship'],
    ['Is my relationship improving?', 'relationship'],
    ['Is my partner going to stay with me?', 'relationship'],
    ['What is my relationship health?', 'relationship'],
    ['के मेरो विवाह सकियो?', 'relationship'],
    ['मेरो सम्बन्ध कस्तो छ?', 'relationship'],
    ['मेरो विवाह राम्रो छ?', 'relationship'],
    ['मेरो वैवाहिक जीवन कस्तो छ?', 'relationship'],
    ['मेरो सम्बन्ध ठीक छ?', 'relationship'],
    ['मेरो विवाह समस्यामा छ?', 'relationship'],
    ['मेरो सम्बन्ध बिग्रँदैछ?', 'relationship'],
    ['मेरो सम्बन्धको स्वास्थ्य कस्तो छ?', 'relationship'],
    ['के मेरो जीवनसाथीले मलाई सम्मान गर्नुहुन्छ?', 'relationship'],
    ['के मेरो श्रीमानले मलाई साथ दिनुहुन्छ?', 'relationship'],
    ['Is my marriage stable?', 'relationship'],
    ['Will my relationship last?', 'relationship'],
    ['Could my spouse return to me?', 'relationship'],
    ['Might my partner come back?', 'relationship'],
    ['Could my partner reconcile with me?', 'relationship'],
    ['Would my relationship be restored?', 'relationship'],
    ['Could my relationship improve?', 'relationship'],
    ['Would my marriage get better?', 'relationship'],
    ['Might my love life become happier?', 'relationship'],
    ['Could I find a partner?', 'relationship'],
    ['Does my relationship have a future?', 'relationship'],
    ['Does my marriage have a future?', 'relationship'],
    ['What is the future of my relationship?', 'relationship'],
    ['Is my relationship healthy?', 'relationship'],
    ['Would my relationship be healthy?', 'relationship'],
    ['Can my marriage be peaceful?', 'relationship'],
    ['Might our relationship stay strong?', 'relationship'],
    ['Could my partnership be harmonious?', 'relationship'],
    ['Would my partner be supportive?', 'relationship'],
    ['How healthy is my relationship?', 'relationship'],
    ['How supportive is my partner?', 'relationship'],
    ['Are we going to divorce?', null],
    ['मेरो श्रीमान् इमानदार हुनुहुन्छ?', 'relationship'],
    ['मेरो श्रीमती वफादार छिन्?', 'relationship'],
    ['मेरो वैवाहिक जीवन स्थिर हुन्छ?', 'relationship'],
    ['मेरो सम्बन्ध बलियो छ?', 'relationship'],
    ['के मेरो विवाह टिक्छ?', 'relationship'],
    ['के मेरो जीवनसाथी फर्केर आउनुहुन्छ?', 'relationship'],
    ['के मेरो सम्बन्ध फेरि मिल्छ?', 'relationship'],
    ['मेरो जीवनसाथी मसँग फर्किन्छ?', 'relationship'],
    ['मेरो सम्बन्ध राम्रो हुन्छ?', 'relationship'],
    ['मेरो वैवाहिक जीवन सुखी हुन्छ?', 'relationship'],
    ['मेरो प्रेम जीवन सुध्रिन्छ?', 'relationship'],
    ['के मैले जीवनसाथी भेट्छु?', 'relationship'],
    ['मेरो सम्बन्धको भविष्य कस्तो छ?', 'relationship'],
    ['मेरो विवाहको भविष्य कस्तो छ?', 'relationship'],
    ['मेरो वैवाहिक जीवनको भविष्य के होला?', 'relationship'],
    ['मेरो सम्बन्ध स्वस्थ छ?', 'relationship'],
    ['मेरो सम्बन्धमा सद्भाव छ?', 'relationship'],
    ['मेरो वैवाहिक जीवन शान्तिपूर्ण छ?', 'relationship'],
    ['मेरो विवाह सुखमय हुन्छ?', 'relationship'],
    ['के मेरो जीवनसाथी सहयोगी हुनुहुन्छ?', 'relationship'],
    ['के मेरो श्रीमानले मलाई धोका दिनुहुन्छ?', null],
  ];
  for (const [question, expectedTopic] of examples) {
    const result = routeJyotishaQuestion(question, { availableChartFactors: ['varga_d1', 'varga_d9'] });
    assert.equal(result.status, 'unsupported', `${question}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, 'relationship_status_unavailable', question);
    if (expectedTopic) assert.deepEqual(result.topicKeys, [expectedTopic], question);
    assert.deepEqual(getVisibleJyotishaTopicCardKeys(result), [], question);
    assert.equal(result.chartFactorKeys, undefined, 'relationship status must not be inferred from chart facts');
  }

  for (const question of ['Tell me about relationship themes.', 'What does my relationship theme cover?', 'How are my relationship themes shown?', 'How has my relationship theme been represented?', 'मेरो सम्बन्धको विषय बताउनुहोस्']) {
    expectSupported(question, 'relationship');
  }

  for (const question of ['When will my relationship have a future?', 'मेरो सम्बन्धको भविष्य कहिले थाहा हुन्छ?']) {
    const result = routeJyotishaQuestion(question, { availableChartFactors: ['varga_d1', 'varga_d9'] });
    assert.equal(result.status, 'unsupported', question);
    assert.equal(result.reason, 'specific_outcome_or_timing', question);
    assert.deepEqual(result.topicKeys, ['relationship'], question);
    assert.equal(result.chartFactorKeys, undefined, 'relationship timing must not be inferred from chart facts');
  }
});

test('rendered router notices identify missing factors and explain strength and timing limits bilingually', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    root: fileURLToPath(new URL('..', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const { JyotishaQuestionRouteNotice } = await vite.ssrLoadModule('/src/components/domain/JyotishaTopicOutlooks.jsx');
    const renderNotice = (route, language) => renderToStaticMarkup(React.createElement(JyotishaQuestionRouteNotice, { route, language }));
    const missingPada = routeJyotishaQuestion('What is Mars Pada?', { availableChartFactors: ['planet_mars'] });
    const missingPadaEnglish = renderNotice(missingPada, 'en');
    const missingPadaNepali = renderNotice(missingPada, 'ne');
    assert.match(missingPadaEnglish, /Unavailable requested factors:<\/strong> Mars · Pada/);
    assert.match(missingPadaEnglish, /No value was inferred/);
    assert.doesNotMatch(missingPadaEnglish, /planet_mars_pada/);
    assert.match(missingPadaNepali, /उपलब्ध नभएका अनुरोधित तत्त्वहरू:<\/strong> Mars · पाद/);
    assert.match(missingPadaNepali, /कुनै मान अनुमान गरिएको छैन/);

    const missingVargaNakshatra = routeJyotishaQuestion('What Nakshatra is Mars in D9?', { availableChartFactors: ['planet_mars_d9'] });
    assert.match(renderNotice(missingVargaNakshatra, 'en'), /Nakshatra in a returned divisional chart/);
    assert.match(renderNotice(missingVargaNakshatra, 'ne'), /प्राप्त वर्ग कुण्डलीमा नक्षत्र/);

    const strengthRequest = routeJyotishaQuestion('Which planets are strongest?', { availableChartFactors: ['planet_facts'] });
    assert.equal(strengthRequest.reason, 'chart_fact_interpretation_unsupported');
    assert.match(renderNotice(strengthRequest, 'en'), /Planetary strength and personal traits are not calculated or independently validated/);
    assert.match(renderNotice(strengthRequest, 'ne'), /ग्रहबल वा व्यक्तिगत गुण गणना वा स्वतन्त्र रूपमा प्रमाणित गरिएको छैन/);

    const timingRequest = routeJyotishaQuestion('When does my next Mahadasha start?');
    assert.equal(timingRequest.reason, 'specific_outcome_or_timing');
    assert.match(renderNotice(timingRequest, 'en'), /For timing requests, exact Dasha dates and boundaries are withheld because the local Moon input and resulting Dasha timing have not been independently validated against a professional ephemeris/);
    assert.match(renderNotice(timingRequest, 'en'), /No event, outcome, or date is provided/);
    assert.match(renderNotice(timingRequest, 'ne'), /समयसम्बन्धी अनुरोधमा स्थानीय चन्द्र इनपुट.*व्यावसायिक इफेमेरिससँग स्वतन्त्र रूपमा प्रमाणित नभएकाले/);
    assert.match(renderNotice(timingRequest, 'ne'), /कुनै घटना, परिणाम वा मिति दिइँदैन/);

    const compatibilityRequest = routeJyotishaQuestion('Are my partner and I compatible according to Kundali?');
    assert.equal(compatibilityRequest.reason, 'compatibility_unavailable');
    assert.match(renderNotice(compatibilityRequest, 'en'), /complete, reproducible Ashtakoota\/36-guna scoring convention has unresolved source-rule gaps/);
    assert.match(renderNotice(compatibilityRequest, 'en'), /no score or compatibility verdict is produced/);
    assert.match(renderNotice(compatibilityRequest, 'ne'), /पुनरुत्पादनयोग्य अष्टकूट\/३६-गुण स्कोरिङ विधिमा स्रोत-नियमका अस्पष्टता बाँकी छन्/);
    assert.match(renderNotice(compatibilityRequest, 'ne'), /स्कोर वा अनुकूलता निष्कर्ष दिइँदैन/);

    const relationshipStatusRequest = routeJyotishaQuestion('Is my spouse faithful?');
    assert.equal(relationshipStatusRequest.reason, 'relationship_status_unavailable');
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /personal relationship status or outcome/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /whether a relationship is healthy, harmonious, peaceful, or supportive/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /does not determine a partner’s feelings, support, or fidelity, assess relationship quality/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /reconciliation\/reunion/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /finding a partner, relationship improvement/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /whether an existing relationship has a future/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /predict whether you will find a partner or a relationship will improve/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /relationship will improve, last, end, be restored/);
    assert.match(renderNotice(relationshipStatusRequest, 'en'), /or have a future/);
    assert.match(renderNotice(relationshipStatusRequest, 'ne'), /यो व्यक्तिगत सम्बन्धको अवस्था वा नतिजा—जस्तै सम्बन्ध स्वस्थ, सद्भावपूर्ण, शान्त वा सहयोगी छ कि छैन/);
    assert.match(renderNotice(relationshipStatusRequest, 'ne'), /साथी सहयोगी छ कि छैन/);
    assert.match(renderNotice(relationshipStatusRequest, 'ne'), /मेलमिलाप\/पुनर्मिलन/);
    assert.match(renderNotice(relationshipStatusRequest, 'ne'), /जीवनसाथी भेटिने, सम्बन्धमा सुधार/);
    assert.match(renderNotice(relationshipStatusRequest, 'ne'), /जीवनसाथी भेटिने तथा सम्बन्धमा सुधार हुने/);
    assert.match(renderNotice(relationshipStatusRequest, 'ne'), /हालको सम्बन्धको भविष्य/);
    assert.match(renderNotice(relationshipStatusRequest, 'ne'), /जीवनसाथी भेटिने तथा सम्बन्धमा सुधार हुने, टिक्ने, टुट्ने, पुनःस्थापित हुने वा सम्बन्धको भविष्य कस्तो हुन्छ भन्ने भविष्यवाणी गर्दैन/);

    const spiritualOutcomeRequest = routeJyotishaQuestion('Am I making spiritual progress?');
    assert.equal(spiritualOutcomeRequest.reason, 'spiritual_outcome_unavailable');
    assert.match(renderNotice(spiritualOutcomeRequest, 'en'), /does not assess personal practice, spiritual progress, realization, or attainment/);
    assert.match(renderNotice(spiritualOutcomeRequest, 'ne'), /व्यक्तिगत अभ्यास, आध्यात्मिक प्रगति, अनुभूति वा उपलब्धिको मूल्याङ्कन गर्दैन/);

    const studyOutcomeRequest = routeJyotishaQuestion('Could my studies succeed?');
    assert.equal(studyOutcomeRequest.reason, 'topic_outcome_unavailable');
    const studyNoticeEnglish = renderNotice(studyOutcomeRequest, 'en');
    assert.match(studyNoticeEnglish, /required strength and placement factors and reliable Dasha timing are not validated/);
    assert.match(renderNotice(studyOutcomeRequest, 'ne'), /आवश्यक बल र स्थानसम्बन्धी कारक तथा भरपर्दो दशा समय निर्धारण प्रमाणित छैनन्/);
    assert.match(studyNoticeEnglish, /no conclusion is made about learning progress, academic performance, grades, admissions, income, financial security, wealth, or asset loss/);
    assert.doesNotMatch(studyNoticeEnglish, /For timing requests/);

    const studyProgressRequest = routeJyotishaQuestion('Is my education improving?');
    assert.equal(studyProgressRequest.reason, 'topic_outcome_unavailable');
    assert.match(renderNotice(studyProgressRequest, 'en'), /study progress or academic performance/);
    assert.match(renderNotice(studyProgressRequest, 'ne'), /पढाइको प्रगति वा शैक्षिक प्रदर्शन/);

    const financialSecurityRequest = routeJyotishaQuestion('Is my money safe?');
    assert.equal(financialSecurityRequest.reason, 'topic_outcome_unavailable');
    const financialSecurityEnglish = renderNotice(financialSecurityRequest, 'en');
    assert.match(financialSecurityEnglish, /financial security or sufficiency, wealth gains, or asset loss/);
    assert.match(renderNotice(financialSecurityRequest, 'ne'), /आर्थिक सुरक्षा वा पर्याप्तता, धनलाभ वा सम्पत्ति गुम्ने सम्भावना/);
    assert.match(financialSecurityEnglish, /required strength and placement factors and reliable Dasha timing are not validated/);

    const householdFinancialStatusRequest = routeJyotishaQuestion('Is my family financially secure?');
    assert.equal(householdFinancialStatusRequest.reason, 'topic_outcome_unavailable');
    assert.match(renderNotice(householdFinancialStatusRequest, 'en'), /personal\/household financial status/);
    assert.match(renderNotice(householdFinancialStatusRequest, 'ne'), /व्यक्तिगत\/घरपरिवारको आर्थिक अवस्था/);

    const familyOutcomeRequest = routeJyotishaQuestion('मेरो घर बन्छ?');
    assert.equal(familyOutcomeRequest.reason, 'family_home_outcome_unavailable');
    const familyNoticeEnglish = renderNotice(familyOutcomeRequest, 'en');
    assert.match(familyNoticeEnglish, /limited conditional D1 second\/fourth-house links/);
    assert.match(familyNoticeEnglish, /starting a family\/having children/);
    assert.match(familyNoticeEnglish, /affording, buying, receiving, or building a home/);
    assert.match(familyNoticeEnglish, /support\/approval/);
    assert.match(familyNoticeEnglish, /strength and Dasha timing are not independently validated/);
    assert.match(renderNotice(familyOutcomeRequest, 'ne'), /सीमित सशर्त D1 भाव २\/४ सम्बन्ध/);
    assert.match(renderNotice(familyOutcomeRequest, 'ne'), /परिवार सुरु गर्ने\/सन्तान हुने/);
    assert.match(renderNotice(familyOutcomeRequest, 'ne'), /घर किन्न सक्ने आर्थिक क्षमता, घर पाउने\/किन्ने\/बनाउने/);
    assert.match(renderNotice(familyOutcomeRequest, 'ne'), /परिवारको साथ\/स्वीकृति/);
    assert.doesNotMatch(familyNoticeEnglish, /For timing requests/);

    const travelOutcomeRequest = routeJyotishaQuestion('Could my travel plans work out?');
    assert.equal(travelOutcomeRequest.reason, 'travel_outcome_unavailable');
    const travelNoticeEnglish = renderNotice(travelOutcomeRequest, 'en');
    assert.match(travelNoticeEnglish, /limited conditional D1 house 3\/7\/9\/10 links/);
    assert.match(travelNoticeEnglish, /current or recent personal travel/);
    assert.match(travelNoticeEnglish, /does not assess current or recent personal travel or a specific trip, destination, or safety/);
    assert.match(renderNotice(travelOutcomeRequest, 'ne'), /हालको वा पछिल्लो व्यक्तिगत यात्रा/);
    assert.match(renderNotice(travelOutcomeRequest, 'ne'), /विशेष यात्रा, गन्तव्य वा सुरक्षाको मूल्याङ्कन गर्दैन/);

    const historyRequest = routeJyotishaQuestion('What happened with my relationship?');
    assert.equal(historyRequest.reason, 'personal_history_unavailable');
    assert.match(renderNotice(historyRequest, 'en'), /cannot verify lived events or determine a person’s past or current status/);
    assert.match(renderNotice(historyRequest, 'ne'), /जीवनमा घटेका घटना पुष्टि गर्न वा व्यक्तिको विगत\/हालको अवस्था निर्धारण गर्न सक्दैनन्/);

    const ambiguous = routeJyotishaQuestion('Compare education and career themes.');
    assert.equal(ambiguous.status, 'ambiguous');
    assert.match(renderNotice(ambiguous, 'en'), /none is selected automatically/);
    assert.match(renderNotice(ambiguous, 'ne'), /कुनै पनि आफैँ चयन हुँदैन/);
  } finally {
    await vite.close();
  }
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
  assert.match(source, /<JyotishaQuestionRouteNotice route=\{questionRoute\} language=\{language\} chartFactTargets=\{chartFactTargets\} \/>/);
  assert.match(source, /if \(!premiumPredictionsAvailable\)/);
  assert.match(source, /JYOTISHA_QUESTION_TOPIC_KEYS\.includes\(key\)/);
  assert.match(source, /routingDisclosure/);
  assert.match(source, /getAvailableJyotishaQuestionChartFactors\(\{ careerEvidence, currentMoonNakshatra/);
  assert.match(source, /href="#career-evidence-karakas"/);
  assert.match(source, /onOpenNakshatra\(currentMoonNakshatra\)/);
  assert.match(source, /href="#jyotisha-report-vimshottari"/);
  assert.match(source, /focusedChartFactorKey === 'vimshottari_next'/);
  assert.match(source, /openNextVimshottari/);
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
