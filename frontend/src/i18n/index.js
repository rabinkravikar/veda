import { useSelector } from 'react-redux';
import { en } from './locales/en.js';
import { ne } from './locales/ne.js';
import { hi } from './locales/hi.js';
import { sa } from './locales/sa.js';

export const DICTIONARIES = { en, ne, hi, sa };

export const LANGUAGE_OPTIONS = [
  { code: 'en', labelKey: 'language.en', native: 'EN' },
  { code: 'ne', labelKey: 'language.ne', native: 'नेपाली' },
  { code: 'hi', labelKey: 'language.hi', native: 'हिन्दी' },
  { code: 'sa', labelKey: 'language.sa', native: 'संस्कृतम्' },
];

export const getLocalized = (field, lang = 'en') => {
  if (!field) return '';
  if (typeof field === 'string') return field;
  return field[lang] || field.en || field.sa || field.hi || field.ne || '';
};

export const useTranslation = () => {
  const language = useSelector((state) => state.ui.language) || 'en';
  const dict = DICTIONARIES[language] || en;

  const t = (keyPath, fallback = '') => {
    const parts = keyPath.split('.');
    let current = dict;
    let enCurrent = en;
    for (const part of parts) {
      current = current?.[part];
      enCurrent = enCurrent?.[part];
    }
    return current ?? enCurrent ?? fallback ?? keyPath;
  };

  return {
    language,
    t,
    l: (field) => getLocalized(field, language),
  };
};
