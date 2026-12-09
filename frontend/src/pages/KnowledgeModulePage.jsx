import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Search, ShieldAlert } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { useTranslation } from '../i18n/index.js';
import { contentService } from '../services/contentService.js';
import ProtectedMedia from '../components/common/ProtectedMedia.jsx';

const DEFAULT_COPY = {
  browseLibrary: 'Browse the library',
  browseDescription: 'Only reviewed, published and account-accessible entries appear below.',
  searchAriaLabel: 'Search this library',
  searchPlaceholder: 'Search topic, title or source',
  topicFiltersLabel: 'Library topic filters',
  allTopics: 'All topics',
  typeFilterLabel: 'Jyotisha record type filters',
  allTypes: 'All record types',
  recordDetails: 'Record details',
  house: 'House',
  pada: 'Pada',
  varga: 'Varga',
  loadingEntries: 'Loading reviewed entries…',
  unavailable: 'The knowledge service is unavailable right now. Please try again later.',
  noPublishedTitle: 'No reviewed entries published yet',
  noPublishedText: 'This catalogue is ready for Master Admin curation. Entries appear only after review and publication.',
  noMatchesTitle: 'No entries match this filter',
  noMatchesText: 'Try another topic or search term. Content outside your current access is not returned by the server.',
  initiationRestricted: 'Initiation-restricted context',
  traditionDependent: 'Tradition-dependent',
  scholarlyEntry: 'Scholarly entry',
  access: 'Access',
  free: 'Free',
  paid: 'Paid',
  sangha: 'Sangha',
  individualPurchase: 'Individual purchase',
  restricted: 'Restricted',
  knowledgeEntry: 'Knowledge entry',
  sources: 'Sources',
  course: 'Course',
  guidedSession: 'Guided session',
  lesson: 'Lesson',
  lessons: 'lessons',
  courseAvailabilityNote: 'Playback availability is shown in the reviewed entry.',
  openReviewedEntry: 'Open reviewed entry',
};

const tierName = (tier, copy) => ({
  public: copy.free,
  free: copy.free,
  premium: copy.paid,
  sangha: copy.sangha,
  individual_purchase: copy.individualPurchase,
  restricted: copy.restricted,
}[tier] || tier);

const textOf = (value) => typeof value === 'string' ? value : Object.values(value || {}).filter((part) => typeof part === 'string').join(' ');
const articleSearchText = (article) => [
  textOf(article.title), textOf(article.summary), textOf(article.body), article.categoryLabel,
  article.jyotishaType, article.jyotishaDetails?.systemName, article.jyotishaDetails?.methodologyName,
  article.jyotishaDetails?.subjectName, article.jyotishaDetails?.houseNumber, article.jyotishaDetails?.padaNumber, article.jyotishaDetails?.vargaNumber,
  ...Object.values(article.contentPath || {}), ...(article.taxonomyPath || []).flatMap((node) => Object.values(node.name || {})), ...(article.tags || []),
  textOf(article.knowledgeDetails?.historicalBackground), textOf(article.knowledgeDetails?.philosophicalFoundations),
  ...(article.knowledgeDetails?.scripturalSources || []), ...(article.knowledgeDetails?.references || []),
].join(' ').toLocaleLowerCase();

