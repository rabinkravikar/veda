
export const SEED_USERS = [];

export const SEED_SCRIPTURES = [
  {
    _id: 'scr_gita',
    slug: 'bhagavad-gita',
    title: {
      en: 'Srimad Bhagavad Gita',
      ne: 'श्रीमद्भगवद्गीता',
      hi: 'श्रीमद्भगवद्गीता',
      sa: 'श्रीमद्भगवद्गीता (ब्रह्मविद्या)',
    },
    tradition: 'Smriti',
    classification: 'BhagavadGita',
    description: {
      en: 'The eternal 700-verse dialogue between Yogeshwara Sri Krishna and Arjuna on Karma Yoga, Bhakti Yoga, Jnana Yoga, and Svadharma.',
      ne: 'योगेश्वर श्रीकृष्ण र अर्जुनबीच कुरुक्षेत्रमा भएको कर्मयोग, भक्तियोग र ज्ञानयोगको शाश्वत संवाद।',
      hi: 'कुरुक्षेत्र में भगवान श्रीकृष्ण और अर्जुन के मध्य धर्म, कर्मयोग, भक्ति और आत्मज्ञान का शाश्वत संवाद।',
      sa: 'कुरुक्षेत्रे श्रीभगवदर्जुनयोः संवादरूपं सप्तश्लोकीमयं मोक्षशास्त्रम्।',
    },
    sageCompiler: 'Maharshi Krishna Dvaipayana Vyasa',
    totalChapters: 18,
    totalVerses: 700,
    isFeatured: true,
    chapters: [
      {
        number: 1,
        title: {
          en: 'Arjuna Vishada Yoga',
          ne: 'अर्जुनविषादयोग',
          hi: 'अर्जुनविषादयोग',
          sa: 'अर्जुनविषादयोगः',
        },
        summary: {
          en: 'Arjuna beholds kinsmen arrayed on Kurukshetra and is overcome with moral anguish, preparing the ground for spiritual inquiry.',
          ne: 'कुरुक्षेत्रमा स्वजनहरूलाई देखेर अर्जुनको मनमा उत्पन्न भएको करुणा र धर्मसङ्कट।',
          hi: 'कुरुक्षेत्र में स्वजनों को देखकर अर्जुन का विषाद एवं आत्मजिज्ञासा का आरंभ।',
          sa: 'धर्मक्षेत्रे समवेतान् बन्धून् दृष्ट्वा पार्थस्य विषादः।',
        },
        versesCount: 47,
      },
      {
        number: 2,
        title: {
          en: 'Sankhya Yoga',
          ne: 'साङ्ख्ययोग',
          hi: 'सांख्ययोग',
          sa: 'साङ्ख्ययोगः',
        },
        summary: {
          en: 'Immortal nature of the Atman, Nishkama Karma (selfless action without attachment to fruits), and traits of the Sthitaprajna.',
          ne: 'आत्माको अमरत्व, निष्काम कर्मयोगको सिद्धान्त र स्थितप्रज्ञको लक्षण।',
          hi: 'आत्मा की अमरता, निष्काम कर्मयोग तथा स्थितप्रज्ञ पुरुष के लक्षण।',
          sa: 'आत्मनः नित्यत्वं निष्कामकर्मयोगः स्थितप्रज्ञलक्षणं च।',
        },
        versesCount: 72,
      },
      {
        number: 4,
        title: {
          en: 'Jnana Karma Sanyasa Yoga',
          ne: 'ज्ञानकर्मसंन्यासयोग',
          hi: 'ज्ञानकर्मसंन्यासयोग',
          sa: 'ज्ञानकर्मसंन्यासयोगः',
        },
        summary: {
          en: 'Divine lineage of Yoga, Avataric descent for establishing Dharma, and the purifying fire of transcendental knowledge.',
          ne: 'धर्म संस्थापनाका निम्ति दिव्य अवतार र ज्ञानयज्ञको महिमा।',
          hi: 'धर्म संस्थापना हेतु दिव्य अवतरण और ज्ञानरूपी अग्नि की महिमा।',
          sa: 'धर्मसंस्थापनार्थाय भगवतः अवताररहस्यं ज्ञानयज्ञश्च।',
        },
        versesCount: 42,
      },
    ],
  },
  {
    _id: 'scr_rigveda',
    slug: 'rigveda-samhita',
    title: {
      en: 'Rigveda Samhita',
      ne: 'ऋग्वेद संहिता',
      hi: 'ऋग्वेद संहिता',
      sa: 'ऋग्वेदसंहिता',
    },
    tradition: 'Shruti',
    classification: 'Rigveda',
    description: {
      en: 'The oldest sacred Shruti of humanity comprising 10 Mandalas and 1,028 Suktas invoking Agni, Indra, Savitr, Ushas, and Cosmic Rita.',
      ne: 'दश मण्डल र १,०२८ सूक्तहरूमा निबद्ध मानव सभ्यताकै प्राचीनतम अपौरुषेय श्रुति ग्रन्थ।',
      hi: 'दस मण्डलों एवं १,०२८ सूक्तों में संकलित सनातन श्रुति परम्परा का प्राचीनतम वेद।',
      sa: 'दशमण्डलात्मिका सहस्राधिकसूक्तसमन्विता आद्या श्रुतिः।',
    },
    sageCompiler: 'Paila / Maharshi Vyasa',
    totalChapters: 10,
    totalVerses: 10552,
    isFeatured: true,
    chapters: [
      {
        number: 1,
        title: {
          en: 'First Mandala (Agni Sukta & Madhuchhanda Hymns)',
          ne: 'प्रथम मण्डल (अग्नि सूक्त)',
          hi: 'प्रथम मण्डल (अग्नि सूक्त)',
          sa: 'प्रथमं मण्डलम्',
        },
        summary: {
          en: 'Begins with Agnim Ile Purohitam, invoking the sacred fire of cosmic yajna and inner illumination.',
          ne: 'अग्निमीळे पुरोहितम् मन्त्रबाट आरम्भ हुने यज्ञीय र आध्यात्मिक सूक्तहरूको सङ्ग्रह।',
          hi: 'अग्निमीळे पुरोहितम् से आरम्भ होने वाले वैदिक सूक्त।',
          sa: 'अग्निमीळे पुरोहितमित्यादिभिः मन्त्रैः प्रारब्धं मण्डलम्।',
        },
        versesCount: 2006,
      },
      {
        number: 10,
        title: {
          en: 'Tenth Mandala (Nasadiya & Purusha Suktas)',
          ne: 'दशम मण्डल (नासदीय र पुरुष सूक्त)',
          hi: 'दशम मण्डल (नासदीय एवं पुरुष सूक्त)',
          sa: 'दशमं मण्डलम्',
        },
        summary: {
          en: 'Profound cosmological hymns including the Nasadiya Sukta, Purusha Sukta, Hiranyagarbha Sukta, and Samjnana Sukta.',
          ne: 'नासदीय सूक्त, पुरुष सूक्त, हिरण्यगर्भ र संज्ञान सूक्त जस्ता गहन दार्शनिक सूक्तहरू।',
          hi: 'नासदीय सूक्त, पुरुष सूक्त एवं संज्ञान सूक्त सहित ब्रह्माण्डीय दर्शन।',
          sa: 'नासदीयसूक्त-पुरुषसूक्त-संज्ञानसूक्तादिभिः अलङ्कृतं मण्डलम्।',
        },
        versesCount: 1754,
      },
    ],
  },
  {
    _id: 'scr_isha',
    slug: 'isha-upanishad',
    title: {
      en: 'Isha Upanishad (Ishavasya)',
      ne: 'ईशावास्योपनिषद्',
      hi: 'ईशावास्योपनिषद्',
      sa: 'ईशावास्योपनिषत्',
    },
    tradition: 'Shruti',
    classification: 'Upanishad',
    description: {
      en: 'The 40th chapter of the Shukla Yajurveda Samhita teaching the pervading unity of Ishvara and renunciation-in-action.',
      ne: 'शुक्ल यजुर्वेदको चालीसौं अध्यायमा अवस्थित अद्वैत दर्शन र त्यागपूर्वक भोगको उपदेश दिने प्रमुख उपनिषद्।',
      hi: 'शुक्ल यजुर्वेद संहिता का चालीसवाँ अध्याय जो ईश्वरीय सर्वव्यापकता और त्यागपूर्वक कर्म की शिक्षा देता है।',
      sa: 'शुक्लयजुर्वेदीयवाजसनेयसंहितायाः चत्वारिंशत्तमोऽध्यायः।',
    },
    sageCompiler: 'Sage Yajnavalkya Tradition',
    totalChapters: 1,
    totalVerses: 18,
    isFeatured: true,
    chapters: [
      {
        number: 1,
        title: {
          en: 'Eighteen Mantras of Integral Non-Duality',
          ne: 'अठार मन्त्रहरू',
          hi: 'अठारह मन्त्र',
          sa: 'अष्टादशमन्त्राः',
        },
        summary: {
          en: 'Synthesizes Vidya and Avidya, stillness and motion, revealing the luminous Purusha in the golden disc of Truth.',
          ne: 'विद्या र अविद्याको समन्वय तथा हिरण्मय पात्रले ढाकिएको सत्यको साक्षात्कार।',
          hi: 'विद्या और अविद्या का समन्वय तथा आत्मस्वरूप का दर्शन।',
          sa: 'ईशावास्यमिदं सर्वमिति ब्रह्मैकत्वप्रतिपादनम्।',
        },
        versesCount: 18,
      },
    ],
  },
  {
    _id: 'scr_shiva_purana',
    slug: 'shiva-mahapurana',
    title: {
      en: 'Sri Shiva Mahapurana',
      ne: 'श्रीशिवमहापुराण',
      hi: 'श्रीशिवमहापुराण',
      sa: 'श्रीशिवमहापुराणम्',
    },
    tradition: 'Purana',
    classification: 'Purana',
    description: {
      en: 'Sacred Mahapurana composed of seven Samhitas illuminating Shiva Tattva, Jyotirlinga glory, Panchakshara vidya, and Pashupata yoga.',
      ne: 'सप्त संहिताहरूमा विभाजित भगवान् सदाशिवको तत्त्वदर्शन, द्वादश ज्योतिर्लिङ्ग र पञ्चाक्षर विद्याको महाग्रन्थ।',
      hi: 'भगवान सदाशिव के तत्त्वज्ञान, द्वादश ज्योतिर्लिंग कथाओं एवं पंचाक्षर महिमा से युक्त महापुराण।',
      sa: 'सप्तसंहितात्मकं शिवतत्त्वज्योतिर्लिङ्गमाहात्म्यप्रतिपादकं महापुराणम्।',
    },
    sageCompiler: 'Maharshi Veda Vyasa',
    totalChapters: 7,
    totalVerses: 24000,
    isFeatured: true,
    chapters: [
      {
        number: 1,
        title: {
          en: 'Vidyeshwara Samhita',
          ne: 'विद्येश्वर संहिता',
          hi: 'विद्येश्वर संहिता',
          sa: 'विद्येश्वरसंहिता',
        },
        summary: {
          en: 'Sadhana of Pranava (Om), Shiva Linga worship, Rudraksha, and Vibhuti धारण.',
          ne: 'प्रणव साधना, शिवलिङ्ग पूजाविधि, रुद्राक्ष र भस्म धारणको महत्त्व।',
          hi: 'प्रणव साधना, शिवलिंग अर्चना, रुद्राक्ष एवं भस्म माहात्म्य।',
          sa: 'प्रणवपञ्चाक्षरमाहात्म्यं रुद्राक्षभस्मधारणविधिश्च।',
        },
        versesCount: 25,
      },
    ],
  },
];

