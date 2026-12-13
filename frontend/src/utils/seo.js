const FALLBACK_TITLE = 'VEDA DHARMA | Global Vedic Knowledge & Sacred Services Platform';
const FALLBACK_DESCRIPTION = 'Explore reviewed Vedic knowledge, sacred texts, Jyotisha tools, Nepali Panchanga, and spiritual learning resources.';
const ALLOWED_LANGUAGES = new Set(['en', 'ne', 'hi', 'sa']);

export const PUBLIC_SITE_ORIGIN = (() => {
  const configured = import.meta.env?.VITE_PUBLIC_SITE_URL;
  return normalizePublicSiteOrigin(configured);
})();

export const PUBLIC_PAGE_SEO = Object.freeze({
  '/': { title: 'VEDA DHARMA | Vedic Knowledge & Sacred Services', description: FALLBACK_DESCRIPTION },
  '/about': { title: 'About VEDA DHARMA', description: 'Learn about VEDA DHARMA and its Vedic knowledge and sacred learning resources.' },
  '/vedic-knowledge': { title: 'Vedic Knowledge | VEDA DHARMA', description: 'Explore reviewed Vedic knowledge and learning resources.' },
  '/jyotisha-knowledge': { title: 'Jyotisha Knowledge | VEDA DHARMA', description: 'Explore reviewed Jyotisha reference entries and chart facts.' },
  '/scriptures': { title: 'Scripture Library | VEDA DHARMA', description: 'Browse the VEDA DHARMA scripture library and source information.' },
  '/mantras': { title: 'Mantra Library | VEDA DHARMA', description: 'Explore reviewed mantra records and their source information.' },
  '/bhajans': { title: 'Bhajan Library | VEDA DHARMA', description: 'Browse reviewed bhajan resources and available learning materials.' },
  '/shlokas': { title: 'Shloka Kosha | VEDA DHARMA', description: 'Explore reviewed Sanskrit shlokas, translations, and references.' },
  '/puja-paddhati': { title: 'Puja Paddhati | VEDA DHARMA', description: 'Browse reviewed Puja Paddhati and ritual learning resources.' },
  '/astrology': { title: 'Vedic Jyotisha | VEDA DHARMA', description: 'View locally calculated Kundali facts with disclosed methods and limitations.' },
  '/numerology': { title: 'Vedic Numerology | VEDA DHARMA', description: 'Explore transparent, locally calculated Vedic numerology results.' },
  '/calendar': { title: 'Nepali Patro & Panchanga | VEDA DHARMA', description: 'View location-aware Nepali Patro and Panchanga calculations with source and range notes.' },
  '/pandits': { title: 'Pandit & Acharya Directory | VEDA DHARMA', description: 'Browse published practitioner profiles and available service information.' },
  '/consultations': { title: 'Spiritual Consultations | VEDA DHARMA', description: 'Learn about consultation options and current availability.' },
  '/dharmik-news': { title: 'Dharmik News | VEDA DHARMA', description: 'Read published religious news and cultural updates.' },
  '/religion-news': { title: 'Dharmik News | VEDA DHARMA', description: 'Read published religious news and cultural updates.', canonicalPath: '/dharmik-news' },
  '/jivan-darshan': { title: 'Jivan Darshan | VEDA DHARMA', description: 'Explore published Jivan Darshan articles and reflections.' },
  '/astrology-news': { title: 'Astrology News | VEDA DHARMA', description: 'Read published Jyotisha news and updates.' },
  '/articles': { title: 'Articles & Research | VEDA DHARMA', description: 'Browse published articles, research, and spiritual learning resources.' },
  '/tantra-agama': { title: 'Tantra & Agama | VEDA DHARMA', description: 'Explore reviewed Tantra and Agama knowledge with access and tradition notices.' },
  '/yoga-meditation': { title: 'Yoga & Meditation | VEDA DHARMA', description: 'Browse published yoga, meditation, and learning resources.' },
  '/contact': { title: 'Contact VEDA DHARMA', description: 'Contact VEDA DHARMA through the available public contact options.' },
  '/membership': { title: 'Membership | VEDA DHARMA', description: 'Review VEDA DHARMA membership access and account options.' },
});

