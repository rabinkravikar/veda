import test from 'node:test';
import assert from 'node:assert/strict';
import { filterSortContentRecords, filterSortPaginateContent, paginateContentRecords } from '../src/utils/contentList.js';

const records = [
  { _id: 'zeta', title: { en: 'Zeta devotional song', ne: 'भजन' }, status: 'published', updatedAt: '2026-01-01T00:00:00Z', publicationDate: '2025-12-01', tags: ['kirtan'], author: { fullName: 'A. Writer' } },
  { _id: 'alpha', title: { en: 'Alpha scripture' }, status: 'draft', updatedAt: '2026-01-02T00:00:00Z', publicationDate: '2026-01-02', scriptureSlug: 'gita', category: 'Shruti' },
  { _id: 'beta', title: { en: 'Beta mantra' }, status: 'draft', updatedAt: '2026-01-03T00:00:00Z', publicationDate: '2025-11-01', tags: ['bhagavad gita'] },
];

test('search covers localized titles and metadata while keeping the selected status filter', () => {
  const matches = filterSortContentRecords(records, { search: 'भजन', status: 'published' });
  assert.deepEqual(matches.map((record) => record._id), ['zeta']);
  assert.deepEqual(filterSortContentRecords(records, { search: 'gita', status: 'draft', sortBy: 'title_asc' }).map((record) => record._id), ['alpha', 'beta']);
  assert.deepEqual(filterSortContentRecords(records, { search: 'gita', status: 'published' }), []);
});

test('sort supports title and publication date without mutating the source array', () => {
  const originalOrder = records.map((record) => record._id);
  assert.deepEqual(filterSortContentRecords(records, { sortBy: 'title_asc' }).map((record) => record._id), ['alpha', 'beta', 'zeta']);
  assert.deepEqual(filterSortContentRecords(records, { sortBy: 'publication_desc' }).map((record) => record._id), ['alpha', 'zeta', 'beta']);
  assert.deepEqual(records.map((record) => record._id), originalOrder);
});

test('pagination clamps to available pages and normalizes unsupported page sizes', () => {
  const many = Array.from({ length: 27 }, (_, index) => ({ _id: String(index + 1) }));
  const page = paginateContentRecords(many, { page: 99, pageSize: 10 });
  assert.equal(page.page, 3);
  assert.equal(page.totalPages, 3);
  assert.equal(page.totalItems, 27);
  assert.equal(page.items.length, 7);
  const invalidSize = paginateContentRecords(many, { page: 2, pageSize: 15 });
  assert.equal(invalidSize.pageSize, 10);
  assert.equal(invalidSize.items.length, 10);
});

test('combined listing returns filtered, sorted page rows and correct counts', () => {
  const result = filterSortPaginateContent(records, { search: 'draft', status: 'draft', sortBy: 'updated_asc', page: 1, pageSize: 10 });
  assert.equal(result.totalItems, 2);
  assert.deepEqual(result.items.map((record) => record._id), ['alpha', 'beta']);
});