export const SEED_SHLOKAS = [
  {
    _id: 'shl_gita_2_47',
    scriptureSlug: 'bhagavad-gita',
    chapterNumber: 2,
    verseNumber: 47,
    sanskritDevanagari:
      'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥ २.४७ ॥',
    transliterationIAST:
      'karmaṇy evādhikāras te mā phaleṣu kadācana |\nmā karma-phala-hetur bhūr mā te saṅgo ’stv akarmaṇi || 2.47 ||',
    padachheda:
      'कर्मणि (in prescribed duty) एव (alone) अधिकारः (right) ते (your) मा (never) फलेषु (in fruits) कदाचन (at any time)',
    translation: {
      en: 'You have a right to perform your sacred duty alone, never to its fruits. Let not the fruits of action be your motive, nor let your attachment be to inaction.',
      ne: 'तिम्रो अधिकार केवल कर्तव्य कर्म गर्नुमा मात्र छ, त्यसका फलहरूमा कहिल्यै छैन। तिमी कर्मफलको हेतु नबन र अकर्ममा पनि तिम्रो आसक्ति नहोस्।',
      hi: 'तुम्हारा अधिकार केवल कर्तव्य कर्म करने में ही है, उसके फलों में कभी नहीं। इसलिए तुम कर्मफल के हेतु मत बनो और तुम्हारी अकर्म में भी आसक्ति न हो।',
      sa: 'तव कर्मकरणे एव अधिकारः अस्ति, कदाचित् अपि फलेषु अधिकारः नास्ति; अकर्मणि अपि तव आसक्तिः मा भूत्।',
    },
    commentary: {
      en: 'This cornerstone verse of Karma Yoga harmonizes dynamic responsibility with inner equanimity (Samatvam), freeing the seeker from anxiety over outcomes.',
      ne: 'निष्काम कर्मयोगको यो मूल श्लोकले मानिसलाई फलको चिन्ताबाट मुक्त राख्दै पूर्ण एकाग्रता र समताभावका साथ कर्तव्य पालना गर्न प्रेरित गर्दछ।',
      hi: 'निष्काम कर्मयोग का यह आधारशिला श्लोक मनुष्य को फल की चिंता से मुक्त कर समत्व भाव में स्थापित करता है।',
      sa: 'निष्कामकर्मयोगस्य मूलभूतोऽयं श्लोकः अन्तःकरणशुद्धिद्वारा ज्ञाननिष्ठां सम्पादयति।',
    },
    chandas: 'Anushtubh',
    tags: ['Karma Yoga', 'Svadharma', 'Equanimity'],
    isFeaturedDaily: true,
  },
  {
    _id: 'shl_gita_4_7',
    scriptureSlug: 'bhagavad-gita',
    chapterNumber: 4,
    verseNumber: 7,
    sanskritDevanagari:
      'यदा यदा हि धर्मस्य ग्लानिर्भवति भारत ।\nअभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम् ॥ ४.७ ॥',
    transliterationIAST:
      'yadā yadā hi dharmasya glānir bhavati bhārata |\nabhyutthānam adharmasya tadātmānaṁ sṛjāmy aham || 4.7 ||',
    padachheda:
      'यदा यदा (whenever) हि (certainly) धर्मस्य (of Dharma) ग्लानिः (decline) भवति (occurs) तदा (then) आत्मानम् (Myself) सृजामि (manifest) अहम् (I)',
    translation: {
      en: 'Whenever there is a decline of Dharma, O Bharata, and an ascendancy of Adharma, then I manifest Myself.',
      ne: 'हे भारत! जब-जब धर्मको हानि र अधर्मको वृद्धि हुन्छ, तब-तब म आफ्ना दिव्य स्वरूपलाई प्रकट गर्दछु।',
      hi: 'हे भारत! जब-जब धर्म की हानि और अधर्म की वृद्धि होती है, तब-तब मैं अपने दिव्य रूप को प्रकट करता हूँ।',
      sa: 'हे भारत! यस्मिन् काले धर्मस्य ह्रासः अधर्मस्य च वृद्धिः जायते तदा अहं स्वात्मानं प्रादुर्भावयामि।',
    },
    commentary: {
      en: 'Reveals the cosmic law of Avatarana—Divine grace intervening to restore universal harmony (Rita and Dharma).',
      ne: 'सनातन धर्ममा ईश्वरीय अवतारको उद्देश्य सज्जनको रक्षा र धर्मको पुनःस्थापना हो भन्ने सत्य यहाँ स्पष्ट गरिएको छ।',
      hi: 'अवतारवाद का मूल सिद्धान्त जो विश्व-व्यवस्था और धर्म के संरक्षण का आश्वासन देता है।',
      sa: 'धर्मरक्षणाय भगवतो दिव्यावतरणरहस्यं प्रकाशयति।',
    },
    chandas: 'Anushtubh',
    tags: ['Dharma', 'Avatar', 'Bhakti'],
    isFeaturedDaily: false,
  },
  {
    _id: 'shl_isha_1',
    scriptureSlug: 'isha-upanishad',
    chapterNumber: 1,
    verseNumber: 1,
    sanskritDevanagari:
      'ईशावास्यमिदं सर्वं यत्किञ्च जगत्यां जगत् ।\nतेन त्यक्तेन भुञ्जीथा मा गृधः कस्यस्विद्धनम् ॥ १ ॥',
    transliterationIAST:
      'īśāvāsyam idaṁ sarvaṁ yat kiñca jagatyāṁ jagat |\ntena tyaktena bhuñjīthā mā gṛdhaḥ kasyasvid dhanam || 1 ||',
    padachheda:
      'ईशा (by the Lord) वास्यम् (pervaded) इदम् सर्वम् (all this) तेन त्यक्तेन (through detached renunciation) भुञ्जीथाः (partake/enjoy)',
    translation: {
      en: 'All this that moves in this moving universe is enveloped by Ishvara. Partake of it with sacred detachment; covet not anyone’s wealth.',
      ne: 'यस गतिशील जगत्मा जति पनि चराचर वस्तुहरू छन्, ती सबै ईश्वरद्वारा व्याप्त छन्। त्यसैले त्यागभावले उपभोग गर, कसैको धनमा लोभ नगर।',
      hi: 'इस गतिशील जगत् में जो कुछ भी है वह सब ईश्वर से व्याप्त है। अतः त्यागपूर्वक उसका भोग करो, किसी के धन की कामना मत करो।',
      sa: 'जगत्यां यत् किञ्चित् चराचरं वस्तु वर्तते तत् सर्वम् ईश्वरेण आच्छादनीयम्; अतः त्यागभावेन एव पालय।',
    },
    commentary: {
      en: 'Mahatma Gandhi remarked that even if all other scriptures perished, this single mantra could preserve the essence of Sanatana Dharma.',
      ne: 'समग्र उपनिषद् दर्शनको सार बोकेको यो प्रथम मन्त्रले आध्यात्मिक जीवन र सांसारिक कर्तव्यबीच अनुपम सन्तुलन सिकाउँछ।',
      hi: 'उपनिषद् वाङ्मय का मुकुटमणि मन्त्र जो संसार में ईश्वर-दर्शन और अपरिग्रह का मार्ग दिखाता है।',
      sa: 'सर्ववेदान्तसारभूतोऽयं मन्त्रः ईश्वरावास्यभावनया कर्मत्यागसमन्वयं बोधयति।',
    },
    chandas: 'Anushtubh',
    tags: ['Vedanta', 'Upanishad', 'Non-duality'],
    isFeaturedDaily: false,
  },
  {
    _id: 'shl_rig_1_1_1',
    scriptureSlug: 'rigveda-samhita',
    chapterNumber: 1,
    verseNumber: 1,
    sanskritDevanagari:
      'अग्निमीळे पुरोहितं यज्ञस्य देवमृत्विजम् ।\nहोतारं रत्नधातमम् ॥ १.१.१ ॥',
    transliterationIAST:
      'agnim īḷe purohitaṁ yajñasya devam ṛtvijam |\nhotāraṁ ratnadhātamam || 1.1.1 ||',
    padachheda:
      'अग्निम् (Agni, sacred flame) ईळे (I adore) पुरोहितम् (foremost guide) यज्ञस्य (of the Yajna) रत्नधातमम् (bestower of supreme spiritual treasures)',
    translation: {
      en: 'I adore Agni, the foremost guide, the luminous Divine priest of the Yajna, the invoker who bestows supreme spiritual treasures.',
      ne: 'म यज्ञका पुरोहित, दिव्य प्रकाशयुक्त ऋत्विज्, देवहरूका आह्वानकर्ता तथा श्रेष्ठ रत्न धारण गर्ने अग्निको स्तुति गर्दछु।',
      hi: 'मैं यज्ञ के पुरोहित, दिव्य प्रकाशमान ऋत्विज्, होता तथा श्रेष्ठ रत्नों को धारण करने वाले अग्निदेव की स्तुति करता हूँ।',
      sa: 'यज्ञस्य पुरोहितं द्योतमानं देवं होतारं रत्नधातमम् अग्निं स्तौमि।',
    },
    commentary: {
      en: 'The opening verse of the entire Vedic canon, celebrating Agni as both ritual flame and inner flame of awakened consciousness (Chit-Agni).',
      ne: 'समस्त वेद वाङ्मयको सर्वप्रथम मन्त्र जसले बाह्य यज्ञीय अग्नि र आन्तरिक चैतन्य-अग्नि दुवैको वन्दना गर्दछ।',
      hi: 'समग्र वैदिक साहित्य का प्रथम मन्त्र जो बाह्य यज्ञ एवं आंतरिक प्रज्ञा-अग्नि दोनों का आवाहन करता है।',
      sa: 'चतुर्णां वेदानामादिमन्त्रः चिदग्नेः स्तुतिरूपः।',
    },
    chandas: 'Gayatri',
    tags: ['Shruti', 'Agni', 'Yajna'],
    isFeaturedDaily: false,
  },
];

