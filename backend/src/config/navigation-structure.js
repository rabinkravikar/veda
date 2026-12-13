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
export const websitePageNavigationId = (slug) => isWebsitePageSlug(slug) ? `website-page--${slug}` : '';
export const websitePageSlugFromNavigationId = (id) => isWebsitePageNavigationId(id) ? id.slice('website-page--'.length) : '';
export const isWebsitePageSlug = (slug) => typeof slug === 'string' && slug.length >= 3 && slug.length <= 160 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
export const isFooterNavigationId = (id) => FOOTER_NAVIGATION_IDS.includes(id) || isWebsitePageNavigationId(id);
const MAX_FOOTER_LINKS_PER_SECTION = 200;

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
const isExactOrder = (value, allowedIds) => Array.isArray(value) &&
  value.length === allowedIds.length &&
  value.every((id) => typeof id === 'string') &&
  new Set(value).size === allowedIds.length &&
  allowedIds.every((id) => value.includes(id));
const isValidFooterSections = (sections) => {
  if (!Array.isArray(sections) || sections.length < 1 || sections.length > 8) return false;
  const sectionIds = new Set();
  const itemIds = new Set();
  for (const section of sections) {
    if (!section || typeof section !== 'object' || Array.isArray(section) ||
        Object.keys(section).length !== 3 || !Object.hasOwn(section, 'id') || !Object.hasOwn(section, 'title') || !Object.hasOwn(section, 'itemIds')) return false;
    if (typeof section.id !== 'string' || !/^[a-z][a-z0-9-]{1,39}$/.test(section.id) || sectionIds.has(section.id)) return false;
    sectionIds.add(section.id);
    const title = section.title;
    const locales = ['en', 'ne', 'hi', 'sa'];
    if (!title || typeof title !== 'object' || Array.isArray(title) || Object.keys(title).length !== locales.length ||
        !locales.every((locale) => typeof title[locale] === 'string' && title[locale].trim() && title[locale].length <= 80)) return false;
    if (!Array.isArray(section.itemIds) || section.itemIds.length < 1 || section.itemIds.length > MAX_FOOTER_LINKS_PER_SECTION) return false;
    for (const id of section.itemIds) {
      if (typeof id !== 'string' || !isFooterNavigationId(id) || itemIds.has(id)) return false;
      itemIds.add(id);
    }
  }
  return true;
};

export const DEFAULT_NAVIGATION_STRUCTURE = Object.freeze({
  ...Object.fromEntries(Object.entries(NAVIGATION_ORDER_IDS).map(([key, ids]) => [key, Object.freeze([...ids])])),
  footerSections: DEFAULT_FOOTER_SECTIONS,
});

export const cloneDefaultNavigationStructure = () => ({
  ...Object.fromEntries(Object.entries(NAVIGATION_ORDER_IDS).map(([key, ids]) => [key, [...ids]])),
  footerSections: DEFAULT_FOOTER_SECTIONS.map((section) => ({ ...section, title: { ...section.title }, itemIds: [...section.itemIds] })),
});

export const isValidNavigationStructure = (structure) => Boolean(
  structure && typeof structure === 'object' && !Array.isArray(structure) &&
  Object.keys(structure).length === STRUCTURE_KEYS.length &&
  STRUCTURE_KEYS.every((key) => Object.hasOwn(structure, key)) &&
  ORDER_KEYS.every((key) => isExactOrder(structure[key], NAVIGATION_ORDER_IDS[key])) &&
  isValidFooterSections(structure.footerSections)
);

const insertAfter = (order, id, anchor) => {
  const anchorIndex = order.indexOf(anchor);
  order.splice(anchorIndex >= 0 ? anchorIndex + 1 : order.length, 0, id);
};

// Older saved orders are upgraded in place at read time. Existing relative ordering is retained;
// newly allowlisted links are inserted beside their related existing link, and default footer groups are added.
export const upgradeStoredNavigationStructure = (structure) => {
  if (isValidNavigationStructure(structure)) {
    return {
      ...Object.fromEntries(ORDER_KEYS.map((key) => [key, [...structure[key]]])),
      footerSections: structure.footerSections.map((section) => ({ ...section, title: { ...section.title }, itemIds: [...section.itemIds] })),
    };
  }
  if (!structure || typeof structure !== 'object' || Array.isArray(structure) ||
      Object.keys(structure).length !== ORDER_KEYS.length || !ORDER_KEYS.every((key) => Object.hasOwn(structure, key))) return null;

  const upgraded = {};
  for (const [key, allowed] of Object.entries(NAVIGATION_ORDER_IDS)) {
    const order = structure[key];
    if (key !== 'knowledgeOrder') {
      if (!isExactOrder(order, allowed)) return null;
      upgraded[key] = [...order];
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
    ]) {
      if (missing.includes(id)) insertAfter(next, id, anchor);
    }
    if (!isExactOrder(next, allowed)) return null;
    upgraded[key] = next;
  }
  return {
    ...upgraded,
    footerSections: DEFAULT_FOOTER_SECTIONS.map((section) => ({ ...section, title: { ...section.title }, itemIds: [...section.itemIds] })),
  };
};
