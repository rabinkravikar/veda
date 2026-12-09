import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildAdminSacredMongoFilter,
  buildAdminSacredMongoPipeline,
  parseAdminSacredListQuery,
  readLocalAdminSacredPage,
  readMongoAdminSacredPage,
} from '../src/services/admin-sacred-list.service.js';

test('sacred list query validates filters and caps page size', () => {
  assert.deepEqual(parseAdminSacredListQuery({ search: '  प्रार्थना  ', status: 'draft', page: '2', pageSize: '1000', sortBy: 'title_asc' }), {
    search: 'प्रार्थना', status: 'draft', page: 2, pageSize: 100, sortBy: 'title_asc',
  });
  assert.throws(() => parseAdminSacredListQuery({ page: '0' }), { statusCode: 400 });
  assert.throws(() => parseAdminSacredListQuery({ status: 'deleted' }), { statusCode: 400 });
  assert.throws(() => parseAdminSacredListQuery({ search: 'x'.repeat(81) }), { statusCode: 400 });
});

test('local sacred list filters localized text and preserves unstamped legacy drafts before page boundaries', () => {
  const records = [
    { _id: 'a', slug: 'legacy-hymn', title: { en: 'Hymn', ne: 'महाप्रार्थना' }, updatedAt: '2026-01-01T00:00:00Z' },
    { _id: 'b', slug: 'new-draft', title: { en: 'Prayer' }, status: 'draft', updatedAt: '2026-01-02T00:00:00Z' },
    { _id: 'c', slug: 'published-hymn', title: { en: 'महाप्रार्थना' }, status: 'published' },
    { _id: 'd', slug: 'archived-hymn', title: { en: 'महाप्रार्थना' }, status: 'archived' },
  ];
  const query = parseAdminSacredListQuery({ search: 'महाप्रार्थना', status: 'draft', sortBy: 'title_asc', page: '5', pageSize: '1' });
  const result = readLocalAdminSacredPage({ records, query });
  assert.deepEqual(result.items.map((record) => record._id), ['a']);
  assert.deepEqual(result.pagination, { page: 1, pageSize: 1, totalItems: 1, totalPages: 1 }, 'requested pages are clamped after filtering');

  const many = Array.from({ length: 12 }, (_, index) => ({
    _id: `record-${index}`,
    slug: `daily-${String(index).padStart(2, '0')}`,
    title: { en: `Daily ${String(index).padStart(2, '0')}` },
    status: 'draft',
  }));
  const secondPage = readLocalAdminSacredPage({ records: many, query: parseAdminSacredListQuery({ page: '2', pageSize: '10', sortBy: 'title_asc' }) });
  assert.equal(secondPage.items.length, 2);
  assert.equal(secondPage.pagination.totalItems, 12);
  assert.equal(secondPage.pagination.totalPages, 2);
});

test('Mongo sacred filter and aggregation apply status/search before bounded pagination', async () => {
  const query = parseAdminSacredListQuery({ search: 'Devi.*', status: 'draft', sortBy: 'title_asc', page: '9', pageSize: '1' });
  const filter = buildAdminSacredMongoFilter(query);
  assert.ok(filter.$and.some((condition) => condition.$or?.some((clause) => clause.status === 'draft' || clause.status?.$exists === false)));
  const searchClause = filter.$and.find((condition) => condition.$or?.some((clause) => Object.keys(clause).some((key) => key.startsWith('title.'))));
  const englishTitlePattern = searchClause.$or.find((clause) => clause['title.en'])['title.en'];
  assert.equal(englishTitlePattern.test('Devi.*'), true);
  assert.equal(englishTitlePattern.test('DeviXx'), false, 'search metacharacters are escaped');

  const pipeline = buildAdminSacredMongoPipeline({ filter, query, page: 3 });
  assert.equal(pipeline[0].$match, filter);
  assert.deepEqual(pipeline[2].$sort, { _adminListTitleSort: 1, _id: 1 });
  assert.equal(pipeline[3].$skip, 2);
  assert.equal(pipeline[4].$limit, 1);

  let countedFilter;
  let usedPipeline;
  const Model = {
    countDocuments: async (providedFilter) => { countedFilter = providedFilter; return 3; },
    aggregate: (providedPipeline) => {
      usedPipeline = providedPipeline;
      return {
        collation() { return this; },
        exec: async () => [{ _id: 'last-page-record' }],
      };
    },
  };
  const result = await readMongoAdminSacredPage({ Model, filter, query });
  assert.equal(countedFilter, filter);
  assert.equal(usedPipeline[3].$skip, 2, 'the requested page is clamped using filtered count before retrieval');
  assert.deepEqual(result.pagination, { page: 3, pageSize: 1, totalItems: 3, totalPages: 3 });
  assert.equal(result.items[0]._id, 'last-page-record');
});
