import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, CheckCircle2, Clock, PlayCircle, ShieldAlert } from 'lucide-react';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';
import { formatPublicationDate } from '../utils/publicationDate.js';
import ProtectedMedia from '../components/common/ProtectedMedia.jsx';
import SafeMarkdownBody from '../components/common/SafeMarkdownBody.jsx';
import { applySeoMetadata, buildSeoMetadata, getStaticPageSeo } from '../utils/seo.js';
import { safeMediaReference } from '../utils/safeMediaReference.js';

const tierName = (tier, t) => ({ public: t('articlesPage.detail.free'), free: t('articlesPage.detail.free'), premium: t('articlesPage.detail.paid'), sangha: t('articlesPage.detail.sangha'), restricted: t('articlesPage.detail.restricted'), individual_purchase: t('articlesPage.detail.individualPurchase') }[tier] || tier);
const localProgressKey = (slug) => `veda-dharma-course-progress:${slug}`;
const readLocalProgress = (slug) => {
  try { return JSON.parse(window.localStorage.getItem(localProgressKey(slug)) || '[]').filter((value) => typeof value === 'string'); }
  catch { return []; }
};
const safeReferenceLink = (reference) => /^https:\/\//i.test(reference) ? <a key={reference} href={reference} target="_blank" rel="noreferrer" className="break-all text-maroon-800 underline">{reference}</a> : <span key={reference}>{reference}</span>;

function CourseProgress({ article, course, isAuthenticated, t, l }) {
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
      .catch((requestError) => { if (active) setError(requestError.message || t('articlesPage.detail.progressLoadError')); })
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
      setError(requestError.message || t('articlesPage.detail.progressSaveError'));
    } finally { setSaving(false); }
  };
  const lessons = course.lessons || [];
  const courseFormatKey = { course: 'course', guided_session: 'guidedSession', lesson: 'lesson' }[course.format] || 'learningPath';
  const completedCount = lessons.filter((lesson) => completed.includes(lesson.id)).length;
  return <section className="mt-8 rounded-2xl border border-gold-500/35 bg-ivory-100 p-5" aria-labelledby="course-lessons-heading">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-saffron-700">{t(`articlesPage.detail.${courseFormatKey}`)}</p><h2 id="course-lessons-heading" className="mt-1 font-sacred text-2xl font-bold text-maroon-900">{l(course.title) || t('articlesPage.detail.lessonsTitle')}</h2><p className="mt-1 text-sm text-earth-700">{loaded ? t('articlesPage.detail.lessonsCompleted').replace('{completed}', String(completedCount)).replace('{total}', String(lessons.length)) : t('articlesPage.detail.loadingProgress')} · {isAuthenticated ? t('articlesPage.detail.savedToAccount') : t('articlesPage.detail.savedInBrowser')}</p></div><PlayCircle className="h-6 w-6 text-saffron-600" /></div>
    {lessons.length === 0 ? <p className="mt-4 rounded-xl bg-white p-4 text-sm text-earth-700">{t('articlesPage.detail.noLessons')}</p> : <ol className="mt-4 space-y-3">{lessons.map((lesson, index) => <li key={lesson.id} className="rounded-xl border border-gold-500/25 bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-maroon-900">{index + 1}. {l(lesson.title)}</h3>{lesson.summary && <p className="mt-1 text-sm leading-relaxed text-earth-700">{l(lesson.summary)}</p>}{lesson.durationMinutes > 0 && <p className="mt-2 text-xs text-earth-600">{lesson.durationMinutes} {t('articlesPage.detail.durationUnit')}</p>}{lesson.references?.length > 0 && <p className="mt-2 flex flex-wrap gap-x-2 text-xs text-earth-600"><strong>{t('articlesPage.detail.references')}:</strong>{lesson.references.map(safeReferenceLink)}</p>}</div><label className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-maroon-800"><input type="checkbox" checked={completed.includes(lesson.id)} disabled={!loaded || saving} onChange={(event) => toggleLesson(lesson.id, event.target.checked)} />{t('articlesPage.detail.completed')}</label></div><p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">{t('articlesPage.detail.completionMediaNotice')}</p></li>)}</ol>}
    {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
  </section>;
}

