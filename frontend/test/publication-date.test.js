import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatPublicationDate } from '../src/utils/publicationDate.js';

test('publication date formatting preserves the selected calendar day and rejects invalid values', () => {
  assert.equal(formatPublicationDate('2026-12-07', 'en'), 'Dec 7, 2026');
  assert.equal(formatPublicationDate('2026-02-30', 'en'), '');
  assert.equal(formatPublicationDate('not-a-date', 'en'), '');
});
