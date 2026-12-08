export const NAVIGATION_ORDER_IDS = Object.freeze({
  headerOrder: Object.freeze(['home', 'knowledge', 'calendar', 'pandits', 'services']),
  knowledgeOrder: Object.freeze(['vedic-knowledge', 'jyotisha-knowledge', 'scriptures', 'mantras', 'bhajans', 'shlokas', 'puja', 'tantra', 'yoga', 'articles']),
  servicesOrder: Object.freeze(['pandits', 'consultations', 'astrology', 'numerology', 'calendar', 'membership', 'about', 'contact']),
  sidebarOrder: Object.freeze(['user-dashboard', 'practitioner-desk', 'admin-console', 'scriptures']),
});

export const DEFAULT_NAVIGATION_STRUCTURE = Object.freeze(Object.fromEntries(
  Object.entries(NAVIGATION_ORDER_IDS).map(([key, ids]) => [key, Object.freeze([...ids])])
));

export const isValidNavigationStructure = (value) => {
  const validOrder = (order, allowed) => Array.isArray(order) &&
    order.length === allowed.length &&
    order.every((id) => typeof id === 'string') &&
    new Set(order).size === allowed.length &&
    allowed.every((id) => order.includes(id));
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === Object.keys(NAVIGATION_ORDER_IDS).length &&
    Object.keys(NAVIGATION_ORDER_IDS).every((key) => Object.hasOwn(value, key) && validOrder(value[key], NAVIGATION_ORDER_IDS[key])));
};

const migratePreviousNavigationStructure = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== Object.keys(NAVIGATION_ORDER_IDS).length ||
      !Object.keys(NAVIGATION_ORDER_IDS).every((key) => Object.hasOwn(value, key))) return null;

  const migrationVersions = [
    ['jyotisha-knowledge'],
    ['bhajans', 'jyotisha-knowledge'],
  ];
  for (const missingLinks of migrationVersions) {
    const migrated = {};
    let valid = true;
    for (const [key, allowed] of Object.entries(NAVIGATION_ORDER_IDS)) {
      const previousAllowed = key === 'knowledgeOrder' ? allowed.filter((id) => !missingLinks.includes(id)) : allowed;
      const order = value[key];
      if (!Array.isArray(order) || order.length !== previousAllowed.length ||
          order.some((id) => typeof id !== 'string' || !previousAllowed.includes(id)) ||
          new Set(order).size !== previousAllowed.length) {
        valid = false;
        break;
      }
      migrated[key] = [...order];
      if (key === 'knowledgeOrder') {
        if (missingLinks.includes('jyotisha-knowledge')) {
          migrated[key].splice(migrated[key].indexOf('vedic-knowledge') + 1, 0, 'jyotisha-knowledge');
        }
        if (missingLinks.includes('bhajans')) {
          migrated[key].splice(migrated[key].indexOf('mantras') + 1, 0, 'bhajans');
        }
      }
    }
    if (valid) return migrated;
  }
  return null;
};

export const normalizeNavigationStructure = (value) => {
  if (isValidNavigationStructure(value)) {
    return Object.fromEntries(Object.keys(NAVIGATION_ORDER_IDS).map((key) => [key, [...value[key]]]));
  }
  return migratePreviousNavigationStructure(value) ||
    Object.fromEntries(Object.keys(NAVIGATION_ORDER_IDS).map((key) => [key, [...DEFAULT_NAVIGATION_STRUCTURE[key]]]));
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
