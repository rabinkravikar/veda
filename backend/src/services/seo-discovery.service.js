import { Article } from '../models/index.js';
import { isMongoConnected } from '../config/db.js';
import { memoryStore } from '../utils/seedData.js';

export const MAX_SITEMAP_URLS = 49_000;

export const PUBLIC_SITEMAP_PATHS = Object.freeze([
  '/',
  '/about',
  '/vedic-knowledge',
  '/jyotisha-knowledge',
  '/scriptures',
  '/mantras',
  '/bhajans',
  '/shlokas',
  '/puja-paddhati',
  '/astrology',
  '/numerology',
  '/calendar',
  '/pandits',
  '/consultations',
  '/dharmik-news',
  '/jivan-darshan',
  '/astrology-news',
  '/articles',
  '/tantra-agama',
  '/yoga-meditation',
  '/contact',
  '/membership',
]);

export const resolvePublicSiteOrigin = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    if (parsed.pathname !== '' && parsed.pathname !== '/') return null;
    return parsed.origin;
  } catch {
    return null;
  }
};

const isSafeInternalPath = (value) => typeof value === 'string'
  && /^\/(?:[A-Za-z0-9._~-]+\/?)*$/.test(value)
  && !value.split('/').some((segment) => segment === '.' || segment === '..');

const isPublicPolicy = (policy) => {
  if (!policy) return true;
  const tags = Array.isArray(policy.anyOf)
    ? policy.anyOf
    : Array.isArray(policy.requirements) ? policy.requirements : ['public'];
  return tags.some((tag) => ['public', 'free'].includes(String(tag).toLowerCase()));
};

const hasPublishedAtPassed = (article, now) => {
  if (article.publishedAt === undefined || article.publishedAt === null || article.publishedAt === '') return true;
  const timestamp = new Date(article.publishedAt).getTime();
  return Number.isFinite(timestamp) && timestamp <= now.getTime();
};

export const isIndexablePublicArticle = (article, now = new Date()) => Boolean(
  article
  && article.status === 'published'
  && typeof article.slug === 'string'
  && /^[a-z0-9][a-z0-9-]{0,179}$/.test(article.slug)
  && article.author
  && article.reviewedBy
  && article.seo?.indexable !== false
  && article.knowledgeDetails?.practiceClassification !== 'initiation_restricted'
  && isPublicPolicy(article.accessPolicy)
  && hasPublishedAtPassed(article, now)
);

const xmlEscape = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

const validLastmod = (value, now) => {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.getTime() > now.getTime()) return '';
  return date.toISOString().slice(0, 10);
};

const sitemapUrl = (origin, path) => {
  if (!isSafeInternalPath(path)) return null;
  try {
    const url = new URL(path, `${origin}/`);
    return url.origin === origin ? url : null;
  } catch {
    return null;
  }
};

const canonicalPathForArticle = (article) => {
  const configured = article.seo?.canonicalPath;
  if (configured && isSafeInternalPath(configured)) return configured;
  if (article.moduleType === 'website_page') return `/pages/${encodeURIComponent(article.slug)}`;
  return `/articles/${encodeURIComponent(article.slug)}`;
};

const loadPublicArticleCandidates = async (now) => {
  if (!isMongoConnected()) {
    return memoryStore.articles
      .filter((article) => isIndexablePublicArticle(article, now))
      .sort((a, b) => String(b.updatedAt || b.publishedAt || '').localeCompare(String(a.updatedAt || a.publishedAt || '')))
      .slice(0, MAX_SITEMAP_URLS);
  }

  const articles = await Article.find({
    status: 'published',
    author: { $exists: true, $ne: null },
    reviewedBy: { $exists: true, $ne: null },
    'seo.indexable': { $ne: false },
    'knowledgeDetails.practiceClassification': { $ne: 'initiation_restricted' },
    $and: [
      { $or: [
        { 'accessPolicy.anyOf': { $in: ['public', 'free'] } },
        { 'accessPolicy.requirements': { $in: ['public', 'free'] } },
        { accessPolicy: { $exists: false } },
      ] },
      { $or: [
        { publishedAt: { $exists: false } },
        { publishedAt: null },
        { publishedAt: { $lte: now } },
      ] },
    ],
  })
    .select('slug status author reviewedBy publishedAt updatedAt accessPolicy seo knowledgeDetails.practiceClassification')
    .sort({ updatedAt: -1, _id: 1 })
    .limit(MAX_SITEMAP_URLS)
    .lean();

  return articles.filter((article) => isIndexablePublicArticle(article, now));
};

export const buildRobotsTxt = (siteUrl) => {
  const origin = resolvePublicSiteOrigin(siteUrl);
  if (!origin) return 'User-agent: *\nDisallow: /\n';
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /search',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
};

export const buildPublicSitemapXml = async (siteUrl, now = new Date()) => {
  const origin = resolvePublicSiteOrigin(siteUrl);
  if (!origin) return null;

  const records = await loadPublicArticleCandidates(now);
  const entries = new Map();
  for (const path of PUBLIC_SITEMAP_PATHS) {
    const url = sitemapUrl(origin, path);
    if (url) entries.set(url.href, '');
  }
  for (const article of records) {
    const url = sitemapUrl(origin, canonicalPathForArticle(article));
    if (!url || entries.has(url.href)) continue;
    entries.set(url.href, validLastmod(article.updatedAt || article.publishedAt, now));
    if (entries.size >= PUBLIC_SITEMAP_PATHS.length + MAX_SITEMAP_URLS) break;
  }

  const urls = [...entries].map(([loc, lastmod]) => `  <url><loc>${xmlEscape(loc)}</loc>${lastmod ? `<lastmod>${xmlEscape(lastmod)}</lastmod>` : ''}</url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
};
