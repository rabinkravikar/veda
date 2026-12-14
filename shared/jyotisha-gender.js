export const KUNDALI_GENDER_VALUES = Object.freeze([
  'female',
  'male',
  'non_binary',
  'another_identity',
  'prefer_not_to_say',
]);

export const KUNDALI_GENDER_LABELS = Object.freeze({
  female: Object.freeze({ en: 'Female', ne: 'महिला' }),
  male: Object.freeze({ en: 'Male', ne: 'पुरुष' }),
  non_binary: Object.freeze({ en: 'Non-binary', ne: 'नन-बाइनरी' }),
  another_identity: Object.freeze({ en: 'Another identity', ne: 'अन्य पहिचान' }),
  prefer_not_to_say: Object.freeze({ en: 'Prefer not to say', ne: 'भन्न चाहन्नँ' }),
});

export const isKundaliGenderValue = (value) => (
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(KUNDALI_GENDER_LABELS, value)
);

export const getKundaliGenderLabel = (value, language = 'en') => {
  const labels = isKundaliGenderValue(value) ? KUNDALI_GENDER_LABELS[value] : null;
  if (!labels) return '';
  if (language === 'ne') return labels.ne;
  if (language === 'en_ne') return `${labels.en} / ${labels.ne}`;
  return labels.en;
};
