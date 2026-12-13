import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { applyHomepageModuleOrder, applyHomepageModuleVisibility } from '../src/utils/homepageModuleOrder.js';

const homepage = readFileSync(new URL('../src/pages/HomePage.jsx', import.meta.url), 'utf8');
const adminPanel = readFileSync(new URL('../src/pages/dashboards/AdminHomepageModuleOrderPanel.jsx', import.meta.url), 'utf8');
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

test('homepage visibility filters only explicit hidden cards and defaults to all for legacy responses', () => {
  assert.deepEqual(ids(applyHomepageModuleVisibility(modules, ['jyotisha'])), ['jyotisha']);
  assert.deepEqual(applyHomepageModuleVisibility(modules, []), []);
  assert.deepEqual(applyHomepageModuleVisibility(modules, ['unknown']), []);
  assert.deepEqual(applyHomepageModuleVisibility(modules, undefined), modules);
  assert.deepEqual(applyHomepageModuleVisibility(null, undefined), []);
  const futureModule = { id: 'future-module', to: '/future', title: 'Future' };
  assert.deepEqual(
    applyHomepageModuleVisibility([...modules, futureModule], ['jyotisha'], ids(modules)),
    [modules[2], futureModule],
    'a code-added card absent from the configured catalog stays visible',
  );
});

test('Super Admin visibility controls save safely and the public homepage applies them to the card grid', () => {
  assert.match(adminPanel, /checked=\{visibleModuleIds\.includes\(id\)\}/);
  assert.match(adminPanel, /apiClient\.patch\('\/admin\/homepage\/module-order', \{ moduleOrder, visibleModuleIds \}\)/);
  assert.match(homepage, /setHomepageVisibleModuleIds\(response\.data\.visibleModuleIds\)/);
  assert.match(homepage, /applyHomepageModuleVisibility\(ecosystemPillars, homepageVisibleModuleIds, homepageModuleOrder\)/);
  assert.match(homepage, /orderedEcosystemPillars\.length > 0 && <section/);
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
