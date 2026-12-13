import { randomUUID } from 'node:crypto';
import { ALL_ROLES } from '../config/roles.js';
import { ActivityEvent } from '../models/ActivityEvent.model.js';
import { memoryStore } from '../utils/seedData.js';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_ROLES = new Set([...ALL_ROLES, 'scholar', 'guest']);
const MAX_ACTIVITY_EVENTS = 1000;
export const ACTIVITY_RETENTION_DAYS = 90;
const ACTIVITY_RETENTION_MS = ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const normalizeDate = (value) => {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value ?? Date.now());
  return Number.isFinite(date.getTime()) ? date : new Date();
};

const buildMutationActivityEvent = ({ method, routeGroup, actorRole, actorId, actorName, action, resourceType, resourceId, changedFields, assetId, targetRecordType, targetRecordId, targetField, statusCode, at = new Date() } = {}) => {
  const normalizedMethod = String(method || '').toUpperCase();
  const safeRouteGroup = /^[a-z][a-z0-9_-]{0,40}$/i.test(String(routeGroup || '')) ? String(routeGroup).toLowerCase() : 'other';
  const safeRole = ALLOWED_ROLES.has(String(actorRole || '')) ? String(actorRole) : 'anonymous';
  const guestRead = normalizedMethod === 'GET' && safeRouteGroup === 'guest' && safeRole === 'guest';
  if (!MUTATION_METHODS.has(normalizedMethod) && !guestRead) return null;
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
  const safeActorName = String(actorName || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 160);
  if (safeActorName) event.actorName = safeActorName;
  if (/^[a-z][a-z0-9_-]{0,39}$/.test(String(action || ''))) event.action = String(action);
  if (typeof resourceType === 'string' && /^[a-z][a-z0-9_-]{0,79}$/i.test(resourceType)) event.resourceType = resourceType.toLowerCase();
  if (typeof resourceId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(resourceId)) event.resourceId = resourceId;
  if (typeof assetId === 'string' && /^[a-f0-9-]{36}$/i.test(assetId)
    && typeof targetRecordType === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(targetRecordType)
    && typeof targetRecordId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(targetRecordId)
    && typeof targetField === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(targetField)) {
    event.assetId = assetId;
    event.targetRecordType = targetRecordType.toLowerCase();
    event.targetRecordId = targetRecordId;
    event.targetField = targetField;
  }
  if (Array.isArray(changedFields)) {
    event.changedFields = [...new Set(changedFields.filter((field) => typeof field === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(field) && !/(password|secret|token|authorization|card|cvv|otp)/i.test(field)))].slice(0, 30);
  }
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
