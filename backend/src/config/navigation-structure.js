export const NAVIGATION_ORDER_IDS = Object.freeze({
  headerOrder: Object.freeze(['home', 'knowledge', 'calendar', 'pandits', 'services']),
  knowledgeOrder: Object.freeze(['vedic-knowledge', 'scriptures', 'mantras', 'bhajans', 'shlokas', 'puja', 'tantra', 'yoga', 'articles']),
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

// Prior revisions predate only the Bhajans link; migrate its fixed menu order at read time.
export const upgradeStoredNavigationStructure = (structure) => {
  if (isValidNavigationStructure(structure)) {
    return Object.fromEntries(Object.keys(NAVIGATION_ORDER_IDS).map((key) => [key, [...structure[key]]]));
  }
  if (!structure || typeof structure !== 'object' || Array.isArray(structure) ||
      Object.keys(structure).length !== Object.keys(NAVIGATION_ORDER_IDS).length ||
      !Object.keys(NAVIGATION_ORDER_IDS).every((key) => Object.hasOwn(structure, key))) return null;

  const upgraded = {};
  for (const [key, allowed] of Object.entries(NAVIGATION_ORDER_IDS)) {
    const previousAllowed = key === 'knowledgeOrder' ? allowed.filter((id) => id !== 'bhajans') : allowed;
    const order = structure[key];
    if (!Array.isArray(order) || order.length !== previousAllowed.length ||
        order.some((id) => typeof id !== 'string' || !previousAllowed.includes(id)) ||
        new Set(order).size !== previousAllowed.length) return null;
    upgraded[key] = [...order];
    if (key === 'knowledgeOrder') {
      const mantraIndex = upgraded[key].indexOf('mantras');
      upgraded[key].splice(mantraIndex + 1, 0, 'bhajans');
    }
  }
  return upgraded;
};