const safeKnowledgeMedia = (media = {}) => Object.fromEntries(
  ['imageUrl', 'videoUrl', 'audioUrl', 'pdfUrl'].map((key) => [key, safeMediaReference(media?.[key])])
);

function KnowledgeMedia({ media, t }) {
  const safeMedia = safeKnowledgeMedia(media);
  if (!Object.values(safeMedia).some(Boolean)) return null;
  return <section className="mt-8 space-y-4" aria-label={t('articlesPage.detail.embeddedMedia')}>
    <h2 className="font-sacred text-xl font-bold text-maroon-900">{t('articlesPage.detail.embeddedMedia')}</h2>
    {safeMedia.imageUrl && <figure><ProtectedMedia as="img" src={safeMedia.imageUrl} alt={t('articlesPage.detail.imageAlt')} loading="lazy" className="max-h-[28rem] w-full rounded-xl object-contain" /></figure>}
    {safeMedia.audioUrl && <ProtectedMedia as="audio" src={safeMedia.audioUrl} className="w-full" controls preload="none">Audio playback is not supported by this browser.</ProtectedMedia>}
    {safeMedia.videoUrl && <ProtectedMedia as="video" src={safeMedia.videoUrl} className="w-full rounded-xl" controls preload="none">Video playback is not supported by this browser.</ProtectedMedia>}
    {safeMedia.pdfUrl && <ProtectedMedia as="a" src={safeMedia.pdfUrl} loadingLabel={t('articlesPage.detail.loadingMedia')} unavailableLabel={t('articlesPage.detail.pdfUnavailable')} target="_blank" rel="noreferrer" className="inline-flex rounded-lg border border-gold-500/50 px-4 py-2 text-sm font-semibold text-maroon-800 underline">{t('articlesPage.detail.supportingPdf')}</ProtectedMedia>}
  </section>;
}

