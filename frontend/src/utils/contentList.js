export const CONTENT_LIST_PAGE_SIZES = Object.freeze([10, 25, 50]);
const DEFAULT_SORT = 'updated_desc';
const SORT_OPTIONS = new Set(['updated_desc', 'updated_asc', 'title_asc', 'title_desc', 'publication_desc', 'publication_asc']);

const localizedText = (value) => {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  return Object.values(value).filter((item) => typeof item === 'string').join(' ');
};

const titleOf = (record = {}) => {
  const title = record.title;
  if (typeof title === 'string') return title;
  return String(title?.en || Object.values(title || {}).find((value) => typeof value === 'string' && value.trim()) || record.slug || '');
};

const textOf = (record = {}) => [
  localizedText(record.title), localizedText(record.subtitle), localizedText(record.summary),
  record.slug, record.status, record.moduleType, record.newsLane, record.categoryLabel,
  record.category, record.bhajanType, record.deity, record.scriptureSlug, record.tradition,
  record.classification, record.rishi, record.chandas, record.occasion, record.singer, record.composer,
  record.chapterNumber, record.verseNumber, record.author?.fullName, record.authorName, record.author?.email,
  Array.isArray(record.tags) ? record.tags.join(' ') : record.tags,
].filter(Boolean).join(' ').toLocaleLowerCase();

const timestamp = (value) => {
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
};

const publicationTimestamp = (record = {}) => timestamp(record.publicationDate || record.publishedAt);
const updatedTimestamp = (record = {}) => timestamp(record.updatedAt || record.createdAt || record.publishedAt);
const compareText = (left, right) => String(left || '').localeCompare(String(right || ''), undefined, { sensitivity: 'base', numeric: true });

export function filterSortContentRecords(records, { search = '', status = 'all', sortBy = DEFAULT_SORT } = {}) {
  const query = String(search || '').trim().toLocaleLowerCase();
  const selectedSort = SORT_OPTIONS.has(sortBy) ? sortBy : DEFAULT_SORT;
  const filtered = (Array.isArray(records) ? records : []).filter((record) => {
    if (!record || typeof record !== 'object') return false;
    if (status !== 'all' && String(record.status || 'draft') !== status) return false;
    return !query || textOf(record).includes(query);
  });

  return filtered.sort((left, right) => {
    let comparison = 0;
    if (selectedSort === 'title_asc' || selectedSort === 'title_desc') {
      comparison = compareText(titleOf(left), titleOf(right));
      if (selectedSort === 'title_desc') comparison *= -1;
    } else if (selectedSort === 'publication_asc' || selectedSort === 'publication_desc') {
      comparison = publicationTimestamp(left) - publicationTimestamp(right);
      if (selectedSort === 'publication_desc') comparison *= -1;
    } else {
      comparison = updatedTimestamp(left) - updatedTimestamp(right);
      if (selectedSort === 'updated_desc') comparison *= -1;
    }
    return comparison || compareText(titleOf(left), titleOf(right)) || compareText(left._id || left.slug, right._id || right.slug);
  });
}

export function paginateContentRecords(records, { page = 1, pageSize = 10 } = {}) {
  const items = Array.isArray(records) ? records : [];
  const normalizedPageSize = CONTENT_LIST_PAGE_SIZES.includes(Number(pageSize)) ? Number(pageSize) : CONTENT_LIST_PAGE_SIZES[0];
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / normalizedPageSize));
  const requestedPage = Number.isInteger(Number(page)) ? Number(page) : 1;
  const currentPage = Math.max(1, Math.min(totalPages, requestedPage));
  const start = (currentPage - 1) * normalizedPageSize;
  return {
    items: items.slice(start, start + normalizedPageSize),
    page: currentPage,
    pageSize: normalizedPageSize,
    totalItems,
    totalPages,
  };
}

export function filterSortPaginateContent(records, options = {}) {
  const sortedRecords = filterSortContentRecords(records, options);
  return paginateContentRecords(sortedRecords, options);
}
