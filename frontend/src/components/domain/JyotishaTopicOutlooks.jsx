import React from 'react';
import { localizeReportText } from '../../utils/jyotisha-report-preview.js';
import JyotishaPremiumPredictionNotice from './JyotishaPremiumPredictionNotice.jsx';

const COPY = Object.freeze({
  title: { en: 'Family, travel, dharma/spiritual practice, relationships, education, and wealth · premium-only conditional outlooks', ne: 'परिवार, यात्रा, धर्म/आध्यात्मिक अभ्यास, सम्बन्ध, शिक्षा र धन · प्रिमियम-मात्र सशर्त पठन' },
  intro: {
    en: 'These rule-based, non-AI themes appear only when the server confirms existing premium access and validated D1, current Vimshottari, and period-lord facts are returned. Family/home uses current-lord D1 House 2/4 links; travel uses House 3/7/9/10 links, and both require returned Rashi, Nakshatra, and Pada for each current lord. BPHS Chapter 11 associates those travel houses with journeys, travel, pilgrimage, and foreign residence. Relationship emphasis uses D1 House 7 and seventh-from-Venus links; D9 is context only. D24/D2 are optional learning/resource context and never independent Dasha triggers. No varga is used for family/home or travel, and no specific trip, destination, or move is forecast.',
    ne: 'यी नियममा आधारित, AI-विहीन विषयहरू सर्भरले विद्यमान प्रिमियम पहुँच पुष्टि गरेपछि र मान्य D1, हालको विम्शोत्तरी तथा अवधि स्वामीका तथ्य प्राप्त हुँदा मात्र देखिन्छन्। परिवार/घरमा हालका स्वामीका D1 भाव २/४ सम्बन्ध र यात्रामा भाव ३/७/९/१० सम्बन्ध प्रयोग हुन्छन्; दुवै विषयका लागि हरेक हालका स्वामीको प्राप्त राशि, नक्षत्र र पाद आवश्यक छन्। BPHS अध्याय ११ ले ती यात्रा-सम्बन्धी भावलाई क्रमशः यात्रा, तीर्थयात्रा र विदेश-बसोबाससँग जोड्छ। सम्बन्धमा D1 भाव ७ र शुक्रबाट सातौँ भावका सम्बन्ध प्रयोग हुन्छन्; D9 सन्दर्भ मात्र हो। D24/D2 अध्ययन/स्रोतका वैकल्पिक सन्दर्भ हुन्, स्वतन्त्र दशा सक्रियकर्ता होइनन्। परिवार/घर वा यात्राका लागि कुनै वर्ग कुण्डली प्रयोग हुँदैन र विशेष यात्रा, गन्तव्य वा बसाइँसराइको भविष्यवाणी गरिँदैन।',
  },
  spiritualityDisclosure: {
    en: 'Dharma/spiritual-practice emphasis requires returned Rashi, Nakshatra, and Pada for each current Dasha lord and only D1 House 5 links to yantra/mantra or House 9 links to dharma/pilgrimage. No varga, strength/aspect assessment, belief, initiation, spiritual attainment, specific practice, event, or outcome is inferred.',
    ne: 'धर्म/आध्यात्मिक अभ्यासको जोडका लागि प्रत्येक हालका दशा स्वामीको प्राप्त राशि, नक्षत्र र पाद तथा यन्त्र/मन्त्रसँग सम्बन्धित D1 भाव ५ वा धर्म/तीर्थयात्रासँग सम्बन्धित भाव ९ मात्र प्रयोग हुन्छन्। कुनै वर्ग कुण्डली, ग्रहबल/दृष्टि मूल्याङ्कन, आस्था, दीक्षा, आध्यात्मिक उपलब्धि, विशेष अभ्यास, घटना वा परिणाम अनुमान गरिँदैन।',
  },
  family: { en: 'Family and home · D1 second/fourth-house links', ne: 'परिवार र घर · D1 दोस्रो/चौथो-भाव सम्बन्ध' },
  travel: { en: 'Travel and distant residence · D1 third/seventh/ninth/tenth-house links', ne: 'यात्रा र टाढाको बसोबास · D1 तेस्रो/सातौँ/नवौँ/दशौँ-भाव सम्बन्ध' },
  spirituality: { en: 'Dharma and spiritual practice · D1 fifth/ninth-house links', ne: 'धर्म र आध्यात्मिक अभ्यास · D1 पाँचौँ/नवौँ-भाव सम्बन्ध' },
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
      {outlook.divisionalContext && <p className="mt-2 text-[10px] leading-relaxed text-earth-700"><strong>{text(COPY.varga, language)}:</strong> {text(outlook.divisionalContext, language)}</p>}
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
    <p className="-mt-2 text-xs leading-relaxed text-earth-700">{text(COPY.spiritualityDisclosure, language)}</p>
    <div className="grid gap-3 lg:grid-cols-2">
      <TopicCard outlook={outlooks?.family} title={COPY.family} language={language} />
      <TopicCard outlook={outlooks?.travel} title={COPY.travel} language={language} />
      <TopicCard outlook={outlooks?.spirituality} title={COPY.spirituality} language={language} />
      <TopicCard outlook={outlooks?.relationship} title={COPY.relationship} language={language} />
      <TopicCard outlook={outlooks?.education} title={COPY.education} language={language} />
      <TopicCard outlook={outlooks?.wealth} title={COPY.wealth} language={language} />
    </div>
  </section>;
}