function KnowledgeDetails({ details, classification, l, t }) {
  const restricted = classification === 'initiation_restricted';
  const fields = [
    ['historicalBackground', l(details.historicalBackground)],
    ['philosophicalFoundations', l(details.philosophicalFoundations)],
    ['introduction', l(details.introduction)],
    ['detailedExplanation', l(details.detailedExplanation)],
    ['instructions', l(details.instructions)],
    ['upasana', l(details.upasana)],
    ['sampradaya', l(details.sampradaya)],
    ['guruShishya', l(details.guruShishya)],
    ['benefits', l(details.benefits)],
    ['limitations', l(details.limitations)],
    ['precautions', l(details.precautions)],
  ].filter(([, value]) => value);
  const lists = [
    ['scripturalSources', details.scripturalSources], ['deitySystems', details.deitySystems],
    ['mantraTopics', details.mantras], ['yantraTopics', details.yantras], ['ritualTopics', details.rituals],
  ].filter(([, values]) => values?.length);
  const visibleFields = restricted ? fields.filter(([key]) => ['historicalBackground', 'philosophicalFoundations'].includes(key)) : fields;
  const visibleLists = restricted ? lists.filter(([key]) => key === 'scripturalSources') : lists;
  const references = [...(details.scripturalSources || []), ...(details.references || [])];
  const media = safeKnowledgeMedia(details.media);
  const hasMedia = Object.values(media).some(Boolean);
  const terms = restricted ? [] : details.sanskritTerms || [];
  if (!visibleFields.length && !visibleLists.length && !terms.length && !references.length && !hasMedia) return null;
  return <section className="mt-8 space-y-4" aria-label={t('articlesPage.detail.structuredDetails')}>
    {restricted && <aside className="flex gap-3 rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /><p><strong>{t('articlesPage.detail.restrictedNoticeTitle')}</strong> {t('articlesPage.detail.restrictedNoticeBody')} {l(details.initiationNotice)}</p></aside>}
    {!restricted && classification === 'tradition_dependent' && <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">{t('articlesPage.detail.traditionNotice')}</aside>}
    {visibleFields.length > 0 && <div className="grid gap-4 sm:grid-cols-2">{visibleFields.map(([key, value]) => <section key={key} className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">{t(`articlesPage.detail.${key}`)}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-earth-800">{value}</p></section>)}</div>}
    {visibleLists.length > 0 && <div className="grid gap-4 sm:grid-cols-2">{visibleLists.map(([key, values]) => <section key={key} className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">{t(`articlesPage.detail.${key}`)}</h2><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-earth-800">{values.map((value, index) => <li key={`${key}-${index}`}>{value}</li>)}</ul></section>)}</div>}
    {terms.length > 0 && <section className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">{t('articlesPage.detail.terminology')}</h2><dl className="mt-3 grid gap-3 sm:grid-cols-2">{terms.map((term, index) => <div key={`${term.term}-${index}`} className="rounded-lg bg-ivory-100 p-3"><dt className="font-semibold text-maroon-900">{term.term}{term.transliterationIAST && <span className="ml-2 font-normal italic">{term.transliterationIAST}</span>}</dt><dd className="mt-1 text-sm text-earth-700">{l(term.meaning)}</dd></div>)}</dl></section>}
    {references.length > 0 && <section className="rounded-xl border border-gold-500/25 bg-white/70 p-4"><h2 className="font-semibold text-maroon-900">{t('articlesPage.detail.references')}</h2><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-earth-700">{references.map((reference, index) => <li key={`${reference}-${index}`}>{safeReferenceLink(reference)}</li>)}</ul></section>}
    <KnowledgeMedia media={media} t={t} />
  </section>;
}

function JivanDarshanProfile({ profile, sourceReferences = [], l, t }) {
  const fields = [
    ['saintName', l(profile?.displayName)],
    ['alternateNames', l(profile?.alternateNames)],
    ['tradition', l(profile?.tradition)],
    ['lineage', l(profile?.lineage)],
  ].filter(([, value]) => value);
  const biography = l(profile?.biography);
  const lifeEvents = [['birth', profile?.birth], ['death', profile?.death]]
    .filter(([, event]) => event?.date || l(event?.place) || event?.sourceReferences?.length);
  const sources = [...new Set((sourceReferences || []).filter((value) => typeof value === 'string' && value.trim()))];
  if (!fields.length && !biography && !lifeEvents.length && !sources.length) return null;
  return <section className="mt-8 space-y-4 rounded-2xl border border-gold-500/35 bg-ivory-100 p-5" aria-label={t('articlesPage.detail.saintProfile')}>
    <h2 className="font-sacred text-2xl font-bold text-maroon-900">{t('articlesPage.detail.saintProfile')}</h2>
    {fields.length > 0 && <dl className="grid gap-3 sm:grid-cols-2">{fields.map(([key, value]) => <div key={key} className="rounded-xl bg-white p-3"><dt className="text-xs font-semibold text-earth-600">{t(`articlesPage.detail.${key}`)}</dt><dd className="mt-1 text-sm text-earth-900">{value}</dd></div>)}</dl>}
    {biography && <div className="rounded-xl bg-white p-4"><h3 className="font-semibold text-maroon-900">{t('articlesPage.detail.biography')}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-earth-800">{biography}</p></div>}
    {lifeEvents.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{lifeEvents.map(([key, event]) => <section key={key} className="rounded-xl bg-white p-4"><h3 className="font-semibold text-maroon-900">{t(`articlesPage.detail.${key}`)}</h3>{event.date && <p className="mt-2 text-sm text-earth-800"><strong>{t('articlesPage.detail.dateOrPeriod')}:</strong> {event.date}</p>}{l(event.place) && <p className="mt-1 text-sm text-earth-800"><strong>{t('articlesPage.detail.place')}:</strong> {l(event.place)}</p>}{event.sourceReferences?.length > 0 && <p className="mt-2 flex flex-wrap gap-x-2 text-xs text-earth-700"><strong>{t('articlesPage.detail.claimSources')}:</strong>{event.sourceReferences.map(safeReferenceLink)}</p>}</section>)}</div>}
    {sources.length > 0 && <section className="rounded-xl bg-white p-4"><h3 className="font-semibold text-maroon-900">{t('articlesPage.detail.profileSources')}</h3><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-earth-700">{sources.map((reference, index) => <li key={`${reference}-${index}`}>{safeReferenceLink(reference)}</li>)}</ul></section>}
  </section>;
}

export default function ArticleDetailPage({ websitePage = false }) {
  const { slug } = useParams();
  const { l, t, language } = useTranslation();
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true); setUnavailable(false); setArticle(null);
    (websitePage ? contentService.getWebsitePageBySlug(slug) : contentService.getArticleBySlug(slug))
      .then((response) => { if (active) setArticle(response.data || null); })
      .catch(() => { if (active) setUnavailable(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug, websitePage]);

  useEffect(() => {
    if (loading || unavailable || !article) {
      return applySeoMetadata(getStaticPageSeo(`${websitePage ? '/pages' : '/articles'}/${slug || ''}`, language));
    }
    const accessTags = Array.isArray(article.accessPolicy?.anyOf) ? article.accessPolicy.anyOf : [];
    const isPublic = accessTags.some((tag) => ['public', 'free'].includes(String(tag).toLowerCase()));
    const isRestricted = article.knowledgeDetails?.practiceClassification === 'initiation_restricted';
    return applySeoMetadata(buildSeoMetadata({
      title: article.seo?.title?.trim() || l(article.title),
      description: article.seo?.description?.trim() || l(article.description) || l(article.summary),
      keywords: article.seo?.keywords || [],
      pathname: `${websitePage ? '/pages' : '/articles'}/${encodeURIComponent(article.slug || slug || '')}`,
      canonicalPath: article.seo?.canonicalPath || undefined,
      indexable: article.seo?.indexable !== false && isPublic && !isRestricted,
      language,
      article,
      ogType: websitePage ? 'website' : 'article',
    }));
  }, [article, language, l, loading, slug, unavailable, websitePage]);

  if (loading) return <main className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-earth-600">{t('articlesPage.detail.loading')}</main>;
  if (unavailable || !article) return <main className="mx-auto max-w-4xl px-4 py-16 text-center"><h1 className="font-sacred text-3xl font-bold text-maroon-900">{t('articlesPage.detail.unavailableTitle')}</h1><p className="mt-3 text-sm text-earth-700">{t('articlesPage.detail.unavailableText')}</p><Link to="/articles" className="mt-6 inline-flex items-center gap-2 rounded-lg border border-gold-500/50 px-4 py-2 text-sm font-semibold text-maroon-900"><ArrowLeft className="h-4 w-4" /> {t('articlesPage.backToArticles')}</Link></main>;

  const hierarchy = Object.values(article.contentPath || {}).filter(Boolean);
  const details = article.knowledgeDetails || {};
  const classification = details.practiceClassification || 'scholarly';
  const isInitiationRestricted = classification === 'initiation_restricted';
  const isReligionNews = article.newsLane === 'religious_news';
  const isAstrologyNews = article.newsLane === 'astrology_news';
  const isJivanDarshan = article.moduleType === 'jivan_darshan';
  const articleListPath = isReligionNews ? '/dharmik-news' : isAstrologyNews ? '/astrology-news' : isJivanDarshan ? '/jivan-darshan' : '/articles';
  const articleListLabel = isReligionNews
    ? t('articlesPage.backToReligionNews')
    : isAstrologyNews ? t('articlesPage.backToAstrologyNews') : isJivanDarshan ? t('articlesPage.backToJivanDarshan') : t('articlesPage.backToArticles');
  const categoryLabel = isReligionNews
    ? t('search.religionNews')
    : isAstrologyNews ? t('search.astrologyNews') : isJivanDarshan ? t('search.jivanDarshan') : article.categoryLabel || article.moduleType;
  const tiers = (article.accessPolicy?.anyOf || ['public']).map((tier) => tierName(tier, t));
  const course = details.course;
  const hasCourse = ['course', 'guided_session', 'lesson'].includes(course?.format);
  const imageSource = websitePage ? (isInitiationRestricted ? '' : article.coverImage) : details.media?.imageUrl || article.coverImage;
  const image = safeMediaReference(imageSource);
  return <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
    {!websitePage && <Link to={articleListPath} className="inline-flex items-center gap-2 text-sm font-semibold text-maroon-800 hover:text-saffron-700"><ArrowLeft className="h-4 w-4" /> {articleListLabel}</Link>}
    <article className="sacred-manuscript-card mt-6 overflow-hidden rounded-2xl">
      {image && <ProtectedMedia as="img" src={image} alt="" className="max-h-[28rem] w-full object-cover" />}
      <div className="p-6 sm:p-10">
        {!websitePage && <div className="flex flex-wrap items-center gap-2 text-xs text-earth-600"><span className="rounded-full bg-saffron-500/15 px-3 py-1 font-semibold text-saffron-700">{categoryLabel}</span>{article.publicationDate && <time dateTime={article.publicationDate} className="rounded-full bg-ivory-200 px-3 py-1">{formatPublicationDate(article.publicationDate, language)}</time>}<span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {article.readingTimeMinutes || 6} {t('articlesPage.detail.readingTimeUnit')}</span><span className="rounded-full bg-ivory-200 px-3 py-1 font-semibold text-earth-700">{t('articlesPage.detail.access')} {tiers.join(' / ')}</span>{article.reviewedBy && <span className="inline-flex items-center gap-1 font-semibold text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> {t('articlesPage.detail.adminReviewed')}</span>}</div>}
        {hierarchy.length > 0 && <p className="mt-4 text-xs text-earth-600">{hierarchy.join(' · ')}</p>}
        <h1 className="mt-4 font-sacred text-3xl font-bold leading-tight text-maroon-900 sm:text-4xl">{l(article.title)}</h1>
        {article.subtitle && <p className="mt-3 text-lg font-medium text-earth-600">{l(article.subtitle)}</p>}
        {article.description && <p className="mt-4 text-base leading-relaxed text-earth-800">{l(article.description)}</p>}
        {article.summary && <p className="mt-6 border-l-2 border-gold-500 pl-4 text-base leading-relaxed text-earth-700">{l(article.summary)}</p>}
        {!websitePage && <p className="mt-4 inline-flex rounded-full bg-maroon-800/10 px-3 py-1 text-xs font-semibold text-maroon-800">{isInitiationRestricted ? t('articlesPage.detail.initiationRestricted') : classification === 'tradition_dependent' ? t('articlesPage.detail.traditionDependent') : t('articlesPage.detail.scholarlyEntry')}</p>}
        {!isInitiationRestricted && (article.bodyFormat === 'markdown'
          ? <SafeMarkdownBody value={l(article.body)} className="mt-8 space-y-4 text-base text-earth-900" />
          : <div className="mt-8 whitespace-pre-wrap text-base leading-8 text-earth-900">{l(article.body)}</div>)}
        {isInitiationRestricted && <p className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">{t('articlesPage.detail.restrictedBody')} {t('articlesPage.detail.qualifiedGuru')}</p>}
        {!websitePage && !isInitiationRestricted && isJivanDarshan && <JivanDarshanProfile profile={article.jivanDarshanProfile} sourceReferences={article.sourceReferences} l={l} t={t} />}
        {websitePage && !isInitiationRestricted && <KnowledgeMedia media={details.media} t={t} />}
        {!websitePage && <KnowledgeDetails details={details} classification={classification} l={l} t={t} />}
        {!websitePage && hasCourse && <CourseProgress article={article} course={course} isAuthenticated={isAuthenticated} t={t} l={l} />}
        {!websitePage && article.tags?.length > 0 && <div className="mt-8 flex flex-wrap gap-2 border-t border-gold-500/25 pt-5">{article.tags.map((tag) => <span key={tag} className="rounded-full bg-ivory-200 px-3 py-1 text-xs text-earth-700">{tag}</span>)}</div>}
        {!websitePage && <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-gold-500/25 pt-5 text-xs text-earth-600"><span>{t('articlesPage.detail.authorBy')} {article.author?.fullName || article.authorName || t('articlesPage.detail.authorFallback')}</span>{article.reviewedBy && <span>{t('articlesPage.detail.reviewedForPublication')}</span>}</div>}
      </div>
    </article>
  </main>;
}
