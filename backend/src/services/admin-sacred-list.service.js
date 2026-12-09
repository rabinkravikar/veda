import { ApiError } from '../utils/ApiError.js';

export const ADMIN_SACRED_PAGE_SIZE_MAX = 100;
const SACRED_STATUSES = new Set(['draft', 'published', 'archived']);
const SACRED_SORTS = new Set(['updated_desc', 'updated_asc', 'title_asc', 'title_desc', 'publication_desc', 'publication_asc']);
const DEFAULT_SORT = 'updated_desc';
const LANGUAGE_CODES = ['en', 'ne', 'hi', 'sa'];

const invalidFilter = (field, detail) => new ApiError(400, `Invalid sacred-content ${field} filter. ${detail}`, [], 'INVALID_SACRED_CONTENT_FILTER');
const readPositiveInteger = (value, field, fallback, maximum = Number.MAX_SAFE_INTEGER) => {
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/.test(String(value))) throw invalidFilter(field, 'Use a whole number.');
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw invalidFilter(field, 'Use a positive whole number.');
  return Math.min(parsed, maximum);
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const parseAdminSacredListQuery = (query = {}) => {
  const requestedStatus = query.status === undefined || query.status === '' ? 'all' : String(query.status).trim();
  if (requestedStatus !== 'all' && !SACRED_STATUSES.has(requestedStatus)) throw invalidFilter('status', 'Choose a supported sacred-content status.');

  const searchValue = query.search === undefined ? '' : query.search;
  if (typeof searchValue !== 'string') throw invalidFilter('search', 'Use printable text.');
  const search = searchValue.trim();
  if (search.length > 80 || /[\u0000-\u001f\u007f]/.test(search)) throw invalidFilter('search', 'Use at most 80 printable characters.');

  const requestedSort = query.sortBy === undefined || query.sortBy === '' ? DEFAULT_SORT : String(query.sortBy).trim();
  return {
    status: requestedStatus,
    search,
    sortBy: SACRED_SORTS.has(requestedSort) ? requestedSort : DEFAULT_SORT,
    page: readPositiveInteger(query.page, 'page', 1),
    pageSize: readPositiveInteger(query.pageSize, 'pageSize', 10, ADMIN_SACRED_PAGE_SIZE_MAX),
  };
};

export const buildAdminSacredMongoFilter = (query) => {
  const conditions = [];
  if (query.status === 'draft') conditions.push({ $or: [{ status: 'draft' }, { status: '' }, { status: { $exists: false } }] });
  else if (query.status !== 'all') conditions.push({ status: query.status });
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    const searchableFields = [
      ...LANGUAGE_CODES.map((language) => ({ [`title.${language}`]: pattern })),
      ...LANGUAGE_CODES.map((language) => ({ [`subtitle.${language}`]: pattern })),
      ...LANGUAGE_CODES.map((language) => ({ [`description.${language}`]: pattern })),
      ...LANGUAGE_CODES.map((language) => ({ [`summary.${language}`]: pattern })),
      { slug: pattern }, { status: pattern }, { category: pattern }, { categoryLabel: pattern },
      { bhajanCategory: pattern }, { bhajanType: pattern }, { deity: pattern }, { tags: pattern },
      { scriptureSlug: pattern }, { tradition: pattern }, { classification: pattern }, { rishi: pattern },
      { chandas: pattern }, { occasion: pattern }, { singer: pattern }, { composer: pattern },
    ];
    conditions.push({ $or: searchableFields });
  }
  return conditions.length ? { $and: conditions } : {};
};

export const buildAdminSacredMongoPipeline = ({ filter, query, page }) => {
  const direction = query.sortBy.endsWith('_asc') ? 1 : -1;
  const sortField = query.sortBy.startsWith('title_')
    ? '_adminListTitleSort'
    : query.sortBy.startsWith('publication_')
      ? '_adminListPublicationSort'
      : '_adminListUpdatedSort';
  return [
    { $match: filter },
    {
      $addFields: {
        _adminListTitleSort: { $ifNull: ['$title.en', { $ifNull: ['$title.ne', { $ifNull: ['$title.hi', '$title.sa'] }] }] },
        _adminListUpdatedSort: { $ifNull: ['$updatedAt', { $ifNull: ['$createdAt', '$publishedAt'] }] },
        _adminListPublicationSort: { $ifNull: ['$publishedAt', new Date(0)] },
      },
    },
    { $sort: { [sortField]: direction, _adminListTitleSort: 1, _id: 1 } },
    { $skip: (page - 1) * query.pageSize },
    { $limit: query.pageSize },
    { $project: { _adminListTitleSort: 0, _adminListUpdatedSort: 0, _adminListPublicationSort: 0 } },
  ];
};

const localizedText = (value) => {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  return Object.values(value).filter((item) => typeof item === 'string').join(' ');
};
const titleOf = (record = {}) => typeof record.title === 'string'
  ? record.title
  : String(record.title?.en || Object.values(record.title || {}).find((value) => typeof value === 'string' && value.trim()) || record.slug || '');
const searchableText = (record = {}) => [
  localizedText(record.title), localizedText(record.subtitle), localizedText(record.description), localizedText(record.summary),
  record.slug, record.status, record.category, record.categoryLabel, record.bhajanCategory, record.bhajanType,
  record.deity, record.scriptureSlug, record.tradition, record.classification, record.rishi, record.chandas,
  record.occasion, record.singer, record.composer, Array.isArray(record.tags) ? record.tags.join(' ') : record.tags,
].filter(Boolean).join(' ').toLocaleLowerCase();
const timestamp = (value) => {
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
};
const compareText = (left, right) => String(left || '').localeCompare(String(right || ''), undefined, { sensitivity: 'base', numeric: true });
const sortRecords = (records, sortBy) => records.sort((left, right) => {
  let comparison = 0;
  if (sortBy === 'title_asc' || sortBy === 'title_desc') {
    comparison = compareText(titleOf(left), titleOf(right));
    if (sortBy === 'title_desc') comparison *= -1;
  } else if (sortBy === 'publication_asc' || sortBy === 'publication_desc') {
    comparison = timestamp(left.publishedAt) - timestamp(right.publishedAt);
    if (sortBy === 'publication_desc') comparison *= -1;
  } else {
    comparison = timestamp(left.updatedAt || left.createdAt || left.publishedAt) - timestamp(right.updatedAt || right.createdAt || right.publishedAt);
    if (sortBy === 'updated_desc') comparison *= -1;
  }
  return comparison || compareText(titleOf(left), titleOf(right)) || compareText(left._id || left.slug, right._id || right.slug);
});

export const readLocalAdminSacredPage = ({ records, query }) => {
  const visible = records.filter((record) => {
    if (!record || typeof record !== 'object') return false;
    if (query.status !== 'all' && String(record.status || 'draft') !== query.status) return false;
    return !query.search || searchableText(record).includes(query.search.toLocaleLowerCase());
  });
  const sorted = sortRecords(visible, query.sortBy);
  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const start = (page - 1) * query.pageSize;
  return {
    items: sorted.slice(start, start + query.pageSize),
    pagination: { page, pageSize: query.pageSize, totalItems, totalPages },
  };
};

export const readMongoAdminSacredPage = async ({ Model, filter, query }) => {
  const totalItems = await Model.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const items = await Model.aggregate(buildAdminSacredMongoPipeline({ filter, query, page }))
    .collation({ locale: 'en', strength: 2, numericOrdering: true }).exec();
  return { items, pagination: { page, pageSize: query.pageSize, totalItems, totalPages } };
};
