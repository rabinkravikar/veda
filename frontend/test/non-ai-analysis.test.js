import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const astrologyPage = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);
const pdfRenderer = new URL('../src/utils/jyotisha-pdf.js', import.meta.url);

test('public Jyotisha summary and PDF are deterministic chart facts, not AI interpretation', async () => {
  const [page, pdf] = await Promise.all([
    readFile(astrologyPage, 'utf8'),
    readFile(pdfRenderer, 'utf8'),
  ]);
  assert.match(page, /Calculated chart facts · non-AI/);
  assert.match(page, /Server-returned chart labels only; no AI-generated interpretation, prediction, or advice/i);
  assert.doesNotMatch(page, /\/admin\/ai-interpretation|openai|gemini/i);
  assert.match(pdf, /Calculated chart facts · non-AI/);
  assert.match(pdf, /no AI-generated interpretation, prediction, or advice/i);
});
