import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bhajan, Mantra, PujaProcedure, Scripture, Shloka } from '../src/models/index.js';
import { hasContentTaxonomyReferences } from '../src/services/content-taxonomy-references.service.js';

const modelNames = ['Article', 'Bhajan', 'Mantra', 'PujaProcedure', 'Scripture', 'Shloka'];
const collectionNames = ['articles', 'bhajans', 'mantras', 'pujas', 'scriptures', 'shlokas'];

test('Mongo taxonomy reference guard checks Articles and every sacred collection by topic ID', async () => {
  for (const target of modelNames) {
    const calls = [];
    const models = modelNames.map((name) => ({
      exists: async (filter) => {
        calls.push([name, filter]);
        return name === target ? { _id: 'linked-record' } : null;
      },
    }));
    assert.equal(await hasContentTaxonomyReferences({ topicId: 'topic-123', useMongo: true, models }), true, `${target} reference blocks deletion`);
    assert.deepEqual(calls.map(([name]) => name), modelNames);
    assert.ok(calls.every(([, filter]) => filter.taxonomyTopicId === 'topic-123'));
  }
});

test('local taxonomy reference guard checks Articles and every sacred snapshot collection', async () => {
  for (const target of collectionNames) {
    const collections = collectionNames.map((name) => name === target ? [{ taxonomyTopicId: 'topic-local' }] : []);
    assert.equal(await hasContentTaxonomyReferences({ topicId: 'topic-local', useMongo: false, localCollections: collections }), true, `${target} reference blocks deletion`);
  }
  assert.equal(await hasContentTaxonomyReferences({ topicId: 'topic-local', useMongo: false, localCollections: collectionNames.map(() => []) }), false);
});

test('all sacred Mongo models persist taxonomy metadata at record level', () => {
  for (const [name, Model] of Object.entries({ Bhajan, Mantra, PujaProcedure, Scripture, Shloka })) {
    assert.ok(Model.schema.path('taxonomyTopicId'), `${name} defines a top-level taxonomyTopicId`);
    assert.ok(Model.schema.path('contentPath'), `${name} defines a top-level derived contentPath`);
  }
  assert.equal(Scripture.schema.path('chapters').schema.path('taxonomyTopicId'), undefined, 'Scripture taxonomy is not attached to individual chapter summaries');
});
