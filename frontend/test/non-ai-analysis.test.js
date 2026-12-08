import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const astrologyPage = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);
const pdfRenderer = new URL('../src/utils/jyotisha-pdf.js', import.meta.url);
const explorer = new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url);

test('public Jyotisha summary and PDF are deterministic chart facts, not AI interpretation', async () => {
  const [page, pdf, explorerSource] = await Promise.all([
    readFile(astrologyPage, 'utf8'),
    readFile(pdfRenderer, 'utf8'),
    readFile(explorer, 'utf8'),
  ]);
  assert.match(page, /Calculated chart facts · non-AI/);
  assert.match(page, /Server-returned chart labels only; no AI-generated interpretation, prediction, or advice/i);
  assert.doesNotMatch(page, /\/admin\/ai-interpretation|openai|gemini/i);
  assert.match(pdf, /Calculated chart facts · non-AI/);
  assert.match(pdf, /no AI-generated interpretation, prediction, or advice/i);
  assert.match(explorerSource, /Age-indexed Vimshottari timeline/);
  assert.match(explorerSource, /No life-event, subject-specific outcome, or advice is inferred/);
  assert.match(explorerSource, /Select its lord to inspect only the chart placements returned by the server/);
  assert.match(explorerSource, /ageStartYears\.toFixed\(2\)/);
  assert.match(explorerSource, /second: '2-digit'/);
});
