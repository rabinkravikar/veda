import { randomUUID } from 'node:crypto';
import { ALL_ROLES } from '../config/roles.js';
import { ActivityEvent } from '../models/ActivityEvent.model.js';
import { memoryStore } from '../utils/seedData.js';

const ALLOWED_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_ROLES = new Set([...ALL_ROLES, 'scholar']);
const MAX_ACTIVITY_EVENTS = 1000;
export const ACTIVITY_RETENTION_DAYS = 90;
const ACTIVITY_RETENTION_MS = ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const normalizeDate = (value) => {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value ?? Date.now());
  return Number.isFinite(date.getTime()) ? date : new Date();
};

const buildMutationActivityEvent = ({ method, routeGroup, actorRole, actorId, statusCode, at = new Date() } = {}) => {
  const normalizedMethod = String(method || '').toUpperCase();
  if (!ALLOWED_METHODS.has(normalizedMethod)) return null;
  const safeRouteGroup = /^[a-z][a-z0-9_-]{0,40}$/i.test(String(routeGroup || '')) ? String(routeGroup).toLowerCase() : 'other';
  const safeRole = ALLOWED_ROLES.has(String(actorRole || '')) ? String(actorRole) : 'anonymous';
  const safeActorId = typeof actorId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(actorId.trim()) ? actorId.trim() : null;
  const event = {
    _id: `activity_${randomUUID()}`,
    type: `${normalizedMethod.toLowerCase()}:${safeRouteGroup}`,
    method: normalizedMethod,
    routeGroup: safeRouteGroup,
    actorRole: safeRole,
    outcome: Number(statusCode) >= 200 && Number(statusCode) < 400 ? 'success' : 'denied_or_failed',
    createdAt: normalizeDate(at).toISOString(),
  };
  if (safeActorId) event.actorId = safeActorId;
  return event;
};

export const pruneLocalActivityLogs = (now = new Date()) => {
  const cutoff = normalizeDate(now).getTime() - ACTIVITY_RETENTION_MS;
  memoryStore.activityLogs ||= [];
  memoryStore.activityLogs = memoryStore.activityLogs.filter((event) => {
    const createdAt = Date.parse(event?.createdAt);
    return Number.isFinite(createdAt) && createdAt >= cutoff;
  });
  memoryStore.activityLogs.splice(MAX_ACTIVITY_EVENTS);
  return memoryStore.activityLogs.length;
};

export const recordLocalMutationActivity = (input = {}) => {
  const event = buildMutationActivityEvent(input);
  if (!event) return null;
  memoryStore.activityLogs ||= [];
  memoryStore.activityLogs.unshift(event);
  pruneLocalActivityLogs(normalizeDate(input.at));
  return event;
};

export const recordMongoMutationActivity = async (input = {}, ActivityEventModel = ActivityEvent) => {
  const event = buildMutationActivityEvent(input);
  if (!event) return null;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await ActivityEventModel.create(event);
      return event;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
    }
  }
  throw lastError;
};
