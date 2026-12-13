import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  BookOpen,
  Calendar,
  Compass,
  Hash,
  Flame,
  Users,
  Feather,
  HeartHandshake,
  SunMedium,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from '../i18n/index.js';
import { apiClient } from '../services/api.js';
import { applyHomepageModuleOrder, applyHomepageModuleVisibility } from '../utils/homepageModuleOrder.js';
import { fetchHomeEssentials } from '../features/knowledge/knowledgeSlice.js';
import { fetchPandits } from '../features/booking/bookingSlice.js';
import MandalaDivider from '../components/common/MandalaDivider.jsx';
import SectionHeader from '../components/common/SectionHeader.jsx';
import ShlokaCard from '../components/domain/ShlokaCard.jsx';
import PanchangaWidget from '../components/domain/PanchangaWidget.jsx';
import PanditCard from '../components/domain/PanditCard.jsx';

export default function HomePage() {
  const { t, l } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { dailyShloka, todayPanchanga, scriptures, calendarEvents } = useSelector(
    (state) => state.knowledge
  );
  const { pandits } = useSelector((state) => state.booking);
  const [homepageModuleOrder, setHomepageModuleOrder] = useState([]);
  const [homepageVisibleModuleIds, setHomepageVisibleModuleIds] = useState(null);

  useEffect(() => {
    dispatch(fetchHomeEssentials());
    dispatch(fetchPandits());
  }, [dispatch]);

  useEffect(() => {
    let active = true;
    apiClient.get('/homepage/module-order')
      .then((response) => {
        if (active && Array.isArray(response.data?.moduleOrder)) setHomepageModuleOrder(response.data.moduleOrder);
        if (active && Array.isArray(response.data?.visibleModuleIds)) setHomepageVisibleModuleIds(response.data.visibleModuleIds);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const ecosystemPillars = [
    {
      to: '/scriptures',
      id: 'scripture-library',
      icon: BookOpen,
      title: 'Scripture Library',
      desc: 'Vedas, 108 Upanishads, Puranas & Srimad Bhagavad Gita with commentaries.',
    },
    {
      to: '/mantras',
      id: 'mantra-shloka',
      icon: Flame,
      title: 'Mantra & Shloka Kosha',
      desc: 'Devanagari verses, IAST, Rishi-Chandas metadata & 108-mala japa counter.',
    },
    {
      to: '/puja-paddhati',
      id: 'puja-paddhati',
      icon: HeartHandshake,
      title: 'Puja Paddhati',
      desc: 'Authentic Panchopachara & Shodashopachara vidhi with samagri checklists.',
    },
    {
      to: '/calendar',
      id: 'panchanga',
      icon: Calendar,
      title: 'Nepali Patro & Panchanga',
      desc: 'Free location-aware daily, monthly, and yearly Panchanga calculations; regional markers are distinct from editorial festival announcements.',
    },
    {
      to: '/astrology',
      id: 'jyotisha',
      icon: Compass,
      title: 'Vedic Jyotisha',
      desc: 'Local Kundali charts and Vimshottari periods with calculation assumptions and unconfigured advanced methods disclosed.',
    },
    {
      to: '/numerology',
      id: 'numerology',
      icon: Hash,
      title: 'Vedic Numerology',
      desc: 'Instant Mulank, Bhagyank & Namank calculator grounded in Graha-Anka shastra.',
    },
    {
      to: '/pandits',
      id: 'practitioner-directory',
      icon: Users,
      title: 'Practitioner Directory & Puja Requests',
      desc: 'Submit unpaid puja requests to administrator-approved profiles. Approval is not independent credential verification.',
    },
    {
      to: '/tantra-agama',
      id: 'tantra-agama',
      icon: ShieldCheck,
      title: 'Tantra & Agama Shastra',
      desc: 'Responsible, scholarly study of Shaiva, Shakta & Pancharatra Agama traditions.',
    },
    {
      to: '/yoga-meditation',
      id: 'yoga-dhyana',
      icon: SunMedium,
      title: 'Yoga & Dhyana',
      desc: 'Patanjala Ashtanga Yoga, Pranayama, Mudras & Upanishadic contemplation.',
    },
    {
      to: '/vedic-knowledge',
      id: 'vedic-encyclopedia',
      icon: Feather,
      title: 'Vedic Encyclopedia',
      desc: 'Shad-Darshanas, Purusharthas, 16 Samskaras & Sanatana Dharma foundations.',
    },
    {
      to: '/consultations',
      id: 'consultations',
      icon: Compass,
      title: '1-on-1 Jyotisha Consultation',
      desc: 'Consultation requests are paused until a validated calculation and payment flow is configured.',
    },
  ];
  const visibleEcosystemPillars = applyHomepageModuleVisibility(ecosystemPillars, homepageVisibleModuleIds, homepageModuleOrder);
  const orderedEcosystemPillars = applyHomepageModuleOrder(visibleEcosystemPillars, homepageModuleOrder);

  return (
    <div>
      {/* Temple Manuscript Hero */}
      <section className="relative overflow-hidden border-b border-gold-500/35 bg-gradient-to-b from-maroon-950 via-maroon-900 to-maroon-800 py-20 text-ivory-50 sm:py-26">
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 30%, #DEC068 0%, transparent 58%)',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <p lang="sa" className="font-devanagari text-sm tracking-widest text-gold-400">
            ॥ श्री गणेशाय नमः • ॐ तत्सत् ॥
          </p>
          <span className="mt-4 inline-block rounded-full border border-gold-400/40 bg-maroon-950/60 px-4 py-1 text-xs font-semibold tracking-wider uppercase text-gold-200">
            {t('hero.badge')}
          </span>
          <h1 className="mx-auto mt-6 max-w-4xl font-sacred text-4xl font-bold leading-tight text-ivory-50 sm:text-6xl">
            {t('hero.title')}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ivory-200/90 sm:text-lg">
            {t('hero.subtitle')}
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/scriptures"
              className="inline-flex items-center gap-2 rounded-xl bg-saffron-500 px-6 py-3.5 text-sm font-semibold text-ivory-50 shadow-lg transition hover:bg-saffron-600"
            >
              <BookOpen className="h-4 w-4" />
              {t('hero.exploreScriptures')}
            </Link>
            <Link
              to="/pandits"
              className="inline-flex items-center gap-2 rounded-xl border border-gold-400/60 bg-maroon-950/50 px-6 py-3.5 text-sm font-semibold text-gold-200 transition hover:bg-maroon-950"
            >
              <Users className="h-4 w-4" />
              {t('hero.bookPandit')}
            </Link>
          </div>

          {/* 4-Language Pillar Strip */}
          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-4 border-t border-gold-400/20 pt-8 text-xs text-ivory-200/80 sm:grid-cols-4">
            <div>
              <strong className="block font-sacred text-xl text-gold-400">4 Languages</strong>
              English • नेपाली • हिन्दी • संस्कृतम्
            </div>
            <div>
              <strong className="block font-sacred text-xl text-gold-400">Shruti & Smriti</strong>
              Vedas, Upanishads, Gita & Puranas
            </div>
            <div>
              <strong className="block font-sacred text-xl text-gold-400">Local Panchanga</strong>
              Calculated markers are separate from editorial festival dates
            </div>
            <div>
              <strong className="block font-sacred text-xl text-gold-400">Practitioner review</strong>
              Profiles require real accounts and administrator approval; credentials are not independently checked
            </div>
          </div>
        </div>
      </section>

      {/* Daily Shloka & Today's Panchanga */}
      <section className="mandala-bg-subtle mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="mb-4 font-sacred text-2xl font-bold text-maroon-900 sm:text-3xl">
              {t('sections.dailyShloka')}
            </h2>
            {dailyShloka && <ShlokaCard shloka={dailyShloka} />}
          </div>
          <div className="lg:col-span-5">
            <h2 className="mb-4 font-sacred text-2xl font-bold text-maroon-900 sm:text-3xl">
              {t('sections.todayPanchanga')}
            </h2>
            {todayPanchanga && <PanchangaWidget panchanga={todayPanchanga} />}

            {/* Upcoming Sacred Tithis Mini-List */}
            <div className="sacred-manuscript-card mt-6 rounded-2xl p-5">
              <h3 className="font-sacred text-xl font-bold text-maroon-900">
                {t('sections.upcomingDates')}
              </h3>
              <div className="mt-3 divide-y divide-gold-500/20">
                {calendarEvents.slice(0, 3).map((ev) => (
                  <div
                    key={ev._id || ev.gregorianDate}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-maroon-900">
                        {ev.festivals?.[0]
                          ? l(ev.festivals[0].name)
                          : l(ev.panchanga?.tithi)}
                      </p>
                      <p className="text-xs text-earth-600">
                        {l(ev.bikramSambat?.monthName)} {ev.bikramSambat?.day},{' '}
                        {ev.bikramSambat?.year} BS ({ev.gregorianDate})
                      </p>
                    </div>
                    <span className="rounded-full bg-saffron-500/15 px-2.5 py-0.5 text-xs font-semibold text-saffron-600">
                      {ev.specialObservances?.[0] || 'Tithi'}
                    </span>
                  </div>
                ))}
                {calendarEvents.length === 0 && <p className="py-3 text-xs text-earth-600">No source-verified dates are published. The app will not show estimated observances as fact.</p>}
              </div>
            </div>
          </div>
        </div>
      </section>

      <MandalaDivider symbol="श्री" />

      {/* 11-Module Digital Spiritual Ecosystem Grid */}
      {orderedEcosystemPillars.length > 0 && <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Comprehensive Spiritual Ecosystem"
          title={t('sections.sacredModules')}
          subtitle="A growing learning space for scripture and practice. Local Panchanga and Jyotisha calculations are available with documented limits; independent practitioner credential checks are not configured."
        />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {orderedEcosystemPillars.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.to}
                to={mod.to}
                className="sacred-manuscript-card group flex flex-col justify-between rounded-2xl p-6 transition hover:-translate-y-1 hover:border-saffron-500/60"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-maroon-800/10 text-maroon-800 transition group-hover:bg-maroon-800 group-hover:text-gold-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-sacred text-xl font-bold text-maroon-900">
                    {mod.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-earth-600">{mod.desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-saffron-600">
                  {t('common.readMore')} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>}

      {/* Featured Scriptures */}
      <section className="mt-12 border-y border-gold-500/30 bg-ivory-100/80 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="Shruti, Upanishad, Smriti & Purana"
            title={t('sections.featuredScriptures')}
            subtitle="Read canonical texts with original Sanskrit Devanagari, transliteration, word meanings, and multilingual bhavartha."
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {scriptures.slice(0, 4).map((scr) => (
              <Link
                key={scr.slug}
                to={`/scriptures?selected=${scr.slug}`}
                className="sacred-manuscript-card sacred-double-border flex flex-col justify-between rounded-2xl p-6 transition hover:-translate-y-0.5"
              >
                <div>
                  <span className="inline-block rounded-full bg-maroon-800 px-2.5 py-0.5 text-[11px] font-semibold text-gold-400">
                    {scr.tradition}
                  </span>
                  <h3 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">
                    {l(scr.title)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-earth-600 line-clamp-3">
                    {l(scr.description)}
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-gold-500/25 pt-3 text-xs text-earth-600">
                  <span>{scr.totalChapters} Chapters / Mandalas</span>
                  <span className="font-semibold text-maroon-800">
                    {scr.totalVerses.toLocaleString()} Verses
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Administrator-approved practitioners */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Profiles require administrator approval"
          title="Practitioner Directory"
          subtitle="No practitioner records are preloaded. Profiles appear after a real account is linked and an administrator approves the profile; credentials are not independently verified."
        />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {pandits.slice(0, 4).map((pandit) => (
            <PanditCard
              key={pandit._id}
              pandit={pandit}
              onSelect={(p) =>
                navigate(
                  p.practitionerType === 'pandit' || p.practitionerType === 'acharya'
                    ? `/pandits?select=${p._id}`
                    : `/consultations?select=${p._id}`
                )
              }
            />
          ))}
          {pandits.length === 0 && <p className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700 md:col-span-2 lg:col-span-4">No administrator-approved practitioner profiles are currently listed.</p>}
        </div>
      </section>
    </div>
  );
}
