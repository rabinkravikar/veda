import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  appendSamagriListItem,
  createBlankSamagriListItem,
  MAX_SAMAGRI_ITEMS,
  moveSamagriListItem,
  parseSamagriListText,
  patchSamagriListItem,
  removeSamagriListItem,
  serializeSamagriList,
} from '../src/utils/samagriListEditor.js';

const materials = [
  { item: { en: 'Lamp oil', ne: 'दीपको तेल', hi: 'दीपक का तेल', sa: 'तैलम्' }, quantity: '2 spoons', isOptional: false },
  { item: { en: 'Flowers', ne: 'फूल', hi: 'पुष्प' }, quantity: 'As needed', isOptional: true },
];

test('Samagri parser and serializer preserve the strict nested API shape and localized values', () => {
  const parsed = parseSamagriListText(JSON.stringify(materials));
  assert.deepEqual(parsed, { ok: true, items: materials, error: '' });
  assert.deepEqual(JSON.parse(serializeSamagriList(parsed.items)), materials);
  assert.deepEqual(createBlankSamagriListItem(), {
    item: { en: '', ne: '', hi: '', sa: '' }, quantity: '', isOptional: false,
  });
});

test('invalid JSON and unsupported nested fields are rejected without treating them as editable data', () => {
  for (const text of ['{', 'null', '{}', '[{"item":{"en":4}}]', '[{"item":{"xx":"text"}}]', '[{"item":{"en":"text"},"unexpected":true}]', '[{"quantity":2}]']) {
    const parsed = parseSamagriListText(text);
    assert.equal(parsed.ok, false, text);
    assert.deepEqual(parsed.items, []);
    assert.match(parsed.error, /samagriList|samagri/i);
  }
});

test('localized field updates, item addition, movement, and removal are immutable and preserve entry fields', () => {
  const edited = patchSamagriListItem(materials, 0, {
    item: { ...materials[0].item, sa: 'दीपार्थं तैलम्' },
    isOptional: true,
  });
  assert.notEqual(edited, materials);
  assert.equal(edited[0].item.sa, 'दीपार्थं तैलम्');
  assert.equal(edited[0].quantity, '2 spoons');
  assert.equal(edited[0].isOptional, true);
  assert.deepEqual(moveSamagriListItem(edited, 0, 1).map(({ item }) => item.en), ['Flowers', 'Lamp oil']);
  assert.deepEqual(moveSamagriListItem(edited, 0, -1), edited, 'moving the first item upward is a no-op');
  assert.deepEqual(removeSamagriListItem(edited, 0), [materials[1]]);
  assert.deepEqual(appendSamagriListItem(materials), [...materials, createBlankSamagriListItem()]);
});

test('invalid indices are safe no-ops and additions stop at the server limit', () => {
  assert.deepEqual(patchSamagriListItem(materials, 8, { quantity: 'changed' }), materials);
  assert.deepEqual(removeSamagriListItem(materials, -1), materials);
  assert.deepEqual(moveSamagriListItem(materials, 1, 1), materials);
  const atLimit = Array.from({ length: MAX_SAMAGRI_ITEMS }, () => createBlankSamagriListItem());
  assert.equal(appendSamagriListItem(atLimit).length, MAX_SAMAGRI_ITEMS);
});
