import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createArticleSchema } from '../src/validators/content.validator.js';
import {
  articlePublicationGaps,
  mantraPublicationGaps,
  pujaPublicationGaps,
  rightsAreComplete,
  shlokaPublicationGaps,
} from '../src/services/provenance.service.js';

const originalRights = { basis: 'original', translator: 'Test fixture editor' };
const articleBase = {
  sourceReferences: ['Fixture source'],
  contentRights: originalRights,
  coverImage: '',
  knowledgeDetails: {},
};

test('rights declarations require attribution or a documented source/license basis', () => {
  assert.equal(rightsAreComplete({ basis: 'unknown' }), false);
  assert.equal(rightsAreComplete({ basis: 'original' }), false);
  assert.equal(rightsAreComplete(originalRights), true);
  assert.equal(rightsAreComplete({ basis: 'public_domain', sourceReference: 'Edition', publicDomainBasis: 'Documented determination' }), true);
  assert.equal(rightsAreComplete({ basis: 'licensed', rightsHolder: 'Holder', licenseName: 'License', permissionReference: 'Permission record' }), true);
});

test('article publication blocks each unverified cover, embedded, and course media asset', () => {
  const article = {
    ...articleBase,
    coverImage: '/covers/cover.jpg',
    knowledgeDetails: {
      media: {
        imageUrl: '/media/image.jpg',
        videoUrl: 'https://example.test/video.mp4',
        audioUrl: 'https://example.test/audio.mp3',
        pdfUrl: '/api/v1/media/123e4567-e89b-42d3-a456-426614174000',
      },
      course: { lessons: [{ videoUrl: '/lessons/video.mp4', audioUrl: '/lessons/audio.mp3' }] },
    },
  };
  const gaps = articlePublicationGaps(article).join(' ');
  for (const label of ['cover image', 'embedded image', 'embedded video', 'embedded audio', 'embedded PDF', 'course lesson 1 video', 'course lesson 1 audio']) {
    assert.ok(gaps.includes(label), `expected missing-rights gate for ${label}`);
  }
  const cleared = articlePublicationGaps({
    ...article,
    coverImageRights: originalRights,
    knowledgeDetails: {
      media: {
        imageUrl: '/media/image.jpg', imageRights: originalRights,
        videoUrl: 'https://example.test/video.mp4', videoRights: originalRights,
        audioUrl: 'https://example.test/audio.mp3', audioRights: originalRights,
        pdfUrl: '/api/v1/media/123e4567-e89b-42d3-a456-426614174000', pdfRights: originalRights,
      },
      course: { lessons: [{ videoUrl: '/lessons/video.mp4', videoRights: originalRights, audioUrl: '/lessons/audio.mp3', audioRights: originalRights }] },
    },
  });
  assert.deepEqual(cleared, []);
});

test('Article validator accepts structured protected PDF URLs and rights metadata', () => {
  const result = createArticleSchema.parse({
    slug: 'pdf-article', title: { en: 'PDF article' }, body: { en: 'Body' },
    knowledgeDetails: { media: {
      pdfUrl: '/api/v1/media/123e4567-e89b-42d3-a456-426614174000',
      pdfRights: originalRights,
    } },
  });
  assert.equal(result.knowledgeDetails.media.pdfUrl, '/api/v1/media/123e4567-e89b-42d3-a456-426614174000');
  assert.equal(result.knowledgeDetails.media.pdfRights.basis, originalRights.basis);
  assert.equal(result.knowledgeDetails.media.pdfRights.translator, originalRights.translator);
});

test('Mantra publication gates auxiliary text and linked audio rights', () => {
  const item = {
    traditionalReferences: ['Fixture source'],
    sanskritText: 'Text', sanskritRights: originalRights,
    transliterationIAST: 'text', transliterationRights: originalRights,
    meaning: { en: 'Meaning' }, meaningRights: originalRights,
    viniyoga: { en: 'Use' }, viniyogaRights: { basis: 'unknown' },
    nyasa: { en: 'Nyasa' }, nyasaRights: { basis: 'unknown' },
    japaInstructions: { en: 'Instructions' }, japaInstructionsRights: { basis: 'unknown' },
    initiationNote: { en: 'Note' }, initiationNoteRights: { basis: 'unknown' },
    audioPronunciationUrl: '/audio/pronunciation.mp3', audioPronunciationRights: { basis: 'unknown' },
    audioRecitationUrl: '/audio/recitation.mp3', audioRecitationRights: { basis: 'unknown' },
  };
  const gaps = mantraPublicationGaps(item).join(' ');
  for (const label of ['Viniyoga', 'Nyasa', 'Japa-instruction', 'initiation-note', 'pronunciation audio', 'recitation audio']) {
    assert.ok(gaps.includes(label), `expected missing-rights gate for ${label}`);
  }
  assert.deepEqual(mantraPublicationGaps({
    ...item,
    viniyogaRights: originalRights, nyasaRights: originalRights,
    japaInstructionsRights: originalRights, initiationNoteRights: originalRights,
    audioPronunciationRights: originalRights, audioRecitationRights: originalRights,
  }), []);
});

test('Puja publication gates step mantras and linked PDF rights', () => {
  const item = {
    scripturalReferences: ['Fixture source'],
    procedureRights: originalRights,
    steps: [{ sanskritMantra: 'Mantra', mantraRights: { basis: 'unknown' } }],
    pdfUrl: '/files/puja.pdf', pdfRights: { basis: 'unknown' },
  };
  const gaps = pujaPublicationGaps(item).join(' ');
  assert.ok(gaps.includes('step mantra'));
  assert.ok(gaps.includes('linked Puja PDF'));
  assert.deepEqual(pujaPublicationGaps({
    ...item,
    steps: [{ sanskritMantra: 'Mantra', mantraRights: originalRights }],
    pdfRights: originalRights,
  }), []);
});

test('Shloka publication gates Sanskrit, transliteration, padachheda, word fields, and audio rights', () => {
  const item = {
    sourceReferences: ['Fixture source'],
    sanskritDevanagari: 'श्लोकः', sanskritRights: { basis: 'unknown' },
    transliterationIAST: 'ślokaḥ', transliterationRights: { basis: 'unknown' },
    padachheda: 'ślokaḥ', padachhedaRights: { basis: 'unknown' },
    wordByWordMeaning: [{ word: 'śloka', transliterationIAST: 'śloka', meaning: { en: 'verse' }, rights: { basis: 'unknown' } }],
    translation: { en: 'Translation' }, translationRights: originalRights,
    audioUrl: '/audio/shloka.mp3', audioRights: { basis: 'unknown' },
  };
  const gaps = shlokaPublicationGaps(item).join(' ');
  for (const label of ['Sanskrit source-text', 'transliteration rights', 'padachheda rights', 'word-meaning and source-token', 'Shloka audio']) {
    assert.ok(gaps.includes(label), `expected missing-rights gate for ${label}`);
  }
  assert.deepEqual(shlokaPublicationGaps({
    ...item,
    sanskritRights: originalRights, transliterationRights: originalRights, padachhedaRights: originalRights,
    wordByWordMeaning: [{ word: 'śloka', transliterationIAST: 'śloka', meaning: { en: 'verse' }, rights: originalRights }],
    audioRights: originalRights,
  }), []);
});
