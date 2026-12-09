import assert from 'node:assert/strict';
import { test } from 'node:test';
import { en } from '../src/i18n/locales/en.js';
import { ne } from '../src/i18n/locales/ne.js';
import { hi } from '../src/i18n/locales/hi.js';
import { sa } from '../src/i18n/locales/sa.js';

const dictionaries = { en, ne, hi, sa };
const requiredPaths = [
  'brand.name', 'brand.tagline', 'brand.supportingText', 'brand.motto', 'auth.identifierLabel',
  'nav.home', 'nav.about', 'nav.knowledge', 'nav.scriptures', 'nav.mantras', 'nav.puja',
  'nav.astrology', 'nav.numerology', 'nav.calendar', 'nav.pandits', 'nav.consultations',
  'nav.articles', 'nav.religionNews', 'nav.astrologyNews', 'nav.tantra', 'nav.yoga', 'nav.contact', 'nav.dashboard', 'nav.signIn',
  'nav.join', 'nav.signOut', 'nav.more', 'nav.search', 'nav.searchLabel', 'nav.searchPlaceholder',
  'nav.mobileSearchPlaceholder', 'nav.openMenu', 'nav.closeMenu', 'nav.logoutServerFailure',
  'search.religionNews', 'search.astrologyNews',
  'footer.shastraSadhana', 'footer.jyotishaSeva', 'footer.communityPortal',
  'footer.practitionerOnboarding', 'footer.globalSanctuary', 'footer.allRightsReserved',
  'shell.tithi', 'shell.nakshatra', 'shell.vikramSamvat', 'shell.authMotto',
  'shell.dashboard.seekerOverview', 'shell.dashboard.practitionerDesk', 'shell.dashboard.astrologerDesk', 'shell.dashboard.adminConsole',
  'shell.dashboard.scriptureSvadhyaya', 'shell.dashboard.returnHome',
  'shell.roles.user', 'shell.roles.pandit', 'shell.roles.astrologer', 'shell.roles.numerologist',
  'shell.roles.vedic_scholar', 'shell.roles.content_editor', 'shell.roles.admin', 'shell.roles.super_admin',
  'language.select', 'language.en', 'language.ne', 'language.hi', 'language.sa',
  'inquiry.title', 'inquiry.description', 'inquiry.statusLabel', 'inquiry.pending', 'inquiry.awaitingPayment',
  'inquiry.providerNotConfigured', 'inquiry.unassigned', 'inquiry.notBooked', 'inquiry.birthSection',
  'inquiry.topicsLabel', 'inquiry.concerns', 'inquiry.questions', 'inquiry.expectations', 'inquiry.preferences',
  'inquiry.privacy', 'inquiry.submit', 'inquiry.myRequests', 'inquiry.adminReview', 'inquiry.adminBoundary',
  'inquiry.topics.birth_chart_analysis', 'inquiry.topics.general_jyotisha',
];

const getPath = (dictionary, path) => path.split('.').reduce((value, key) => value?.[key], dictionary);

test('shared-shell copy has a non-empty locale entry in all four supported languages', () => {
  for (const [language, dictionary] of Object.entries(dictionaries)) {
    for (const path of requiredPaths) {
      const value = getPath(dictionary, path);
      assert.equal(typeof value, 'string', `${language}.${path} must be a string`);
      assert.ok(value.trim(), `${language}.${path} must not be empty`);
    }
  }
});

test('new shared-shell controls do not silently fall back to English in Nepali, Hindi, or Sanskrit', () => {
  const newlyLocalizedPaths = requiredPaths.filter((path) =>
    path.startsWith('footer.') || path.startsWith('shell.') || path.startsWith('language.') || path.startsWith('auth.') || path.startsWith('inquiry.') ||
    ['nav.religionNews', 'nav.astrologyNews', 'search.religionNews', 'search.astrologyNews'].includes(path) ||
    ['brand.supportingText', 'nav.more', 'nav.search', 'nav.searchLabel', 'nav.searchPlaceholder',
      'nav.mobileSearchPlaceholder', 'nav.openMenu', 'nav.closeMenu'].includes(path)
  );
  for (const language of ['ne', 'hi', 'sa']) {
    for (const path of newlyLocalizedPaths) {
      assert.notEqual(getPath(dictionaries[language], path), getPath(en, path), `${language}.${path} should be localized`);
    }
  }
});
