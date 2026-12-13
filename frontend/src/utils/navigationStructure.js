export const NAVIGATION_ORDER_IDS = Object.freeze({
  headerOrder: Object.freeze(['home', 'knowledge', 'calendar', 'pandits', 'services']),
  knowledgeOrder: Object.freeze(['vedic-knowledge', 'jyotisha-knowledge', 'scriptures', 'mantras', 'bhajans', 'shlokas', 'puja', 'tantra', 'yoga', 'articles', 'religion-news', 'jivan-darshan', 'astrology-news']),
  servicesOrder: Object.freeze(['pandits', 'consultations', 'astrology', 'numerology', 'calendar', 'membership', 'about', 'contact']),
  sidebarOrder: Object.freeze(['user-dashboard', 'practitioner-desk', 'admin-console', 'scriptures']),
});

export const FOOTER_NAVIGATION_IDS = Object.freeze([
  'vedic-knowledge', 'jyotisha-knowledge', 'scriptures', 'mantras', 'bhajans', 'shlokas', 'puja', 'tantra', 'yoga',
  'articles', 'religion-news', 'jivan-darshan', 'astrology-news', 'calendar', 'pandits', 'consultations', 'astrology',
  'numerology', 'about', 'contact', 'sign-in', 'practitioner-onboarding',
]);
export const isWebsitePageNavigationId = (id) => typeof id === 'string' && /^website-page--[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id.length >= 17 && id.length <= 174;
export const isFooterNavigationId = (id) => FOOTER_NAVIGATION_IDS.includes(id) || isWebsitePageNavigationId(id);

const frozenSection = (id, title, itemIds) => Object.freeze({ id, title: Object.freeze(title), itemIds: Object.freeze(itemIds) });
export const DEFAULT_FOOTER_SECTIONS = Object.freeze([
  frozenSection('shastra-sadhana', { en: 'Shastra & Sadhana', ne: 'शास्त्र तथा साधना', hi: 'शास्त्र और साधना', sa: 'शास्त्रं साधना च' }, [
    'vedic-knowledge', 'scriptures', 'mantras', 'bhajans', 'shlokas', 'puja', 'tantra', 'yoga', 'religion-news', 'jivan-darshan',
  ]),
  frozenSection('jyotisha-seva', { en: 'Jyotisha & Seva', ne: 'ज्योतिष तथा सेवा', hi: 'ज्योतिष और सेवा', sa: 'ज्योतिषं सेवा च' }, [
    'calendar', 'pandits', 'consultations', 'astrology', 'jyotisha-knowledge', 'numerology',
  ]),
  frozenSection('community-portal', { en: 'Community & Portal', ne: 'समुदाय तथा पोर्टल', hi: 'समुदाय और पोर्टल', sa: 'समुदायः प्रवेशद्वारं च' }, [
    'about', 'articles', 'astrology-news', 'contact', 'sign-in', 'practitioner-onboarding',
  ]),
]);

const ORDER_KEYS = Object.keys(NAVIGATION_ORDER_IDS);
const STRUCTURE_KEYS = [...ORDER_KEYS, 'footerSections'];
export const DEFAULT_NAVIGATION_STRUCTURE = Object.freeze({
  ...Object.fromEntries(Object.entries(NAVIGATION_ORDER_IDS).map(([key, ids]) => [key, Object.freeze([...ids])])),
  footerSections: DEFAULT_FOOTER_SECTIONS,
});

const validOrder = (order, allowed) => Array.isArray(order) && order.length === allowed.length &&
  order.every((id) => typeof id === 'string') && new Set(order).size === allowed.length && allowed.every((id) => order.includes(id));
export const isValidFooterSections = (sections) => {
  if (!Array.isArray(sections) || sections.length < 1 || sections.length > 8) return false;
  const sectionIds = new Set();
  const itemIds = new Set();
  for (const section of sections) {
    if (!section || typeof section !== 'object' || Array.isArray(section) || Object.keys(section).length !== 3 ||
        !Object.hasOwn(section, 'id') || !Object.hasOwn(section, 'title') || !Object.hasOwn(section, 'itemIds')) return false;
    if (typeof section.id !== 'string' || !/^[a-z][a-z0-9-]{1,39}$/.test(section.id) || sectionIds.has(section.id)) return false;
    sectionIds.add(section.id);
    const locales = ['en', 'ne', 'hi', 'sa'];
    if (!section.title || typeof section.title !== 'object' || Array.isArray(section.title) || Object.keys(section.title).length !== locales.length ||
        !locales.every((locale) => typeof section.title[locale] === 'string' && section.title[locale].trim() && section.title[locale].length <= 80)) return false;
    if (!Array.isArray(section.itemIds) || section.itemIds.length < 1 || section.itemIds.length > 200) return false;
    for (const id of section.itemIds) {
      if (typeof id !== 'string' || !isFooterNavigationId(id) || itemIds.has(id)) return false;
      itemIds.add(id);
    }
  }
  return true;
};
export const isValidNavigationStructure = (value) => Boolean(value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === STRUCTURE_KEYS.length && STRUCTURE_KEYS.every((key) => Object.hasOwn(value, key)) &&
  ORDER_KEYS.every((key) => validOrder(value[key], NAVIGATION_ORDER_IDS[key])) && isValidFooterSections(value.footerSections));

const insertAfter = (order, id, anchor) => {
  const anchorIndex = order.indexOf(anchor);
  order.splice(anchorIndex >= 0 ? anchorIndex + 1 : order.length, 0, id);
};
const migratePreviousNavigationStructure = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== ORDER_KEYS.length ||
      !ORDER_KEYS.every((key) => Object.hasOwn(value, key))) return null;
  const migrated = {};
  for (const [key, allowed] of Object.entries(NAVIGATION_ORDER_IDS)) {
    const order = value[key];
    if (key !== 'knowledgeOrder') {
      if (!validOrder(order, allowed)) return null;
      migrated[key] = [...order];
      continue;
    }
    if (!Array.isArray(order) || order.some((id) => typeof id !== 'string' || !allowed.includes(id)) || new Set(order).size !== order.length) return null;
    const supportedLegacyMissing = new Set(['jyotisha-knowledge', 'bhajans', 'religion-news', 'jivan-darshan', 'astrology-news']);
    const missing = allowed.filter((id) => !order.includes(id));
    if (missing.some((id) => !supportedLegacyMissing.has(id))) return null;
    const next = [...order];
    for (const [id, anchor] of [
      ['jyotisha-knowledge', 'vedic-knowledge'], ['bhajans', 'mantras'], ['religion-news', 'articles'],
      ['jivan-darshan', 'religion-news'], ['astrology-news', 'jivan-darshan'],
    ]) if (missing.includes(id)) insertAfter(next, id, anchor);
    if (!validOrder(next, allowed)) return null;
    migrated[key] = next;
  }
  return { ...migrated, footerSections: DEFAULT_FOOTER_SECTIONS.map((section) => ({ ...section, title: { ...section.title }, itemIds: [...section.itemIds] })) };
};
export const normalizeNavigationStructure = (value) => {
  if (isValidNavigationStructure(value)) return {
    ...Object.fromEntries(ORDER_KEYS.map((key) => [key, [...value[key]]])),
    footerSections: value.footerSections.map((section) => ({ ...section, title: { ...section.title }, itemIds: [...section.itemIds] })),
  };
  return migratePreviousNavigationStructure(value) || {
    ...Object.fromEntries(ORDER_KEYS.map((key) => [key, [...DEFAULT_NAVIGATION_STRUCTURE[key]]])),
    footerSections: DEFAULT_FOOTER_SECTIONS.map((section) => ({ ...section, title: { ...section.title }, itemIds: [...section.itemIds] })),
  };
};

export const orderNavigationItems = (items, order) => {
  const source = Array.isArray(items) ? items : [];
  const byId = new Map(source.map((item) => [item.id, item]));
  const ordered = Array.isArray(order) ? order.map((id) => byId.get(id)).filter(Boolean) : [];
  const included = new Set(ordered.map((item) => item.id));
  return [...ordered, ...source.filter((item) => !included.has(item.id))];
};

export const buildMobileNavigationLinks = ({ headerOrder, primaryItems, knowledgeItems, serviceItems } = {}) => {
  const flattened = (Array.isArray(headerOrder) ? headerOrder : []).flatMap((id) => {
    if (id === 'knowledge') return Array.isArray(knowledgeItems) ? knowledgeItems : [];
    if (id === 'services') return Array.isArray(serviceItems) ? serviceItems : [];
    const item = primaryItems?.[id];
    return item ? [item] : [];
  }).filter((item) => item && typeof item.id === 'string');
  return [...new Map(flattened.map((item) => [item.id, item])).values()];
};
