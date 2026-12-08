export const NAVIGATION_ORDER_IDS = Object.freeze({
  headerOrder: Object.freeze(['home', 'knowledge', 'calendar', 'pandits', 'services']),
  knowledgeOrder: Object.freeze(['vedic-knowledge', 'jyotisha-knowledge', 'scriptures', 'mantras', 'bhajans', 'shlokas', 'puja', 'tantra', 'yoga', 'articles']),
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

// Older saved orders omit the newest fixed link(s); migrate them at read time while preserving each custom order.
export const upgradeStoredNavigationStructure = (structure) => {
  if (isValidNavigationStructure(structure)) {
    return Object.fromEntries(Object.keys(NAVIGATION_ORDER_IDS).map((key) => [key, [...structure[key]]]));
  }
  if (!structure || typeof structure !== 'object' || Array.isArray(structure) ||
      Object.keys(structure).length !== Object.keys(NAVIGATION_ORDER_IDS).length ||
      !Object.keys(NAVIGATION_ORDER_IDS).every((key) => Object.hasOwn(structure, key))) return null;

  const migrationVersions = [
    ['jyotisha-knowledge'],
    ['bhajans', 'jyotisha-knowledge'],
  ];
  for (const missingLinks of migrationVersions) {
    const upgraded = {};
    let valid = true;
    for (const [key, allowed] of Object.entries(NAVIGATION_ORDER_IDS)) {
      const previousAllowed = key === 'knowledgeOrder' ? allowed.filter((id) => !missingLinks.includes(id)) : allowed;
      const order = structure[key];
      if (!Array.isArray(order) || order.length !== previousAllowed.length ||
          order.some((id) => typeof id !== 'string' || !previousAllowed.includes(id)) ||
          new Set(order).size !== previousAllowed.length) {
        valid = false;
        break;
      }
      upgraded[key] = [...order];
      if (key === 'knowledgeOrder') {
        if (missingLinks.includes('jyotisha-knowledge')) {
          upgraded[key].splice(upgraded[key].indexOf('vedic-knowledge') + 1, 0, 'jyotisha-knowledge');
        }
        if (missingLinks.includes('bhajans')) {
          upgraded[key].splice(upgraded[key].indexOf('mantras') + 1, 0, 'bhajans');
        }
      }
    }
    if (valid) return upgraded;
  }
  return null;
};
