import { buildJyotishaReportPreview } from './jyotisha-report-preview.js';

const PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const DASHA_LORDS = new Set(PLANETS);
// Keep aligned with backend/src/services/jyotisha.service.js:RASHI_LORDS.
const RASHI_LORDS = Object.freeze(['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']);

const SHARED_SOURCES = Object.freeze([
  { label: { en: 'BPHS Chapter 47 · Dasha results and chart conditions', ne: 'BPHS अध्याय ४७ · दशाफल र कुण्डलीका अवस्था' }, url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-47/' },
  { label: { en: 'BPHS Chapter 48 · house-lord and period relationships', ne: 'BPHS अध्याय ४८ · भाव स्वामी र अवधि सम्बन्ध' }, url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-48' },
  { label: { en: 'BPHS Chapter 51 · Antardasha framework', ne: 'BPHS अध्याय ५१ · अन्तर्दशा ढाँचा' }, url: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-51' },
]);

const TOPICS = Object.freeze({
  education: Object.freeze({
    title: { en: 'Education and learning', ne: 'शिक्षा र अध्ययन' },
    divisions: ['D24'],
    d1Houses: [5],
    links: [
      ...SHARED_SOURCES,
      { label: { en: 'BPHS Chapter 7, verse 5 · D24 and learning', ne: 'BPHS अध्याय ७, श्लोक ५ · D24 र अध्ययन' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/verse-5/' },
      { label: { en: 'Phaladeepika Chapter 8 · planetary learning indications', ne: 'फलदीपिका अध्याय ८ · ग्रह र अध्ययन संकेत' }, url: 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621580.html' },
    ],
    subjectEn: 'learning or study',
    subjectNe: 'अध्ययन वा सिकाइ',
    noLinkEn: 'The returned D1 links do not connect either current period lord with the fifth-house learning factor used here, so no education-specific emphasis is stated.',
    noLinkNe: 'प्राप्त D1 सम्बन्धले कुनै पनि हालको अवधि स्वामीलाई यहाँ प्रयोग गरिएको पाँचौँ-भाव अध्ययन कारकसँग जोड्दैन; त्यसैले शिक्षा-विशेष जोड बताइएको छैन।',
    linkIntroEn: 'The returned D1 links touch the fifth-house learning factor',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले पाँचौँ-भाव अध्ययन कारकलाई छुन्छन्',
    dashaContextEn: 'D1 fifth-house lordship and placement are the only topic links used for this conditional learning theme.',
    dashaContextNe: 'यो सशर्त अध्ययन विषयका लागि D1 को पाँचौँ-भाव स्वामित्व र स्थिति मात्र विषयगत सम्बन्धका रूपमा प्रयोग गरिएको छ।',
    limitationEn: 'D24 is a learning-related divisional chart in BPHS Chapter 7, verse 5; its returned placements are context only and never activate this Dasha theme on their own.',
    limitationNe: 'BPHS अध्याय ७ श्लोक ५ मा D24 लाई अध्ययनसँग सम्बन्धित वर्ग कुण्डली भनिएको छ; यसको प्राप्त स्थिति सन्दर्भ मात्र हुन् र आफैँले दशा विषय सक्रिय गर्दैनन्।',
  }),
  wealth: Object.freeze({
    title: { en: 'Wealth and resources', ne: 'धन र स्रोत' },
    divisions: ['D2'],
    d1Houses: [2, 11],
    links: [
      ...SHARED_SOURCES,
      { label: { en: 'BPHS Chapter 7, verse 1 · D2 Hora and resources', ne: 'BPHS अध्याय ७, श्लोक १ · D2 होरा र स्रोत' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/' },
      { label: { en: 'BPHS Chapter 7, verse 37 · house meanings', ne: 'BPHS अध्याय ७, श्लोक ३७ · भावका अर्थ' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-7/' },
      { label: { en: 'Saravali Chapter 33, verse 82 · wealth factors and Hora', ne: 'सारावली अध्याय ३३, श्लोक ८२ · धनका कारक र होरा' }, url: 'https://vedicpupil.in/library/books/saravali/chapter-33' },
    ],
    subjectEn: 'resources and gains',
    subjectNe: 'स्रोत र लाभ',
    noLinkEn: 'The returned D1 links do not connect either current period lord with the second-house resource or eleventh-house gains factors used here, so no wealth-specific emphasis is stated.',
    noLinkNe: 'प्राप्त D1 सम्बन्धले कुनै पनि हालको अवधि स्वामीलाई यहाँ प्रयोग गरिएका दोस्रो-भाव स्रोत वा एघारौँ-भाव लाभ कारकसँग जोड्दैन; त्यसैले धन-विशेष जोड बताइएको छैन।',
    linkIntroEn: 'The returned D1 links touch resource or gains factors in Houses 2 and 11',
    linkIntroNe: 'प्राप्त D1 सम्बन्धले दोस्रो र एघारौँ भावका स्रोत वा लाभ कारकलाई छुन्छन्',
    dashaContextEn: 'D1 second-house resources and eleventh-house gains are the only topic links used for this conditional theme.',
    dashaContextNe: 'यो सशर्त विषयका लागि D1 को दोस्रो-भाव स्रोत र एघारौँ-भाव लाभ मात्र विषयगत सम्बन्धका रूपमा प्रयोग गरिएको छ।',
    limitationEn: 'D2 Hora is associated with wealth in BPHS Chapter 7, verse 1; its returned placements are context only and never activate this Dasha theme on their own. Classical wealth judgment also considers additional factors, including strength, which this view does not assess.',
    limitationNe: 'BPHS अध्याय ७ श्लोक १ मा D2 होरालाई धनसँग जोडिएको छ; यसको प्राप्त स्थिति सन्दर्भ मात्र हुन् र आफैँले दशा विषय सक्रिय गर्दैनन्। शास्त्रीय धन मूल्याङ्कनले बलसहित थप कारकहरू पनि विचार गर्छ, जसको यो दृश्यले मूल्याङ्कन गर्दैन।',
  }),
});

const uniqueHouseForPlanet = (chart, planet) => {
  const matches = chart?.houses?.filter((house) => Array.isArray(house.planets) && house.planets.includes(planet)) || [];
  return matches.length === 1 ? matches[0] : null;
};

const unavailable = (status, reason) => ({ status, reason });

const resolveDashaEvidence = (report) => {
  const d1 = report.divisionalCharts.find((chart) => chart.division === 'D1');
  if (!d1) return { error: unavailable('insufficient_data', {
    en: 'A validated D1 chart was not returned in this report view; no education or wealth theme is inferred.',
    ne: 'यस प्रतिवेदन दृश्यमा मान्य D1 कुण्डली प्राप्त भएन; शिक्षा वा धनको विषय अनुमान गरिँदैन।',
  }) };

  const current = report.vimshottariDasha?.current;
  if (!current || report.planetaryPositions.length !== PLANETS.length) return { error: unavailable('insufficient_data', {
    en: 'A validated current Vimshottari stack and all returned planetary-position rows are required for these conditional themes.',
    ne: 'यी सशर्त विषयका लागि मान्य हालको विम्शोत्तरी क्रम र प्राप्त सबै ग्रहस्थिति पङ्क्ति आवश्यक छन्।',
  }) };

  const positionsByPlanet = new Map(report.planetaryPositions.map((position) => [position.name, position]));
  const periodEvidence = [];
  for (const period of [current.mahadasha, current.antardasha]) {
    if (!period || !DASHA_LORDS.has(period.lord)) return { error: unavailable('insufficient_data', {
      en: 'A valid current Vimshottari Mahadasha and Antardasha were not returned.',
      ne: 'मान्य हालको विम्शोत्तरी महादशा र अन्तर्दशा प्राप्त भएन।',
    }) };
    const position = positionsByPlanet.get(period.lord);
    const placement = uniqueHouseForPlanet(d1, period.lord);
    if (!position?.sign || !position?.nakshatra || !placement) return { error: unavailable('insufficient_data', {
      en: `A returned Rashi, Nakshatra, or unique D1 placement is missing for ${period.lord}; no topic link is inferred.`,
      ne: `${period.lord} का लागि प्राप्त राशि, नक्षत्र वा अद्वितीय D1 स्थिति उपलब्ध छैन; विषयगत सम्बन्ध अनुमान गरिँदैन।`,
    }) };
    if (position.sign !== placement.sign || (position.house != null && position.house !== placement.house)) return { error: unavailable('contradictory_data', {
      en: `The returned D1 placement and planetary position disagree for ${period.lord}; no topic reading is shown.`,
      ne: `${period.lord} का लागि प्राप्त D1 स्थिति र ग्रहस्थितिबीच मेल छैन; विषयगत पठन देखाइँदैन।`,
    }) };

    const ownedHouses = d1.houses
      .filter((house) => RASHI_LORDS[house.signIndex] === period.lord)
      .map((house) => house.house);
    periodEvidence.push({ period, position, placement, ownedHouses });
  }
  return { d1, current, periodEvidence };
};

const periodLordFact = ({ period, position, placement, ownedHouses }) => {
  const ownershipEn = ownedHouses.length ? `rules D1 House${ownedHouses.length === 1 ? '' : 's'} ${ownedHouses.join(', ')}` : 'has no D1 sign-based house ownership assigned in this model';
  const ownershipNe = ownedHouses.length ? `D1 भाव ${ownedHouses.join(', ')} को स्वामी हो` : 'यो मोडेलमा D1 राशिमा आधारित भाव स्वामित्व दिइएको छैन';
  return {
    en: `${period.lord} is in ${position.sign} / ${position.nakshatra}, D1 House ${placement.house}, and ${ownershipEn}`,
    ne: `${period.lord} ${position.sign} राशि / ${position.nakshatra} नक्षत्रमा, D1 भाव ${placement.house} मा छ र ${ownershipNe}`,
  };
};

const buildVargaContext = (report, division, periodEvidence) => {
  const chart = report.divisionalCharts.find((item) => item.division === division);
  if (!chart) return division === 'D24' ? {
    en: 'No validated D24 chart was returned; no divisional learning context is inferred.',
    ne: 'मान्य D24 कुण्डली प्राप्त भएन; वर्गीय अध्ययन सन्दर्भ अनुमान गरिँदैन।',
  } : {
    en: 'No validated D2 chart was returned; no divisional resource context is inferred.',
    ne: 'मान्य D2 कुण्डली प्राप्त भएन; वर्गीय स्रोत सन्दर्भ अनुमान गरिँदैन।',
  };

  const facts = periodEvidence.map(({ period }) => {
    const placement = uniqueHouseForPlanet(chart, period.lord);
    return placement ? `${period.lord} · House ${placement.house} · ${placement.sign}` : null;
  });
  if (facts.some((fact) => !fact)) return division === 'D24' ? {
    en: 'A validated D24 chart was returned, but a unique placement for each current period lord is unavailable; no D24 placement is inferred.',
    ne: 'मान्य D24 कुण्डली प्राप्त भए पनि प्रत्येक हालका अवधि स्वामीको अद्वितीय स्थिति उपलब्ध छैन; D24 स्थिति अनुमान गरिँदैन।',
  } : {
    en: 'A validated D2 chart was returned, but a unique placement for each current period lord is unavailable; no D2 placement is inferred.',
    ne: 'मान्य D2 कुण्डली प्राप्त भए पनि प्रत्येक हालका अवधि स्वामीको अद्वितीय स्थिति उपलब्ध छैन; D2 स्थिति अनुमान गरिँदैन।',
  };
  return division === 'D24' ? {
    en: `Returned D24 learning context only: ${facts.join('; ')}. This chart is not an independent Dasha trigger.`,
    ne: `प्राप्त D24 अध्ययन सन्दर्भ मात्र: ${facts.join('; ')}। यो कुण्डली स्वतन्त्र दशा सक्रियकर्ता होइन।`,
  } : {
    en: `Returned D2 resource context only: ${facts.join('; ')}. This chart is not an independent Dasha trigger.`,
    ne: `प्राप्त D2 स्रोत सन्दर्भ मात्र: ${facts.join('; ')}। यो कुण्डली स्वतन्त्र दशा सक्रियकर्ता होइन।`,
  };
};

const buildTopicOutlook = (report, topic, evidence) => {
  if (evidence.error) return { ...evidence.error, sources: topic.links };
  const { current, periodEvidence } = evidence;
  const linkedHouses = topic.d1Houses;
  const d1Links = [...new Set(periodEvidence.flatMap(({ period, placement, ownedHouses }) => [
    ...(linkedHouses.includes(placement.house) ? [`${period.lord} occupies D1 House ${placement.house}`] : []),
    ...ownedHouses.filter((house) => linkedHouses.includes(house)).map((house) => `${period.lord} rules D1 House ${house}`),
  ]))];
  const factsEn = periodEvidence.map(periodLordFact).map((item) => item.en);
  const factsNe = periodEvidence.map(periodLordFact).map((item) => item.ne);
  const stack = `${current.mahadasha.lord} / ${current.antardasha.lord}`;
  const summary = d1Links.length
    ? {
      en: `At this report’s calculation snapshot, the current Vimshottari Mahadasha / Antardasha is ${stack}. ${factsEn.join('; ')}. ${topic.linkIntroEn} (${d1Links.join('; ')}), so the period may be read as a conditional emphasis on ${topic.subjectEn}. This does not state a particular result or event.`,
      ne: `यस प्रतिवेदनको गणना स्न्यापसटमा हालको विम्शोत्तरी महादशा / अन्तर्दशा ${stack} हो। ${factsNe.join('; ')}। ${topic.linkIntroNe} (${d1Links.join('; ')}), त्यसैले यस अवधिलाई ${topic.subjectNe} मा सशर्त जोडका रूपमा पढ्न सकिन्छ। यसले कुनै विशेष परिणाम वा घटना बताउँदैन।`,
    }
    : {
      en: `At this report’s calculation snapshot, the current Vimshottari Mahadasha / Antardasha is ${stack}. ${factsEn.join('; ')}. ${topic.noLinkEn}`,
      ne: `यस प्रतिवेदनको गणना स्न्यापसटमा हालको विम्शोत्तरी महादशा / अन्तर्दशा ${stack} हो। ${factsNe.join('; ')}। ${topic.noLinkNe}`,
    };

  return {
    status: 'available',
    stack,
    summary,
    d1Context: { en: topic.dashaContextEn, ne: topic.dashaContextNe },
    divisionalContext: buildVargaContext(report, topic.divisions[0], periodEvidence),
    disclosure: {
      en: `Deterministic, source-linked, non-AI conditional ${topic.title.en.toLowerCase()} theme; not an event, date, academic-result, money-amount, or financial-advice forecast. The classical framework considers additional chart factors, including strength and aspects/associations, which this view does not assess. ${topic.limitationEn} Local positions and Dasha timing are approximate and not ephemeris-certified.`,
      ne: `नियममा आधारित, स्रोत-सन्दर्भित, AI-विहीन सशर्त ${topic.title.ne} विषय हो; घटना, मिति, शैक्षिक नतिजा, धनराशि वा वित्तीय सल्लाहको भविष्यवाणी होइन। शास्त्रीय ढाँचाले ग्रहबल र दृष्टि/सम्बन्धसहित थप कुण्डली कारक विचार गर्छ, जसको यो दृश्यले मूल्याङ्कन गर्दैन। ${topic.limitationNe} स्थानीय ग्रहस्थिति र दशा समय अनुमानित हुन्, इफेमेरिसबाट प्रमाणित छैनन्।`,
    },
    sources: topic.links,
  };
};

/**
 * Build bounded learning and wealth/resource themes from validated assigned report facts.
 * D1 current-period lord links are the only Dasha topic trigger; D24 and D2 are context only.
 */
export const buildJyotishaTopicOutlooks = (featureData) => {
  const report = buildJyotishaReportPreview(featureData, {});
  const evidence = resolveDashaEvidence(report);
  return {
    education: buildTopicOutlook(report, TOPICS.education, evidence),
    wealth: buildTopicOutlook(report, TOPICS.wealth, evidence),
  };
};
