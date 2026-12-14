import React from 'react';
import { localizeReportText } from '../../utils/jyotisha-report-preview.js';

const COPY = Object.freeze({
  title: { en: 'Detailed Dasha narratives · Premium only', ne: 'विस्तृत दशा-आधारित पठन · प्रिमियम-मात्र' },
  description: {
    en: 'These source-linked, non-AI prediction themes are shown only when the server confirms existing premium access. Returned chart facts and numeric Dasha timing remain governed by their own field permissions.',
    ne: 'स्रोत-सन्दर्भित, AI-विहीन यी भविष्यवाणी विषयहरू सर्भरले विद्यमान प्रिमियम पहुँच पुष्टि गरेपछि मात्र देखाइन्छन्। प्राप्त कुण्डली तथ्य र संख्यात्मक दशा समयका आफ्नै क्षेत्र-अनुमतिहरू कायम रहन्छन्।',
  },
  required: {
    en: 'An active, payment-verified premium membership is required. Checkout is not configured.',
    ne: 'सक्रिय, भुक्तानी प्रमाणित प्रिमियम सदस्यता आवश्यक छ। चेकआउट कन्फिगर गरिएको छैन।',
  },
  unverified: {
    en: 'Premium access has not been confirmed by the server; the detailed narrative stays hidden until it is verified.',
    ne: 'सर्भरले प्रिमियम पहुँच पुष्टि गरेको छैन; प्रमाणित नहुँदासम्म विस्तृत पठन लुकाइन्छ।',
  },
});

export default function JyotishaPremiumPredictionNotice({ language = 'en_ne', accessChecked = false }) {
  const t = (value) => localizeReportText(value, language);
  return <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4" aria-label={t(COPY.title)}>
    <h4 className="text-sm font-semibold text-amber-950">{t(COPY.title)}</h4>
    <p className="mt-1 text-xs leading-relaxed text-amber-950">{t(COPY.description)}</p>
    <p className="mt-2 text-[11px] leading-relaxed text-amber-900">{t(accessChecked ? COPY.required : COPY.unverified)}</p>
  </aside>;
}