export const SEED_MANTRAS = [
  {
    _id: 'man_gayatri',
    slug: 'gayatri-mantra',
    title: {
      en: 'Savitri Gayatri Mantra',
      ne: 'सावित्री गायत्री महामन्त्र',
      hi: 'सावित्री गायत्री महामन्त्र',
      sa: 'सावित्रीगायत्रीमन्त्रः',
    },
    deity: 'Savitr (Solar Divine Illumination)',
    rishi: 'Brahmarshi Vishwamitra',
    chandas: 'Gayatri (24 syllables)',
    tradition: 'Vedic',
    sanskritText:
      'ॐ भूर्भुवः स्वः ।\nतत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि ।\nधियो यो नः प्रचोदयात् ॥',
    transliteration:
      'oṁ bhūr bhuvaḥ svaḥ |\ntat savitur vareṇyaṁ bhargo devasya dhīmahi |\ndhiyo yo naḥ pracodayāt ||',
    meaning: {
      en: 'We meditate upon the adorable, effulgent radiance of the Divine Creator Savitr across the three planes of existence; may That Supreme Lightillumine and awaken our intellect.',
      ne: 'तीन लोकमा व्याप्त सृष्टिकर्ता सविता देवको वरेण्य र तेजस्वी दिव्य ज्योतिलाई हामी ध्यान गर्दछौं; ती परमात्माले हाम्रो बुद्धिलाई सन्मार्गतर्फ प्रेरित गरून्।',
      hi: 'तीनों लोकों में व्याप्त उस सविता देव के वरेण्य एवं दिव्य तेज का हम ध्यान करते हैं; वे परमात्मा हमारी प्रज्ञा को सन्मार्ग में प्रेरित करें।',
      sa: 'सच्चिदानन्दस्वरूपस्य सवितुः देवस्य श्रेष्ठं पापनिवर्तकं तेजः ध्यायामः, यः अस्माकं बुद्धीः सन्मार्गे प्रेरयेत्।',
    },
    benefits: {
      en: 'Sharpens viveka (discernment), purifies the antahkarana (mind), and aligns daily awareness with cosmic Rita.',
      ne: 'बुद्धि, विवेक र एकाग्रताको विकास गरी अन्तःकरणलाई निर्मल बनाउँछ।',
      hi: 'विवेक-प्रज्ञा का जागरण, मन की शुद्धि तथा आध्यात्मिक तेज की वृद्धि।',
      sa: 'अन्तःकरणशुद्धिः प्रज्ञाप्रकर्षः ब्रह्मतेजोवृद्धिश्च।',
    },
    chantingRules: {
      en: 'Traditionally chanted during Pratah, Madhyahna, and Sayam Sandhya facing East or West after Achamana and Pranayama.',
      ne: 'प्रातः, मध्याह्न र सायं सन्ध्याकालमा आचमन र प्राणायाम पश्चात् जप गरिन्छ।',
      hi: 'प्रातः, मध्याह्न एवं सायं संध्याकाल में पवित्र आसन पर बैठकर जप करें।',
      sa: 'त्रिकालसन्ध्यायां शुचिर्भूत्वा प्राणायामपूर्वकं जपेत्।',
    },
    recommendedCount: 108,
  },
  {
    _id: 'man_mrityunjaya',
    slug: 'mahamrityunjaya-mantra',
    title: {
      en: 'Mahamrityunjaya Mantra (Tryambakam)',
      ne: 'महामृत्युञ्जय मन्त्र',
      hi: 'महामृत्युंजय मन्त्र',
      sa: 'महामृत्युञ्जयमन्त्रः',
    },
    deity: 'Sri Rudra / Tryambaka Shiva',
    rishi: 'Maharshi Vashishtha',
    chandas: 'Anushtubh',
    tradition: 'Vedic',
    sanskritText:
      'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम् ।\nउर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात् ॥',
    transliteration:
      'oṁ tryambakaṁ yajāmahe sugandhiṁ puṣṭi-vardhanam |\nurvārukam iva bandhanān mṛtyor mukṣīya mā ’mṛtāt ||',
    meaning: {
      en: 'We worship the Three-Eyed Lord Shiva, fragrant with grace and nourisher of all beings. Just as a ripe cucumber is effortlessly freed from its vine, may He liberate us from mortality—never from immortality.',
      ne: 'सुगन्धयुक्त र पुष्टिवर्धक त्रिनेत्रधारी भगवान् शिवको हामी आराधना गर्दछौं। पाकेको काँक्रो लताबाट सहजै छुटिएझैं हामीलाई मृत्युबन्धनबाट मुक्त गरी अमृतत्त्व प्रदान गरून्।',
      hi: 'हम सुगंधित एवं पुष्टिवर्धक त्रिनेत्रधारी भगवान शिव की आराधना करते हैं; पके फल की भांति हमें मृत्यु के बंधन से मुक्त कर अमृतत्व प्रदान करें।',
      sa: 'त्रिनेत्रं पुष्टिवर्धनं शिवं पूजयामः; पक्वमुर्वारुकफलमिव मृत्युबन्धनान्मुक्ताः भवेम।',
    },
    benefits: {
      en: 'Bestows healing, longevity, fearlessness, protection during Graha Dasha transitions, and spiritual liberation.',
      ne: 'दीर्घायु, आरोग्य, भयमुक्ति र ग्रहदोष निवारणका निम्ति अमोघ वैदिक मन्त्र।',
      hi: 'आरोग्य, दीर्घायु, अकाल भय निवारण तथा आत्मिक शांति प्रदान करता है।',
      sa: 'आरोग्यदीर्घायुष्यभयनाशमोक्षप्रदः।',
    },
    chantingRules: {
      en: 'Chant with Rudraksha mala facing North or East with calm breath.',
      ne: 'उत्तर वा पूर्व फर्केर रुद्राक्ष मालाद्वारा शान्त चित्तले जप गर्नु उत्तम मानिन्छ।',
      hi: 'उत्तर या पूर्व दिशा की ओर मुख कर रुद्राक्ष माला से जप करें।',
      sa: 'रुद्राक्षमालया प्राङ्मुखः उदङ्मुखो वा जपेत्।',
    },
    recommendedCount: 108,
  },
  {
    _id: 'man_shanti',
    slug: 'sahana-vavatu-shanti-mantra',
    title: {
      en: 'Sahana Vavatu (Upanishadic Shanti Mantra)',
      ne: 'सह नाववतु (शान्ति मन्त्र)',
      hi: 'सह नाववतु (शान्ति मन्त्र)',
      sa: 'सह नाववतु (शान्तिमन्त्रः)',
    },
    deity: 'Parabrahman',
    rishi: 'Krishna Yajurveda Taittiriya Tradition',
    chandas: 'Anushtubh',
    tradition: 'Shanti',
    sanskritText:
      'ॐ सह नाववतु । सह नौ भुनक्तु । सह वीर्यं करवावहै ।\nतेजस्वि नावधीतमस्तु मा विद्विषावहै ।\nॐ शान्तिः शान्तिः शान्तिः ॥',
    transliteration:
      'oṁ saha nāv avatu | saha nau bhunaktu | saha vīryaṁ karavāvahai |\ntejasvi nāv adhītam astu mā vidviṣāvahai |\noṁ śāntiḥ śāntiḥ śāntiḥ ||',
    meaning: {
      en: 'May Brahman protect both teacher and student together; may It nourish us together; may we work with united vigor; may our study be luminous; may we never harbor discord. Om Peace, Peace, Peace.',
      ne: 'परमात्माले गुरु र शिष्य दुवैको साथसाथै रक्षा गरून्, पालन गरून्, हामी मिलीजुली सामर्थ्य प्रकट गरौं, हाम्रो अध्ययन तेजस्वी बनोस् र हामीबीच कहिल्यै द्वेष नहोस्।',
      hi: 'परमात्मा हम गुरु-शिष्य दोनों की साथ-साथ रक्षा करें, पोषण करें, हमारा अध्ययन तेजस्वी हो और हम कभी परस्पर द्वेष न करें।',
      sa: 'परमात्मा आवां गुरुशिष्यौ सह रक्षतु, आवयोः अध्ययनं वीर्यवत् तेजस्वि च अस्तु।',
    },
    benefits: {
      en: 'Cultivates harmony before scriptural study, meditation, and collective spiritual sangha.',
      ne: 'स्वाध्याय, गुरुकुल अध्ययन र सत्सङ्ग पूर्व चित्त एकाग्र र सौहार्दपूर्ण बनाउँछ।',
      hi: 'स्वाध्याय एवं सत्संग से पूर्व एकाग्रता और सौहार्द स्थापित करता है।',
      sa: 'स्वाध्यायात् पूर्वं विघ्नशमनार्थं चित्तप्रसादार्थं च पठ्यते।',
    },
    chantingRules: {
      en: 'Recited prior to studying Vedas, Upanishads, or Bhagavad Gita; the three Shantis pacify Adhyatmika, Adhibhautika, and Adhidaivika disturbances.',
      ne: 'शास्त्र अध्ययन वा ध्यान सुरु गर्नुअघि त्रिविध ताप शान्तिका लागि पाठ गरिन्छ।',
      hi: 'आध्यात्मिक, आधिभौतिक एवं आधिदैविक तापों की शांति हेतु पाठ करें।',
      sa: 'तापत्रयशमनार्थं वेदान्तश्रवणारम्भे पठनीयः।',
    },
    recommendedCount: 3,
  },
  {
    _id: 'man_ganesha',
    slug: 'vakratunda-mahakaya',
    title: {
      en: 'Sri Ganesha Mangala Mantra',
      ne: 'श्रीगणेश मङ्गल मन्त्र',
      hi: 'श्रीगणेश मंगल मन्त्र',
      sa: 'श्रीगणेशमङ्गलमन्त्रः',
    },
    deity: 'Sri Maha Ganapati',
    rishi: 'Mudgala / Puranic Tradition',
    chandas: 'Anushtubh',
    tradition: 'Stotra',
    sanskritText:
      'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥',
    transliteration:
      'vakratuṇḍa mahākāya sūryakoṭi samaprabha |\nnirvighnaṁ kuru me deva sarvakāryeṣu sarvadā ||',
    meaning: {
      en: 'O Lord Ganapati of curved trunk and vast cosmic form, radiant as ten million suns, graciously render all my sacred endeavors free of obstacles forever.',
      ne: 'घुम्रिएको सुँड र विशाल काया भएका, करोडौं सूर्यसमान तेजस्वी हे देव श्रीगणेश! मेरा सम्पूर्ण शुभ कार्यहरूलाई सदैव निर्विघ्न बनाइदिनुहोस्।',
      hi: 'घुमावदार सूंड, विशाल काया और करोड़ों सूर्यों के समान तेजस्वी हे भगवान श्रीगणेश! मेरे समस्त शुभ कार्यों को सर्वदा निर्विघ्न संपन्न करें।',
      sa: 'हे वक्रतुण्ड सूर्यकोटिसमप्रभ महागणपते! मम सर्वेषु शुभकार्येषु सदा विघ्नराहित्यं कुरु।',
    },
    benefits: {
      en: 'Invoked at the commencement of every Vedic puja, samskara, study, and auspicious undertaking.',
      ne: 'प्रत्येक पूजा, अनुष्ठान र शुभ कार्यको आरम्भमा विघ्न निवारणका निम्ति पाठ गरिन्छ।',
      hi: 'प्रत्येक शुभ अनुष्ठान के प्रारंभ में विघ्नहर्ता कृपा हेतु जपनीय।',
      sa: 'प्रत्येकस्मिन् वैदिके लौकिके च शुभारम्भे प्रथमं स्मर्यते।',
    },
    chantingRules: {
      en: 'Recite 11 or 21 times at dawn or before beginning rituals and studies.',
      ne: 'प्रातःकालमा वा कुनै पनि शुभ कर्म आरम्भ गर्नुअघि ११ वा २१ पटक पाठ गर्नुहोस्।',
      hi: 'प्रातःकाल अथवा किसी भी कार्य के आरंभ में ११ बार जप करें।',
      sa: 'कार्यारम्भे एकादशवारं भक्त्या पठेत्।',
    },
    recommendedCount: 21,
  },
];