export function normalizePublicSiteOrigin(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    if (parsed.pathname !== '' && parsed.pathname !== '/') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

const cleanText = (value, maximum) => String(value || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, maximum);

const safePagePath = (value) => typeof value === 'string'
  && /^\/(?:[A-Za-z0-9._~-]+\/?)*$/.test(value)
  && !value.split('/').some((segment) => segment === '.' || segment === '..');

const canonicalUrlFor = (origin, path) => {
  if (!origin || !safePagePath(path)) return null;
  try {
    const url = new URL(path, `${origin}/`);
    return url.origin === origin ? url.href : null;
  } catch {
    return null;
  }
};

const structuredArticle = (article, canonicalUrl, title, description) => {
  if (!article || !canonicalUrl) return null;
  const result = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
  };
  const published = typeof article.publicationDate === 'string' ? article.publicationDate : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(published) && Number.isFinite(Date.parse(`${published}T00:00:00Z`))) {
    result.datePublished = `${published}T00:00:00Z`;
  }
  const authorName = cleanText(article.authorName || article.author?.fullName, 120);
  if (authorName) result.author = { '@type': 'Person', name: authorName };
  return result;
};

export function buildSeoMetadata({
  title,
  description,
  keywords = [],
  pathname = '/',
  canonicalPath,
  siteOrigin = PUBLIC_SITE_ORIGIN,
  indexable = false,
  language = 'en',
  article = null,
  ogType = article ? 'article' : 'website',
} = {}) {
  const origin = normalizePublicSiteOrigin(siteOrigin);
  const safeTitle = cleanText(title, 160) || FALLBACK_TITLE;
  const safeDescription = cleanText(description, 320) || FALLBACK_DESCRIPTION;
  const selectedPath = canonicalPath || pathname;
  const canonicalUrl = origin && indexable ? canonicalUrlFor(origin, selectedPath) : null;
  const shouldIndex = Boolean(origin && indexable && canonicalUrl);
  const safeKeywords = [...new Set((Array.isArray(keywords) ? keywords : [])
    .map((value) => cleanText(value, 80)).filter(Boolean))].slice(0, 30);
  const lang = ALLOWED_LANGUAGES.has(language) ? language : 'en';

  return {
    title: safeTitle,
    description: safeDescription,
    keywords: safeKeywords,
    language: lang,
    robots: shouldIndex ? 'index,follow' : 'noindex,nofollow',
    canonicalUrl: shouldIndex ? canonicalUrl : null,
    ogType: ogType === 'article' ? 'article' : 'website',
    structuredData: shouldIndex ? structuredArticle(article, canonicalUrl, safeTitle, safeDescription) : null,
  };
}

export function getStaticPageSeo(pathname, language = 'en') {
  const path = typeof pathname === 'string' ? pathname.replace(/\/+$/, '') || '/' : '/';
  const entry = PUBLIC_PAGE_SEO[path];
  if (entry) return buildSeoMetadata({ ...entry, pathname: path, indexable: true, language });
  if (path.startsWith('/articles/')) {
    return buildSeoMetadata({ title: 'Article | VEDA DHARMA', description: 'Published article from VEDA DHARMA.', pathname: path, indexable: false, language });
  }
  return buildSeoMetadata({ title: 'VEDA DHARMA', description: FALLBACK_DESCRIPTION, pathname: path, indexable: false, language });
}

const restoreElement = (element, parent, nextSibling) => {
  if (!element || !parent) return;
  if (nextSibling?.parentNode === parent) parent.insertBefore(element, nextSibling);
  else parent.appendChild(element);
};

