import { isMongoConnected } from '../config/db.js';
import { Article, Bhajan, Mantra, PanditProfile, PujaProcedure, Scripture, Shloka } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { filterAccessibleContent, filterAccessibleShlokas } from '../services/access.service.js';
import { isReviewedAndPublished, isReviewedBhajan, isReviewedScripture, isReviewedShloka } from '../services/publication.service.js';

const readText = (value) => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(readText).filter(Boolean).join(' ');
  if (value && typeof value === 'object') return Object.values(value).map(readText).filter(Boolean).join(' ');
  return '';
};
const normalize = (value) => String(value || '').normalize('NFC').toLocaleLowerCase();
const valuesFor = (item, fields) => fields.map((field) => readText(item?.[field]));
const searchable = (item, fields, terms) => {
  const values = valuesFor(item, fields).map(normalize);
  return terms.every((term) => values.some((value) => value.includes(term)));
};
const excerpt = (value, limit = 220) => {
  const text = readText(value).replace(/\s+/g, ' ').trim();
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
};
const fromAuthoritativeSource = async (query, fallback) => {
  if (isMongoConnected()) return query();
  return fallback;
};
const titleKey = (title) => normalize(readText(title)).replace(/\s+/g, ' ').trim();
const suggestionsFrom = (results) => {
  const seen = new Set();
  return results
    .map((result) => ({ title: result.title, type: result.type, slug: result.slug }))
    .filter((suggestion) => {
      const key = titleKey(suggestion.title);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
};

export const searchAllContent = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const requestedType = String(req.query.type || req.query.category || 'all').toLowerCase();
  const allowedTypes = new Set([
    'all', 'scripture', 'scriptures', 'verse', 'shloka', 'mantra', 'mantras', 'bhajan', 'bhajans', 'puja', 'pujas',
    'article', 'articles', 'practitioner', 'practitioners', 'vedic_knowledge', 'astrology_knowledge', 'tantra_agama',
    'yoga_meditation', 'blog', 'jivan_darshan', 'religious_news', 'astrology_news',
  ]);
  if (q.length < 2 || q.length > 120) throw new ApiError(400, 'Search query must contain 2 to 120 characters.');
  if (!allowedTypes.has(requestedType)) throw new ApiError(400, 'Unsupported search type.');
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  const include = (singular, plural) => requestedType === 'all' || requestedType === singular || requestedType === plural;
  const articleCategory = ['vedic_knowledge', 'astrology_knowledge', 'tantra_agama', 'yoga_meditation', 'blog', 'jivan_darshan'].includes(requestedType) ? requestedType : null;
  const articleLane = ['religious_news', 'astrology_news'].includes(requestedType) ? requestedType : null;
  const results = [];

  if (include('scripture', 'scriptures')) {
    let items = await fromAuthoritativeSource(
      () => Scripture.find({}).limit(2000),
      memoryStore.scriptures,
    );
    items = await filterAccessibleContent(items.filter(isReviewedScripture), req.user, { contentType: 'scripture' });
    for (const item of items) {
      if (!searchable(item, ['title', 'description', 'tradition', 'classification', 'sageCompiler', 'sourceReferences'], terms)) continue;
      results.push({ id: String(item._id || item.slug), type: 'scripture', slug: item.slug, title: item.title, subtitle: `${item.tradition} · ${item.classification}`, excerpt: excerpt(item.description) });
    }
  }

  if (include('verse', 'shloka')) {
    let verses = await fromAuthoritativeSource(() => Shloka.find({}).limit(4000), memoryStore.shlokas);
    verses = verses.filter(isReviewedShloka);
    if (req.query.scriptureSlug) verses = verses.filter((item) => item.scriptureSlug === String(req.query.scriptureSlug));
    if (req.query.chapterNumber !== undefined) {
      const chapter = Number(req.query.chapterNumber);
      if (!Number.isInteger(chapter) || chapter < 1) throw new ApiError(400, 'chapterNumber must be a positive integer.');
      verses = verses.filter((item) => Number(item.chapterNumber) === chapter);
    }
    verses = await filterAccessibleShlokas(verses, req.user);
    const scriptureList = await fromAuthoritativeSource(
      () => Scripture.find({}).limit(2000),
      memoryStore.scriptures,
    );
    const scriptureBySlug = new Map(scriptureList.filter(isReviewedScripture).map((item) => [item.slug, item]));
    for (const item of verses) {
      if (!searchable(item, ['sanskritDevanagari', 'transliterationIAST', 'padachheda', 'wordByWordMeaning', 'translation', 'bhavartha', 'commentary', 'traditionalCommentaries', 'sourceReferences', 'tags'], terms)) continue;
      const scripture = scriptureBySlug.get(item.scriptureSlug);
      if (!scripture) continue;
      results.push({ id: String(item._id || `${item.scriptureSlug}:${item.chapterNumber}:${item.verseNumber}`), type: 'verse', slug: `${item.scriptureSlug}:${item.chapterNumber}:${item.verseNumber}`, title: scripture.title, subtitle: `Chapter ${item.chapterNumber} · Verse ${item.verseNumber}`, excerpt: excerpt(item.translation || item.sanskritDevanagari), scriptureSlug: item.scriptureSlug, chapterNumber: Number(item.chapterNumber), verseNumber: Number(item.verseNumber) });
    }
  }

  if (include('mantra', 'mantras')) {
    let items = await fromAuthoritativeSource(() => Mantra.find({}).limit(2000), memoryStore.mantras);
    items = await filterAccessibleContent(items.filter(isReviewedAndPublished), req.user, { contentType: 'mantra' });
    for (const item of items) {
      if (!searchable(item, ['title', 'category', 'deity', 'tradition', 'sanskritText', 'transliteration', 'transliterationIAST', 'meaning', 'viniyoga', 'nyasa', 'japaInstructions', 'relatedPractices', 'traditionalReferences', 'rishi', 'chandas'], terms)) continue;
      results.push({ id: String(item._id || item.slug), type: 'mantra', slug: item.slug, title: item.title, subtitle: item.deity || item.tradition || item.category || '', excerpt: excerpt(item.meaning || item.sanskritText) });
    }
  }

  if (include('bhajan', 'bhajans')) {
    let items = await fromAuthoritativeSource(
      () => Bhajan.find({ status: 'published' }).limit(2000),
      memoryStore.bhajans,
    );
    items = await filterAccessibleContent(items.filter(isReviewedBhajan), req.user, { contentType: 'bhajan' });
    for (const item of items) {
      if (!searchable(item, ['title', 'subtitle', 'description', 'deity', 'bhajanType', 'bhajanCategory', 'occasion', 'singer', 'composer', 'lyrics', 'transliterationIAST', 'meaning', 'tags', 'sourceReferences'], terms)) continue;
      results.push({
        id: String(item._id || item.slug),
        type: 'bhajan',
        slug: item.slug,
        title: item.title,
        subtitle: item.bhajanCategory || item.bhajanType || item.deity || '',
        excerpt: excerpt(item.description || item.meaning || item.lyrics),
      });
    }
  }

  if (include('puja', 'pujas')) {
    let items = await fromAuthoritativeSource(() => PujaProcedure.find({}).limit(2000), memoryStore.pujas);
    items = await filterAccessibleContent(items.filter(isReviewedAndPublished), req.user, { contentType: 'puja' });
    for (const item of items) {
      if (!searchable(item, ['title', 'category', 'deity', 'occasion', 'difficultyLevel', 'overview', 'preparation', 'sankalpa', 'mantras', 'steps', 'relevantShlokas', 'scripturalReferences', 'vidhiNotes'], terms)) continue;
      results.push({ id: String(item._id || item.slug), type: 'puja', slug: item.slug, title: item.title, subtitle: item.deity || item.category || '', excerpt: excerpt(item.overview) });
    }
  }

  if (include('article', 'articles') || articleCategory || articleLane) {
    let items = await fromAuthoritativeSource(
      () => Article.find({ status: 'published', moduleType: { $ne: 'website_page' }, author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }).limit(2000),
      memoryStore.articles.filter((item) => item.moduleType !== 'website_page' && item.status === 'published' && Boolean(item.author) && Boolean(item.reviewedBy)),
    );
    if (articleLane) items = items.filter((item) => item.newsLane === articleLane);
    else if (articleCategory === 'blog') items = items.filter((item) => item.moduleType === 'blog' && !item.newsLane);
    else if (articleCategory) items = items.filter((item) => item.moduleType === articleCategory);
    items = await filterAccessibleContent(items, req.user, { contentType: 'article' });
    for (const item of items) {
      const initiationRestricted = item.knowledgeDetails?.practiceClassification === 'initiation_restricted';
      const publicArticleSearchFields = initiationRestricted
        ? {
          title: item.title,
          categoryLabel: item.categoryLabel,
          contentPath: item.contentPath,
          jyotishaType: item.jyotishaType,
          historicalBackground: item.knowledgeDetails?.historicalBackground,
          philosophicalFoundations: item.knowledgeDetails?.philosophicalFoundations,
          scripturalSources: item.knowledgeDetails?.scripturalSources,
          references: item.knowledgeDetails?.references,
        }
        : item;
      const profileSearchFields = !initiationRestricted && item.moduleType === 'jivan_darshan' ? ['jivanDarshanProfile'] : [];
      if (!searchable(publicArticleSearchFields, initiationRestricted
        ? ['title', 'categoryLabel', 'contentPath', 'jyotishaType', 'historicalBackground', 'philosophicalFoundations', 'scripturalSources', 'references']
        : ['title', 'subtitle', 'description', 'summary', 'body', 'moduleType', 'jyotishaType', 'jyotishaDetails', 'newsLane', 'categoryLabel', 'contentPath', 'knowledgeDetails', 'tags', 'authorName', 'seo', ...profileSearchFields], terms)) continue;
      const articleExcerpt = initiationRestricted
        ? excerpt(item.knowledgeDetails?.historicalBackground || item.knowledgeDetails?.philosophicalFoundations || item.knowledgeDetails?.scripturalSources)
        : excerpt(item.moduleType === 'jivan_darshan' ? (item.jivanDarshanProfile?.biography || item.summary || item.body) : (item.summary || item.body));
      const category = item.newsLane || item.moduleType;
      const categoryLabel = item.newsLane === 'religious_news' ? 'Dharmik News' : item.newsLane === 'astrology_news' ? 'Astrology News' : item.moduleType === 'jivan_darshan' ? 'Jivan Darshan' : item.moduleType;
      const profileName = item.moduleType === 'jivan_darshan' ? item.jivanDarshanProfile?.displayName : null;
      results.push({
        id: String(item._id || item.slug),
        type: 'article',
        slug: item.slug,
        title: item.title,
        ...(initiationRestricted ? {} : { description: item.description }),
        subtitle: profileName || (item.newsLane || item.moduleType === 'jivan_darshan' ? categoryLabel : item.categoryLabel || category || ''),
        excerpt: articleExcerpt,
        category,
      });
    }
  }

  if (include('practitioner', 'practitioners')) {
    const profiles = await fromAuthoritativeSource(
      () => PanditProfile.find({ verificationStatus: 'verified' }).limit(2000),
      memoryStore.pandits.filter((item) => item.verificationStatus === 'verified'),
    );
    for (const item of profiles) {
      if (!searchable(item, ['displayName', 'title', 'bio', 'sampradaya', 'languagesSpoken', 'specializations', 'location', 'yearsOfExperience', 'qualifications'], terms)) continue;
      results.push({ id: String(item._id), type: 'practitioner', slug: String(item._id), title: item.displayName, subtitle: `${item.practitionerType} · ${item.location?.city || ''}`, excerpt: excerpt(item.bio) });
    }
  }

  const visibleResults = results.slice(0, 60);
  return res.json(new ApiResponse(200, { query: q, results: visibleResults, suggestions: suggestionsFrom(visibleResults), total: results.length }));
});
