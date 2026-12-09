import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, CheckCircle2, Clock, PlayCircle, ShieldAlert } from 'lucide-react';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';
import { formatPublicationDate } from '../utils/publicationDate.js';

const tierName = (tier) => ({ public: 'Free', free: 'Free', premium: 'Paid', sangha: 'Sangha', restricted: 'Restricted', individual_purchase: 'Individual purchase' }[tier] || tier);
const localProgressKey = (slug) => `veda-dharma-course-progress:${slug}`;
const readLocalProgress = (slug) => {
  try { return JSON.parse(window.localStorage.getItem(localProgressKey(slug)) || '[]').filter((value) => typeof value === 'string'); }
  catch { return []; }
};
const safeReferenceLink = (reference) => /^https:\/\//i.test(reference) ? <a key={reference} href={reference} target="_blank" rel="noreferrer" className="break-all text-maroon-800 underline">{reference}</a> : <span key={reference}>{reference}</span>;

function CourseProgress({ article, course, isAuthenticated }) {
  const [completed, setCompleted] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoaded(false);
    setError('');
    const load = isAuthenticated
      ? contentService.getCourseProgress(article.slug).then((response) => response.data?.completedLessons || [])
      : Promise.resolve(readLocalProgress(article.slug));
    load.then((values) => { if (active) setCompleted(values); })
      .catch((requestError) => { if (active) setError(requestError.message || 'Progress could not be loaded.'); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [article.slug, isAuthenticated]);

  const toggleLesson = async (lessonId, checked) => {
    const next = checked ? [...new Set([...completed, lessonId])] : completed.filter((id) => id !== lessonId);
    setSaving(true);
    setError('');
    try {
      if (isAuthenticated) await contentService.updateCourseProgress(article.slug, next);
      else window.localStorage.setItem(localProgressKey(article.slug), JSON.stringify(next));
      setCompleted(next);
    } catch (requestError) {
      setError(requestError.message || 'Progress could not be saved.');
    } finally { setSaving(false); }
  };
  const lessons = course.lessons || [];
  const completedCount = lessons.filter((lesson) => completed.includes(lesson.id)).length;
  return <section className="mt-8 rounded-2xl border border-gold-500/35 bg-ivory-100 p-5" aria-labelledby="course-lessons-heading">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-saffron-700">{course.format?.replace('_', ' ') || 'Learning path'}</p><h2 id="course-lessons-heading" className="mt-1 font-sacred text-2xl font-bold text-maroon-900">{course.title || 'Lessons and guided sessions'}</h2><p className="mt-1 text-sm text-earth-700">{loaded ? `${completedCount} of ${lessons.length} lessons completed` : 'Loading your progress…'} · {isAuthenticated ? 'Saved to your account' : 'Saved in this browser'}</p></div><PlayCircle className="h-6 w-6 text-saffron-600" /></div>
    {lessons.length === 0 ? <p className="mt-4 rounded-xl bg-white p-4 text-sm text-earth-700">No lessons have been added to this reviewed course yet.</p> : <ol className="mt-4 space-y-3">{lessons.map((lesson, index) => <li key={lesson.id} className="rounded-xl border border-gold-500/25 bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-maroon-900">{index + 1}. {lesson.title}</h3>{lesson.summary && <p className="mt-1 text-sm leading-relaxed text-earth-700">{lesson.summary}</p>}{lesson.durationMinutes > 0 && <p className="mt-2 text-xs text-earth-600">{lesson.durationMinutes} minutes</p>}{lesson.references?.length > 0 && <p className="mt-2 flex flex-wrap gap-x-2 text-xs text-earth-600"><strong>References:</strong>{lesson.references.map(safeReferenceLink)}</p>}</div><label className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-maroon-800"><input type="checkbox" checked={completed.includes(lesson.id)} disabled={!loaded || saving} onChange={(event) => toggleLesson(lesson.id, event.target.checked)} />Completed</label></div><p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">Media playback unavailable: course storage/player is not configured. Lesson completion tracking remains available.</p></li>)}</ol>}
    {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
  </section>;
}

function KnowledgeDetails({ details, classification, l }) {
  const restricted = classification === 'initiation_restricted';
  const fields = [
    ['Historical background', l(details.historicalBackground)],
    ['Philosophical foundations', l(details.philosophicalFoundations)],
    ['Introduction', l(details.introduction)],
    ['Detailed explanation', l(details.detailedExplanation)],
    ['Instructions', l(details.instructions)],
    ['Upasana', l(details.upasana)],
    ['Sampradaya', l(details.sampradaya)],
    ['Guru–shishya tradition', l(details.guruShishya)],
    ['Benefits (not medical advice)', l(details.benefits)],
    ['Limitations', l(details.limitations)],
    ['Precautions', l(details.precautions)],
  ].filter(([, value]) => value);
  const lists = [
    ['Scriptural sources', details.scripturalSources], ['Deity systems', details.deitySystems],
    ['Mantra topics', details.mantras], ['Yantra topics', details.yantras], ['Ritual topics', details.rituals],
  ].filter(([, values]) => values?.length);
  const visibleFields = restricted ? fields.filter(([label]) => ['Historical background', 'Philosophical foundations'].includes(label)) : fields;
  const visibleLists = restricted ? lists.filter(([label]) => label === 'Scriptural sources') : lists;
  const references = [...(details.scripturalSources || []), ...(details.references || [])];
  const media = details.media || {};
  const image = media.imageUrl;
  const hasMedia = Boolean(image || media.videoUrl || media.audioUrl);
  const terms = restricted ? [] : details.sanskritTerms || [];
  if (!visibleFields.length && !visibleLists.length && !terms.length && !references.length && !hasMedia) return null;
  return <section className="mt-8 space-y-4" aria-label="Structured knowledge details">
    {restricted && <aside className="flex gap-3 rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /><p><strong>Initiation-restricted classification.</strong> This entry shows public scholarly context and references only; practice instructions and technique-specific details are intentionally withheld. {l(details.initiationNotice)}</p></aside>}
    {!restricted && classification === 'tradition_dependent' && <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">Practice details are tradition-dependent. Follow the cited lineage and qualified teacher rather than treating this entry as universal instruction.</aside>}
    {visibleFields.length > 0 && <div className="grid gap-4 sm:grid-cols-2">{visibleFields.map(([label, value]) => <section key={label} className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">{label}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-earth-800">{value}</p></section>)}</div>}
    {visibleLists.length > 0 && <div className="grid gap-4 sm:grid-cols-2">{visibleLists.map(([label, values]) => <section key={label} className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">{label}</h2><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-earth-800">{values.map((value, index) => <li key={`${label}-${index}`}>{value}</li>)}</ul></section>)}</div>}
    {terms.length > 0 && <section className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">Sanskrit terminology</h2><dl className="mt-3 grid gap-3 sm:grid-cols-2">{terms.map((term, index) => <div key={`${term.term}-${index}`} className="rounded-lg bg-ivory-100 p-3"><dt className="font-semibold text-maroon-900">{term.term}{term.transliterationIAST && <span className="ml-2 font-normal italic">{term.transliterationIAST}</span>}</dt><dd className="mt-1 text-sm text-earth-700">{l(term.meaning)}</dd></div>)}</dl></section>}
    {references.length > 0 && <section className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">References</h2><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-earth-700">{references.map((reference, index) => <li key={`${reference}-${index}`}>{safeReferenceLink(reference)}</li>)}</ul></section>}
    {image && <figure><img src={image} alt="Illustration for this reviewed knowledge entry" loading="lazy" className="max-h-[28rem] w-full rounded-xl object-contain" /></figure>}
    {hasMedia && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-950">Video/audio playback and media uploads are unavailable until storage and a playback provider are configured.</p>}
  </section>;
}

export default function ArticleDetailPage() {
  const { slug } = useParams();
  const { l, t, language } = useTranslation();
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true); setUnavailable(false); setArticle(null);
    contentService.getArticleBySlug(slug)
      .then((response) => { if (active) setArticle(response.data || null); })
      .catch(() => { if (active) setUnavailable(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  if (loading) return <main className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-earth-600">Loading article…</main>;
  if (unavailable || !article) return <main className="mx-auto max-w-4xl px-4 py-16 text-center"><h1 className="font-sacred text-3xl font-bold text-maroon-900">Article unavailable</h1><p className="mt-3 text-sm text-earth-700">This article may not be published or may not be available for this account.</p><Link to="/articles" className="mt-6 inline-flex items-center gap-2 rounded-lg border border-gold-500/50 px-4 py-2 text-sm font-semibold text-maroon-900"><ArrowLeft className="h-4 w-4" /> {t('articlesPage.backToArticles')}</Link></main>;

  const hierarchy = Object.values(article.contentPath || {}).filter(Boolean);
  const details = article.knowledgeDetails || {};
  const classification = details.practiceClassification || 'scholarly';
  const isInitiationRestricted = classification === 'initiation_restricted';
  const isReligionNews = article.newsLane === 'religious_news';
  const isAstrologyNews = article.newsLane === 'astrology_news';
  const articleListPath = isReligionNews ? '/religion-news' : isAstrologyNews ? '/astrology-news' : '/articles';
  const articleListLabel = isReligionNews
    ? t('articlesPage.backToReligionNews')
    : isAstrologyNews ? t('articlesPage.backToAstrologyNews') : t('articlesPage.backToArticles');
  const categoryLabel = isReligionNews
    ? t('search.religionNews')
    : isAstrologyNews ? t('search.astrologyNews') : article.categoryLabel || article.moduleType;
  const tiers = (article.accessPolicy?.anyOf || ['public']).map(tierName);
  const course = details.course;
  const hasCourse = ['course', 'guided_session', 'lesson'].includes(course?.format);
  const image = details.media?.imageUrl || article.coverImage;
  return <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
    <Link to={articleListPath} className="inline-flex items-center gap-2 text-sm font-semibold text-maroon-800 hover:text-saffron-700"><ArrowLeft className="h-4 w-4" /> {articleListLabel}</Link>
    <article className="sacred-manuscript-card mt-6 overflow-hidden rounded-2xl">
      {image && <img src={image} alt="" className="max-h-[28rem] w-full object-cover" />}
      <div className="p-6 sm:p-10">
        <div className="flex flex-wrap items-center gap-2 text-xs text-earth-600"><span className="rounded-full bg-saffron-500/15 px-3 py-1 font-semibold text-saffron-700">{categoryLabel}</span>{article.publicationDate && <time dateTime={article.publicationDate} className="rounded-full bg-ivory-200 px-3 py-1">{formatPublicationDate(article.publicationDate, language)}</time>}<span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {article.readingTimeMinutes || 6} min read</span><span className="rounded-full bg-ivory-200 px-3 py-1 font-semibold text-earth-700">Access: {tiers.join(' / ')}</span>{article.reviewedBy && <span className="inline-flex items-center gap-1 font-semibold text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> Admin-reviewed</span>}</div>
        {hierarchy.length > 0 && <p className="mt-4 text-xs text-earth-600">{hierarchy.join(' · ')}</p>}
        <h1 className="mt-4 font-sacred text-3xl font-bold leading-tight text-maroon-900 sm:text-4xl">{l(article.title)}</h1>
        {article.subtitle && <p className="mt-3 text-lg font-medium text-earth-600">{l(article.subtitle)}</p>}
        {article.summary && <p className="mt-6 border-l-2 border-gold-500 pl-4 text-base leading-relaxed text-earth-700">{l(article.summary)}</p>}
        <p className="mt-4 inline-flex rounded-full bg-maroon-800/10 px-3 py-1 text-xs font-semibold text-maroon-800">{isInitiationRestricted ? 'Initiation-restricted scholarly context' : classification === 'tradition_dependent' ? 'Tradition-dependent' : 'Scholarly entry'}</p>
        {!isInitiationRestricted && <div className="mt-8 whitespace-pre-wrap text-base leading-8 text-earth-900">{l(article.body)}</div>}
        {isInitiationRestricted && <p className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">This record is classified as initiation-restricted. The general article body is withheld here; only public scholarly context and references are shown. Consult an appropriate qualified Guru for lineage-specific practice.</p>}
        <KnowledgeDetails details={details} classification={classification} l={l} />
        {hasCourse && <CourseProgress article={article} course={course} isAuthenticated={isAuthenticated} />}
        {article.tags?.length > 0 && <div className="mt-8 flex flex-wrap gap-2 border-t border-gold-500/25 pt-5">{article.tags.map((tag) => <span key={tag} className="rounded-full bg-ivory-200 px-3 py-1 text-xs text-earth-700">{tag}</span>)}</div>}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-gold-500/25 pt-5 text-xs text-earth-600"><span>By {article.author?.fullName || article.authorName || 'Author'}</span>{article.reviewedBy && <span>Reviewed for publication</span>}</div>
      </div>
    </article>
  </main>;
}
