import { env } from '../config/env.js';

const LANGUAGE_LABELS = {
  en: 'English',
  ne: 'Nepali (नेपाली)',
  hi: 'Hindi (हिन्दी)',
  sa: 'Sanskrit (संस्कृतम्)',
};

const CURATED_KNOWLEDGE_GRAPH = [
  {
    keywords: ['karma', 'duty', 'action', 'gita', 'fruit', 'stress', 'anxiety', 'work'],
    citations: [
      {
        source: 'Srimad Bhagavad Gita',
        reference: 'Chapter 2, Verse 47–48',
        sanskritSnippet: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन । योगस्थः कुरु कर्माणि सङ्गं त्यक्त्वा धनञ्जय ॥',
      },
    ],
    responses: {
      en: `In Vedic philosophy, **Karma Yoga** transforms ordinary work into liberating sadhana. Lord Sri Krishna counsels Arjuna in *Bhagavad Gita 2.47–48* to give 100% excellence and dharmic care to one's present duty (*Svadharma*) while offering all attachment to results at the feet of Ishvara (*Ishvararpana-buddhi*). When outcomes arrive—favorable or challenging—receive them with serene gratitude as *Prasada-buddhi*. This dual attitude immediately dissolves anxiety without diminishing diligence.`,
      ne: `वैदिक दर्शनमा **निष्काम कर्मयोग** ले साधारण कर्तव्यलाई पनि मोक्षदायी साधनामा रूपान्तरण गर्दछ। *श्रीमद्भगवद्गीता (२.४७–४८)* मा भगवान् श्रीकृष्ण भन्नुहुन्छ— आफ्नो स्वधर्म र कर्तव्यमा पूर्ण निष्ठा राख्नुहोस् तर फलको तृष्णा त्याग गरी प्रत्येक कर्म ईश्वरार्पण भावले गर्नुहोस्, र प्राप्त परिणामलाई "प्रसाद बुद्धि" ले स्वीकार्नुहोस्।`,
      hi: `सनातन दर्शन में **निष्काम कर्मयोग** प्रत्येक कर्तव्य को साधना बना देता है। *श्रीमद्भगवद्गीता (२.४७–४८)* के अनुसार अपने स्वधर्म का पूर्ण निष्ठा से पालन करें, किंतु फल की आसक्ति त्याग कर ईश्वरार्पण बुद्धि से कर्म करें तथा परिणाम को प्रसाद रूप में स्वीकारें।`,
      sa: `श्रीमद्भगवद्गीतायाम् (२.४७–४८) उक्तं यत् स्वधर्मपालने एव अधिकारः न तु फलतृष्णायाम्। ईश्वरार्पणबुद्ध्या कृतं कर्म चित्तशुद्धिं समत्वं च जनयति।`,
    },
  },
  {
    keywords: ['mantra', 'gayatri', 'japa', 'chant', 'meditation', 'peace', 'mind', 'dhyana'],
    citations: [
      {
        source: 'Rigveda Samhita & Yoga Sutras',
        reference: 'Rigveda 3.62.10 / Yoga Sutra 1.28',
        sanskritSnippet: 'तज्जपस्तदर्थभावनम् ॥ १.२८ ॥',
      },
    ],
    responses: {
      en: `Maharshi Patanjali summarizes the secret of Mantra Sadhana in three words: **"Taj-japas tad-artha-bhavanam"** (*Yoga Sutra 1.28*)—rhythmic repetition coupled with contemplative absorption in the Divine meaning of the mantra. Begin with 3 rounds of gentle *Nadi Shodhana* pranayama, light a lamp if convenient, sit facing East or North on a natural mat, and chant *Gayatri Mantra*, *Om Namah Shivaya*, or *Om Namo Bhagavate Vasudevaya* for 27 or 108 beads at the same hour daily (*Sandhya*).`,
      ne: `महर्षि पतञ्जलिले योगसूत्र (१.२८) मा मन्त्र साधनाको रहस्य बताउनुभएको छ— **"तज्जपस्तदर्थभावनम्"** अर्थात् मन्त्रको लयबद्ध जपका साथै त्यसको दिव्य अर्थमा चित्त एकाग्र गर्नु। प्रतिदिन निश्चित समयमा आसनमा बसी ३ पटक प्राणायाम गरी गायत्री वा पञ्चाक्षर/द्वादशाक्षर मन्त्र १०८ पटक जप गर्नु अत्यन्त शान्तिदायी हुन्छ।`,
      hi: `महर्षि पतंजलि ने योगसूत्र (१.२८) में मंत्र साधना का सूत्र दिया है— **"तज्जपस्तदर्थभावनम्"** अर्थात् मंत्र का जप उसके दिव्य अर्थ की भावना के साथ करना चाहिए। प्रतिदिन निश्चित संध्या समय पर प्राणायाम पूर्वक २७ या १०८ बार जप करने से मन स्वतः शांत व एकाग्र होता है।`,
      sa: `पातञ्जलयोगसूत्रे (१.२८) उक्तं "तज्जपस्तदर्थभावनम्" इति। प्रतिदिनं नियतकाले प्राणायामपूर्वकम् अष्टोत्तरशतवारं मन्त्रजपः अन्तःकरणप्रसादं ददाति।`,
    },
  },
  {
    keywords: ['ekadashi', 'fast', 'purnima', 'amavasya', 'calendar', 'patro', 'tithi'],
    citations: [
      {
        source: 'Padma Purana & Surya Siddhanta',
        reference: 'Kala-Ganana / Ekadashi Mahatmya',
        sanskritSnippet: 'तिथिर्विष्णुस्तथा वारो नक्षत्रं विष्णुरेव च । योगश्च करणं चैव सर्वं विष्णुमयं जगत् ॥',
      },
    ],
    responses: {
      en: `The Vedic **Panchanga** ("five limbs" of sacred time) tracks **Tithi** (lunar day), **Vara** (solar weekday), **Nakshatra** (stellar mansion), **Yoga**, and **Karana**. **Ekadashi** (the 11th Tithi of Shukla and Krishna Paksha) harmonizes bodily prana and mental clarity through sattvic fasting (*Upavasa*) and scriptural *Svadhyaya*. **Purnima** supports fullness of devotion (*Satyanarayana Puja*, Dhyana), while **Amavasya** honors ancestors (*Pitri Tarpana*) and inward silence.`,
      ne: `वैदिक **पञ्चाङ्ग** का पाँच अङ्ग— तिथि, बार, नक्षत्र, योग र करण— ले ब्रह्माण्डीय कालचक्रसँग मानव जीवनलाई जोड्दछन्। **एकादशी** मा उपवास र हरिस्मरण, **पूर्णिमा** मा सत्यनारायण पूजा र ध्यान, तथा **औंसी (अमावस्या)** मा पितृ तर्पण र मौन चिन्तनको विशेष शास्त्रीय महत्त्व छ।`,
      hi: `वैदिक **पंचांग** के पाँच अंग— तिथि, वार, नक्षत्र, योग और करण— समय की आध्यात्मिक गुणवत्ता दर्शाते हैं। **एकादशी** उपवास व स्वाध्याय हेतु, **पूर्णिमा** सत्यनारायण पूजन व ध्यान हेतु, तथा **अमावस्या** पितृ तर्पण व आत्मचिंतन हेतु विशेष फलदायी है।`,
      sa: `तिथिर्वारश्च नक्षत्रं योगः करणमेव च इति पञ्चाङ्गम्। एकादश्याम् उपवासः, पौर्णमास्यां सत्यनारायणार्चनं, अमावास्यायां च पितृतर्पणं विहितम्।`,
    },
  },
  {
    keywords: ['tantra', 'agama', 'yantra', 'kundalini', 'shakti', 'shiva'],
    citations: [
      {
        source: 'Kamika Agama & Soundarya Lahari',
        reference: 'Chatushpada Vidhi',
        sanskritSnippet: 'शिवः शक्त्या युक्तो यदि भवति शक्तः प्रभवितुम् ।',
      },
    ],
    responses: {
      en: `In authentic Hindu tradition, **Agama and Tantra Shastra** represent the sacred liturgical, architectural, and yogic science of Shiva-Shakti and Vishnu-Sri—structured into *Jnana* (philosophy), *Yoga* (inner meditation), *Kriya* (temple consecration & puja), and *Charya* (ethical observance). Genuine Tantric practice is deeply reverent, disciplined, sattvic, and rooted in *Acharya-parampara* rather than sensationalism.`,
      ne: `प्रामाणिक सनातन परम्परामा **आगम र तन्त्रशास्त्र** ज्ञान, योग, क्रिया र चर्या गरी चार पादमा प्रतिष्ठित पवित्र शास्त्र हुन्। देवालय वास्तुकला, प्राणप्रतिष्ठा, यन्त्रार्चन र शिव-शक्ति अद्वैत साधना सदाचार र गुरु-परम्पराको मर्यादामा आधारित हुन्छन्।`,
      hi: `प्रामाणिक सनातन परंपरा में **आगम एवं तंत्र शास्त्र** ज्ञान, योग, क्रिया और चर्या पादों में निबद्ध पवित्र उपासना विज्ञान हैं, जो सदाचार, पवित्रता एवं गुरु-परंपरा की मर्यादा पर प्रतिष्ठित हैं।`,
      sa: `आगमतन्त्रशास्त्रं ज्ञानयोगक्रियाचर्यापादैः समन्वितं देवालयार्चनशिवशक्त्युपासनाविज्ञानम् अस्ति।`,
    },
  },
];

