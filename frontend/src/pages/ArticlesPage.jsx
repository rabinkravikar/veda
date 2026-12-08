import React, { useEffect, useState } from 'react';
import { Clock, CheckCircle2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { Link } from 'react-router-dom';
import { useTranslation } from '../i18n/index.js';

export default function ArticlesPage() {
  const { l, t } = useTranslation();
  const [articles, setArticles] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const params = filter === 'all' ? {} : { moduleType: filter };
    setLoading(true);
    setError('');
    contentService
      .getArticles(params)
      .then((res) => { if (active) setArticles(res.data || []); })
      .catch((err) => { if (active) setError(err.message || 'Articles could not be loaded. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter, reloadKey]);

  const tabs = [
    { id: 'all', label: 'All Spiritual Essays' },
    { id: 'blog', label: 'Sacred Living & Panchanga' },
    { id: 'vedic_knowledge', label: 'Vedic Philosophy' },
    { id: 'astrology_knowledge', label: t('nav.astrologyKnowledge') },
    { id: 'tantra_agama', label: 'Agama & Temple Lore' },
    { id: 'yoga_meditation', label: 'Yoga & Dhyana' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Vedic Reflections & Svadhyaya"
        title="Spiritual Articles & Vedic Discourse"
        subtitle="Only articles linked to a real author account and explicitly reviewed by an administrator appear here."
      />

      <div className="mb-8 flex flex-wrap justify-center gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
              filter === tab.id
                ? 'bg-maroon-800 text-ivory-50'
                : 'border border-gold-500/40 bg-ivory-100 text-earth-800 hover:bg-gold-200/40'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <p className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700" role="status">Loading reviewed articles…</p>}
      {error && <div className="rounded-xl border border-red-300 bg-red-50 p-5 text-sm text-red-900" role="alert"><p>{error}</p><button type="button" onClick={() => setReloadKey((value) => value + 1)} className="mt-3 rounded-lg border border-red-700 px-3 py-1.5 text-xs font-semibold hover:bg-red-100">Retry</button></div>}

      {!loading && !error && <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {articles.map((art) => (
          <article
            key={art._id || art.slug}
            className="sacred-manuscript-card flex flex-col justify-between rounded-2xl p-7"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-saffron-500/15 px-3 py-0.5 font-semibold text-saffron-600">
                  {art.categoryLabel}
                </span>
                <span className="flex items-center gap-1 text-earth-600">
                  <Clock className="h-3.5 w-3.5" /> {art.readingTimeMinutes} min read
                </span>
              </div>

              <h3 className="mt-4 font-sacred text-2xl font-bold text-maroon-900">
                <Link to={`/articles/${encodeURIComponent(art.slug)}`} className="hover:text-saffron-700">{l(art.title)}</Link>
              </h3>
              <p className="mt-2 text-sm font-medium text-earth-600">{l(art.summary)}</p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-gold-500/25 pt-4 text-xs text-earth-600">
              <span>By {art.author?.fullName || art.authorName || 'Author'}</span>
              {art.reviewedBy && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Admin-reviewed
                </span>
              )}
              <Link to={`/articles/${encodeURIComponent(art.slug)}`} className="font-semibold text-maroon-800 hover:text-saffron-700">Read article →</Link>
            </div>
          </article>
        ))}
        {articles.length === 0 && <p className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700 md:col-span-2">No reviewed articles are currently published. Unattributed seed essays remain private drafts.</p>}
      </div>}
    </div>
  );
}
