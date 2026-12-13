import rateLimit from 'express-rate-limit';
import { isMongoConnected } from '../config/db.js';
import { ActivityEvent } from '../models/ActivityEvent.model.js';
import { GuestSession } from '../models/GuestSession.model.js';
import { ACTIVITY_RETENTION_DAYS, pruneLocalActivityLogs } from '../services/activity-log.service.js';
import { issueGuestSession, recordGuestActivity } from '../services/guest-session.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { persistLocalStore } from '../utils/localStore.js';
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

const isGuestPublicId = (value) => typeof value === 'string' && /^gst_[0-9a-f-]{36}$/i.test(value);
const dateToIso = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};
const getGuestPdfAssignment = (session) => {
  const pdfAccess = session.pdfAccess || {};
  return {
    guestId: session.publicId,
    status: session.status,
    sessionExpiresAt: dateToIso(session.expiresAt),
    pdfAccess: {
      enabled: pdfAccess.enabled === true,
      allowedFields: Array.isArray(pdfAccess.allowedFields) ? pdfAccess.allowedFields : [],
      expiresAt: dateToIso(pdfAccess.expiresAt),
      downloadLimit: Number.isInteger(pdfAccess.downloadLimit) ? pdfAccess.downloadLimit : null,
    },
  };
};

export const getAdminGuestPdfAccess = asyncHandler(async (req, res) => {
  if (!isGuestPublicId(req.params.guestId)) throw new ApiError(400, 'Enter a valid Guest ID.', [], 'INVALID_GUEST_ID');
  const session = isMongoConnected()
    ? await GuestSession.findOne({ publicId: req.params.guestId }).select('publicId status expiresAt pdfAccess').lean()
    : memoryStore.guestSessions.find((item) => item.publicId === req.params.guestId);
  if (!session) throw new ApiError(404, 'Guest session not found.', [], 'GUEST_SESSION_NOT_FOUND');
  return res.json(new ApiResponse(200, getGuestPdfAssignment(session)));
});

export const updateAdminGuestPdfAccess = asyncHandler(async (req, res) => {
  if (!isGuestPublicId(req.params.guestId)) throw new ApiError(400, 'Enter a valid Guest ID.', [], 'INVALID_GUEST_ID');
  const now = new Date();
  const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
  let session;
  if (isMongoConnected()) {
    session = await GuestSession.findOne({ publicId: req.params.guestId }).select('publicId status expiresAt').lean();
  } else {
    session = memoryStore.guestSessions.find((item) => item.publicId === req.params.guestId);
  }
  if (!session) throw new ApiError(404, 'Guest session not found.', [], 'GUEST_SESSION_NOT_FOUND');
  const sessionExpiry = new Date(session.expiresAt).getTime();
  if (session.status !== 'active' || !Number.isFinite(sessionExpiry) || sessionExpiry <= now.getTime()) {
    throw new ApiError(409, 'PDF access can be assigned only to an active, unexpired guest session.', [], 'GUEST_SESSION_NOT_ACTIVE');
  }
  if (req.body.enabled && expiresAt) {
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= now || expiresAt > new Date(session.expiresAt)) {
      throw new ApiError(400, 'PDF access expiry must be in the future and no later than the guest-session expiry.', [], 'INVALID_GUEST_PDF_EXPIRY');
    }
  }
  const pdfAccess = {
    enabled: req.body.enabled,
    allowedFields: req.body.enabled ? req.body.allowedFields : [],
    expiresAt: req.body.enabled ? expiresAt : null,
    downloadLimit: req.body.enabled ? (req.body.downloadLimit ?? null) : null,
    updatedBy: req.user.id,
    updatedAt: now,
  };

  if (isMongoConnected()) {
    const updated = await GuestSession.findOneAndUpdate({
      publicId: req.params.guestId,
      status: 'active',
      expiresAt: { $gt: now },
    }, { $set: { pdfAccess } }, { new: true, runValidators: true })
      .select('publicId status expiresAt pdfAccess').lean();
    if (!updated) throw new ApiError(409, 'Guest session expired or changed while updating PDF access.', [], 'GUEST_SESSION_NOT_ACTIVE');
    return res.json(new ApiResponse(200, getGuestPdfAssignment(updated), 'Guest PDF assignment updated.'));
  }

  const current = memoryStore.guestSessions.find((item) => item.publicId === req.params.guestId);
  if (!current || current.status !== 'active' || new Date(current.expiresAt).getTime() <= now.getTime()) {
    throw new ApiError(409, 'Guest session expired or changed while updating PDF access.', [], 'GUEST_SESSION_NOT_ACTIVE');
  }
  current.pdfAccess = { ...pdfAccess, expiresAt: expiresAt?.toISOString() || null, updatedAt: now.toISOString() };
  current.updatedAt = now.toISOString();
  persistLocalStore();
  return res.json(new ApiResponse(200, getGuestPdfAssignment(current), 'Guest PDF assignment updated.'));
});