export const generateSpiritualResponse = async ({ question, language = 'en' }) => {
  // Live Gemini API integration if AI_API_KEY is configured
  if (env.ai.apiKey && env.ai.apiKey.trim() !== '') {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${env.ai.model}:generateContent?key=${env.ai.apiKey}`;
      const systemPrompt = `You are Veda Mitra, the scholarly AI Spiritual Assistant of VEDA DHARMA. Answer respectfully, accurately, and responsibly grounded in Vedas, Upanishads, Bhagavad Gita, Puranas, Jyotisha, Puja Paddhati, Yoga, and Agama traditions. Respond in ${LANGUAGE_LABELS[language] || 'English'}. Include 1-2 authentic Sanskrit shloka citations where helpful, and remind users to consult verified Acharyas/Pandits for complex personal samskaras.`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\nSeeker Question: ${question}` }],
            },
          ],
        }),
      });
      if (resp.ok) {
        const json = await resp.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return {
            answer: text,
            citations: [
              {
                source: 'Veda Mitra Live Shastric Synthesis',
                reference: env.ai.model,
                sanskritSnippet: 'सत्यं वद । धर्मं चर । स्वाध्यायान्मा प्रमदः ॥ (तैत्तिरीयोपनिषद् १.११)',
              },
            ],
            modelUsed: env.ai.model,
          };
        }
      }
    } catch {
      // Gracefully fall back to curated shastric engine
    }
  }

  const lowerQ = question.toLowerCase();
  const matched = CURATED_KNOWLEDGE_GRAPH.find((node) =>
    node.keywords.some((kw) => lowerQ.includes(kw))
  );

  if (matched) {
    return {
      answer: matched.responses[language] || matched.responses.en,
      citations: matched.citations,
      modelUsed: 'veda-mitra-shastric-engine-v1',
    };
  }

  const defaultAnswers = {
    en: `Namaste! Regarding **"${question}"**: In Sanatana Dharma, spiritual inquiry (*Jijnasa*) rests on the harmony of **Shruti** (timeless Vedic revelation), **Yukti** (clear reason), and **Anubhava** (direct meditative experience). The *Taittiriya Upanishad (1.11)* guides every seeker with the foundational maxim: *"Satyam vada, Dharmam chara, Svadhyayan ma pramadah"*—Speak Truth, walk in Dharma, and never neglect sacred self-study. You can explore related verses in our Scripture & Mantra Libraries or schedule a personalized guidance session with a verified Acharya.`,
    ne: `नमस्ते! तपाईंको जिज्ञासा **"${question}"** का सन्दर्भमा: सनातन धर्ममा आध्यात्मिक सत्यको खोज **श्रुति** (वैदिक प्रमाण), **युक्ति** (विवेकपूर्ण विचार) र **अनुभव** (साधनाजन्य साक्षात्कार) को समन्वयमा आधारित छ। *तैत्तिरीयोपनिषद् (१.११)* ले उपदेश दिन्छ— *"सत्यं वद, धर्मं चर, स्वाध्यायान्मा प्रमदः"*। थप गहिरो अध्ययनका लागि वेद-धर्मको शास्त्र पुस्तकालय वा प्रमाणित आचार्यसँग परामर्श लिन सक्नुहुन्छ।`,
    hi: `नमस्ते! आपकी जिज्ञासा **"${question}"** के संदर्भ में: सनातन धर्म में तत्त्व-जिज्ञासा **श्रुति**, **युक्ति** और **अनुभव** के समन्वय पर आधारित है। *तैत्तिरीयोपनिषद् (१.११)* का पावन सूत्र है— *"सत्यं वद, धर्मं चर, स्वाध्यायान्मा प्रमदः"* (सत्य बोलो, धर्म का आचरण करो और स्वाध्याय में प्रमाद मत करो)।`,
    sa: `नमस्ते! भवतः जिज्ञासाविषये सनातनधर्मे श्रुति-युक्ति-अनुभवानां समन्वयः प्रमाणम्। तैत्तिरीयोपनिषदि (१.११) उपदिष्टम्— "सत्यं वद । धर्मं चर । स्वाध्यायान्मा प्रमदः ॥" इति।`,
  };

  return {
    answer: defaultAnswers[language] || defaultAnswers.en,
    citations: [
      {
        source: 'Taittiriya Upanishad',
        reference: 'Shiksha Valli 1.11',
        sanskritSnippet: 'सत्यं वद । धर्मं चर । स्वाध्यायान्मा प्रमदः ॥',
      },
    ],
    modelUsed: 'veda-mitra-shastric-engine-v1',
  };
};