export const SEED_PUJAS = [
  {
    _id: 'puja_nitya',
    slug: 'nitya-panchopachara-puja',
    title: {
      en: 'Nitya Panchopachara Deva Puja Paddhati',
      ne: 'नित्य पञ्चोपचार देवपूजा पद्धति',
      hi: 'नित्य पंचोपचार देवपूजा पद्धति',
      sa: 'नित्यपञ्चोपचारदेवपूजापद्धतिः',
    },
    deity: 'Ishta Devata & Panchayatana Deities',
    occasion: 'Daily Morning Household Worship (Nitya Karma)',
    durationMinutes: 25,
    difficultyLevel: 'Beginner',
    overview: {
      en: 'Traditional five-offering daily household worship guide suitable for devotees maintaining a sacred home shrine (Puja Griha) with purity, Sankalpa, and devotion.',
      ne: 'गृहस्थ साधकहरूका लागि दैनिक घरको पूजाकोठामा शुद्धता र संकल्पसहित गरिने प्रामाणिक पञ्चोपचार पूजाविधि।',
      hi: 'गृहस्थ साधकों के लिए प्रतिदिन गृह-मन्दिर में आचमन, संकल्प एवं पंचोपचार से इष्टदेव आराधना की सरल शास्त्रीय विधि।',
      sa: 'गृहस्थानां प्रत्यहं देवतार्चनार्थं संक्षिप्ता प्रामाणिकी च पञ्चोपचारपूजापद्धतिः।',
    },
    samagriList: [
      {
        item: { en: 'Copper Kalasha, Panchapatra & Achamani with fresh water', ne: 'तामाको कलश, पञ्चपात्र र आचमनी शुद्ध जलसहित', hi: 'ताम्र कलश, पंचपात्र व आचमनी शुद्ध जल सहित', sa: 'शुद्धजलपूर्णं ताम्रपञ्चपात्रम्' },
        quantity: '1 set',
        isOptional: false,
      },
      {
        item: { en: 'Sandalwood paste (Chandan) & Akshata (unbroken rice)', ne: 'श्रीखण्ड चन्दन र अखण्ड अक्षता', hi: 'चंदन एवं अखंडित अक्षत', sa: 'श्रीखण्डचन्दनम् अक्षताश्च' },
        quantity: '1 small bowl',
        isOptional: false,
      },
      {
        item: { en: 'Fresh seasonal flowers & Tulsi / Bilva leaves', ne: 'ताजा पुष्प, तुलसी दल वा बेलपत्र', hi: 'ताजे पुष्प, तुलसी दल अथवा बिल्वपत्र', sa: 'प्रत्यग्रपुष्पाणि तुलसीबिल्वदलानि च' },
        quantity: '5–11 blossoms',
        isOptional: false,
      },
      {
        item: { en: 'Natural incense sticks (Dhupa) & Ghee lamp (Deepa)', ne: 'सुगन्धित धूप र गाईको घिउको दियो', hi: 'सुगंधित धूप एवं गोघृत दीपक', sa: 'सुगन्धिधूपः गोघृतदीपकश्च' },
        quantity: '1 each',
        isOptional: false,
      },
      {
        item: { en: 'Sattvic Naivedya (fruits, mishri, or kheer)', ne: 'सात्त्विक नैवेद्य (फलफूल, मिश्री वा खीर)', hi: 'सात्त्विक नैवेद्य (फल, मिश्री या खीर)', sa: 'सात्त्विकनैवेद्यम्' },
        quantity: '1 plate',
        isOptional: false,
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: { en: 'Achamana & Pavitrikarana (Purification)', ne: 'आचमन र पवित्रीकरण', hi: 'आचमन एवं पवित्रीकरण', sa: 'आचमनं पवित्रीकरणं च' },
        sanskritMantra: 'ॐ अपवित्रः पवित्रो वा सर्वावस्थां गतोऽपि वा । यः स्मरेत् पुण्डरीकाक्षं स बाह्याभ्यन्तरः शुचिः ॥',
        instruction: {
          en: 'Sip three drops of pure water invoking Keshava, Narayana, and Madhava, then sprinkle water over yourself and the puja articles.',
          ne: 'केशव, नारायण र माधव नामले तीनपटक जल आचमन गरी पूजा सामग्री र शरीरमा जल सेचन गर्नुहोस्।',
          hi: 'तीन बार आचमन कर कुशा या पुष्प से स्वयं पर तथा पूजन सामग्री पर जल छिड़कें।',
          sa: 'त्रिः आचम्य पुण्डरीकाक्षस्मरणपूर्वकं जलेन आत्मानं पूजाद्रव्याणि च प्रोक्षयेत्।',
        },
      },
      {
        stepNumber: 2,
        title: { en: 'Deepa प्रज्वलन & Sankalpa', ne: 'दीप प्रज्वलन र संकल्प', hi: 'दीप प्रज्वलन एवं संकल्प', sa: 'दीपप्रज्वलनं सङ्कल्पश्च' },
        sanskritMantra: 'शुभं करोति कल्याणमारोग्यं धनसम्पदाम् । शत्रुबुद्धिविनाशाय दीपज्योतिर्नमोऽस्तुते ॥',
        instruction: {
          en: 'Light the ghee lamp and state your Gotra, Nama, Tithi, and pure intention (Sankalpa) holding water, akshata, and flower in the right palm.',
          ne: 'गाईको घिउको दियो बाली दाहिने हातमा जल-अक्षता-पुष्प लिएर गोत्र, नाम र तिथि उच्चारण गर्दै संकल्प लिनुहोस्।',
          hi: 'घृत दीप प्रज्वलित कर दाहिने हाथ में जल, अक्षत और पुष्प लेकर देश-काल-गोत्र सहित संकल्प करें।',
          sa: 'घृतदीपं प्रज्वाल्य दक्षिणहस्ते जलपुष्पाक्षतान् गृहीत्वा देशकालगोत्रोच्चारणपूर्वकं सङ्कल्पं कुर्यात्।',
        },
      },
      {
        stepNumber: 3,
        title: { en: 'Panchopachara Offerings (Gandha, Pushpa, Dhupa, Deepa, Naivedya)', ne: 'पञ्चोपचार अर्पण (गन्ध, पुष्प, धूप, दीप, नैवेद्य)', hi: 'पंचोपचार समर्पण (गंध, पुष्प, धूप, दीप, नैवेद्य)', sa: 'पञ्चोपचारसमर्पणम्' },
        sanskritMantra: 'ॐ लं पृथिव्यात्मने गन्धं समर्पयामि । हं आकाशात्मने पुष्पाणि समर्पयामि । यं वाय्वात्मने धूपमाघ्रापयामि । रं अग्न्यात्मने दीपं दर्शयामि । वं अमृतात्मने नैवेद्यं निवेदयामि ॥',
        instruction: {
          en: 'Offer sandalwood paste, sacred flowers, fragrant incense, show the ghee lamp, and present pure Naivedya representing the five cosmic elements (Pancha Mahabhuta).',
          ne: 'पञ्चमहाभूतको प्रतीकस्वरूप क्रमशः चन्दन, पुष्प, धूप, दीप र नैवेद्य श्रद्धापूर्वक इष्टदेवतालाई अर्पण गर्नुहोस्।',
          hi: 'पंचमहाभूत तत्त्वों के प्रतीक रूप में चंदन, पुष्प, धूप, दीप और नैवेद्य क्रम से अर्पित करें।',
          sa: 'पञ्चमहाभूततत्त्वात्मकान् गन्धपुष्पधूपदीपनैवेद्योपचारान् क्रमेण समर्पयेत्।',
        },
      },
      {
        stepNumber: 4,
        title: { en: 'Karpura Arati & Kshama Prarthana', ne: 'कर्पूर आरती र क्षमा प्रार्थना', hi: 'कर्पूर आरती एवं क्षमा प्रार्थना', sa: 'कर्पूरनीराजनं क्षमाप्रार्थना च' },
        sanskritMantra: 'कर्पूरगौरं करुणावतारं संसारसारं भुजगेन्द्रहारम् । सदावसन्तं हृदयारविन्दे भवं भवानीसहितं नमामि ॥',
        instruction: {
          en: 'Perform clockwise camphor Arati, offer Mantra Pushpanjali, circumambulate (Pradakshina), and conclude with humble prayer for forgiveness of ritual omissions.',
          ne: 'कपूर आरती र मन्त्रपुष्पाञ्जलि अर्पण गरी प्रदक्षिणा र क्षमा प्रार्थनाका साथ पूजा समापन गर्नुहोस्।',
          hi: 'कर्पूर आरती व मंत्रपुष्पांजलि अर्पित कर प्रदक्षिणा करें तथा त्रुटियों हेतु क्षमा-प्रार्थना करें।',
          sa: 'नीराजनं मन्त्रपुष्पाञ्जलिं प्रदक्षिणां च विधाय मन्त्रहीनक्रियाहीनमित्यादिना क्षमां प्रार्थयेत्।',
        },
      },
    ],
    vidhiNotes: {
      en: 'Note: Do not offer Tulsi leaves to Lord Ganesha, nor Ketaki flowers to Lord Shiva. Always bathe and wear clean garments prior to Puja.',
      ne: 'द्रष्टव्य: श्रीगणेशलाई तुलसी र भगवान् शिवलाई केतकी पुष्प अर्पण गरिँदैन। स्नान गरी शुद्ध वस्त्र धारण गरेर मात्र पूजा गर्नुहोस्।',
      hi: 'विशेष: श्रीगणेश जी को तुलसी दल और भगवान शिव को केतकी पुष्प अर्पित न करें।',
      sa: 'गणपतये तुलसीं शिवाय केतकीं च न अर्पयेत्।',
    },
  },
  {
    _id: 'puja_satyanarayana',
    slug: 'sri-satyanarayana-vrata-puja',
    title: {
      en: 'Sri Satyanarayana Vrata & Shodashopachara Paddhati',
      ne: 'श्रीसत्यनारायण व्रत तथा षोडशोपचार पूजा पद्धति',
      hi: 'श्रीसत्यनारायण व्रत एवं षोडशोपचार पूजा पद्धति',
      sa: 'श्रीसत्यनारायणव्रतपूजापद्धतिः',
    },
    deity: 'Lord Sri Satyanarayana (Vishnu)',
    occasion: 'Purnima, Ekadashi, Sankranti, Griha Pravesha & Family Samskaras',
    durationMinutes: 120,
    difficultyLevel: 'Intermediate',
    overview: {
      en: 'Derived from the Reva Khanda of Skanda Purana, this auspicious Vrata invokes Lord Narayana as Satya (Absolute Truth) accompanied by Navagraha, Kalasha, and five-chapter Katha recitation.',
      ne: 'स्कन्द पुराणको रेवाखण्डमा वर्णित पूर्णिमा र शुभ अवसरहरूमा गरिने कलश, नवग्रह र पञ्च-अध्याय कथासहितको श्रीसत्यनारायण पूजाविधि।',
      hi: 'स्कंद पुराण के रेवाखंड पर आधारित पूर्णिमा एवं मांगलिक अवसरों पर संपन्न की जाने वाली श्रीसत्यनारायण पूजा एवं कथा विधि।',
      sa: 'स्कन्दपुराणान्तर्गतरेवाखण्डोक्ता कलशनवग्रहपूजापुरःसरा सत्यनारायणव्रतपद्धतिः।',
    },
    samagriList: [
      {
        item: { en: 'Shaligrama / Sri Satyanarayana Pratima & Banana saplings (4)', ne: 'शालिग्राम / श्रीसत्यनारायण प्रतिमा र केराको थाम (४)', hi: 'शालिग्राम / श्रीसत्यनारायण प्रतिमा एवं केले के स्तम्भ (४)', sa: 'शालग्रामशिला कदलीस्तम्भाश्च' },
        quantity: '1 altar set',
        isOptional: false,
      },
      {
        item: { en: 'Sapta-Mritika, Panchamrita (Milk, Curd, Ghee, Honey, Sugar) & Tulsi', ne: 'पञ्चामृत (दूध, दही, घिउ, मह, चिनी) र तुलसी मञ्जरी', hi: 'पंचामृत एवं तुलसी मंजरी', sa: 'पञ्चामृतं तुलसीदलानि च' },
        quantity: '1 bowl',
        isOptional: false,
      },
      {
        item: { en: 'Sapad-Bhaksha Prasada (Roasted wheat/semolina, ghee, banana, milk, sugar in equal measure)', ne: 'सपादभक्ष्य नैवेद्य (हवाको सूजी/आटा, घिउ, केरा, दूध र चिनी)', hi: 'सवाया प्रसाद (भुना आटा/सूजी, घी, केला, दूध व शर्करा)', sa: 'सपादभक्ष्यप्रसादः' },
        quantity: '1.25 measures',
        isOptional: false,
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: { en: 'Ganapati, Matrika, Kalasha & Navagraha Sthapana', ne: 'गणेश, कलश र नवग्रह स्थापना', hi: 'गणेश, कलश एवं नवग्रह स्थापना', sa: 'गणपतिकलशनवग्रहस्थापनम्' },
        sanskritMantra: 'ॐ कलशस्य मुखे विष्णुः कण्ठे रुद्रः समाश्रितः । मूले तत्र स्थितो ब्रह्मा मध्ये मातृगणाः स्मृताः ॥',
        instruction: {
          en: 'Establish the Sarvatobhadra / Asthadala lotus, invoke Varuna in the central Kalasha, and worship Ganesha, Ambika, and the nine Grahas.',
          ne: 'अष्टदल कमलमा वरुण कलश स्थापना गरी गणेश-अम्बिका र नवग्रहहरूको आवाहन र पूजन गर्नुहोस्।',
          hi: 'अष्टदल कमल पर वरुण कलश स्थापित कर गणेश-अंबिका व नवग्रह पूजन संपन्न करें।',
          sa: 'अष्टदलपद्मोपरि वरुणकलशं संस्थाप्य गणपत्यम्बिकानवग्रहान् पूजयेत्।',
        },
      },
      {
        stepNumber: 2,
        title: { en: 'Shodashopachara Worship & Panchamrita Snana', ne: 'षोडशोपचार पूजन र पञ्चामृत अभिषेक', hi: 'षोडशोपचार पूजन एवं पंचामृत अभिषेक', sa: 'पञ्चामृतस्नानं षोडशोपचारपूजनं च' },
        sanskritMantra: 'ॐ नमो भगवते वासुदेवाय । पञ्चामृतस्नानं समर्पयामि ॥',
        instruction: {
          en: 'Bathe the Shaligrama with Panchamrita and warm scented water while chanting Purusha Sukta, followed by sixteen traditional offerings.',
          ne: 'पुरुषसूक्त पाठ गर्दै शालिग्राम भगवान्लाई पञ्चामृत र शुद्धोदक स्नान गराई सोह्र उपचारले पूजन गर्नुहोस्।',
          hi: 'पुरुषसूक्त के मंत्रों से शालिग्राम भगवान का पंचामृत अभिषेक व षोडशोपचार पूजन करें।',
          sa: 'पुरुषसूक्तमन्त्रैः शालग्रामं पञ्चामृतेन संस्नाप्य षोडशोपचारैः समर्चयेत्।',
        },
      },
      {
        stepNumber: 3,
        title: { en: 'Recitation of Five Chapters of Satyanarayana Katha & Homa/Arati', ne: 'पञ्च-अध्याय कथा श्रवण र आरती', hi: 'पंच-अध्याय कथा श्रवण एवं आरती', sa: 'पञ्चाध्यायीकथाश्रवणं नीराजनं च' },
        sanskritMantra: 'अमोघं पुण्डरीकाक्षं नृसिंहं दैत्यसूदनम् । हृषीकेशं जगन्नाथं वागीशं वरदायकम् ॥',
        instruction: {
          en: 'Listen to all five chapters with reverence, offer Sapad-Bhaksha Naivedya with Tulsi leaf, perform Arati, and partake of Prasada with family and guests.',
          ne: 'श्रद्धापूर्वक पाँचै अध्याय कथा श्रवण गरी तुलसीपत्रसहित प्रसाद अर्पण र आरती पश्चात् सबैमा प्रसाद वितरण गर्नुहोस्।',
          hi: 'श्रद्धापूर्वक पाँचों अध्याय श्रवण कर तुलसी दल सहित प्रसाद अर्पण, आरती एवं प्रसाद वितरण करें।',
          sa: 'पञ्चाध्यायकथां श्रुत्वा तुलसीदलसहितं नैवेद्यं निवेद्य नीराजनानन्तरं प्रसादं विभजेत्।',
        },
      },
    ],
    vidhiNotes: {
      en: 'Evening Sandhya on Purnima is considered especially auspicious for Sri Satyanarayana Vrata.',
      ne: 'पूर्णिमाको सायंकालमा श्रीसत्यनारायण पूजा गर्नु विशेष फलदायी मानिन्छ।',
      hi: 'पूर्णिमा की संध्या वेला श्रीसत्यनारायण व्रत हेतु परम शुभ मानी गई है।',
      sa: 'पौर्णमास्यां सायाह्नकालः अस्य व्रतस्य विशेषतः प्रशस्तः।',
    },
  },
];

