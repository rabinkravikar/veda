export const NAVIGATION_ORDER_IDS = Object.freeze({
  headerOrder: Object.freeze(['home', 'knowledge', 'calendar', 'pandits', 'services']),
  knowledgeOrder: Object.freeze(['vedic-knowledge', 'scriptures', 'mantras', 'shlokas', 'puja', 'tantra', 'yoga', 'articles']),
  servicesOrder: Object.freeze(['pandits', 'consultations', 'astrology', 'numerology', 'calendar', 'membership', 'about', 'contact']),
  sidebarOrder: Object.freeze(['user-dashboard', 'practitioner-desk', 'admin-console', 'scriptures']),
});

export const DEFAULT_NAVIGATION_STRUCTURE = Object.freeze(Object.fromEntries(
  Object.entries(NAVIGATION_ORDER_IDS).map(([key, ids]) => [key, Object.freeze([...ids])])
));

export const cloneDefaultNavigationStructure = () => Object.fromEntries(
  Object.entries(DEFAULT_NAVIGATION_STRUCTURE).map(([key, ids]) => [key, [...ids]])
);

const isExactOrder = (value, allowedIds) => Array.isArray(value) &&
  value.length === allowedIds.length &&
  value.every((id) => typeof id === 'string') &&
  new Set(value).size === allowedIds.length &&
  allowedIds.every((id) => value.includes(id));

export const isValidNavigationStructure = (structure) => Boolean(
  structure && typeof structure === 'object' && !Array.isArray(structure) &&
  Object.keys(structure).length === Object.keys(NAVIGATION_ORDER_IDS).length &&
  Object.keys(NAVIGATION_ORDER_IDS).every((key) => Object.hasOwn(structure, key) && isExactOrder(structure[key], NAVIGATION_ORDER_IDS[key]))
);
