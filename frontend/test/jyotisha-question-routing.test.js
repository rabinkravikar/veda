import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  JYOTISHA_QUESTION_TOPIC_KEYS,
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
    ['education', 'What about my education?', 'मेरो पढाइ'],
    ['wealth', 'How does my wealth outlook read?', 'मेरो धन'],
    ['family', 'Tell me about family and home.', 'मेरो परिवार'],
    ['travel', 'What about travel abroad?', 'मेरो यात्रा'],
    ['spirituality', 'What does dharma indicate as a theme?', 'मेरो धर्म'],
    ['relationship', 'Tell me about relationships.', 'मेरो सम्बन्ध'],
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
  assert.match(source, /routeJyotishaQuestion\(question\)/);
  assert.match(source, /<form onSubmit=\{handleRouteQuestion\}/);
  assert.match(source, /outlooks\?\.\[key\]/);
  assert.match(source, /role="status" aria-live="polite"/);
  assert.match(source, /if \(!premiumPredictionsAvailable\)/);
  assert.match(source, /JYOTISHA_QUESTION_TOPIC_KEYS\.includes\(key\)/);
  assert.match(source, /routingDisclosure/);
});
