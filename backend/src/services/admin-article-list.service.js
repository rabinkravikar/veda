import { ApiError } from '../utils/ApiError.js';
import { getArticleAccessScope, getReadableAdminArticleScopeIds, hasAdminArticlePermission } from './article-workspace-access.service.js';

export const ADMIN_ARTICLE_PAGE_SIZE_MAX = 100;
const ARTICLE_STATUSES = new Set(['draft', 'approved', 'scheduled', 'published', 'archived']);
const ARTICLE_SORTS = new Set(['updated_desc', 'updated_asc', 'title_asc', 'title_desc', 'publication_desc', 'publication_asc']);
const NEWS_LANES = new Set(['religious_news', 'astrology_news']);
const ARTICLE_SCOPES = new Set(['all', 'astrology']);
const ARTICLE_MODULE_TYPES = new Set(['vedic_knowledge', 'blog', 'tantra_agama', 'yoga_meditation', 'astrology_knowledge', 'jivan_darshan', 'website_page']);
const DEFAULT_SORT = 'updated_desc';
const KNOWN_LANES = [...NEWS_LANES];
const LANGUAGE_CODES = ['en', 'ne', 'hi', 'sa'];

const invalidFilter = (field, detail) => new ApiError(400, `Invalid article ${field} filter. ${detail}`, [], 'INVALID_ARTICLE_FILTER');
const readPositiveInteger = (value, field, fallback, maximum = Number.MAX_SAFE_INTEGER) => {
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/.test(String(value))) throw invalidFilter(field, 'Use a whole number.');
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw invalidFilter(field, 'Use a positive whole number.');
  return Math.min(parsed, maximum);
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const parseAdminArticleListQuery = (query = {}) => {
  const requestedLane = query.newsLane === undefined || query.newsLane === '' ? 'all' : String(query.newsLane).trim();
  if (requestedLane !== 'all' && !NEWS_LANES.has(requestedLane)) throw invalidFilter('newsLane', 'Choose a supported news lane.');

  const scope = query.scope === undefined || query.scope === '' ? 'all' : String(query.scope).trim();
  if (!ARTICLE_SCOPES.has(scope)) throw invalidFilter('scope', 'Choose all or astrology.');
  if (scope === 'astrology' && requestedLane === 'religious_news') throw invalidFilter('scope', 'Astrology scope cannot include Religious News.');
  const moduleType = query.moduleType === undefined || query.moduleType === '' ? '' : String(query.moduleType).trim();
  if (moduleType && !ARTICLE_MODULE_TYPES.has(moduleType)) throw invalidFilter('moduleType', 'Choose a supported Article type.');
  if (scope === 'astrology' && moduleType && moduleType !== 'astrology_knowledge') throw invalidFilter('moduleType', 'Astrology scope cannot include this Article type.');

  const requestedStatus = query.status === undefined || query.status === '' ? 'all' : String(query.status).trim();
  if (requestedStatus !== 'all' && !ARTICLE_STATUSES.has(requestedStatus)) throw invalidFilter('status', 'Choose a supported article status.');

  const searchValue = query.search === undefined ? '' : query.search;
  if (typeof searchValue !== 'string') throw invalidFilter('search', 'Use printable text.');
  const search = searchValue.trim();
  if (search.length > 80 || /[\u0000-\u001f\u007f]/.test(search)) throw invalidFilter('search', 'Use at most 80 printable characters.');

  const requestedSort = query.sortBy === undefined || query.sortBy === '' ? DEFAULT_SORT : String(query.sortBy).trim();
  const sortBy = ARTICLE_SORTS.has(requestedSort) ? requestedSort : DEFAULT_SORT;
  const page = readPositiveInteger(query.page, 'page', 1);
  const pageSize = readPositiveInteger(query.pageSize, 'pageSize', 10, ADMIN_ARTICLE_PAGE_SIZE_MAX);

  return {
    lane: requestedLane === 'all' ? '' : requestedLane,
    moduleType,
    scope,
    status: requestedStatus,
    search,
    sortBy,
    page,
    pageSize,
  };
};

export const findMatchingArticleAuthorIds = async ({ UserModel, search }) => {
  if (!search) return [];
  const pattern = new RegExp(escapeRegex(search), 'i');
  const authors = await UserModel.find({ $or: [{ fullName: pattern }, { email: pattern }] }).select('_id').lean();
  return authors.map((author) => author._id);
};

