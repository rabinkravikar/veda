import { isMongoConnected } from '../config/db.js';
import { ALL_ROLES, ROLES } from '../config/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACTIVITY_RETENTION_DAYS, pruneLocalActivityLogs } from '../services/activity-log.service.js';
import { memoryStore } from '../utils/seedData.js';

const MAX_PAGE_SIZE = 100;
const ALLOWED_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_ACTIVITY_ROLES = new Set([...ALL_ROLES, 'scholar', 'anonymous']);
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
  return {
    id,
    type: `${method.toLowerCase()}:${routeGroup}`,
    method,
    routeGroup,
    actorRole,
    actorId: normalizeActorId(event?.actorId),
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

export const getAdminActivityHistory = asyncHandler(async (req, res) => {
  if (req.user?.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Master Admin access is required.', [], 'FORBIDDEN');
  }
  if (isMongoConnected()) {
    throw new ApiError(503, 'Persistent activity history is not configured for MongoDB mode. The current audit feed is available only from the local activity buffer.', [], 'ACTIVITY_HISTORY_UNAVAILABLE');
  }

  const page = readInteger(req.query.page, 'page', 1);
  const pageSize = readInteger(req.query.pageSize, 'pageSize', 25, { maximum: MAX_PAGE_SIZE });
  const from = readDate(req.query.from, 'from', 'start');
  const to = readDate(req.query.to, 'to', 'end');
  if (from !== null && to !== null && from > to) throw badQuery('date range', 'The start date must be on or before the end date.');

  const actorRole = readEnumFilter(req.query.actorRole, 'actorRole', ALLOWED_ACTIVITY_ROLES);
  const outcome = readEnumFilter(req.query.outcome, 'outcome', ALLOWED_OUTCOMES);
  const routeGroup = req.query.routeGroup === undefined || req.query.routeGroup === ''
    ? ''
    : String(req.query.routeGroup).trim().toLowerCase();
  if (routeGroup && !SAFE_ROUTE.test(routeGroup)) throw badQuery('routeGroup', 'Use a valid module name.');
  const type = req.query.type === undefined || req.query.type === '' ? '' : String(req.query.type).trim().toLowerCase();
  if (type && !/^(post|put|patch|delete):[a-z][a-z0-9_-]{0,40}$/.test(type)) throw badQuery('type', 'Use a valid event type.');
  const search = req.query.search === undefined ? '' : String(req.query.search).trim().toLowerCase();
  if (search.length > 80 || /[\u0000-\u001f\u007f]/.test(search)) throw badQuery('search', 'Use at most 80 printable characters.');

  pruneLocalActivityLogs();
  let items = (memoryStore.activityLogs || []).map(projectSafeActivityEvent).filter(Boolean);
  if (from !== null) items = items.filter((item) => Date.parse(item.createdAt) >= from);
  if (to !== null) items = items.filter((item) => Date.parse(item.createdAt) <= to);
  if (actorRole) items = items.filter((item) => item.actorRole === actorRole);
  if (outcome) items = items.filter((item) => item.outcome === outcome);
  if (routeGroup) items = items.filter((item) => item.routeGroup === routeGroup);
  if (type) items = items.filter((item) => item.type === type);
  if (search) items = items.filter((item) => [item.id, item.type, item.routeGroup, item.actorRole, item.actorId, item.outcome].some((value) => String(value || '').toLowerCase().includes(search)));
  items.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt) || right.id.localeCompare(left.id));

  const totalItems = items.length;
  const totalPages = Math.ceil(totalItems / pageSize);
  const start = (page - 1) * pageSize;
  items = items.slice(start, start + pageSize);

  return res.json(new ApiResponse(200, {
    items,
    pagination: { page, pageSize, totalItems, totalPages },
    source: 'local-mutation-buffer',
    retentionDays: ACTIVITY_RETENTION_DAYS,
    coverage: 'POST, PUT, PATCH and DELETE API requests only; login, report views/downloads, guest activity and MongoDB audit storage are not included.',
  }));
});
