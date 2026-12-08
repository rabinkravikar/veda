import React from 'react';
import KnowledgeModulePage from './KnowledgeModulePage.jsx';
import { useTranslation } from '../i18n/index.js';

const CATALOGUE_KEYS = [
  'browseLibrary', 'browseDescription', 'searchAriaLabel', 'searchPlaceholder', 'topicFiltersLabel',
  'allTopics', 'loadingEntries', 'unavailable', 'noPublishedTitle', 'noPublishedText', 'noMatchesTitle',
  'noMatchesText', 'initiationRestricted', 'traditionDependent', 'scholarlyEntry', 'access', 'free', 'paid',
  'sangha', 'individualPurchase', 'restricted', 'knowledgeEntry', 'sources', 'course', 'guidedSession',
  'lesson', 'lessons', 'courseAvailabilityNote', 'openReviewedEntry',
];

export default function JyotishaKnowledgePage() {
  const { t } = useTranslation();
  const copy = Object.fromEntries(CATALOGUE_KEYS.map((key) => [key, t(`astrologyKnowledge.catalogue.${key}`)]));
  return <KnowledgeModulePage
    eyebrow={t('astrologyKnowledge.eyebrow')}
    title={t('astrologyKnowledge.title')}
    subtitle={t('astrologyKnowledge.subtitle')}
    moduleType="astrology_knowledge"
    topics={[]}
    notice={t('astrologyKnowledge.notice')}
    copy={copy}
  />;
}