const scopeMongoClause = (scopeId) => {
  if (scopeId === 'astrology-news') return { newsLane: 'astrology_news' };
  if (scopeId === 'religious-news') return { newsLane: 'religious_news' };
  if (scopeId === 'astrology-knowledge') return { moduleType: 'astrology_knowledge', newsLane: { $nin: KNOWN_LANES } };
  return { moduleType: { $ne: 'astrology_knowledge' }, newsLane: { $nin: KNOWN_LANES } };
};

export const buildAdminArticleMongoFilter = ({ user, query, matchingAuthorIds = [] }) => {
  const readableScopes = getReadableAdminArticleScopeIds(user);
  const allowedScopes = query.scope === 'astrology'
    ? readableScopes.filter((scopeId) => ['astrology-knowledge', 'astrology-news'].includes(scopeId))
    : readableScopes;
  const conditions = [allowedScopes.length
    ? { $or: allowedScopes.map(scopeMongoClause) }
    : { _id: { $exists: false } }];

  if (user?.role !== 'super_admin') conditions.push({ moduleType: { $ne: 'website_page' } });

  if (query.lane) conditions.push({ newsLane: query.lane });
  if (query.moduleType) conditions.push({ moduleType: query.moduleType, newsLane: { $nin: KNOWN_LANES } });
  if (query.status === 'draft') conditions.push({ $or: [{ status: 'draft' }, { status: '' }, { status: { $exists: false } }] });
  else if (query.status !== 'all') conditions.push({ status: query.status });
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    const searchableFields = [
      ...['title', 'subtitle', 'summary'].flatMap((field) => LANGUAGE_CODES.map((language) => ({ [`${field}.${language}`]: pattern }))),
      { slug: pattern }, { status: pattern }, { moduleType: pattern }, { newsLane: pattern },
      { categoryLabel: pattern }, { authorName: pattern }, { tags: pattern }, { jyotishaType: pattern },
      { 'jyotishaDetails.systemName': pattern }, { 'jyotishaDetails.methodologyName': pattern },
      { 'jyotishaDetails.subjectName': pattern },
    ];
    if (matchingAuthorIds.length) searchableFields.push({ author: { $in: matchingAuthorIds } });
    conditions.push({ $or: searchableFields });
  }
  return conditions.length === 1 ? conditions[0] : { $and: conditions };
};

export const buildAdminArticleMongoPipeline = ({ filter, query, page }) => {
  const direction = query.sortBy.endsWith('_asc') ? 1 : -1;
  const sortField = query.sortBy.startsWith('title_')
    ? '_adminListTitleSort'
    : query.sortBy.startsWith('publication_')
      ? '_adminListPublicationSort'
      : '_adminListUpdatedSort';
  const pipeline = [
    { $match: filter },
    {
      $addFields: {
        _adminListTitleSort: {
          $ifNull: ['$title.en', {
            $ifNull: ['$title.ne', {
              $ifNull: ['$title.hi', '$title.sa'],
            }],
          }],
        },
        _adminListUpdatedSort: { $ifNull: ['$updatedAt', { $ifNull: ['$createdAt', '$publishedAt'] }] },
        _adminListPublicationSort: {
          $ifNull: [
            { $dateFromString: { dateString: { $ifNull: ['$publicationDate', ''] }, onError: null, onNull: null } },
            '$publishedAt',
          ],
        },
      },
    },
    { $sort: { [sortField]: direction, _adminListTitleSort: 1, _id: 1 } },
    { $skip: (page - 1) * query.pageSize },
    { $limit: query.pageSize },
    { $project: { _adminListTitleSort: 0, _adminListUpdatedSort: 0, _adminListPublicationSort: 0 } },
  ];
  return pipeline;
};

const localizedText = (value) => {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  return Object.values(value).filter((item) => typeof item === 'string').join(' ');
};
const titleOf = (record = {}) => typeof record.title === 'string'
  ? record.title
  : String(record.title?.en || Object.values(record.title || {}).find((value) => typeof value === 'string' && value.trim()) || record.slug || '');
