import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { hi } from '../src/i18n/locales/hi.js';
import { sa } from '../src/i18n/locales/sa.js';

const locales = { en, ne, hi, sa };
const articleDetail = readFileSync(new URL('../src/pages/ArticleDetailPage.jsx', import.meta.url), 'utf8');
const getPath = (dictionary, path) => path.split('.').reduce((value, key) => value?.[key], dictionary);

const requiredDetailKeys = [
  'loading', 'unavailableTitle', 'unavailableText', 'readingTimeUnit', 'access', 'free', 'paid',
  'sangha', 'restricted', 'individualPurchase', 'adminReviewed', 'initiationRestricted',
  'traditionDependent', 'scholarlyEntry', 'structuredDetails', 'restrictedNoticeTitle',
  'restrictedNoticeBody', 'traditionNotice', 'terminology', 'references', 'imageAlt',
  'mediaUnavailable', 'restrictedBody', 'qualifiedGuru', 'authorBy', 'authorFallback',
  'reviewedForPublication', 'progressLoadError', 'progressSaveError', 'learningPath', 'course',
  'guidedSession', 'lesson', 'lessonsTitle', 'lessonsCompleted', 'loadingProgress',
  'savedToAccount', 'savedInBrowser', 'noLessons', 'durationUnit', 'completed',
  'completionMediaNotice', 'historicalBackground', 'philosophicalFoundations', 'introduction',
  'detailedExplanation', 'instructions', 'upasana', 'sampradaya', 'guruShishya', 'benefits',
  'limitations', 'precautions', 'scripturalSources', 'deitySystems', 'mantraTopics',
  'yantraTopics', 'ritualTopics', 'embeddedMedia',
].map((key) => `articlesPage.detail.${key}`);

test('article detail, knowledge metadata, and course-progress copy is translated in all supported languages', () => {
  for (const [language, dictionary] of Object.entries(locales)) {
    for (const path of requiredDetailKeys) {
      const value = getPath(dictionary, path);
      assert.equal(typeof value, 'string', `${language}.${path} must be a string`);
      assert.ok(value.trim(), `${language}.${path} must not be empty`);
    }
  }
  for (const language of ['ne', 'hi', 'sa']) {
    assert.notEqual(locales[language].articlesPage.detail.loading, en.articlesPage.detail.loading);
    assert.notEqual(locales[language].articlesPage.detail.historicalBackground, en.articlesPage.detail.historicalBackground);
  }
});

test('ArticleDetailPage uses locale labels and retains initiation-restricted filtering', () => {
  for (const key of ['loading', 'unavailableTitle', 'readingTimeUnit', 'access', 'reviewedForPublication', 'references', 'noLessons']) {
    assert.ok(articleDetail.includes(`articlesPage.detail.${key}`), `detail ${key} is sourced from a locale`);
  }
  assert.match(articleDetail, /visibleFields\.map/);
  assert.match(articleDetail, /visibleLists\.map/);
  assert.match(articleDetail, /const terms = restricted \? \[\] : details\.sanskritTerms/);
  assert.match(articleDetail, /article\.bodyFormat === 'markdown'/);
  assert.match(articleDetail, /<SafeMarkdownBody value=\{l\(article\.body\)\}/);
  assert.match(articleDetail, /whitespace-pre-wrap text-base leading-8 text-earth-900/);
});
