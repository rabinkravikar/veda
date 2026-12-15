import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const astrologyPage = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);
const pdfRenderer = new URL('../src/utils/jyotisha-pdf.js', import.meta.url);
const explorer = new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url);
const careerView = new URL('../src/components/domain/JyotishaCareerEvidence.jsx', import.meta.url);
const careerBuilder = new URL('../src/utils/jyotisha-career-evidence.js', import.meta.url);
const relationshipView = new URL('../src/components/domain/JyotishaRelationshipEvidence.jsx', import.meta.url);
const relationshipBuilder = new URL('../src/utils/jyotisha-relationship-evidence.js', import.meta.url);
const matchingView = new URL('../src/components/domain/JyotishaKundaliMatching.jsx', import.meta.url);
const matchingBuilder = new URL('../src/utils/jyotisha-kundali-matching.js', import.meta.url);

test('public Jyotisha summary and PDF are deterministic chart facts, not AI interpretation', async () => {
  const [page, pdf, explorerSource, careerViewSource, careerBuilderSource] = await Promise.all([
    readFile(astrologyPage, 'utf8'),
    readFile(pdfRenderer, 'utf8'),
    readFile(explorer, 'utf8'),
    readFile(careerView, 'utf8'),
    readFile(careerBuilder, 'utf8'),
  ]);
  assert.match(page, /Calculated chart facts · non-AI/);
  assert.match(page, /Server-returned chart labels only; no AI-generated interpretation, prediction, or advice/i);
  assert.doesNotMatch(page, /\/admin\/ai-interpretation|openai|gemini/i);
  assert.match(pdf, /Calculated chart facts · non-AI/);
  assert.match(pdf, /no AI-generated interpretation, prediction, or advice/i);
  assert.match(explorerSource, /Age-indexed Vimshottari timeline/);
  assert.match(explorerSource, /limited, source-linked, non-AI Dasha theme/);
  assert.match(careerViewSource, /Written career outlook · Premium only · non-AI and conditional/);
  assert.match(careerBuilderSource, /source-linked, non-AI conditional career reading/);
  assert.match(careerBuilderSource, /planetary strength or Shadbala, aspects, other associations/);
  assert.doesNotMatch(`${careerViewSource}\n${careerBuilderSource}`, /openai|gemini/i);
  assert.match(explorerSource, /No life-event, subject-specific outcome, or advice is inferred/);
  assert.match(explorerSource, /Select its lord to inspect only the chart placements returned by the server/);
  assert.match(explorerSource, /ageStartYears\.toFixed\(2\)/);
  assert.match(explorerSource, /second: '2-digit'/);
});

test('relationship evidence is integrated as non-AI returned facts with unsupported claims marked unavailable', async () => {
  const [explorerSource, view, builder] = await Promise.all([
    readFile(explorer, 'utf8'),
    readFile(relationshipView, 'utf8'),
    readFile(relationshipBuilder, 'utf8'),
  ]);
  assert.match(explorerSource, /JyotishaRelationshipEvidence/);
  assert.match(builder, /RELATIONSHIP_EVIDENCE_HOUSES = Object\.freeze\(\[2, 5, 7, 8, 11\]\)/);
  assert.match(builder, /Upapada Lagna is not returned or calculated/);
  assert.match(builder, /No relationship-specific timing or marriage-event window is calculated/);
  assert.match(builder, /Not calculated: classical yoga rules/);
  assert.match(view, /no yoga is reported as present or absent/i);
  assert.match(view, /does not generate AI analysis/i);
  assert.doesNotMatch(`${view}\n${builder}`, /openai|gemini/i);
});

test('Kundali matching uses returned facts only, keeps partner charts ephemeral, and treats gender as metadata', async () => {
  const [page, view, builder] = await Promise.all([
    readFile(astrologyPage, 'utf8'),
    readFile(matchingView, 'utf8'),
    readFile(matchingBuilder, 'utf8'),
  ]);
  assert.match(page, /Gender \(optional; not used in chart calculation or interpretation\)/);
  assert.match(page, /contentService\.calculateJyotisha\(input\)/, 'the optional metadata travels with the calculation request');
  assert.doesNotMatch(page, /const \{ gender: _gender, \.\.\.calculationRequest \} = input/);
  assert.match(page, /createMyJyotishaReport\(\{ \.\.\.calculationInput, gender: birth\.gender/);
  assert.match(view, /contentService\.calculateJyotisha\(payload\)/);
  assert.match(view, /not saved as a Kundali/);
  assert.match(view, /not used in calculation or comparison/);
  assert.doesNotMatch(view, /createMyJyotishaReport|saveMyJyotishaReport/);
  assert.match(builder, /returned_chart_fact_comparison/);
  assert.match(builder, /compatibilityScore: null/);
  assert.match(builder, /compatibilityConclusion: null/);
  assert.match(view, /Ashtakoota \/ 36-guna scoring is not implemented or independently validated/);
  assert.match(view, /Only returned facts are compared: Moon Rashi; Janma Nakshatra and Pada; D1\/D9 Lagna signs; and each D1 and D9 planet’s returned Rashi and house\. Missing or conflicting placements stay unavailable/);
  assert.match(view, /प्राप्त तथ्य मात्र तुलना गरिन्छ: चन्द्र राशि; जन्म नक्षत्र र पाद; D1\/D9 लग्न राशि; र D1 तथा D9 का प्रत्येक ग्रहको प्राप्त राशि र भाव। नआएका वा असंगत स्थिति उपलब्ध छैनन्/);
  assert.match(builder, /getReturnedPlanetChartCell\(featureData, planet, 'D9'\)/);
  assert.match(view, /No 36-guna score, Manglik dosha assessment, compatibility conclusion/);
  assert.match(view, /३६ गुण अंक, माङ्गलिक दोष मूल्याङ्कन, अनुकूलता निष्कर्ष/);
  assert.match(view, /Manglik dosha and other traditional koota, dosha, cancellation, and exception rules/);
  assert.match(view, /माङ्गलिक दोष र अन्य परम्परागत कूट, दोष/);
  assert.doesNotMatch(`${view}\n${builder}`, /openai|gemini/i);
});