const localActorReference = (reference, users) => {
  const id = reference && typeof reference === 'object' && reference._id ? reference._id : reference;
  const account = users.find((candidate) => String(candidate._id) === String(id));
  return account ? { _id: account._id, fullName: account.fullName || '', email: account.email || '' } : reference;
};
const textOf = (record = {}, users = []) => {
  const author = record.author && typeof record.author === 'object'
    ? record.author
    : users.find((candidate) => String(candidate._id) === String(record.author || ''));
  return [
    localizedText(record.title), localizedText(record.subtitle), localizedText(record.summary),
    record.slug, record.status, record.moduleType, record.newsLane, record.categoryLabel,
    record.jyotishaType, record.jyotishaDetails?.systemName, record.jyotishaDetails?.methodologyName,
    record.jyotishaDetails?.subjectName, record.jyotishaDetails?.houseNumber, record.jyotishaDetails?.padaNumber,
    record.jyotishaDetails?.vargaNumber,
    record.authorName, author?.fullName, author?.email,
    Array.isArray(record.tags) ? record.tags.join(' ') : record.tags,
  ].filter(Boolean).join(' ').toLocaleLowerCase();
};
const timestamp = (value) => {
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
};
const titleCompare = (left, right) => String(left || '').localeCompare(String(right || ''), undefined, { sensitivity: 'base', numeric: true });
const sortArticleRecords = (records, sortBy) => records.sort((left, right) => {
  let comparison = 0;
  if (sortBy === 'title_asc' || sortBy === 'title_desc') {
    comparison = titleCompare(titleOf(left), titleOf(right));
    if (sortBy === 'title_desc') comparison *= -1;
  } else if (sortBy === 'publication_asc' || sortBy === 'publication_desc') {
    comparison = timestamp(left.publicationDate || left.publishedAt) - timestamp(right.publicationDate || right.publishedAt);
    if (sortBy === 'publication_desc') comparison *= -1;
  } else {
    comparison = timestamp(left.updatedAt || left.createdAt || left.publishedAt) - timestamp(right.updatedAt || right.createdAt || right.publishedAt);
    if (sortBy === 'updated_desc') comparison *= -1;
  }
  return comparison || titleCompare(titleOf(left), titleOf(right)) || titleCompare(left._id || left.slug, right._id || right.slug);
});

export const readLocalAdminArticlePage = ({ records, users = [], user, query }) => {
  const visible = records.filter((article) => {
    if (!hasAdminArticlePermission(user, article, 'read')) return false;
    if (query.scope === 'astrology' && !['astrology-knowledge', 'astrology-news'].includes(getArticleAccessScope(article).workspaceId)) return false;
    if (query.lane && article.newsLane !== query.lane) return false;
    if (query.moduleType && article.moduleType !== query.moduleType) return false;
    if (query.status !== 'all' && String(article.status || 'draft') !== query.status) return false;
    return !query.search || textOf(article, users).includes(query.search.toLocaleLowerCase());
  });
  const sorted = sortArticleRecords(visible, query.sortBy);
  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const start = (page - 1) * query.pageSize;
  return {
    items: sorted.slice(start, start + query.pageSize).map((article) => ({
      ...article,
      ...(article.createdBy ? { createdBy: localActorReference(article.createdBy, users) } : {}),
      ...(article.editedBy ? { editedBy: localActorReference(article.editedBy, users) } : {}),
    })),
    pagination: { page, pageSize: query.pageSize, totalItems, totalPages },
  };
};

export const readMongoAdminArticlePagination = async ({ ArticleModel, filter, query }) => {
  const totalItems = await ArticleModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const pipeline = buildAdminArticleMongoPipeline({ filter, query, page });
  const documentsForPage = await ArticleModel.aggregate(pipeline).collation({ locale: 'en', strength: 2, numericOrdering: true }).exec();
  const items = await ArticleModel.populate(documentsForPage, [
    { path: 'author', select: 'fullName email' },
    { path: 'createdBy', select: 'fullName email' },
    { path: 'editedBy', select: 'fullName email' },
    { path: 'reviewedBy', select: 'fullName email' },
    { path: 'approvedBy', select: 'fullName email' },
    { path: 'publishedBy', select: 'fullName email' },
  ]);
  return {
    items,
    pagination: { page, pageSize: query.pageSize, totalItems, totalPages },
  };
};
