import React from 'react';
import { localizeReportText } from '../../utils/jyotisha-report-preview.js';
import JyotishaPremiumPredictionNotice from './JyotishaPremiumPredictionNotice.jsx';

const COPY = Object.freeze({
  title: { en: 'Relationships, education, and wealth · premium-only conditional outlooks', ne: 'सम्बन्ध, शिक्षा र धन · प्रिमियम-मात्र सशर्त पठन' },
  intro: {
    en: 'These rule-based, non-AI themes appear only when the server confirms existing premium access and validated D1, current Vimshottari, and period-lord facts are returned. Relationship emphasis uses only D1 seventh-house and seventh-from-Venus links; for that theme, both current period lords must have returned Rashi, Nakshatra, and Pada. D9 placements are context only; D24 and D2 are optional learning/resource context, never independent Dasha triggers.',
    ne: 'यी नियममा आधारित, AI-विहीन विषयहरू सर्भरले विद्यमान प्रिमियम पहुँच पुष्टि गरेपछि र मान्य D1, हालको विम्शोत्तरी तथा अवधि स्वामीका तथ्य प्राप्त हुँदा मात्र देखिन्छन्। सम्बन्धको जोडमा D1 सातौँ भाव र शुक्रबाट सातौँ भावका सम्बन्ध मात्र प्रयोग हुन्छन्; यस विषयका दुवै हालका अवधि स्वामीका राशि, नक्षत्र र पाद प्राप्त हुनुपर्छ। D9 स्थिति सन्दर्भ मात्र हुन्; D24 र D2 वैकल्पिक अध्ययन/स्रोत सन्दर्भ हुन्, स्वतन्त्र दशा सक्रियकर्ता होइनन्।',
  },
  relationship: { en: 'Relationships and partnership · D1 seventh-house links', ne: 'सम्बन्ध र साझेदारी · D1 सातौँ-भाव सम्बन्ध' },
  education: { en: 'Education and learning · D1 fifth-house link', ne: 'शिक्षा र अध्ययन · D1 पाँचौँ-भाव सम्बन्ध' },
  wealth: { en: 'Wealth and resources · D1 second/eleventh-house links', ne: 'धन र स्रोत · D1 दोस्रो/एघारौँ-भाव सम्बन्ध' },
  unavailable: { en: 'Unavailable for this report view', ne: 'यस प्रतिवेदन दृश्यमा उपलब्ध छैन' },
  context: { en: 'D1 topic rule', ne: 'D1 विषय नियम' },
  varga: { en: 'Divisional-chart context', ne: 'वर्ग कुण्डली सन्दर्भ' },
  sources: { en: 'Classical source references', ne: 'शास्त्रीय स्रोत सन्दर्भ' },
});

const text = (value, language) => localizeReportText(value, language);

function TopicCard({ outlook, title, language }) {
  return <article className="rounded-xl border border-gold-500/30 bg-white p-4" aria-label={text(title, language)}>
    <h4 className="font-semibold text-maroon-900">{text(title, language)}</h4>
    {outlook?.status === 'available' ? <>
      <p className="mt-2 text-xs leading-relaxed text-earth-800">{text(outlook.summary, language)}</p>
      <p className="mt-2 text-[10px] leading-relaxed text-earth-700"><strong>{text(COPY.context, language)}:</strong> {text(outlook.d1Context, language)}</p>
      <p className="mt-2 text-[10px] leading-relaxed text-earth-700"><strong>{text(COPY.varga, language)}:</strong> {text(outlook.divisionalContext, language)}</p>
      <p className="mt-2 border-t border-gold-500/20 pt-2 text-[10px] leading-relaxed text-earth-600">{text(outlook.disclosure, language)}</p>
      <div className="mt-3 border-t border-gold-500/20 pt-3">
        <p className="text-[10px] font-semibold text-earth-700">{text(COPY.sources, language)}</p>
        <ul className="mt-1 space-y-1">{outlook.sources.map((source) => <li key={`${source.url}-${source.label.en}`}>
          <a href={source.url} target="_blank" rel="noreferrer" className="text-[10px] text-maroon-800 underline decoration-dotted underline-offset-2">{text(source.label, language)}</a>
        </li>)}</ul>
      </div>
    </> : <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">{text(outlook?.reason || { en: 'Required validated chart, Dasha, or period-lord facts are unavailable.', ne: 'आवश्यक मान्य कुण्डली, दशा वा अवधि स्वामीका तथ्य उपलब्ध छैनन्।' }, language)} · {text(COPY.unavailable, language)}</p>}
  </article>;
}

export default function JyotishaTopicOutlooks({ outlooks, language = 'en_ne', premiumPredictionsAvailable = false, premiumPredictionAccessChecked = false }) {
  if (!premiumPredictionsAvailable) return <section id="jyotisha-topic-outlooks" className="rounded-xl border border-maroon-800/20 bg-ivory-50/80 p-4 sm:p-5" aria-label={text(COPY.title, language)}>
    <div className="mb-4"><h3 className="font-sacred text-xl font-bold text-maroon-900">{text(COPY.title, language)}</h3></div>
    <JyotishaPremiumPredictionNotice language={language} accessChecked={premiumPredictionAccessChecked} />
  </section>;

  return <section id="jyotisha-topic-outlooks" className="rounded-xl border border-maroon-800/20 bg-ivory-50/80 p-4 sm:p-5" aria-label={text(COPY.title, language)}>
    <div className="mb-4"><h3 className="font-sacred text-xl font-bold text-maroon-900">{text(COPY.title, language)}</h3><p className="mt-1 text-xs leading-relaxed text-earth-700">{text(COPY.intro, language)}</p></div>
    <div className="grid gap-3 lg:grid-cols-2">
      <TopicCard outlook={outlooks?.relationship} title={COPY.relationship} language={language} />
      <TopicCard outlook={outlooks?.education} title={COPY.education} language={language} />
      <TopicCard outlook={outlooks?.wealth} title={COPY.wealth} language={language} />
    </div>
  </section>;
}
