import { isMongoConnected } from '../config/db.js';
import { ActivityEvent } from '../models/ActivityEvent.model.js';
import { ACTIVITY_RETENTION_DAYS, pruneLocalActivityLogs } from '../services/activity-log.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

const MAX_ACTIVITY_ITEMS = 100;
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SAFE_ROUTE = /^[a-z][a-z0-9_-]{0,40}$/i;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_OUTCOMES = new Set(['success', 'denied_or_failed']);
const RETENTION_MS = ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const projectPersonalActivityEvent = (event) => {
  const id = String(event?._id || '');
  const method = String(event?.method || '').toUpperCase();
  const createdAtMs = Date.parse(event?.createdAt);
  if (!SAFE_ID.test(id) || !ALLOWED_METHODS.has(method) || !Number.isFinite(createdAtMs)) return null;
  const routeGroup = SAFE_ROUTE.test(String(event?.routeGroup || '')) ? String(event.routeGroup).toLowerCase() : 'other';
  const action = /^[a-z][a-z0-9_-]{0,39}$/.test(String(event?.action || '')) ? String(event.action) : '';
  const resourceType = SAFE_ROUTE.test(String(event?.resourceType || '')) ? String(event.resourceType).toLowerCase() : '';
  const outcome = ALLOWED_OUTCOMES.has(String(event?.outcome || '')) ? String(event.outcome) : 'unknown';
  return {
    id,
    type: `${method.toLowerCase()}:${routeGroup}`,
    routeGroup,
    action,
    resourceType,
    outcome,
    createdAt: new Date(createdAtMs).toISOString(),
  };
};

export const buildPersonalActivityFilter = (actorId, now = new Date()) => ({
  actorId,
  createdAt: { $gte: new Date(now.getTime() - RETENTION_MS) },
});

export const readMongoPersonalActivityHistory = async ({ actorId, now = new Date(), ActivityEventModel = ActivityEvent } = {}) => {
  const records = await ActivityEventModel.find(buildPersonalActivityFilter(actorId, now))
    .sort({ createdAt: -1, _id: -1 })
    .limit(MAX_ACTIVITY_ITEMS)
    .lean();
  return records.map(projectPersonalActivityEvent).filter(Boolean);
};

export const getMyActivityHistory = asyncHandler(async (req, res) => {
  const actorId = String(req.user?.id || '');
  if (!SAFE_ID.test(actorId)) throw new ApiError(401, 'A valid authenticated account is required.', [], 'UNAUTHORIZED');

  const now = new Date();
  let items;
  if (isMongoConnected()) {
    items = await readMongoPersonalActivityHistory({ actorId, now });
  } else {
    pruneLocalActivityLogs(now);
    items = (memoryStore.activityLogs || [])
      .filter((event) => event.actorId === actorId)
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt) || String(right._id).localeCompare(String(left._id)))
      .slice(0, MAX_ACTIVITY_ITEMS)
      .map(projectPersonalActivityEvent)
      .filter(Boolean);
  }

  return res.json(new ApiResponse(200, {
    items,
    retentionDays: ACTIVITY_RETENTION_DAYS,
    maxItems: MAX_ACTIVITY_ITEMS,
  }));
});
