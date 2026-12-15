import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { buildBhajanCategoryChoices } from '../utils/bhajanCategories.js';
import { useTranslation } from '../i18n/index.js';
import ProtectedMedia from '../components/common/ProtectedMedia.jsx';

const localizedOr = (value, language, fallback = '') => {
  if (typeof value === 'string') return value || fallback;
  return value?.[language] || value?.en || fallback;
};
const listFromResponse = (response) => {
  const data = response?.data ?? response ?? {};
  return Array.isArray(data) ? data : [];
};

export default function BhajanLibraryPage() {
  const { language, t } = useTranslation();
  const [bhajans, setBhajans] = useState([]);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [query, setQuery] = useState('');
  const [deity, setDeity] = useState('');
  const [bhajanType, setBhajanType] = useState('All types');
  const [bhajanCategory, setBhajanCategory] = useState('All categories');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    contentService.getBhajanCategories()
      .then((response) => { if (!cancelled) setCategoryOptions(listFromResponse(response)); })
      .catch(() => { if (!cancelled) setCategoryOptions([]); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    contentService.getBhajans({
      ...(deity.trim() ? { deity: deity.trim() } : {}),
      ...(bhajanCategory !== 'All categories' ? { bhajanCategory } : {}),
      ...(query.trim() ? { q: query.trim() } : {}),
    })
      .then((response) => { if (!cancelled) setBhajans(listFromResponse(response)); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [bhajanCategory, deity, query]);

  const types = useMemo(() => [...new Set(bhajans.map((item) => String(item.bhajanType || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [bhajans]);
  const categories = useMemo(() => {
    const recordCategories = bhajans.map((item) => {
      const value = String(item.bhajanCategory || 'Other Bhajan').trim();
      return { value, label: value, source: 'legacy' };
    }).filter((option) => option.value);
    return buildBhajanCategoryChoices([...categoryOptions, ...recordCategories]).map((option) => option.value);
  }, [bhajans, categoryOptions]);
  const entries = useMemo(() => bhajanType === 'All types' ? bhajans : bhajans.filter((item) => item.bhajanType === bhajanType), [bhajans, bhajanType]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow={t('bhajanLibrary.eyebrow')}
        title={t('bhajanLibrary.title')}
        subtitle={t('bhajanLibrary.subtitle')}
      />

      <section className="mb-8 grid gap-4 rounded-2xl border border-gold-500/30 bg-ivory-100 p-4 md:grid-cols-[minmax(0,1fr)_minmax(12rem,0.75fr)_minmax(12rem,0.75fr)]" aria-label={t('bhajanLibrary.filters')}>
        <label htmlFor="bhajan-search" className="text-sm font-semibold text-maroon-900"><span className="flex items-center gap-2"><Search className="h-4 w-4" />{t('bhajanLibrary.searchLabel')}</span>
          <input id="bhajan-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('bhajanLibrary.searchPlaceholder')} className="mt-2 w-full rounded-xl border border-gold-500/35 bg-ivory-50 px-4 py-2.5 text-sm font-normal outline-none focus:border-saffron-500" />
        </label>
        <label htmlFor="bhajan-deity" className="text-sm font-semibold text-maroon-900">{t('bhajanLibrary.deity')}
          <input id="bhajan-deity" value={deity} onChange={(event) => setDeity(event.target.value)} placeholder={t('bhajanLibrary.deityPlaceholder')} className="mt-2 w-full rounded-xl border border-gold-500/35 bg-ivory-50 px-4 py-2.5 text-sm font-normal outline-none focus:border-saffron-500" />
        </label>
        <label htmlFor="bhajan-category" className="text-sm font-semibold text-maroon-900">{t('bhajanLibrary.category', 'Language / category')}
          <select id="bhajan-category" value={bhajanCategory} onChange={(event) => setBhajanCategory(event.target.value)} className="mt-2 w-full rounded-xl border border-gold-500/35 bg-ivory-50 px-4 py-2.5 text-sm font-normal">
            <option value="All categories">{t('bhajanLibrary.allCategories', 'All categories')}</option>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label htmlFor="bhajan-type" className="text-sm font-semibold text-maroon-900">{t('bhajanLibrary.type')}
          <select id="bhajan-type" value={bhajanType} onChange={(event) => setBhajanType(event.target.value)} className="mt-2 w-full rounded-xl border border-gold-500/35 bg-ivory-50 px-4 py-2.5 text-sm font-normal">
            <option value="All types">{t('bhajanLibrary.allTypes')}</option>
            {types.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
      </section>

      {loading && <p className="rounded-2xl bg-ivory-100 p-6 text-sm text-earth-600">{t('bhajanLibrary.loading')}</p>}
      {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{t('bhajanLibrary.loadError')}</p>}
      {!loading && !error && entries.length === 0 && <div className="rounded-2xl border border-dashed border-gold-500/50 bg-ivory-100 px-6 py-12 text-center">
        <BookOpen className="mx-auto h-8 w-8 text-saffron-600" />
        <h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">{t('bhajanLibrary.emptyTitle')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-earth-700">{t('bhajanLibrary.emptyBody')}</p>
      </div>}

      <div className="grid gap-6 lg:grid-cols-2">
        {!loading && !error && entries.map((item) => {
          const title = localizedOr(item.title, language, item.slug);
          const meaning = localizedOr(item.meaning, language);
          const subtitle = localizedOr(item.subtitle, language);
          const description = localizedOr(item.description, language);
          const tags = Array.isArray(item.tags)
            ? [...new Set(item.tags.filter((tag) => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean))]
            : [];
          return <article key={item._id || item.slug} className="sacred-manuscript-card sacred-double-border space-y-4 rounded-2xl p-6 sm:p-7">
            <header className="border-b border-gold-500/25 pb-4">
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-maroon-800 px-3 py-1 text-gold-300">{item.bhajanCategory || 'Other Bhajan'}</span><span className="rounded-full border border-gold-500/40 px-3 py-1 text-earth-700">{item.bhajanType}</span>
                <span className="rounded-full border border-gold-500/40 px-3 py-1 text-earth-700">{item.deity}</span>
              </div>
              {item.coverImage && <ProtectedMedia as="img" src={item.coverImage} alt="" loading="lazy" className="mb-3 max-h-64 w-full rounded-xl object-cover" />}
              <h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">{title}</h2>
              {subtitle && <p className="mt-1 text-sm font-medium text-earth-700">{subtitle}</p>}
              {description && <p className="mt-2 text-sm leading-relaxed text-earth-700">{description}</p>}
              {item.occasion && <p className="mt-1 text-xs text-earth-600">{t('bhajanLibrary.occasion')}: {item.occasion}</p>}
              {item.singer && <p className="mt-1 text-xs text-earth-600">{t('bhajanLibrary.singer', 'Singer')}: {item.singer}</p>}
              {item.composer && <p className="mt-1 text-xs text-earth-600">{t('bhajanLibrary.composer')}: {item.composer}</p>}
              {item.contributor && <p className="mt-1 text-xs text-earth-600">Author / contributor: {item.contributor}</p>}
            </header>

            {tags.length > 0 && <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-saffron-600">{t('bhajanLibrary.tags')}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {tags.map((tag) => <li key={tag} className="rounded-full border border-gold-500/40 bg-ivory-50 px-3 py-1 text-xs font-medium text-earth-700">{tag}</li>)}
              </ul>
            </section>}

            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-saffron-600">{t('bhajanLibrary.lyrics')}</h3>
              <blockquote className="mt-2 whitespace-pre-line rounded-xl bg-ivory-200/60 p-5 text-center font-devanagari text-lg leading-relaxed text-maroon-900">{item.lyrics}</blockquote>
            </section>
            {item.transliterationIAST && <section><h3 className="text-xs font-bold uppercase tracking-wide text-saffron-600">{t('bhajanLibrary.transliteration')}</h3><p className="mt-2 whitespace-pre-line rounded-xl bg-ivory-50 p-4 text-sm italic leading-relaxed text-earth-800">{item.transliterationIAST}</p></section>}
            {meaning && <p className="text-sm leading-relaxed text-earth-800"><strong className="text-maroon-900">{t('bhajanLibrary.meaning')}: </strong>{meaning}</p>}

            {item.audioUrl && <section className="rounded-xl border border-gold-500/25 bg-ivory-50 p-3"><h3 className="text-xs font-bold text-maroon-900">{t('bhajanLibrary.audio')}</h3><ProtectedMedia as="audio" src={item.audioUrl} className="mt-2 w-full" controls preload="none">Audio playback is not supported by this browser.</ProtectedMedia></section>}
            {item.videoUrl && <section className="rounded-xl border border-gold-500/25 bg-ivory-50 p-3"><h3 className="text-xs font-bold text-maroon-900">{t('bhajanLibrary.video', 'Video')}</h3><ProtectedMedia as="video" src={item.videoUrl} className="mt-2 w-full rounded-lg" controls preload="none">Video playback is not supported by this browser.</ProtectedMedia></section>}
            {item.pdfUrl && <p><ProtectedMedia as="a" src={item.pdfUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-lg border border-gold-500/50 px-3 py-2 text-xs font-semibold text-maroon-900 underline">{t('bhajanLibrary.openPdf')}</ProtectedMedia></p>}

            <div className="border-t border-gold-500/25 pt-3">
              <h3 className="text-xs font-bold text-maroon-900">{t('bhajanLibrary.sourceReferences')}</h3>
              {item.sourceReferences?.length ? <ul className="mt-1 list-inside list-disc space-y-1 text-xs text-earth-700">{item.sourceReferences.map((source, index) => <li key={`${source}-${index}`}>{source}</li>)}</ul> : <p className="mt-1 text-xs text-earth-600">{t('bhajanLibrary.noSource')}</p>}
            </div>
          </article>;
        })}
      </div>
    </div>
  );
}