export const SEED_CALENDAR_EVENTS = [];

export const SEED_PANDITS = [];

export const SEED_ARTICLES = [
  {
    _id: 'art_1',
    slug: 'six-darshanas-of-vedic-philosophy',
    moduleType: 'vedic_knowledge',
    categoryLabel: 'Shad-Darshana',
    authorName: 'Unattributed editorial draft',
    isScholarVerified: false,
    status: 'draft',
    readingTimeMinutes: 8,
    tags: ['Darshana', 'Vedanta', 'Sankhya', 'Yoga', 'Nyaya'],
    title: {
      en: 'The Six Astika Darshanas: Complementary Windows into Ultimate Reality',
      ne: 'षड्दर्शन: परम सत्यलाई हेर्ने छवटा वैदिक दृष्टिकोण',
      hi: 'षड्दर्शन: परम सत्य के साक्षात्कार की छह वैदिक दृष्टियाँ',
      sa: 'आस्तिकषड्दर्शनानि: तत्त्वसाक्षात्कारस्य षड्द्वाराणि',
    },
    summary: {
      en: 'An architectural exploration of Nyaya, Vaisheshika, Sankhya, Yoga, Purva Mimamsa, and Uttara Mimamsa (Vedanta) as progressive rungs of inquiry.',
      ne: 'न्याय, वैशेषिक, साङ्ख्य, योग, मीमांसा र वेदान्त दर्शनको समन्वयात्मक अध्ययन।',
      hi: 'न्याय, वैशेषिक, सांख्य, योग, पूर्व मीमांसा और वेदान्त दर्शन का समन्वित परिचय।',
      sa: 'न्यायवैशेषिकसाङ्ख्ययोगमीमांसावेदान्तानां समन्वयात्मकं विवेचनम्।',
    },
    body: {
      en: 'In Sanatana Dharma, philosophy is called Darshana—direct vision of Truth rather than dry speculation. The six orthodox schools pair naturally: Nyaya refines logic and Pramana (valid means of knowledge) while Vaisheshika maps atomic cosmology; Sankhya discriminates Purusha (pure witness consciousness) from Prakriti (primordial nature) while Patanjali’s Yoga provides the eightfold experiential sadhana; Purva Mimamsa illuminates Dharma and Vedic ritual harmonics, culminating in Uttara Mimamsa (Vedanta), which realizes the identity or intimate communion of Atman and Brahman.',
      ne: 'सनातन परम्परामा दर्शनको अर्थ कोरा तर्क मात्र नभई सत्यको प्रत्यक्ष साक्षात्कार हो। न्याय र वैशेषिकले प्रमाण र पदार्थको विवेचना गर्दछन्; साङ्ख्य र योगले पुरुष-प्रकृति विवेक तथा चित्तवृत्ति निरोधको अभ्यास सिकाउँछन्; पूर्वमीमांसा र वेदान्तले धर्म र ब्रह्मज्ञानको शिखरमा पुर्‍याउँछन्।',
      hi: 'भारतीय परंपरा में दर्शन का अर्थ केवल बौद्धिक चिंतन नहीं अपितु तत्त्व का साक्षात् अनुभव है। न्याय-वैशेषिक प्रमाण व पदार्थ का बोध कराते हैं, सांख्य-योग विवेक और समाधि की विधि देते हैं, तथा मीमांसा-वेदान्त धर्म से ब्रह्मसाक्षात्कार तक की यात्रा पूर्ण करते हैं।',
      sa: 'दृश्यते अनेन इति दर्शनम्। न्यायवैशेषिकयोः प्रमाणपदार्थविचारः, साङ्ख्ययोगयोः प्रकृतिपुरुषविवेकः समाधिश्च, मीमांसावेदान्तयोश्च धर्मब्रह्मजिज्ञासा समन्विता वर्तते।',
    },
  },
  {
    _id: 'art_2',
    slug: 'understanding-agama-and-tantra-responsibly',
    moduleType: 'tantra_agama',
    categoryLabel: 'Agama & Tantra Shastra',
    authorName: 'Unattributed editorial draft',
    isScholarVerified: false,
    status: 'draft',
    readingTimeMinutes: 9,
    tags: ['Shaiva Agama', 'Shakta', 'Pancharatra', 'Temple Architecture', 'Yantra'],
    title: {
      en: 'Agama & Tantra Shastra: Sacred Temple Science, Mantra Sadhana, and Ethical Lineage',
      ne: 'आगम र तन्त्रशास्त्र: देवालय विज्ञान, मन्त्रसाधना र मर्यादित परम्परा',
      hi: 'आगम एवं तन्त्रशास्त्र: देवालय विज्ञान, मन्त्र साधना और शास्त्रीय मर्यादा',
      sa: 'आगमतन्त्रशास्त्रयोः तात्त्विकं स्वरूपं देवालयविज्ञानं च',
    },
    summary: {
      en: 'Dispelling modern misconceptions by examining Shaiva Agamas, Vaishnava Pancharatra, and Shakta Nigama-Agama traditions in their authentic liturgical and philosophical context.',
      ne: 'आधुनिक भ्रमहरूलाई चिर्दै शैव आगम, वैष्णव पाञ्चरात्र र शाक्त परम्पराको वास्तविक दार्शनिक र उपासनात्मक स्वरूपको अध्ययन।',
      hi: 'शैव आगम, वैष्णव पांचरात्र और शाक्त तंत्र की प्रामाणिक दार्शनिक व उपासनात्मक परंपरा का परिचय।',
      sa: 'शैवागम-पाञ्चरात्र-शाक्ततन्त्राणां चतुष्पादस्वरूपं सदाचारमर्यादा च।',
    },
    body: {
      en: 'Authentic Agama literature rests upon four classical pillars (Chatushpada): Jnana Pada (metaphysics of Shiva-Shakti or Narayana), Yoga Pada (subtle energy, pranayama, and dhyana), Kriya Pada (sacred temple architecture, Shilpa Shastra, murti consecration, and daily archana), and Charya Pada (ethical conduct, purity, and festival observances). Practically every major Hindu temple ritual from Pashupatinath to Rameswaram is governed by Nigama-Agama synthesis. Traditional acharyas emphasize Adhikara (preparedness), Sattvic discipline, and Guru-parampara guidance.',
      ne: 'प्रामाणिक आगम वाङ्मय चार पादमा विभाजित छ— ज्ञानपाद (तत्त्वदर्शन), योगपाद (प्राण र ध्यान), क्रियापाद (मन्दिर वास्तुकला, मूर्ति प्रतिष्ठा र नित्यपूजा) तथा चर्यापाद (सदाचार र पर्वविधि)। पशुपतिनाथदेखि रामेश्वरम्सम्मका देवालय अर्चना विधि आगम र वेदकै समन्वयमा आधारित छन्।',
      hi: 'प्रामाणिक आगम शास्त्र चार पादों—ज्ञानपाद, योगपाद, क्रियापाद तथा चर्यापाद—पर प्रतिष्ठित हैं। मंदिर वास्तु, प्राण-प्रतिष्ठा, यंत्र-पूजन एवं नित्य अर्चना की संपूर्ण पद्धति निगम-आगम समन्वय की देन है।',
      sa: 'ज्ञानपाद-योगपाद-क्रियापाद-चर्यापादात्मकं चतुष्पादम् आगमशास्त्रं देवालयप्रतिष्ठानित्यपूजादीनां मूलस्रोतः अस्ति।',
    },
  },
  {
    _id: 'art_3',
    slug: 'ashtanga-yoga-and-upanishadic-dhyana',
    moduleType: 'yoga_meditation',
    categoryLabel: 'Yoga & Dhyana',
    authorName: 'Unattributed editorial draft',
    isScholarVerified: false,
    status: 'draft',
    readingTimeMinutes: 7,
    tags: ['Ashtanga Yoga', 'Pranayama', 'Dhyana', 'Patanjali'],
    title: {
      en: 'From Asana to Samadhi: Integrating Patanjali’s Ashtanga Yoga in Daily Sadhana',
      ne: 'आसनदेखि समाधिसम्म: दैनिक साधनामा पतञ्जलिको अष्टाङ्ग योग',
      hi: 'आसन से समाधि तक: दैनिक जीवन में महर्षि पतंजलि का अष्टांग योग',
      sa: 'पातञ्जलाष्टाङ्गयोगः उपनिषद्ध्यानपद्धतिश्च',
    },
    summary: {
      en: 'How Yama, Niyama, Asana, and Pranayama build an unshakable ethical and pranic foundation for Pratyahara, Dharana, Dhyana, and Samadhi.',
      ne: 'यम, नियम, आसन र प्राणायामद्वारा प्रत्याहार, धारणा, ध्यान र समाधिको आधार निर्माण गर्ने व्यावहारिक मार्गदर्शन।',
      hi: 'यम, नियम, आसन और प्राणायाम के माध्यम से प्रत्याहार, धारणा, ध्यान व समाधि का व्यावहारिक पथ।',
      sa: 'यमनियमासनप्राणायामप्रत्याहारधारणाध्यानसमाधीनां क्रमिकसाधना।',
    },
    body: {
      en: 'Maharshi Patanjali defines Yoga in the second sutra: Yogash chitta-vritti-nirodhah—the stilling of the whirlpools of consciousness so the Seer rests in its own luminous nature (Tada drashtuh svarupe avasthanam). Physical postures (Asana) cultivate Sthira-Sukham (steady, comfortable poise) so that Nadi Shodhana Pranayama can harmonize Ida and Pingala, allowing effortless inward turning of the senses (Pratyahara) and single-pointed meditation (Dhyana) at the heart lotus (Hridaya Pundarika).',
      ne: 'महर्षि पतञ्जलिले योगसूत्रमा भन्नुभएको छ— "योगश्चित्तवृत्तिनिरोधः"। आसनको स्थिर-सुखम् अभ्यास र नाडीशोधन प्राणायामले प्राणलाई सन्तुलित बनाएपछि मन स्वतः हृदयको ज्योतिमा एकाग्र भई ध्यानमा प्रवेश गर्दछ।',
      hi: 'महर्षि पतंजलि के अनुसार चित्त की वृत्तियों का प्रशमन ही योग है। स्थिर-सुख आसन और नाड़ी-शोधन प्राणायाम से इड़ा-पिंगला का संतुलन होता है जिससे सहज ध्यान फलित होता है।',
      sa: 'योगश्चित्तवृत्तिनिरोध इति सूत्रानुसारं स्थिरसुखासनात् प्राणायामप्रत्याहारद्वारा हृदयाकाशे ध्याननिष्ठा सिध्यति।',
    },
  },
  {
    _id: 'art_4',
    slug: 'science-of-ekadashi-and-lunar-tithis',
    moduleType: 'blog',
    categoryLabel: 'Panchanga & Sacred Living',
    authorName: 'Unattributed editorial draft',
    isScholarVerified: false,
    status: 'draft',
    readingTimeMinutes: 6,
    tags: ['Ekadashi', 'Panchanga', 'Ayurveda', 'Nepali Patro'],
    title: {
      en: 'Why Ekadashi Matters: Lunar Tithis, Pranic Rhythm, and Sattvic Clarity',
      ne: 'एकादशीको आध्यात्मिक र वैज्ञानिक महत्त्व: चन्द्रकला, प्राण र सात्त्विक जीवनशैली',
      hi: 'एकादशी का आध्यात्मिक एवं वैज्ञानिक महत्त्व: चन्द्रकला और सात्त्विक चेतना',
      sa: 'एकादशीव्रतस्य कालवैज्ञानिकम् आध्यात्मिकं च रहस्यम्',
    },
    summary: {
      en: 'Exploring the 11th lunar phase (Shukla & Krishna Ekadashi) across Jyotisha, Ayurveda, and Bhakti traditions.',
      ne: 'चन्द्रमासको एघारौं तिथि (शुक्ल र कृष्ण एकादशी) को ज्योतिषीय, आयुर्वेदिक र भक्तिपरक विश्लेषण।',
      hi: 'शुक्ल व कृष्ण पक्ष की एकादशी तिथि का ज्योतिषीय, आयुर्वेदिक एवं आध्यात्मिक विवेचन।',
      sa: 'चान्द्रमासस्य एकादश्याः तिथेः ज्योतिषायुर्वेदभक्तिशास्त्रदृष्ट्या महत्त्वम्।',
    },
    body: {
      en: 'In Vedic timekeeping (Kala-Ganana), a Tithi measures every 12-degree angular separation between Chandra (Moon, presiding over Manas—the mind) and Surya (Sun, presiding over Atma-bala). On the 11th Tithi of each fortnight, digestive fire and mental sensitivity reach an ideal point for light fasting (Upavasa—literally "dwelling near the Divine"), Japa, and scriptural study.',
      ne: 'वैदिक कालगणनामा सूर्य र चन्द्रमाबीचको प्रत्येक १२ अंशको अन्तराललाई एक तिथि भनिन्छ। चन्द्रमा मनका अधिष्ठाता भएकाले एकादशीका दिन गरिने उपवास ("उप-वास" अर्थात् ईश्वरको समीप वास) ले पाचनतन्त्र र चित्त दुवैलाई विश्राम तथा निर्मलता प्रदान गर्दछ।',
      hi: 'वैदिक कालगणना में सूर्य और चन्द्रमा के १२ अंश के अंतर से तिथि बनती है। एकादशी का उपवास ("ईश्वर के समीप वास") शरीर की पाचन अग्नि को विश्राम और मन को सात्त्विक निर्मलता प्रदान करता है।',
      sa: 'सूर्यचन्द्रमसोः द्वादशांशान्तरेण निष्पन्नायाम् एकादश्यां तिथौ उपवासेन देहचित्तयोः विशुद्धिः जायते।',
    },
  },
];

