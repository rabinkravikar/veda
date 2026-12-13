export const HOMEPAGE_MODULES = Object.freeze([
  Object.freeze({ id: 'scripture-library', label: 'Scripture Library' }),
  Object.freeze({ id: 'mantra-shloka', label: 'Mantra & Shloka Kosha' }),
  Object.freeze({ id: 'puja-paddhati', label: 'Puja Paddhati' }),
  Object.freeze({ id: 'panchanga', label: 'Nepali Patro & Panchanga' }),
  Object.freeze({ id: 'jyotisha', label: 'Vedic Jyotisha' }),
  Object.freeze({ id: 'numerology', label: 'Vedic Numerology' }),
  Object.freeze({ id: 'practitioner-directory', label: 'Practitioner Directory & Puja Requests' }),
  Object.freeze({ id: 'tantra-agama', label: 'Tantra & Agama Shastra' }),
  Object.freeze({ id: 'yoga-dhyana', label: 'Yoga & Dhyana' }),
  Object.freeze({ id: 'vedic-encyclopedia', label: 'Vedic Encyclopedia' }),
  Object.freeze({ id: 'consultations', label: '1-on-1 Jyotisha Consultation' }),
]);

export const HOMEPAGE_MODULE_IDS = Object.freeze(HOMEPAGE_MODULES.map((module) => module.id));

export const isValidHomepageModuleVisibility = (visibleModuleIds) => Array.isArray(visibleModuleIds) &&
  new Set(visibleModuleIds).size === visibleModuleIds.length &&
  visibleModuleIds.every((moduleId) => HOMEPAGE_MODULE_IDS.includes(moduleId));

export const isValidHomepageModuleOrder = (order) => Array.isArray(order) &&
  order.length === HOMEPAGE_MODULE_IDS.length &&
  new Set(order).size === HOMEPAGE_MODULE_IDS.length &&
  HOMEPAGE_MODULE_IDS.every((moduleId) => order.includes(moduleId));
