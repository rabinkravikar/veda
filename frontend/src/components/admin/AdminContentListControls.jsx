import React from 'react';
import { CONTENT_LIST_PAGE_SIZES } from '../../utils/contentList.js';

const FIELD_CLASS = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm text-earth-900';
const SORT_OPTIONS = [
  ['updated_desc', 'Recently updated'],
  ['updated_asc', 'Least recently updated'],
  ['title_asc', 'Title A–Z'],
  ['title_desc', 'Title Z–A'],
  ['publication_desc', 'Publication date · newest'],
  ['publication_asc', 'Publication date · oldest'],
];
const STATUS_OPTIONS = [['all', 'All statuses'], ['draft', 'Draft'], ['approved', 'Approved'], ['scheduled', 'Scheduled'], ['published', 'Published'], ['archived', 'Archived']];

export default function AdminContentListControls({
  label = 'Content', search, onSearchChange, status, onStatusChange, sortBy, onSortChange,
  pageSize, onPageSizeChange, pageResult, onPageChange, statusOptions = STATUS_OPTIONS,
}) {
  const { page, totalItems, totalPages, pageSize: normalizedPageSize } = pageResult;
  const startItem = totalItems ? ((page - 1) * normalizedPageSize) + 1 : 0;
  const endItem = Math.min(page * normalizedPageSize, totalItems);

  return <section aria-label={`${label} list controls`} className="mb-4 space-y-3 rounded-xl border border-gold-500/25 bg-white/70 p-3">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <label className="text-xs font-semibold text-earth-800">Search {label.toLowerCase()}
        <input type="search" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Title, slug, author, category, tags" className={FIELD_CLASS} />
      </label>
      <label className="text-xs font-semibold text-earth-800">Status filter
        <select value={status} onChange={(event) => onStatusChange(event.target.value)} className={FIELD_CLASS}>
          {statusOptions.map(([value, optionLabel]) => <option key={value} value={value}>{optionLabel}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold text-earth-800">Sort by
        <select value={sortBy} onChange={(event) => onSortChange(event.target.value)} className={FIELD_CLASS}>
          {SORT_OPTIONS.map(([value, optionLabel]) => <option key={value} value={value}>{optionLabel}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold text-earth-800">Items per page
        <select value={normalizedPageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} className={FIELD_CLASS}>
          {CONTENT_LIST_PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
    </div>
    {totalItems > 0 && <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-earth-700">
      <p role="status" aria-live="polite">Showing {startItem}–{endItem} of {totalItems} {label.toLowerCase()}</p>
      {totalPages > 1 && <nav aria-label={`${label} pagination`} className="flex items-center gap-2">
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="rounded-lg border border-gold-500/40 px-3 py-1.5 font-semibold text-maroon-900 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
        <span aria-live="polite">Page {page} of {totalPages}</span>
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} className="rounded-lg border border-gold-500/40 px-3 py-1.5 font-semibold text-maroon-900 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
      </nav>}
    </div>}
  </section>;
}
