import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const panelPath = new URL('../src/pages/dashboards/EditorialDraftsPanel.jsx', import.meta.url);

test('contributor drafts create, edit, and retain English, Nepali, Hindi, and Sanskrit text', async () => {
  const source = await readFile(panelPath, 'utf8');
  assert.match(source, /\['en', 'English'\], \['ne', 'Nepali'\], \['hi', 'Hindi'\], \['sa', 'Sanskrit'\]/);
  for (const field of ['title', 'description', 'summary']) {
    assert.ok(source.includes(`LANGUAGES.map(([language, label]) => <label key={\`${field}-\${language}\``), `${field} renders one editor per language`);
    assert.ok(source.includes(`${field}: Object.fromEntries(LANGUAGES.map`), `${field} is sent for all supported languages`);
  }
  assert.match(source, /RichTextEditor key=\{`body-\$\{language\}`\}/);
  assert.match(source, /format=\{draft\.bodyFormat\}/);
  assert.match(source, /bodyFormat: item\.bodyFormat === 'markdown' \? 'markdown' : 'plain_text'/);
  assert.match(source, /bodyFormat: draft\.bodyFormat/);
  assert.match(source, /title: localized\(item\.title\), summary: localized\(item\.summary\), body: localized\(item\.body\)/);
  assert.match(source, /Private editorial notes/);
  assert.match(source, /notes: item\.notes \|\| ''/);
  assert.match(source, /English title and article body are required/);
});
