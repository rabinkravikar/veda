import { isMongoConnected } from '../config/db.js';
import { ALL_ROLES, ROLES } from '../config/roles.js';
import { ActivityEvent } from '../models/ActivityEvent.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACTIVITY_RETENTION_DAYS, pruneLocalActivityLogs } from '../services/activity-log.service.js';
import { memoryStore } from '../utils/seedData.js';

const MAX_PAGE_SIZE = 100;
const ACTIVITY_RETENTION_MS = ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_ACTIVITY_ROLES = new Set([...ALL_ROLES, 'scholar', 'anonymous', 'guest']);
const ALLOWED_OUTCOMES = new Set(['success', 'denied_or_failed']);
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SAFE_ROUTE = /^[a-z][a-z0-9_-]{0,40}$/i;

const badQuery = (field, detail) => new ApiError(400, `Invalid ${field} filter. ${detail}`, [], 'INVALID_ACTIVITY_FILTER');

const readInteger = (value, field, fallback, { maximum = Number.MAX_SAFE_INTEGER } = {}) => {
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/.test(String(value))) throw badQuery(field, 'Use a whole number.');
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw badQuery(field, 'Use a positive whole number.');
  return Math.min(parsed, maximum);
};

const readDate = (value, field, boundary) => {
  if (value === undefined || value === '') return null;
  const text = String(value);
  let timestamp;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const day = new Date(`${text}T00:00:00.000Z`);
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== text) {
      throw badQuery(field, 'Use a valid ISO date.');
    }
    timestamp = boundary === 'end' ? day.getTime() + 86_400_000 - 1 : day.getTime();
  } else {
    timestamp = Date.parse(text);
    if (!Number.isFinite(timestamp)) throw badQuery(field, 'Use an ISO date or timestamp.');
  }
  return timestamp;
};

const normalizeActorId = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return SAFE_ID.test(trimmed) ? trimmed : null;
};

export const projectSafeActivityEvent = (event) => {
  const method = String(event?.method || '').toUpperCase();
  const routeGroup = SAFE_ROUTE.test(String(event?.routeGroup || '')) ? String(event.routeGroup).toLowerCase() : 'other';
  const createdAtMs = Date.parse(event?.createdAt);
  if (!ALLOWED_METHODS.has(method) || !Number.isFinite(createdAtMs)) return null;
  const createdAt = new Date(createdAtMs).toISOString();
  const id = normalizeActorId(String(event?._id || ''));
  if (!id) return null;
  const actorRole = ALLOWED_ACTIVITY_ROLES.has(String(event?.actorRole || '')) ? String(event.actorRole) : 'unknown';
  const outcome = ALLOWED_OUTCOMES.has(String(event?.outcome || '')) ? String(event.outcome) : 'unknown';
  const assetReferenceIsValid = /^[a-f0-9-]{36}$/i.test(String(event?.assetId || ''))
    && SAFE_ID.test(String(event?.targetRecordType || ''))
    && SAFE_ID.test(String(event?.targetRecordId || ''))
    && /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(String(event?.targetField || ''));
  return {
    id,
    type: `${method.toLowerCase()}:${routeGroup}`,
    method,
    routeGroup,
    actorRole,
    actorId: normalizeActorId(event?.actorId),
    actorName: typeof event?.actorName === 'string' ? event.actorName.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 160) : '',
    action: /^[a-z][a-z0-9_-]{0,39}$/.test(String(event?.action || '')) ? String(event.action) : '',
    resourceType: SAFE_ROUTE.test(String(event?.resourceType || '')) ? String(event.resourceType).toLowerCase() : '',
    resourceId: normalizeActorId(event?.resourceId),
    ...(assetReferenceIsValid ? {
      assetId: String(event.assetId),
      targetRecordType: String(event.targetRecordType).toLowerCase(),
      targetRecordId: String(event.targetRecordId),
      targetField: String(event.targetField),
    } : {}),
    changedFields: Array.isArray(event?.changedFields) ? event.changedFields.filter((field) => typeof field === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(field)).slice(0, 30) : [],
    outcome,
    createdAt,
  };
};

const readEnumFilter = (value, field, allowed) => {
  if (value === undefined || value === '') return '';
  const normalized = String(value).trim();
  if (!allowed.has(normalized)) throw badQuery(field, 'Choose one of the supported values.');
  return normalized;
};

