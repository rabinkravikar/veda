import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyHomepageModuleOrder } from '../src/utils/homepageModuleOrder.js';

const modules = [
  { id: 'scripture-library', to: '/scriptures', title: 'Scriptures' },
  { id: 'panchanga', to: '/calendar', title: 'Calendar' },
  { id: 'jyotisha', to: '/astrology', title: 'Astrology' },
];

const ids = (items) => items.map((item) => item.id);

test('homepage module ordering respects valid order and always preserves every code-defined card', () => {
  assert.deepEqual(ids(applyHomepageModuleOrder(modules, ['jyotisha', 'scripture-library', 'panchanga'])), ['jyotisha', 'scripture-library', 'panchanga']);
  assert.deepEqual(ids(applyHomepageModuleOrder(modules, [])), ['scripture-library', 'panchanga', 'jyotisha']);
  assert.deepEqual(ids(applyHomepageModuleOrder(modules, ['panchanga', 'unknown', 'panchanga'])), ['panchanga', 'scripture-library', 'jyotisha']);
  assert.equal(applyHomepageModuleOrder(modules, ['jyotisha']).length, modules.length, 'missing IDs are appended instead of hiding existing modules');
  assert.equal(applyHomepageModuleOrder(modules, null).length, modules.length);
});

test('homepage ordering preserves cards with unknown, duplicate, or missing IDs and supports nested routes', () => {
  const extraCards = [
    ...modules,
    { id: 'new-server-module', to: '/deep/nested-route', title: 'Unrecognized new card' },
    { to: '/another/nested-route', title: 'Card without an explicit ID' },
    { id: 'jyotisha', to: '/duplicate', title: 'Duplicate ID card' },
    { title: 'Card without route or ID' },
  ];
  const ordered = applyHomepageModuleOrder(extraCards, ['panchanga', 'jyotisha', 'scripture-library']);
  assert.equal(ordered.length, extraCards.length);
  assert.equal(new Set(ordered).size, extraCards.length, 'each original card appears exactly once');
  assert.deepEqual(ids(ordered.slice(0, 3)), ['panchanga', 'jyotisha', 'scripture-library']);
  assert.ok(ordered.includes(extraCards[3]) && ordered.includes(extraCards[4]) && ordered.includes(extraCards[5]) && ordered.includes(extraCards[6]));
});
