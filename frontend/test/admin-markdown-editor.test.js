import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const panelSource = readFileSync(new URL('../src/pages/dashboards/AdminContentPanel.jsx', import.meta.url), 'utf8');

test('Admin Article form selects safe Markdown for new drafts and preserves legacy plain-text mode', () => {
  assert.match(panelSource, /RichTextEditor from '\.\.\/\.\.\/components\/common\/RichTextEditor\.jsx'/);
  assert.match(panelSource, /bodyFormat: 'markdown'/);
  assert.match(panelSource, /bodyFormat: article\.bodyFormat === 'markdown' \? 'markdown' : 'plain_text'/);
  assert.match(panelSource, /bodyFormat: draft\.bodyFormat/);
  assert.match(panelSource, /<option value="markdown">Markdown · safe formatted text<\/option>/);
  assert.match(panelSource, /<option value="plain_text">Plain text · preserve as entered<\/option>/);
  assert.match(panelSource, /<RichTextEditor key=\{`body-\$\{language\}`\}/);
});
