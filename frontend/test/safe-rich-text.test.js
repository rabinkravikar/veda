import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseInlineMarkdown, parseSafeMarkdown } from '../src/utils/safeMarkdown.js';
import { applyMarkdownAction } from '../src/utils/richTextActions.js';

test('safe Markdown parser recognizes supported headings, emphasis, lists, quotes, and HTTPS links', () => {
  const blocks = parseSafeMarkdown('# Study notes\n\n**Bold** and *italic* with [source](https://example.test/source).\n\n- One\n- Two\n\n> Traditional note');
  assert.deepEqual(blocks.map((block) => block.type), ['heading', 'paragraph', 'list', 'quote']);
  assert.equal(blocks[0].level, 2);
  const inline = blocks[1].children;
  assert.ok(inline.some((node) => node.type === 'strong' && node.value === 'Bold'));
  assert.ok(inline.some((node) => node.type === 'emphasis' && node.value === 'italic'));
  assert.ok(inline.some((node) => node.type === 'link' && node.href === 'https://example.test/source'));
  assert.equal(blocks[2].items.length, 2);
  assert.equal(blocks[3].children[0].value, 'Traditional note');
});

test('raw HTML remains plain text and unsafe URL schemes never become link nodes', () => {
  const blocks = parseSafeMarkdown('<script>alert(1)</script> [click](javascript:alert(1)) [local](http://example.test)');
  assert.equal(blocks[0].type, 'paragraph');
  const children = blocks[0].children;
  assert.ok(children.some((node) => node.type === 'text' && node.value.includes('<script>alert(1)</script>')));
  assert.equal(children.filter((node) => node.type === 'link').length, 0);
  assert.ok(children.map((node) => node.value || node.label || '').join(' ').includes('click'));
  assert.ok(children.map((node) => node.value || node.label || '').join(' ').includes('local'));
  assert.deepEqual(parseInlineMarkdown('[trusted](https://example.test)').filter((node) => node.type === 'link').map((node) => node.href), ['https://example.test/']);
});

test('Markdown toolbar actions preserve selected text while adding supported syntax', () => {
  assert.deepEqual(applyMarkdownAction('Hello', 0, 5, 'bold'), {
    value: '**Hello**', selectionStart: 2, selectionEnd: 7,
  });
  assert.equal(applyMarkdownAction('one\ntwo', 0, 7, 'bulletList').value, '- one\n- two');
  assert.equal(applyMarkdownAction('', 0, 0, 'heading').value, '## text');
});
