import React from 'react';
import KnowledgeModulePage from './KnowledgeModulePage.jsx';
import { useTranslation } from '../i18n/index.js';

const CATALOGUE_KEYS = [
  'browseLibrary', 'browseDescription', 'searchAriaLabel', 'searchPlaceholder', 'topicFiltersLabel',
  'allTopics', 'typeFilterLabel', 'allTypes', 'recordDetails', 'house', 'pada', 'varga',
  'loadingEntries', 'unavailable', 'noPublishedTitle', 'noPublishedText', 'noMatchesTitle',
  'noMatchesText', 'initiationRestricted', 'traditionDependent', 'scholarlyEntry', 'access', 'free', 'paid',
  'sangha', 'individualPurchase', 'restricted', 'knowledgeEntry', 'sources', 'course', 'guidedSession',
  'lesson', 'lessons', 'courseAvailabilityNote', 'openReviewedEntry',
];
const JYOTISHA_TYPE_KEYS = ['general', 'system', 'methodology', 'planet', 'rashi', 'house', 'nakshatra', 'pada', 'divisional_chart', 'yoga', 'dosha', 'other'];

export default function JyotishaKnowledgePage() {
  const { t } = useTranslation();
  const copy = {
    ...Object.fromEntries(CATALOGUE_KEYS.map((key) => [key, t(`astrologyKnowledge.catalogue.${key}`)])),
    types: Object.fromEntries(JYOTISHA_TYPE_KEYS.map((key) => [key, t(`astrologyKnowledge.catalogue.types.${key}`)])),
  };
  const typeOptions = JYOTISHA_TYPE_KEYS.map((value) => ({ value, label: copy.types[value] }));
  return <KnowledgeModulePage
    eyebrow={t('astrologyKnowledge.eyebrow')}
    title={t('astrologyKnowledge.title')}
    subtitle={t('astrologyKnowledge.subtitle')}
    moduleType="astrology_knowledge"
    topics={[]}
    typeOptions={typeOptions}
    notice={t('astrologyKnowledge.notice')}
    copy={copy}
  />;
}
