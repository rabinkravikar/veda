import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedInitialData } from '../src/utils/seedRunner.js';
import { SEED_ARTICLES } from '../src/utils/seedData.js';

const memoryModel = (keyField, initialRecords = []) => {
  const records = new Map(initialRecords.map((record) => [record[keyField], structuredClone(record)]));
  const calls = [];
  return {
    records,
    calls,
    async findOneAndUpdate(filter, update, options) {
      const key = filter[keyField];
      calls.push({ filter, update, options });
      assert.deepEqual(Object.keys(update), ['$setOnInsert']);
      assert.equal(options.upsert, true);
      if (records.has(key)) return structuredClone(records.get(key));
      const inserted = structuredClone(update.$setOnInsert);
      records.set(key, inserted);
      return structuredClone(inserted);
    },
  };
};

const snapshot = (model) => [...model.records.entries()].map(([key, value]) => [key, structuredClone(value)]);

test('seed runs insert missing article records but preserve existing owner-edited and user-created records on reruns', async () => {
  assert.ok(SEED_ARTICLES.length > 0, 'the fixture has at least one real seed article');
  const existingSeed = { ...SEED_ARTICLES[0], summary: { en: 'owner-edited summary' }, privateNote: 'preserve me' };
  const userCreated = { slug: 'owner-authored-entry', title: { en: 'Owner-authored content' }, privateNote: 'keep untouched' };
  const articles = memoryModel('slug', [existingSeed, userCreated]);
  const calendar = memoryModel('gregorianDate');
  const pandits = memoryModel('displayName');
  const models = { CalendarEventModel: calendar, PanditProfileModel: pandits, ArticleModel: articles };

  await seedInitialData(models);
  assert.deepEqual(articles.records.get(existingSeed.slug), existingSeed);
  assert.deepEqual(articles.records.get(userCreated.slug), userCreated);
  assert.equal(articles.records.size, SEED_ARTICLES.length + 1);
  assert.equal(calendar.records.size, 0);
  assert.equal(pandits.records.size, 0);
  assert.ok(articles.calls.every(({ update, options }) => Object.keys(update).length === 1 && '$setOnInsert' in update && options.upsert));

  const firstRun = [snapshot(calendar), snapshot(pandits), snapshot(articles)];
  await seedInitialData(models);
  assert.deepEqual([snapshot(calendar), snapshot(pandits), snapshot(articles)], firstRun);
  assert.equal(articles.calls.length, SEED_ARTICLES.length * 2);
  assert.ok(SEED_ARTICLES.slice(1).every(({ slug }) => { const record = articles.records.get(slug); return !Object.hasOwn(record, '_id') && !Object.hasOwn(record, 'user'); }));
});
