import React from 'react';
import { buildJyotishaQueryReference } from '../../utils/jyotisha-query-narratives.js';

const COPY = Object.freeze({
  title: { en: 'Premium classical reference', ne: 'प्रिमियम शास्त्रीय सन्दर्भ' },
  disclosure: {
    en: 'Traditional source description only; it is not a personalized trait, event, outcome, or prediction.',
    ne: 'परम्परागत स्रोतमा आधारित वर्णन मात्र; यो व्यक्तिगत गुण, घटना, परिणाम वा भविष्यवाणी होइन।',
  },
  sources: { en: 'Sources', ne: 'स्रोतहरू' },
});

const text = (value, language) => language === 'ne'
  ? value.ne
  : language === 'en_ne'
    ? `${value.en} / ${value.ne}`
    : value.en;

export default function JyotishaClassicalQueryReference({ featureData, selection, language = 'en_ne', premiumPredictionsAvailable = false }) {
  const reference = buildJyotishaQueryReference(featureData, selection, { premiumPredictionsAvailable });
  if (!reference) return null;

  return <section aria-label={text(COPY.title, language)} className="mt-4 rounded-lg border border-gold-500/25 bg-ivory-50 p-3">
    <h4 className="text-sm font-bold text-maroon-900">{text(COPY.title, language)}</h4>
    <p className="mt-2 text-xs leading-relaxed text-earth-800">{text(reference.summary, language)}</p>
    <p className="mt-2 text-[10px] leading-relaxed text-earth-600">{text(COPY.disclosure, language)}</p>
    <div className="mt-2 border-t border-gold-500/20 pt-2">
      <p className="text-[10px] font-semibold text-earth-700">{text(COPY.sources, language)}</p>
      <ul className="mt-1 space-y-1">{reference.sources.map((source) => <li key={source.url}>
        <a href={source.url} target="_blank" rel="noreferrer" className="text-[10px] leading-relaxed text-maroon-800 underline decoration-dotted underline-offset-2 hover:bg-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-maroon-700">{text(source.label, language)}</a>
      </li>)}</ul>
    </div>
  </section>;
}
