import rateLimit from 'express-rate-limit';
import { isMongoConnected } from '../config/db.js';
import { ActivityEvent } from '../models/ActivityEvent.model.js';
import { ACTIVITY_RETENTION_DAYS, pruneLocalActivityLogs } from '../services/activity-log.service.js';
import { issueGuestSession, recordGuestActivity } from '../services/guest-session.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const guestSessionCreationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { statusCode: 429, message: 'Too many guest sessions were requested. Try again later.' },
});

export const createGuestSession = asyncHandler(async (_req, res) => {
  const session = await issueGuestSession();
  await recordGuestActivity({ publicId: session.guestId }, {
    method: 'POST', action: 'session_created', resourceType: 'guest_session', resourceId: session.guestId, statusCode: 201,
  });
  return res.status(201).json(new ApiResponse(201, session, 'Guest session created. Save this credential securely in this browser; it is shown only once.'));
});

const projectGuestActivity = (event) => {
  const createdAt = Date.parse(event?.createdAt);
  const id = String(event?._id || '');
  if (!Number.isFinite(createdAt) || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
  return {
    id,
    action: String(event.action || ''),
    resourceType: String(event.resourceType || ''),
    ...(typeof event.resourceId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(event.resourceId) ? { resourceId: event.resourceId } : {}),
    outcome: event.outcome === 'denied_or_failed' ? 'denied_or_failed' : 'success',
    createdAt: new Date(createdAt).toISOString(),
  };
};

export const getGuestSessionActivity = asyncHandler(async (req, res) => {
  const actorId = String(req.guestSession.publicId);
  let records;
  if (isMongoConnected()) {
    const cutoff = new Date(Date.now() - ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    records = await ActivityEvent.find({ actorId, actorRole: 'guest', createdAt: { $gte: cutoff } }).sort({ createdAt: -1, _id: -1 }).limit(100).lean();
  } else {
    pruneLocalActivityLogs();
    records = (memoryStore.activityLogs || [])
      .filter((event) => event.actorRole === 'guest' && event.actorId === actorId)
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt) || String(right._id).localeCompare(String(left._id)))
      .slice(0, 100);
  }
  const items = records.map(projectGuestActivity).filter(Boolean);
  return res.json(new ApiResponse(200, { items, retentionDays: ACTIVITY_RETENTION_DAYS }));
});