export default function KnowledgeModulePage({ eyebrow, title, subtitle, moduleType, topics = [], typeOptions = [], notice, copy = {} }) {
  const { l } = useTranslation();
  const ui = { ...DEFAULT_COPY, ...copy };
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedType, setSelectedType] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setUnavailable(false);
    contentService.getArticles({ moduleType, ...(selectedType ? { jyotishaType: selectedType } : {}) })
      .then((response) => { if (active) setArticles(response.data || []); })
      .catch(() => { if (active) setUnavailable(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [moduleType, selectedType]);

  const availableTopics = useMemo(() => {
    if (topics.length) return topics;
    const found = new Map();
    for (const article of articles) {
      for (const topic of [article.categoryLabel, ...Object.values(article.contentPath || {}), ...(article.taxonomyPath || []).map((node) => l(node.name)), ...(article.tags || [])]) {
        if (typeof topic !== 'string' || !topic.trim()) continue;
        const key = topic.trim().toLocaleLowerCase();
        if (!found.has(key)) found.set(key, topic.trim());
      }
    }
    return [...found.values()].sort((left, right) => left.localeCompare(right));
  }, [articles, topics, l]);

  const filtered = useMemo(() => articles.filter((article) => {
    const matchesQuery = !query.trim() || articleSearchText(article).includes(query.trim().toLocaleLowerCase());
    const topicFields = [article.categoryLabel, ...Object.values(article.contentPath || {}), ...(article.taxonomyPath || []).flatMap((node) => Object.values(node.name || {})), ...(article.tags || [])]
      .filter(Boolean).join(' ').toLocaleLowerCase();
    const matchesTopic = !selectedTopic || topicFields.includes(selectedTopic.toLocaleLowerCase());
    const matchesType = !selectedType || article.jyotishaType === selectedType;
    return matchesQuery && matchesTopic && matchesType;
  }), [articles, query, selectedTopic, selectedType]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />
      {notice && <aside className="mb-8 flex gap-3 rounded-2xl border border-amber-400/60 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /><p>{notice}</p></aside>}

      <section aria-labelledby="library-topics" className="sacred-manuscript-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 id="library-topics" className="font-sacred text-2xl font-bold text-maroon-900">{ui.browseLibrary}</h2><p className="mt-1 text-sm text-earth-600">{ui.browseDescription}</p></div>
          <label className="relative block w-full sm:max-w-sm"><span className="sr-only">{ui.searchAriaLabel}</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ui.searchPlaceholder} className="w-full rounded-xl border border-gold-500/40 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-maroon-700" /></label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" aria-label={ui.topicFiltersLabel}>
          <button type="button" onClick={() => setSelectedTopic('')} aria-pressed={!selectedTopic} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!selectedTopic ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 text-maroon-900'}`}>{ui.allTopics}</button>
          {availableTopics.map((topic) => <button key={topic} type="button" onClick={() => setSelectedTopic(selectedTopic === topic ? '' : topic)} aria-pressed={selectedTopic === topic} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${selectedTopic === topic ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 text-maroon-900 hover:bg-gold-100'}`}>{topic}</button>)}
        </div>
        {typeOptions.length > 0 && <div className="mt-4 flex flex-wrap gap-2" aria-label={ui.typeFilterLabel}>
          <button type="button" onClick={() => { setSelectedType(''); setSelectedTopic(''); }} aria-pressed={!selectedType} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!selectedType ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 text-maroon-900'}`}>{ui.allTypes}</button>
          {typeOptions.map((option) => <button key={option.value} type="button" onClick={() => { setSelectedType(selectedType === option.value ? '' : option.value); setSelectedTopic(''); }} aria-pressed={selectedType === option.value} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${selectedType === option.value ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 text-maroon-900 hover:bg-gold-100'}`}>{option.label}</button>)}
        </div>}
      </section>

      <section aria-live="polite" className="mt-8">
        {loading ? <p className="rounded-xl bg-ivory-100 p-5 text-sm text-earth-700">{ui.loadingEntries}</p> : unavailable ? <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">{ui.unavailable}</p> : filtered.length === 0 ? <div className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-8 text-center"><BookOpen className="mx-auto h-7 w-7 text-saffron-600" /><h2 className="mt-3 font-sacred text-xl font-bold text-maroon-900">{articles.length === 0 && !selectedType ? ui.noPublishedTitle : ui.noMatchesTitle}</h2><p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-earth-700">{articles.length === 0 && !selectedType ? ui.noPublishedText : ui.noMatchesText}</p></div> : <div className="grid gap-5 md:grid-cols-2">{filtered.map((article) => {
          const details = article.knowledgeDetails || {};
          const image = details.media?.imageUrl || article.coverImage;
          const tiers = (article.accessPolicy?.anyOf || ['public']).map((tier) => tierName(tier, ui));
          const classification = details.practiceClassification;
          const label = classification === 'initiation_restricted' ? ui.initiationRestricted : classification === 'tradition_dependent' ? ui.traditionDependent : ui.scholarlyEntry;
          const typeLabel = article.moduleType === 'astrology_knowledge' ? ui.types?.[article.jyotishaType] || '' : '';
          const jyotishaDetails = article.jyotishaDetails || {};
          const recordDetails = [jyotishaDetails.systemName, jyotishaDetails.methodologyName, jyotishaDetails.subjectName,
            jyotishaDetails.houseNumber ? `${ui.house} ${jyotishaDetails.houseNumber}` : '',
            jyotishaDetails.padaNumber ? `${ui.pada} ${jyotishaDetails.padaNumber}` : '',
            jyotishaDetails.vargaNumber ? `${ui.varga} ${jyotishaDetails.vargaNumber}` : ''].filter(Boolean);
          const courseFormat = details.course?.format === 'guided_session' ? ui.guidedSession : details.course?.format === 'course' ? ui.course : ui.lesson;
          const lessonCount = details.course?.lessons?.length || 0;
          return <article key={article._id || article.slug} className="sacred-manuscript-card overflow-hidden rounded-2xl">
            {image && <ProtectedMedia as="img" src={image} alt="" loading="lazy" className="max-h-64 w-full object-cover" />}
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold"><span className="rounded-full bg-saffron-100 px-2.5 py-1 text-saffron-800">{article.categoryLabel || (article.taxonomyPath || []).map((node) => l(node.name)).filter(Boolean).slice(-1)[0] || article.contentPath?.topic || ui.knowledgeEntry}</span>{typeLabel && <span className="rounded-full bg-blue-100 px-2.5 py-1 text-blue-900">{typeLabel}</span>}<span className="rounded-full bg-maroon-800/10 px-2.5 py-1 text-maroon-800">{label}</span><span className="rounded-full bg-ivory-200 px-2.5 py-1 text-earth-700">{ui.access}: {tiers.join(' / ')}</span></div>
              {(article.taxonomyPath || []).length > 0 ? <p className="mt-3 text-xs text-earth-600">{article.taxonomyPath.map((node) => l(node.name)).filter(Boolean).join(' · ')}</p> : Object.values(article.contentPath || {}).filter(Boolean).length > 0 && <p className="mt-3 text-xs text-earth-600">{Object.values(article.contentPath).filter(Boolean).join(' · ')}</p>}
              {recordDetails.length > 0 && <p className="mt-3 text-xs text-earth-600"><strong>{ui.recordDetails}:</strong> {recordDetails.join(' · ')}</p>}
              <h3 className="mt-3 font-sacred text-2xl font-bold text-maroon-900"><Link to={`/articles/${encodeURIComponent(article.slug)}`} className="hover:text-saffron-700">{l(article.title)}</Link></h3>
              {article.summary && <p className="mt-2 text-sm leading-relaxed text-earth-700">{l(article.summary)}</p>}
              {details.scripturalSources?.length > 0 && <p className="mt-3 text-xs text-earth-600"><strong>{ui.sources}:</strong> {details.scripturalSources.slice(0, 3).join(' · ')}</p>}
              {details.course?.format && details.course.format !== 'none' && <p className="mt-3 text-xs font-semibold text-maroon-800">{details.course.title && <>{l(details.course.title)} · </>}{courseFormat} · {lessonCount} {lessonCount === 1 ? ui.lesson : ui.lessons} · {ui.courseAvailabilityNote}</p>}
              <Link to={`/articles/${encodeURIComponent(article.slug)}`} className="mt-5 inline-flex rounded-lg bg-maroon-800 px-4 py-2 text-sm font-semibold text-white hover:bg-saffron-600">{ui.openReviewedEntry}</Link>
            </div>
          </article>;
        })}</div>}
      </section>
    </main>
  );
}
