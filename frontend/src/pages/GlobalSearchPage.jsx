import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ArrowUpRight } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';

const FILTERS = [
  ['all', 'all'], ['scripture', 'scriptures'], ['verse', 'verses'],
  ['mantra', 'mantras'], ['bhajan', 'bhajans'], ['puja', 'puja'], ['article', 'articles'],
  ['religious_news', 'religionNews'], ['astrology_news', 'astrologyNews'],
  ['vedic_knowledge', 'vedicKnowledge'], ['astrology_knowledge', 'astrologyKnowledge'], ['tantra_agama', 'tantraAgama'], ['yoga_meditation', 'yogaDhyana'], ['jivan_darshan', 'jivanDarshan'],
  ['practitioner', 'practitioners'],
];
const linkFor = (result) => {
  if (result.type === 'scripture') return `/scriptures?selected=${encodeURIComponent(result.slug)}`;
  if (result.type === 'verse') return `/scriptures?selected=${encodeURIComponent(result.scriptureSlug)}&q=${encodeURIComponent(result.subtitle || '')}`;
  if (result.type === 'mantra') return '/mantras';
  if (result.type === 'bhajan') return '/bhajans';
  if (result.type === 'puja') return '/puja-paddhati';
  if (result.type === 'article') return `/articles/${encodeURIComponent(result.slug)}`;
  if (result.type === 'practitioner') return `/pandits?select=${encodeURIComponent(result.slug)}`;
  return '/';
};
const resultTypeKey = {
  scripture: 'scriptures', verse: 'verses', mantra: 'mantras', bhajan: 'bhajans', puja: 'puja',
  article: 'articles', practitioner: 'practitioners',
};
const resultLabelKey = (result) => {
  if (result.category === 'religious_news') return 'religionNews';
  if (result.category === 'astrology_news') return 'astrologyNews';
  if (result.category === 'jivan_darshan') return 'jivanDarshan';
  if (result.category === 'astrology_knowledge') return 'astrologyKnowledge';
  return resultTypeKey[result.type] || 'all';
};
export default function GlobalSearchPage() {
  const { l, t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const type = searchParams.get('type') || 'all';
  const [results, setResults] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); setSuggestions([]); setTotal(0); setError(''); return undefined; }
    let active = true;
    setLoading(true);
    setError('');
    contentService.searchContent({ q: query, ...(type !== 'all' ? { type } : {}) })
      .then((response) => {
        if (!active) return;
        setResults(response.data?.results || []);
        setSuggestions(response.data?.suggestions || []);
        setTotal(Number(response.data?.total || 0));
      })
      .catch((requestError) => { if (active) setError(requestError.message || 'Search is temporarily unavailable.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, type]);
  const currentLabel = useMemo(() => t(`search.${FILTERS.find(([value]) => value === type)?.[1] || 'all'}`), [type, t]);
  const runSearch = (event) => {
    event.preventDefault();
    const next = { q: input.trim() };
    if (type !== 'all') next.type = type;
    setSearchParams(next);
  };
  const selectFilter = (value) => setSearchParams({ ...(query ? { q: query } : {}), ...(value !== 'all' ? { type: value } : {}) });
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeader eyebrow={t('search.eyebrow')} title={t('search.title')} subtitle={t('search.subtitle')} />
      <form onSubmit={runSearch} className="mx-auto mb-6 flex max-w-3xl gap-2 rounded-2xl border border-gold-500/40 bg-white p-2 shadow-sm">
        <Search className="ml-2 mt-2.5 h-5 w-5 shrink-0 text-saffron-600" />
        <input aria-label={t('search.inputLabel')} value={input} onChange={(event) => setInput(event.target.value)} placeholder={t('search.placeholder')} className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-earth-900 outline-none" />
        <button type="submit" className="rounded-xl bg-maroon-800 px-4 py-2 text-sm font-semibold text-white hover:bg-maroon-700">{t('search.submit')}</button>
      </form>
      <div className="mb-6 flex flex-wrap justify-center gap-2" aria-label={t('search.filters')}>
        {FILTERS.map(([value, key]) => <button key={value} type="button" onClick={() => selectFilter(value)} aria-pressed={type === value} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${type === value ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 bg-ivory-100 text-earth-800 hover:bg-gold-200/40'}`}>{t(`search.${key}`)}</button>)}
      </div>
      <div className="mx-auto max-w-4xl">
        {query.trim().length < 2 ? <p className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-6 text-center text-sm text-earth-700">{t('search.enterTwo')}</p>
          : loading ? <p role="status" className="p-6 text-center text-sm text-earth-600">{t('search.searching')} {currentLabel.toLowerCase()}…</p>
            : error ? <p role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-6 text-sm text-red-900">{error}</p>
        : results.length === 0 ? <p className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-6 text-center text-sm text-earth-700">{t('search.noResults')}</p>
                : <>
                  {suggestions.length > 0 && <div className="mb-4 rounded-2xl border border-gold-500/30 bg-ivory-100 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-earth-600">{t('search.matchingTitles')}</p><div className="mt-2 flex flex-wrap gap-2">{suggestions.map((suggestion) => <button key={`${suggestion.type}:${suggestion.slug || l(suggestion.title)}`} type="button" onClick={() => setInput(l(suggestion.title) || suggestion.title)} className="rounded-full border border-gold-500/40 bg-white px-3 py-1.5 text-left text-xs font-semibold text-maroon-900 hover:border-saffron-500">{l(suggestion.title) || suggestion.title}</button>)}</div></div>}
                  <p className="mb-3 text-xs text-earth-600">{total} {t(total === 1 ? 'search.result' : 'search.results')} · {currentLabel}</p>
                  <div className="space-y-3">{results.map((result) => <Link key={`${result.type}:${result.id}`} to={linkFor(result)} className="block rounded-2xl border border-gold-500/30 bg-white p-5 transition hover:border-saffron-500 hover:shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0"><span className="text-[11px] font-bold uppercase tracking-wide text-saffron-700">{t(`search.${resultLabelKey(result)}`)}</span><h2 className="mt-1 font-sacred text-xl font-bold text-maroon-900">{l(result.title) || result.title}</h2><p className="mt-1 text-xs text-earth-600">{l(result.subtitle) || result.subtitle}</p>{result.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-earth-800">{l(result.excerpt) || result.excerpt}</p>}</div>
                      <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-saffron-600" />
                    </div>
                  </Link>)}</div>
                </>}
      </div>
    </div>
  );
}