const readActivityFilters = (query) => {
  const from = readDate(query.from, 'from', 'start');
  const to = readDate(query.to, 'to', 'end');
  if (from !== null && to !== null && from > to) throw badQuery('date range', 'The start date must be on or before the end date.');

  const actorRole = readEnumFilter(query.actorRole, 'actorRole', ALLOWED_ACTIVITY_ROLES);
  const outcome = readEnumFilter(query.outcome, 'outcome', ALLOWED_OUTCOMES);
  const routeGroup = query.routeGroup === undefined || query.routeGroup === ''
    ? ''
    : String(query.routeGroup).trim().toLowerCase();
  if (routeGroup && !SAFE_ROUTE.test(routeGroup)) throw badQuery('routeGroup', 'Use a valid module name.');
  const type = query.type === undefined || query.type === '' ? '' : String(query.type).trim().toLowerCase();
  if (type && !/^(get|post|put|patch|delete):[a-z][a-z0-9_-]{0,40}$/.test(type)) throw badQuery('type', 'Use a valid event type.');
  const search = query.search === undefined ? '' : String(query.search).trim().toLowerCase();
  if (search.length > 80 || /[\u0000-\u001f\u007f]/.test(search)) throw badQuery('search', 'Use at most 80 printable characters.');
  return { from, to, actorRole, outcome, routeGroup, type, search };
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const buildMongoActivityFilter = (filters = {}, now = new Date()) => {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const cutoffMs = nowMs - ACTIVITY_RETENTION_MS;
  const fromMs = filters.from === null || filters.from === undefined ? cutoffMs : Math.max(filters.from, cutoffMs);
  const createdAt = { $gte: new Date(fromMs) };
  if (filters.to !== null && filters.to !== undefined) createdAt.$lte = new Date(filters.to);
  const mongoFilter = { createdAt };
  if (filters.actorRole) mongoFilter.actorRole = filters.actorRole;
  if (filters.outcome) mongoFilter.outcome = filters.outcome;
  if (filters.routeGroup) mongoFilter.routeGroup = filters.routeGroup;
  if (filters.type) {
    const [method, routeGroup] = filters.type.split(':');
    mongoFilter.method = method.toUpperCase();
    mongoFilter.routeGroup = routeGroup;
  }
  if (filters.search) {
    const pattern = new RegExp(escapeRegex(filters.search), 'i');
    mongoFilter.$or = ['_id', 'type', 'routeGroup', 'actorRole', 'actorId', 'actorName', 'action', 'resourceType', 'resourceId', 'assetId', 'targetRecordType', 'targetRecordId', 'targetField', 'changedFields', 'outcome'].map((field) => ({ [field]: pattern }));
  }
  return mongoFilter;
};

export const readMongoActivityPage = async ({ filters, page, pageSize, ActivityEventModel = ActivityEvent, now = new Date() }) => {
  const mongoFilter = buildMongoActivityFilter(filters, now);
  const [documents, totalItems] = await Promise.all([
    ActivityEventModel.find(mongoFilter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    ActivityEventModel.countDocuments(mongoFilter),
  ]);
  return {
    items: documents.map(projectSafeActivityEvent).filter(Boolean),
    totalItems,
  };
};

const filterLocalActivityEvents = (events, filters) => {
  let items = events.map(projectSafeActivityEvent).filter(Boolean);
  if (filters.from !== null) items = items.filter((item) => Date.parse(item.createdAt) >= filters.from);
  if (filters.to !== null) items = items.filter((item) => Date.parse(item.createdAt) <= filters.to);
  if (filters.actorRole) items = items.filter((item) => item.actorRole === filters.actorRole);
  if (filters.outcome) items = items.filter((item) => item.outcome === filters.outcome);
  if (filters.routeGroup) items = items.filter((item) => item.routeGroup === filters.routeGroup);
  if (filters.type) items = items.filter((item) => item.type === filters.type);
  if (filters.search) items = items.filter((item) => [item.id, item.type, item.routeGroup, item.actorRole, item.actorId, item.actorName, item.action, item.resourceType, item.resourceId, item.assetId, item.targetRecordType, item.targetRecordId, item.targetField, ...(item.changedFields || []), item.outcome]
    .some((value) => String(value || '').toLowerCase().includes(filters.search)));
  items.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt) || right.id.localeCompare(left.id));
  return items;
};

export const getAdminActivityHistory = asyncHandler(async (req, res) => {
  if (req.user?.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Master Admin access is required.', [], 'FORBIDDEN');
  }

  const page = readInteger(req.query.page, 'page', 1);
  const pageSize = readInteger(req.query.pageSize, 'pageSize', 25, { maximum: MAX_PAGE_SIZE });
  const filters = readActivityFilters(req.query);
  let items;
  let totalItems;
  let source;

  if (isMongoConnected()) {
    ({ items, totalItems } = await readMongoActivityPage({ filters, page, pageSize }));
    source = 'mongodb';
  } else {
    pruneLocalActivityLogs();
    const filtered = filterLocalActivityEvents(memoryStore.activityLogs || [], filters);
    totalItems = filtered.length;
    const start = (page - 1) * pageSize;
    items = filtered.slice(start, start + pageSize);
    source = 'local-mutation-buffer';
  }

  const totalPages = Math.ceil(totalItems / pageSize);
  return res.json(new ApiResponse(200, {
    items,
    pagination: { page, pageSize, totalItems, totalPages },
    source,
    retentionDays: ACTIVITY_RETENTION_DAYS,
    coverage: 'Successful logins/logout and authenticated POST, PUT, PATCH and DELETE API mutations are recorded except public contact submissions, non-persistent Jyotisha calculations, and AI-generation requests. Authenticated basic and advanced numerology calculations are recorded with an opaque actor ID, route/action, timestamp, and outcome only; request birth data, request bodies, and calculation results are never stored. Account Jyotisha saved-report list/open and successful PDF-download events are also recorded. Guest session creation, credential-verified Kundali save/list/open/delete, successful guest PDF downloads, and guest account conversion are also recorded. Other read-only routes, downloads, and guest requests are excluded. Actor, action, record reference and changed field names are retained for other mutations; request values, query strings, IP addresses and credentials are never stored. Mongo writes retry three times; persistent failures are logged and may leave an event missing.',
  }));
});