// Mutable local runtime state. No human accounts, practitioners, calendar claims, appointments,
// notifications, or paid transactions are preloaded.
export const memoryStore = {
  users: process.env.NODE_ENV === 'production' ? [] : [...SEED_USERS],
  associatedPersons: [],
  associatedPersonRevisions: [],
  adminRoleTemplates: [],
  scriptures: [],
  shlokas: [],
  // Sacred text and ritual procedures are supplied by reviewed CMS records only.
  mantras: [],
  bhajans: [],
  pujas: [],
  calendarEvents: [...SEED_CALENDAR_EVENTS],
  pandits: [...SEED_PANDITS],
  articles: [...SEED_ARTICLES],
  articleRevisions: [],
  contentRevisions: [],
  homepageModuleOrderRevisions: [],
  navigationConfigRevisions: [],
  contentTaxonomyNodes: [],
  bookings: [],
  consultations: [],
  consultationInquiries: [],
  consultationConfigs: [],
  conversations: [],
  notifications: [],
  memberships: [],
  numerologyReports: [],
  jyotishaReports: [],
  jyotishaReportTemplates: [],
  jyotishaReportAssignments: [],
  guestSessions: [],
  jyotishaReportDownloads: [],
  numerologyConfigs: [],
  jyotishaConfigs: [],
  membershipPlans: [
    {
      slug: 'free', name: 'Free Member', planType: 'free', billingInterval: 'none', amount: 0,
      currency: 'USD', isActive: true, checkoutEnabled: false,
      benefits: ['Public scripture and learning content', 'Free public Panchanga and calendar calculations', 'Practitioner directory (no administrator-approved profiles listed yet)'],
      accessTags: ['public'],
    },
    {
      slug: 'sangha-monthly', name: 'Veda Dharma Sangha — Monthly', planType: 'sangha', billingInterval: 'monthly',
      amount: null, currency: 'USD', isActive: false, checkoutEnabled: false, benefits: [], accessTags: ['sangha'],
    },
    {
      slug: 'sangha-annual', name: 'Veda Dharma Sangha — Annual', planType: 'sangha', billingInterval: 'annual',
      amount: null, currency: 'USD', isActive: false, checkoutEnabled: false, benefits: [], accessTags: ['sangha'],
    },
  ],
  contentEntitlements: [],
  paymentRecords: [],
  membershipAdminAuditLogs: [],
  activityLogs: [],
  contactInquiries: [],
};
