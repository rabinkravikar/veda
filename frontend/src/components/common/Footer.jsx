import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/index.js';
import { usePublicNavigationStructure } from '../../hooks/usePublicNavigationStructure.js';

const FOOTER_LINKS = Object.freeze({
  'vedic-knowledge': { to: '/vedic-knowledge', key: 'nav.knowledge' },
  'jyotisha-knowledge': { to: '/jyotisha-knowledge', key: 'nav.astrologyKnowledge' },
  scriptures: { to: '/scriptures', key: 'nav.scriptures' },
  mantras: { to: '/mantras', key: 'nav.mantras' },
  bhajans: { to: '/bhajans', key: 'nav.bhajans' },
  shlokas: { to: '/shlokas', key: 'nav.shlokas' },
  puja: { to: '/puja-paddhati', key: 'nav.puja' },
  tantra: { to: '/tantra-agama', key: 'nav.tantra' },
  yoga: { to: '/yoga-meditation', key: 'nav.yoga' },
  articles: { to: '/articles', key: 'nav.articles' },
  'religion-news': { to: '/dharmik-news', key: 'nav.religionNews' },
  'jivan-darshan': { to: '/jivan-darshan', key: 'nav.jivanDarshan' },
  'astrology-news': { to: '/astrology-news', key: 'nav.astrologyNews' },
  calendar: { to: '/calendar', key: 'nav.calendar' },
  pandits: { to: '/pandits', key: 'nav.pandits' },
  consultations: { to: '/consultations', key: 'nav.consultations' },
  astrology: { to: '/astrology', key: 'nav.astrology' },
  numerology: { to: '/numerology', key: 'nav.numerology' },
  about: { to: '/about', key: 'nav.about' },
  contact: { to: '/contact', key: 'nav.contact' },
  'sign-in': { to: '/login', key: 'nav.signIn' },
  'practitioner-onboarding': { to: '/register', key: 'footer.practitionerOnboarding' },
});

export default function Footer() {
  const { t, language } = useTranslation();
  const navigation = usePublicNavigationStructure();
  const websitePagesById = new Map((navigation.websitePages || []).map((page) => [page.id, page]));

  return (
    <footer className="border-t-2 border-gold-500/40 bg-maroon-950 text-ivory-100">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold-400 bg-maroon-800 font-devanagari text-lg text-gold-400">
                ॐ
              </span>
              <span className="font-sacred text-2xl font-bold text-gold-400">
                {t('brand.name')}
              </span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ivory-200/80">
              {t('brand.tagline')}. {t('brand.supportingText')}
            </p>
            <p
              lang="sa"
              className="mt-4 font-devanagari text-sm text-gold-400/95"
            >
              {t('brand.motto')}
            </p>
          </div>

          {(navigation.footerSections || []).map((section) => (
            <div key={section.id}>
              <h4 className="font-sacred text-lg font-semibold text-gold-400">{section.title?.[language] || section.title?.en || section.id}</h4>
              <ul className="mt-3 space-y-2 text-sm text-ivory-200/80">
                {(section.itemIds || []).map((id) => {
                  const item = FOOTER_LINKS[id];
                  if (item) return <li key={id}><Link to={item.to} className="hover:text-gold-400">{t(item.key)}</Link></li>;
                  const page = websitePagesById.get(id);
                  if (!page?.slug) return null;
                  return <li key={id}><Link to={`/pages/${page.slug}`} className="hover:text-gold-400">{page.title?.[language] || page.title?.en || page.slug}</Link></li>;
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-gold-500/20 pt-6 text-xs text-ivory-200/65 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} {t('brand.name')} {t('footer.globalSanctuary')}. {t('footer.allRightsReserved')}</p>
          <p className="font-devanagari text-gold-400/85">
            लोकाः समस्ताः सुखिनो भवन्तु ॥ ॐ शान्तिः शान्तिः शान्तिः ॥
          </p>
        </div>
      </div>
    </footer>
  );
}
