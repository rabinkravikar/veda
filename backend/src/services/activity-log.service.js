import { randomUUID } from 'node:crypto';
import { ALL_ROLES } from '../config/roles.js';
import { memoryStore } from '../utils/seedData.js';

const ALLOWED_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_ROLES = new Set([...ALL_ROLES, 'scholar']);
const MAX_ACTIVITY_EVENTS = 1000;
export const ACTIVITY_RETENTION_DAYS = 90;
const ACTIVITY_RETENTION_MS = ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const pruneLocalActivityLogs = (now = new Date()) => {
  const cutoff = now.getTime() - ACTIVITY_RETENTION_MS;
  memoryStore.activityLogs ||= [];
  memoryStore.activityLogs = memoryStore.activityLogs.filter((event) => {
    const createdAt = Date.parse(event?.createdAt);
    return Number.isFinite(createdAt) && createdAt >= cutoff;
  });
  memoryStore.activityLogs.splice(MAX_ACTIVITY_EVENTS);
  return memoryStore.activityLogs.length;
};

export const recordLocalMutationActivity = ({ method, routeGroup, actorRole, actorId, statusCode, at = new Date() } = {}) => {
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
    createdAt: (at instanceof Date ? at : new Date(at)).toISOString(),
  };
  if (safeActorId) event.actorId = safeActorId;
  memoryStore.activityLogs ||= [];
  memoryStore.activityLogs.unshift(event);
  pruneLocalActivityLogs(at instanceof Date ? at : new Date(at));
  return event;
};
