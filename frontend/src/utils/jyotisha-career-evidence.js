import { getAgeIndexedDashaTimeline } from './jyotisha-explorer-data.js';
import { buildJyotishaReportPreview } from './jyotisha-report-preview.js';
import { buildCurrentPratyantardashaContext } from './jyotisha-pratyantardasha-context.js';

export const CAREER_EVIDENCE_HOUSES = Object.freeze([1, 2, 3, 6, 9, 10, 11]);

const RASHIS = Object.freeze(['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']);
// Keep aligned with backend/src/services/jyotisha.service.js:RASHI_LORDS.
const RASHI_LORDS = Object.freeze(['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']);
const PLANETS = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']);
const FOCUS_PLANETS = Object.freeze(['Saturn', 'Sun', 'Mercury', 'Jupiter']);
const NAKSHATRAS = Object.freeze([
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
]);
const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);
const NOT_RETURNED = 'Not returned under the current server-side feature access.';
const CAREER_HOUSE_TOPICS = Object.freeze({
  1: { en: 'initiative and direction', ne: 'उद्यम र दिशा' },
  2: { en: 'resources and income', ne: 'स्रोत र आय' },
  3: { en: 'skills and sustained effort', ne: 'सीप र निरन्तर प्रयास' },
  6: { en: 'service and daily work', ne: 'सेवा र दैनिक काम' },
  9: { en: 'learning and guidance', ne: 'अध्ययन र मार्गदर्शन' },
  10: { en: 'profession and responsibility', ne: 'पेशा र जिम्मेवारी' },
  11: { en: 'networks and gains', ne: 'सम्पर्क र लाभ' },
});
const OUTLOOK_SOURCES = Object.freeze([
  { label: { en: 'BPHS Chapter 47, verses 2–3 · Dasha results depend on placement and strength', ne: 'BPHS अध्याय ४७, श्लोक २–३ · दशाफल स्थिति र बलमा निर्भर' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-47/' },
  { label: { en: 'BPHS Chapter 48, verses 1 and 8 · house-lord relations and placement conditions', ne: 'BPHS अध्याय ४८, श्लोक १ र ८ · भाव-स्वामी सम्बन्ध र स्थिति अवस्था' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-48/' },
  { label: { en: 'BPHS Chapter 48, verse 9 · tenth-lord Dasha with fifth/ninth-lord association', ne: 'BPHS अध्याय ४८, श्लोक ९ · पञ्चम/नवम भाव स्वामीसँग दशमेश दशा सम्बन्ध' }, url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-48/verse-9/' },
  { label: { en: 'Phaladeepika Chapter 15 · house indications', ne: 'फलदीपिका अध्याय १५ · भाव संकेत' }, url: 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621587.html' },
  { label: { en: 'Phaladeepika Chapter 20 · Mahadasha indications', ne: 'फलदीपिका अध्याय २० · महादशा संकेत' }, url: 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621592.html' },
  { label: { en: 'Phaladeepika Chapter 21 · Dasha/Bhukti results', ne: 'फलदीपिका अध्याय २१ · दशा/भुक्ति फल' }, url: 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621593.html' },
  { label: { en: 'BPHS Chapter 7 · D10 power/position scope', ne: 'BPHS अध्याय ७ · D10 शक्ति/पदको विषय' }, url: 'https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt' },
]);

const uniqueHouseForPlanet = (chart, planet) => {
  const matches = chart?.houses?.filter((house) => Array.isArray(house.planets) && house.planets.includes(planet)) || [];
  return matches.length === 1 ? matches[0] : null;
};

const joinEnglish = (values) => values.length < 2 ? (values[0] || '') : values.length === 2 ? `${values[0]} and ${values[1]}` : `${values.slice(0, -1).join(', ')}, and ${values.at(-1)}`;
const joinNepali = (values) => values.length < 2 ? (values[0] || '') : `${values.slice(0, -1).join(', ')} र ${values.at(-1)}`;

const d1HouseLord = (chart, houseNumber) => {
  const house = chart?.houses?.find((item) => item.house === houseNumber);
  if (!house || !Number.isInteger(house.signIndex) || house.signIndex < 0 || house.signIndex > 11) return null;
  const lord = RASHI_LORDS[house.signIndex];
  const placement = uniqueHouseForPlanet(chart, lord);
  return placement ? { houseNumber, lord, placementHouse: placement.house } : null;
};

const buildSourceHouseLordCondition = (d1, mahadashaLord) => {
  const tenth = d1HouseLord(d1, 10);
  const fifth = d1HouseLord(d1, 5);
  const ninth = d1HouseLord(d1, 9);
  if (!tenth || !fifth || !ninth) return {
    status: 'insufficient_data',
    en: 'The returned D1 does not provide a unique house lord and placement for Houses 5, 9, and 10, so the BPHS Chapter 48, verse 9 condition cannot be checked. No outcome is inferred.',
    ne: 'प्राप्त D1 मा भाव 5, 9 र 10 का अद्वितीय स्वामी तथा स्थिति उपलब्ध नभएकाले BPHS अध्याय 48, श्लोक 9 को अवस्था जाँच्न सकिँदैन। कुनै परिणाम अनुमान गरिँदैन।',
  };
  if (mahadashaLord !== tenth.lord) return {
    status: 'not_present',
    en: `The current Mahadasha lord ${mahadashaLord} is not the returned D1 tenth-house lord ${tenth.lord}; the BPHS Chapter 48, verse 9 condition is not present for this Mahadasha. Its absence is not adverse evidence, and no outcome is inferred.`,
    ne: `हालका महादशा स्वामी ${mahadashaLord} प्राप्त D1 दशम भावका स्वामी ${tenth.lord} होइनन्; यस महादशामा BPHS अध्याय 48, श्लोक 9 को अवस्था देखिएको छैन। यसको अनुपस्थितिलाई प्रतिकूल प्रमाण मानिँदैन र कुनै परिणाम अनुमान गरिँदैन।`,
  };
  const associations = [fifth, ninth]
    .filter((houseLord) => houseLord.lord !== tenth.lord && houseLord.placementHouse === tenth.placementHouse);
  if (!associations.length) return {
    status: 'unconfirmed',
    en: `The current Mahadasha lord ${mahadashaLord} is the D1 tenth-house lord, but the returned D1 does not show same-house co-occupation with the fifth- or ninth-house lord. This narrow check cannot confirm the BPHS Chapter 48, verse 9 association condition; other forms of association are not assessed. No outcome is inferred.`,
    ne: `हालका महादशा स्वामी ${mahadashaLord} D1 दशम भावका स्वामी हुन्, तर प्राप्त D1 मा पाँचौँ वा नवौँ भावका स्वामीसँग एउटै भावमा सहस्थिति देखिँदैन। यो सीमित जाँचले BPHS अध्याय 48, श्लोक 9 को सम्बन्ध अवस्था पुष्टि गर्न सक्दैन; अन्य प्रकारका सम्बन्ध मूल्याङ्कन गरिएका छैनन्। कुनै परिणाम अनुमान गरिँदैन।`,
  };
  const associationsEn = associations.map(({ houseNumber, lord }) => `${lord} (lord of D1 House ${houseNumber})`);
  const associationsNe = associations.map(({ houseNumber, lord }) => `D1 भाव ${houseNumber} का स्वामी ${lord}`);
  const sourceDescriptionsEn = associations.map(({ houseNumber }) => houseNumber === 5
    ? 'the fifth-house-lord association as auspicious'
    : 'the ninth-house-lord association as exceedingly auspicious');
  const sourceDescriptionsNe = associations.map(({ houseNumber }) => houseNumber === 5
    ? 'पञ्चम भावका स्वामीसँगको सम्बन्धलाई शुभ'
    : 'नवम भावका स्वामीसँगको सम्बन्धलाई अत्यन्त शुभ');
  return {
    status: 'matched',
    en: `The returned D1 shows current Mahadasha lord ${mahadashaLord} (lord of D1 House 10) co-occupying D1 House ${tenth.placementHouse} with ${joinEnglish(associationsEn)}. BPHS Chapter 48, verse 9 describes ${joinEnglish(sourceDescriptionsEn)}. This source-specific check recognizes same-house D1 co-occupation only; it does not assess planetary strength or Shadbala, aspects, other associations, or a specific career event or outcome.`,
    ne: `प्राप्त D1 अनुसार हालका महादशा स्वामी ${mahadashaLord} (D1 भाव 10 का स्वामी) D1 भाव ${tenth.placementHouse} मा ${joinNepali(associationsNe)} सँग सहस्थित छन्। BPHS अध्याय 48, श्लोक 9 ले ${joinNepali(sourceDescriptionsNe)} भनी वर्णन गर्छ। यो स्रोत-विशिष्ट जाँचले D1 को एउटै भावमा सहस्थिति मात्र पहिचान गर्छ; यसले ग्रहबल वा षड्बल, दृष्टि, अन्य सम्बन्ध, वा विशेष करियर घटना/परिणामको मूल्याङ्कन गर्दैन।`,
  };
};

const buildDashaOutlook = (report) => {
  const d1 = report.divisionalCharts.find((chart) => chart.division === 'D1');
  const current = report.vimshottariDasha?.current;
  if (!d1 || !current || report.planetaryPositions.length !== PLANETS.length) {
    return {
      status: 'insufficient_data',
      reason: {
        en: 'This conditional reading appears only when the current Vimshottari periods, a validated D1 chart, and the period lords’ Rashi and Nakshatra fields are all included in this report view.',
        ne: 'हालका विम्शोत्तरी अवधि, मान्य D1 कुण्डली र अवधि स्वामीका राशि तथा नक्षत्र विवरण यो प्रतिवेदन दृश्यमा सबै उपलब्ध हुँदा मात्र यो सशर्त पठन देखाइन्छ।',
      },
      sources: OUTLOOK_SOURCES,
    };
  }

  const positionsByPlanet = new Map(report.planetaryPositions.map((planet) => [planet.name, planet]));
  const currentPeriods = [current.mahadasha, current.antardasha];
  const periodEvidence = [];
  for (const period of currentPeriods) {
    if (!period || !DASHA_LORDS.has(period.lord)) {
      return { status: 'insufficient_data', reason: { en: 'A valid current Vimshottari Mahadasha and Antardasha were not returned.', ne: 'मान्य हालको विम्शोत्तरी महादशा र अन्तर्दशा प्राप्त भएन।' }, sources: OUTLOOK_SOURCES };
    }
    const position = positionsByPlanet.get(period.lord);
    const placement = uniqueHouseForPlanet(d1, period.lord);
    if (!position || !position.sign || !position.nakshatra || !placement) {
      return {
        status: 'insufficient_data',
        reason: {
          en: 'Rashi, Nakshatra, or a unique D1 placement is missing for one of the returned period lords; no career theme is inferred.',
          ne: 'प्राप्त अवधि स्वामीमध्ये कुनै एकको राशि, नक्षत्र वा अद्वितीय D1 स्थिति उपलब्ध छैन; करियर विषय अनुमान गरिँदैन।',
        },
        sources: OUTLOOK_SOURCES,
      };
    }
    if (position.sign !== placement.sign || (position.house != null && position.house !== placement.house)) {
      return {
        status: 'contradictory_data',
        reason: {
          en: `The returned D1 placement and planetary position disagree for ${period.lord}; no career reading is shown.`,
          ne: `${period.lord} का लागि प्राप्त D1 स्थिति र ग्रहस्थितिबीच मेल छैन; करियर पठन देखाइँदैन।`,
        },
        sources: OUTLOOK_SOURCES,
      };
    }
    const ownedHouses = d1.houses
      .filter((house) => RASHI_LORDS[house.signIndex] === period.lord)
      .map((house) => house.house);
    periodEvidence.push({ period, position, placement, ownedHouses });
  }

  const sourceHouseLordCondition = buildSourceHouseLordCondition(d1, current.mahadasha.lord);
  const linkedCareerHouses = [...new Set(periodEvidence.flatMap(({ placement, ownedHouses }) => [placement.house, ...ownedHouses]))]
    .filter((house) => Object.hasOwn(CAREER_HOUSE_TOPICS, house))
    .sort((left, right) => left - right);
  const periodCareerFactors = periodEvidence.map(({ period, placement, ownedHouses }, index) => {
    const roleEn = index === 0 ? 'Mahadasha' : 'Antardasha';
    const roleNe = index === 0 ? 'महादशा' : 'अन्तर्दशा';
    const linkedHouses = [...new Set([placement.house, ...ownedHouses])]
      .filter((house) => Object.hasOwn(CAREER_HOUSE_TOPICS, house))
      .sort((left, right) => left - right);
    const linksEn = linkedHouses.map((house) => `House ${house} (${CAREER_HOUSE_TOPICS[house].en})`);
    const linksNe = linkedHouses.map((house) => `भाव ${house} (${CAREER_HOUSE_TOPICS[house].ne})`);
    return {
      hasLink: linkedHouses.length > 0,
      en: linkedHouses.length
        ? `${roleEn} lord ${period.lord}: direct D1 career-house link(s): ${linksEn.join('; ')}.`
        : `${roleEn} lord ${period.lord}: no direct D1 link to the career houses used here.`,
      ne: linkedHouses.length
        ? `${roleNe} स्वामी ${period.lord}: प्रत्यक्ष D1 करियर-भाव सम्बन्ध: ${linksNe.join('; ')}।`
        : `${roleNe} स्वामी ${period.lord}: यहाँ प्रयोग गरिएका करियर भावसँग प्रत्यक्ष D1 सम्बन्ध छैन।`,
    };
  });
  const linkedPeriodCount = periodCareerFactors.filter((item) => item.hasLink).length;
  const periodFactorQualification = linkedPeriodCount === 2
    ? {
      en: 'Both lords have links within this limited factor set; this supports only a conditional career-theme emphasis, not a favorable or adverse outcome.',
      ne: 'यस सीमित कारक समूहमा दुवै स्वामीका सम्बन्ध छन्; यसले सशर्त करियर-विषयक जोड मात्र जनाउँछ, अनुकूल वा प्रतिकूल परिणाम होइन।',
    }
    : linkedPeriodCount === 1
      ? {
        en: 'Only one lord has a direct career-house link, so the career evidence is partial. The other lord’s missing link is not evidence of an opposite or adverse result.',
        ne: 'एउटा स्वामीसँग मात्र प्रत्यक्ष करियर-भाव सम्बन्ध छ, त्यसैले करियरसम्बन्धी प्रमाण आंशिक छ। अर्को स्वामीको सम्बन्ध नदेखिनु विपरीत वा प्रतिकूल परिणामको प्रमाण होइन।',
      }
      : {
        en: 'Neither lord has a direct career-house link in this factor set; no career-specific emphasis is stated. This is not an adverse or opposite-outcome finding.',
        ne: 'यस कारक समूहमा कुनै पनि स्वामीको प्रत्यक्ष करियर-भाव सम्बन्ध छैन; करियर-विशेष जोड बताइएको छैन। यो प्रतिकूल वा विपरीत परिणामको निष्कर्ष होइन।',
      };
  const periodFactors = {
    en: `${periodCareerFactors.map((item) => item.en).join(' ')} ${periodFactorQualification.en}`,
    ne: `${periodCareerFactors.map((item) => item.ne).join(' ')} ${periodFactorQualification.ne}`,
  };
  const topicsEn = linkedCareerHouses.map((house) => CAREER_HOUSE_TOPICS[house].en);
  const topicsNe = linkedCareerHouses.map((house) => CAREER_HOUSE_TOPICS[house].ne);
  const stack = [current.mahadasha.lord, current.antardasha.lord, current.pratyantardasha?.lord].filter(Boolean).join(' / ');
  const describeLord = ({ period, position, placement, ownedHouses }) => {
    const ownershipEn = ownedHouses.length ? `rules D1 House${ownedHouses.length === 1 ? '' : 's'} ${ownedHouses.join(', ')}` : 'has no D1 sign-based house ownership assigned in this model';
    const ownershipNe = ownedHouses.length ? `D1 भाव ${ownedHouses.join(', ')} को स्वामी हो` : 'यो मोडेलमा D1 राशिमा आधारित भाव स्वामित्व दिइएको छैन';
    return {
      en: `${period.lord} is in ${position.sign} / ${position.nakshatra}, D1 House ${placement.house}, and ${ownershipEn}`,
      ne: `${period.lord} ${position.sign} राशि / ${position.nakshatra} नक्षत्रमा, D1 भाव ${placement.house} मा छ र ${ownershipNe}`,
    };
  };
  const mahaFact = describeLord(periodEvidence[0]);
  const antarFact = describeLord(periodEvidence[1]);
  const d10 = report.divisionalCharts.find((chart) => chart.division === 'D10');
  const d10Facts = d10 ? periodEvidence.map(({ period }) => {
    const house = uniqueHouseForPlanet(d10, period.lord);
    return house ? `${period.lord} · House ${house.house} · ${house.sign}` : null;
  }).filter(Boolean) : [];
  const d10Context = d10
    ? d10Facts.length === periodEvidence.length
      ? {
        en: `Returned D10 (profession/position context): ${d10Facts.join('; ')}. This is chart context only; the reviewed sources do not establish a universal rule that activates each varga placement as a Dasha result.`,
        ne: `प्राप्त D10 (पेशा/पदको सन्दर्भ): ${d10Facts.join('; ')}। यो कुण्डली सन्दर्भ मात्र हो; समीक्षा गरिएका स्रोतले प्रत्येक वर्गस्थितिलाई दशाफलका रूपमा सक्रिय गर्ने सार्वभौम नियम स्थापित गर्दैनन्।`,
      }
      : {
        en: 'A validated D10 chart was returned, but it does not provide a unique placement for each period lord; no D10 context is inferred.',
        ne: 'मान्य D10 कुण्डली प्राप्त भए पनि प्रत्येक अवधि स्वामीको अद्वितीय स्थिति उपलब्ध छैन; D10 सन्दर्भ अनुमान गरिँदैन।',
      }
    : {
      en: 'No validated D10 chart was returned in this view; no divisional-chart context is inferred.',
      ne: 'यो दृश्यमा मान्य D10 कुण्डली प्राप्त भएन; वर्ग कुण्डलीको सन्दर्भ अनुमान गरिँदैन।',
    };
  const yogini = report.yoginiDasha
    ? {
      en: `Yogini facts returned here are numeric birth-period data (${report.yoginiDasha.birthNakshatraName} · ${report.yoginiDasha.birthMahadashaLord} · ${report.yoginiDasha.birthMahadashaBalanceYears} years remaining). They do not establish a validated current Yogini period or a chart-conditioned outcome, so they are not used to time this Vimshottari reading.`,
      ne: `यहाँ प्राप्त योगिनी तथ्य जन्म-अवधिका संख्यात्मक विवरण हुन् (${report.yoginiDasha.birthNakshatraName} · ${report.yoginiDasha.birthMahadashaLord} · ${report.yoginiDasha.birthMahadashaBalanceYears} वर्ष बाँकी)। यिनले मान्य हालको योगिनी अवधि वा कुण्डलीअनुसार शर्तबद्ध फल स्थापित गर्दैनन्, त्यसैले यो विम्शोत्तरी पठनको समय निर्धारणमा प्रयोग गरिँदैनन्।`,
    }
    : {
      en: 'No validated Yogini facts were returned in this view; no Yogini result is inferred.',
      ne: 'यो दृश्यमा मान्य योगिनी तथ्य प्राप्त भएन; योगिनी फल अनुमान गरिँदैन।',
    };
  const topicLineEn = topicsEn.length
    ? `Their returned D1 links touch ${joinEnglish(topicsEn)}, so this period may be read as a conditional emphasis on those career themes.`
    : 'The returned D1 placements do not link these two period lords to the career houses used by this reading, so no career-specific emphasis is stated.';
  const topicLineNe = topicsNe.length
    ? `D1 का प्राप्त सम्बन्धले ${joinNepali(topicsNe)} विषयलाई छुन्छन्, त्यसैले यो अवधिलाई ती करियर विषयमा सशर्त जोडका रूपमा पढ्न सकिन्छ।`
    : 'प्राप्त D1 स्थितिले यी दुई अवधि स्वामीलाई यस पठनका करियर भावसँग जोड्दैन, त्यसैले करियर-विशेष जोड बताइएको छैन।';
  const returnedFacts = {
    en: `At this report’s calculation snapshot, the returned Vimshottari stack is ${stack}. The Mahadasha lord ${mahaFact.en}; the Antardasha lord ${antarFact.en}.`,
    ne: `यस प्रतिवेदनको गणना स्न्यापसटमा प्राप्त विम्शोत्तरी क्रम ${stack} हो। महादशा स्वामी ${mahaFact.ne}; अन्तर्दशा स्वामी ${antarFact.ne}।`,
  };
  const interpretation = { en: topicLineEn, ne: topicLineNe };
  const summary = {
    en: `${returnedFacts.en} ${interpretation.en}`,
    ne: `${returnedFacts.ne} ${interpretation.ne}`,
  };

  return {
    status: 'available',
    stack,
    returnedFacts,
    interpretation,
    periodFactors,
    sourceHouseLordCondition,
    summary,
    pratyantardashaContext: buildCurrentPratyantardashaContext(report),
    d10Context,
    yoginiContext: yogini,
    disclosure: {
      en: 'This is a deterministic, source-linked, non-AI conditional career reading—not a promised event or a date-based forecast. The source-specific condition below checks only the returned D1 same-house tenth-lord association with the fifth- or ninth-house lord; it does not assess planetary strength/Shadbala, aspects, other associations, or a complete classical judgment. Nakshatra is shown as returned chart context, not as a standalone event rule. Local positions and Dasha timing are approximate and not ephemeris-certified.',
      ne: 'यो स्रोतसँग जोडिएको, नियममा आधारित, AI-विहीन सशर्त करियर पठन हो—निश्चित घटना वा मिति-आधारित भविष्यवाणी होइन। तलको स्रोत-विशिष्ट अवस्थाले D1 मा दशमेशको पञ्चम वा नवमेशसँग एउटै भावमा सहस्थिति मात्र जाँच्छ; यसले ग्रहबल/षड्बल, दृष्टि, अन्य सम्बन्ध वा पूर्ण शास्त्रीय मूल्याङ्कन गर्दैन। नक्षत्र प्राप्त कुण्डली सन्दर्भका रूपमा मात्र देखाइएको हो, छुट्टै घटना नियमका रूपमा होइन। स्थानीय ग्रहस्थिति र दशा समय अनुमानित हुन्, इफेमेरिसबाट प्रमाणित छैनन्।',
    },
    sources: OUTLOOK_SOURCES,
  };
};

const nakshatraAt = (longitude) => {
  const span = 360 / 27;
  const index = Math.min(26, Math.floor(longitude / span));
  const pada = Math.floor((longitude - index * span) / (span / 4)) + 1;
  return { name: NAKSHATRAS[index], pada };
};

const projectPlanetaryPositions = (source, d1Chart) => {
  if (!Array.isArray(source) || source.length !== PLANETS.length) return null;
  const byName = new Map();
  const d1HouseByPlanet = new Map(d1Chart?.houses.flatMap((house) => house.planets.map((planet) => [planet, house])) || []);

  for (const item of source) {
    if (!item || !PLANETS.includes(item.name) || byName.has(item.name)) return null;
    if (!Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) return null;
    const signIndex = Math.floor(item.longitude / 30);
    const expectedDegree = item.longitude - signIndex * 30;
    const nakshatra = nakshatraAt(item.longitude);
    if (item.signIndex !== signIndex || item.sign !== RASHIS[signIndex]) return null;
    if (!Number.isFinite(item.degreeInSign) || item.degreeInSign < 0 || item.degreeInSign >= 30 || Math.abs(item.degreeInSign - expectedDegree) > 0.00051) return null;
    if (item.signLord !== RASHI_LORDS[signIndex]) return null;
    if (item.nakshatra !== nakshatra.name || item.pada !== nakshatra.pada) return null;

    const d1House = d1HouseByPlanet.get(item.name) || null;
    if (d1Chart && (!d1House || d1House.signIndex !== signIndex)) return null;
    if (item.house != null && (!Number.isInteger(item.house) || item.house < 1 || item.house > 12 || (d1House && item.house !== d1House.house))) return null;
    byName.set(item.name, {
      name: item.name,
      longitude: item.longitude,
      signIndex,
      sign: RASHIS[signIndex],
      degreeInSign: item.degreeInSign,
      signLord: RASHI_LORDS[signIndex],
      nakshatra: nakshatra.name,
      pada: nakshatra.pada,
      house: d1House?.house ?? null,
    });
  }

  if (PLANETS.some((planet) => !byName.has(planet))) return null;
  return byName;
};

const placementIn = (chart, planet) => {
  const house = chart?.houses.find((item) => item.planets.includes(planet));
  return house ? { division: chart.division, house: house.house, sign: house.sign } : null;
};

const addAgeRange = (period, timeline) => {
  const match = timeline?.periods.find((item) => item.lord === period.lord && item.start === period.start && item.end === period.end);
  return {
    ...period,
    ageStartYears: match?.ageStartYears ?? null,
    ageEndYears: match?.ageEndYears ?? null,
  };
};

/**
 * Prepare a career-focused evidence index and a bounded conditional Dasha outlook from
 * the same validated projections used by the report preview. The outlook fails closed
 * unless the returned D1, Vimshottari, and period-lord Rashi/Nakshatra facts agree.
 */
export const buildJyotishaCareerEvidence = (featureData, { includeDashaOutlook = true } = {}) => {
  const report = buildJyotishaReportPreview(featureData, {});
  const charts = report.divisionalCharts;
  const d1Chart = charts.find((chart) => chart.division === 'D1') || null;
  const dashaTimeline = getAgeIndexedDashaTimeline(featureData);
  const planetaryPositions = projectPlanetaryPositions(featureData?.planetaryPositions, d1Chart);
  const houses = d1Chart
    ? CAREER_EVIDENCE_HOUSES.map((houseNumber) => {
      const house = d1Chart.houses.find((item) => item.house === houseNumber);
      if (!house) return null;
      return {
        house: house.house,
        sign: house.sign,
        signIndex: house.signIndex,
        lord: RASHI_LORDS[house.signIndex],
        planets: [...house.planets],
      };
    }).filter(Boolean)
    : [];

  const charaKarakas = report.charaKarakas?.length === 7
    ? report.charaKarakas.filter((item) => ['Atmakaraka', 'Amatyakaraka'].includes(item.role.key)).map((item) => ({
      role: item.role.key,
      planet: item.planet,
      sign: item.sign,
      degreeInSign: item.degreeInSign,
      house: item.house,
    }))
    : [];

  const focusNames = new Set(FOCUS_PLANETS);
  for (const house of houses) {
    focusNames.add(house.lord);
    for (const planet of house.planets) focusNames.add(planet);
  }
  for (const karaka of charaKarakas) focusNames.add(karaka.planet);
  const orderedFocusNames = PLANETS.filter((planet) => focusNames.has(planet));
  const planetEvidence = orderedFocusNames.map((planet) => ({
    planet,
    natal: planetaryPositions?.get(planet) || null,
    d1Placement: placementIn(d1Chart, planet),
    placements: charts.map((chart) => placementIn(chart, planet)).filter(Boolean),
  }));
  const currentTransitSnapshot = report.currentTransitSnapshot;
  const transitPositions = currentTransitSnapshot
    ? currentTransitSnapshot.positions.filter((item) => focusNames.has(item.name))
    : [];

  const dasha = report.vimshottariDasha;
  const dashaOutlook = includeDashaOutlook ? buildDashaOutlook(report) : null;
  const currentMahaEnd = dasha?.current?.mahadasha?.end ? Date.parse(dasha.current.mahadasha.end) : null;
  const upcomingMahadashas = dasha?.upcomingMahadashas
    .filter((period) => !Number.isFinite(currentMahaEnd) || Date.parse(period.start) >= currentMahaEnd)
    .map((period) => addAgeRange(period, dashaTimeline)) || [];

  return {
    houses,
    charts,
    d1Available: Boolean(d1Chart),
    d9Available: charts.some((chart) => chart.division === 'D9'),
    d10Available: charts.some((chart) => chart.division === 'D10'),
    otherCharts: charts.filter((chart) => !['D1', 'D9', 'D10'].includes(chart.division)).map((chart) => chart.division),
    planetaryPositionsAvailable: Boolean(planetaryPositions),
    validatedPlanetaryPositions: planetaryPositions ? [...planetaryPositions.values()] : [],
    planets: planetEvidence,
    charaKarakas,
    yoginiDasha: report.yoginiDasha,
    dasha: dasha ? {
      asOf: dasha.asOf,
      currentSnapshotStatus: dasha.currentSnapshotStatus,
      current: dasha.current,
      upcomingMahadashas,
      ageIndexedTimelineAvailable: Boolean(dashaTimeline),
    } : null,
    dashaOutlook,
    currentTransitSnapshot: currentTransitSnapshot ? {
      calculatedAt: currentTransitSnapshot.calculatedAt,
      positions: transitPositions,
    } : null,
    yogaStatus: 'Not calculated: classical yoga rules and exceptions have not been independently validated.',
    unavailable: NOT_RETURNED,
  };
};