export function applySeoMetadata(metadata) {
  if (typeof document === 'undefined' || !document.head || !document.documentElement) return () => {};
  const previousTitle = document.title;
  const previousLanguage = document.documentElement.getAttribute('lang');
  const restorers = [];
  const setMeta = (attribute, key, value) => {
    const existing = [...document.head.querySelectorAll(`meta[${attribute}]`)].find((node) => node.getAttribute(attribute) === key);
    const node = existing || (value ? document.createElement('meta') : null);
    if (!node) return;
    const wasConnected = node.isConnected;
    const priorContent = node.getAttribute('content');
    const parent = node.parentNode || document.head;
    const nextSibling = node.nextSibling;
    if (!wasConnected) { node.setAttribute(attribute, key); document.head.appendChild(node); }
    if (!value) node.remove();
    else node.setAttribute('content', value);
    restorers.push(() => {
      if (!wasConnected) node.remove();
      else {
        restoreElement(node, parent, nextSibling);
        if (priorContent === null) node.removeAttribute('content');
        else node.setAttribute('content', priorContent);
      }
    });
  };
  const setLink = (rel, href) => {
    const existing = [...document.head.querySelectorAll('link[rel]')].find((node) => node.getAttribute('rel') === rel);
    const node = existing || (href ? document.createElement('link') : null);
    if (!node) return;
    const wasConnected = node.isConnected;
    const priorHref = node.getAttribute('href');
    const parent = node.parentNode || document.head;
    const nextSibling = node.nextSibling;
    if (!wasConnected) { node.setAttribute('rel', rel); document.head.appendChild(node); }
    if (!href) node.remove();
    else node.setAttribute('href', href);
    restorers.push(() => {
      if (!wasConnected) node.remove();
      else {
        restoreElement(node, parent, nextSibling);
        if (priorHref === null) node.removeAttribute('href');
        else node.setAttribute('href', priorHref);
      }
    });
  };

  document.title = metadata.title || FALLBACK_TITLE;
  document.documentElement.setAttribute('lang', metadata.language || 'en');
  setMeta('name', 'description', metadata.description || FALLBACK_DESCRIPTION);
  setMeta('name', 'robots', metadata.robots || 'noindex,nofollow');
  setMeta('name', 'keywords', metadata.keywords?.length ? metadata.keywords.join(', ') : '');
  setMeta('name', 'twitter:card', 'summary');
  setMeta('name', 'twitter:title', metadata.title || FALLBACK_TITLE);
  setMeta('name', 'twitter:description', metadata.description || FALLBACK_DESCRIPTION);
  setMeta('property', 'og:type', metadata.ogType || 'website');
  setMeta('property', 'og:site_name', 'VEDA DHARMA');
  setMeta('property', 'og:title', metadata.title || FALLBACK_TITLE);
  setMeta('property', 'og:description', metadata.description || FALLBACK_DESCRIPTION);
  setMeta('property', 'og:locale', metadata.language || 'en');
  setMeta('property', 'og:url', metadata.canonicalUrl || '');
  setLink('canonical', metadata.canonicalUrl || '');

  const oldStructured = document.head.querySelector('script[data-veda-seo-structured]');
  const oldParent = oldStructured?.parentNode;
  const oldNextSibling = oldStructured?.nextSibling;
  const oldStructuredText = oldStructured?.textContent;
  if (oldStructured) oldStructured.remove();
  let addedStructured = null;
  if (metadata.structuredData) {
    addedStructured = document.createElement('script');
    addedStructured.type = 'application/ld+json';
    addedStructured.setAttribute('data-veda-seo-structured', 'true');
    addedStructured.textContent = JSON.stringify(metadata.structuredData).replace(/</g, '\\u003c');
    document.head.appendChild(addedStructured);
  }

  return () => {
    addedStructured?.remove();
    if (oldStructured && oldParent) {
      oldStructured.textContent = oldStructuredText || '';
      restoreElement(oldStructured, oldParent, oldNextSibling);
    }
    for (const restore of restorers.reverse()) restore();
    document.title = previousTitle;
    if (previousLanguage === null) document.documentElement.removeAttribute('lang');
    else document.documentElement.setAttribute('lang', previousLanguage);
  };
}
