export const DEFAULT_BHAJAN_CATEGORY_OPTIONS = Object.freeze([
  'Nepali Bhajan',
  'Hindi Bhajan',
  'Other Bhajan',
].map((value) => Object.freeze({ value, label: value, source: 'standard' })));

export const buildBhajanCategoryChoices = (managedCategories = [], existingValue = '') => {
  const choices = new Map();
  for (const category of [...DEFAULT_BHAJAN_CATEGORY_OPTIONS, ...(Array.isArray(managedCategories) ? managedCategories : [])]) {
    const value = String(category?.value ?? category?.label ?? '').trim();
    if (!value) continue;
    const key = value.toLocaleLowerCase();
    if (!choices.has(key)) choices.set(key, { value, label: String(category?.label || value), source: category?.source || 'taxonomy' });
  }
  const existing = String(existingValue || '').trim();
  if (existing && !choices.has(existing.toLocaleLowerCase())) {
    choices.set(existing.toLocaleLowerCase(), { value: existing, label: existing, source: 'legacy', legacy: true });
  }
  return [...choices.values()];
};
