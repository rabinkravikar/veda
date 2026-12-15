import React, { useEffect, useState } from 'react';
import { Clock, CheckCircle2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { Link } from 'react-router-dom';
import { useTranslation } from '../i18n/index.js';
import { formatPublicationDate } from '../utils/publicationDate.js';
import ProtectedMedia from '../components/common/ProtectedMedia.jsx';
import { safeMediaReference } from '../utils/safeMediaReference.js';

const ARTICLE_FILTERS = [
  ['all', 'general.all'],
  ['blog', 'general.blog'],
  ['vedic_knowledge', 'general.vedicKnowledge'],
  ['astrology_knowledge', 'general.jyotishaKnowledge'],
  ['tantra_agama', 'general.tantraAgama'],
  ['yoga_meditation', 'general.yogaDhyana'],
];

const newsPageKey = (newsLane) => newsLane === 'religious_news' ? 'religionNews' : 'astrologyNews';
const newsLabelKey = (newsLane) => newsLane === 'religious_news' ? 'religionNews' : 'astrologyNews';

export default function ArticlesPage({ newsLane = null, moduleType = null }) {
  const { l, t, language } = useTranslation();
  const [articles, setArticles] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const lanePageKey = newsPageKey(newsLane);
  const dedicatedPageKey = moduleType === 'jivan_darshan' ? 'jivanDarshan' : lanePageKey;

  useEffect(() => {
    let active = true;
    const params = newsLane ? { newsLane } : moduleType ? { moduleType } : filter === 'all' ? {} : { moduleType: filter };
    setLoading(true);
    setError('');
    contentService
      .getArticles(params)
      .then((res) => { if (active) setArticles(res.data || []); })
      .catch((err) => { if (active) setError(err.message || t('articlesPage.loadError')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter, reloadKey, newsLane, moduleType, language]);

  const copyPath = newsLane || moduleType
    ? `articlesPage.${dedicatedPageKey}`
    : 'articlesPage.general';

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow={t(`${copyPath}.eyebrow`)}
        title={t(`${copyPath}.title`)}
        subtitle={t(`${copyPath}.subtitle`)}
      />

      {!newsLane && !moduleType && <div className="mb-8 flex flex-wrap justify-center gap-2">
        {ARTICLE_FILTERS.map(([id, copyKey]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            aria-pressed={filter === id}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
              filter === id
                ? 'bg-maroon-800 text-ivory-50'
                : 'border border-gold-500/40 bg-ivory-100 text-earth-800 hover:bg-gold-200/40'
            }`}
          >
            {t(`articlesPage.${copyKey}`)}
          </button>
        ))}
      </div>}

      {loading && <p className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700" role="status">{t('articlesPage.loading')}</p>}
      {error && <div className="rounded-xl border border-red-300 bg-red-50 p-5 text-sm text-red-900" role="alert"><p>{error}</p><button type="button" onClick={() => setReloadKey((value) => value + 1)} className="mt-3 rounded-lg border border-red-700 px-3 py-1.5 text-xs font-semibold hover:bg-red-100">{t('articlesPage.retry')}</button></div>}

      {!loading && !error && <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {articles.map((art) => {
          const profile = art.moduleType === 'jivan_darshan' ? art.jivanDarshanProfile : null;
          const laneLabel = art.newsLane
            ? t(`search.${newsLabelKey(art.newsLane)}`)
            : art.moduleType === 'jivan_darshan' ? t('search.jivanDarshan') : art.categoryLabel;
          const cardImage = profile ? safeMediaReference(art.coverImage || art.knowledgeDetails?.media?.imageUrl) : '';
          const lifespan = [profile?.birth?.date, profile?.death?.date].filter((value) => typeof value === 'string' && value.trim()).join(' – ');
          return <article
            key={art._id || art.slug}
            className="sacred-manuscript-card flex flex-col justify-between rounded-2xl p-7"
          >
            {cardImage && <ProtectedMedia as="img" src={cardImage} alt={l(profile?.displayName) || l(art.title)} loading="lazy" className="mb-4 max-h-64 w-full rounded-xl object-cover" />}
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-saffron-500/15 px-3 py-0.5 font-semibold text-saffron-600">
                  {laneLabel}
                </span>
                <span className="flex items-center gap-1 text-earth-600">
                  <Clock className="h-3.5 w-3.5" /> {art.readingTimeMinutes} {t('articlesPage.minutesRead')}
                </span>
              </div>

              <h3 className="mt-4 font-sacred text-2xl font-bold text-maroon-900">
                <Link to={`/articles/${encodeURIComponent(art.slug)}`} className="hover:text-saffron-700">{l(art.title)}</Link>
              </h3>
              {art.description && <p className="mt-2 text-sm leading-relaxed text-earth-700">{l(art.description)}</p>}
              <p className="mt-2 text-sm font-medium text-earth-600">{l(art.summary)}</p>
              {profile && <div className="mt-3 space-y-1 text-xs text-earth-700">{l(profile.displayName) && <p><strong>{t('articlesPage.detail.saintName')}:</strong> {l(profile.displayName)}</p>}{l(profile.tradition) && <p><strong>{t('articlesPage.detail.tradition')}:</strong> {l(profile.tradition)}</p>}{l(profile.lineage) && <p><strong>{t('articlesPage.detail.lineage')}:</strong> {l(profile.lineage)}</p>}{lifespan && <p><strong>{t('articlesPage.detail.lifespan')}:</strong> {lifespan}</p>}</div>}
              {art.publicationDate && <time dateTime={art.publicationDate} className="mt-3 block text-xs text-earth-600">{formatPublicationDate(art.publicationDate, language)}</time>}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-gold-500/25 pt-4 text-xs text-earth-600">
              <span>{t('articlesPage.by')} {art.author?.fullName || art.authorName || t('articlesPage.authorFallback')}</span>
              {art.reviewedBy && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t('articlesPage.adminReviewed')}
                </span>
              )}
              <Link to={`/articles/${encodeURIComponent(art.slug)}`} className="font-semibold text-maroon-800 hover:text-saffron-700">{t('articlesPage.readArticle')} →</Link>
            </div>
          </article>;
        })}
        {articles.length === 0 && <p className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700 md:col-span-2">{t(newsLane || moduleType ? `${copyPath}.empty` : 'articlesPage.general.empty')}</p>}
      </div>}
    </div>
  );
}
