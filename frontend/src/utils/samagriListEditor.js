export const MAX_SAMAGRI_ITEMS = 1000;
const LOCALES = new Set(['en', 'ne', 'hi', 'sa']);
const FIELDS = new Set(['item', 'quantity', 'isOptional']);
const isRecord = (value) => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const isLocalizedText = (value) => isRecord(value) && Object.entries(value).every(([language, text]) => LOCALES.has(language) && typeof text === 'string');
const isSamagriItem = (value) => isRecord(value) &&
  Object.keys(value).every((key) => FIELDS.has(key)) &&
  (value.item === undefined || isLocalizedText(value.item)) &&
  (value.quantity === undefined || typeof value.quantity === 'string') &&
  (value.isOptional === undefined || typeof value.isOptional === 'boolean');

export const createBlankSamagriListItem = () => ({
  item: { en: '', ne: '', hi: '', sa: '' },
  quantity: '',
  isOptional: false,
});

export const parseSamagriListText = (text) => {
  let value;
  try {
    value = JSON.parse(text || '[]');
  } catch {
    return { ok: false, items: [], error: 'samagriList is not valid JSON. Correct it in the advanced JSON editor before using the structured controls.' };
  }
  if (!Array.isArray(value)) {
    return { ok: false, items: [], error: 'samagriList must be a JSON array. Correct it in the advanced JSON editor before using the structured controls.' };
  }
  if (!value.every(isSamagriItem)) {
    return { ok: false, items: [], error: 'Each samagri entry must use only item (English/Nepali/Hindi/Sanskrit text), quantity, and isOptional. Correct it in the advanced JSON editor.' };
  }
  return { ok: true, items: value, error: '' };
};

export const serializeSamagriList = (items) => JSON.stringify(items, null, 2);

export const appendSamagriListItem = (items) =>
  Array.isArray(items) && items.length < MAX_SAMAGRI_ITEMS
    ? [...items, createBlankSamagriListItem()]
    : Array.isArray(items) ? [...items] : [createBlankSamagriListItem()];

export const patchSamagriListItem = (items, index, patch) => {
  if (!Array.isArray(items) || !Number.isInteger(index) || index < 0 || index >= items.length) return Array.isArray(items) ? [...items] : [];
  return items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item);
};

export const moveSamagriListItem = (items, index, direction) => {
  if (!Array.isArray(items)) return [];
  const destination = index + direction;
  if (!Number.isInteger(index) || ![-1, 1].includes(direction) || index < 0 || destination < 0 || destination >= items.length) return [...items];
  const next = [...items];
  [next[index], next[destination]] = [next[destination], next[index]];
  return next;
};

export const removeSamagriListItem = (items, index) =>
  Array.isArray(items) && Number.isInteger(index) && index >= 0 && index < items.length
    ? items.filter((_item, itemIndex) => itemIndex !== index)
    : Array.isArray(items) ? [...items] : [];
