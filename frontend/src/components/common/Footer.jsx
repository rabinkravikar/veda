import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/index.js';

export default function Footer() {
  const { t } = useTranslation();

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

          <div>
            <h4 className="font-sacred text-lg font-semibold text-gold-400">
              {t('footer.shastraSadhana')}
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-ivory-200/80">
              <li><Link to="/vedic-knowledge" className="hover:text-gold-400">{t('nav.knowledge')}</Link></li>
              <li><Link to="/scriptures" className="hover:text-gold-400">{t('nav.scriptures')}</Link></li>
              <li><Link to="/mantras" className="hover:text-gold-400">{t('nav.mantras')}</Link></li>
              <li><Link to="/puja-paddhati" className="hover:text-gold-400">{t('nav.puja')}</Link></li>
              <li><Link to="/tantra-agama" className="hover:text-gold-400">{t('nav.tantra')}</Link></li>
              <li><Link to="/yoga-meditation" className="hover:text-gold-400">{t('nav.yoga')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-sacred text-lg font-semibold text-gold-400">
              {t('footer.jyotishaSeva')}
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-ivory-200/80">
              <li><Link to="/calendar" className="hover:text-gold-400">{t('nav.calendar')}</Link></li>
              <li><Link to="/pandits" className="hover:text-gold-400">{t('nav.pandits')}</Link></li>
              <li><Link to="/consultations" className="hover:text-gold-400">{t('nav.consultations')}</Link></li>
              <li><Link to="/astrology" className="hover:text-gold-400">{t('nav.astrology')}</Link></li>
              <li><Link to="/jyotisha-knowledge" className="hover:text-gold-400">{t('nav.astrologyKnowledge')}</Link></li>
              <li><Link to="/numerology" className="hover:text-gold-400">{t('nav.numerology')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-sacred text-lg font-semibold text-gold-400">
              {t('footer.communityPortal')}
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-ivory-200/80">
              <li><Link to="/about" className="hover:text-gold-400">{t('nav.about')}</Link></li>
              <li><Link to="/articles" className="hover:text-gold-400">{t('nav.articles')}</Link></li>
              <li><Link to="/religion-news" className="hover:text-gold-400">{t('nav.religionNews')}</Link></li>
              <li><Link to="/astrology-news" className="hover:text-gold-400">{t('nav.astrologyNews')}</Link></li>
              <li><Link to="/contact" className="hover:text-gold-400">{t('nav.contact')}</Link></li>
              <li><Link to="/login" className="hover:text-gold-400">{t('nav.signIn')}</Link></li>
              <li><Link to="/register" className="hover:text-gold-400">{t('footer.practitionerOnboarding')}</Link></li>
            </ul>
          </div>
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
