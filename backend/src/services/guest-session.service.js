import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { GuestSession } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { recordLocalMutationActivity, recordMongoMutationActivity } from './activity-log.service.js';

export const GUEST_SESSION_DURATION_MS = 90 * 24 * 60 * 60 * 1000;
const GUEST_WRITE_LOCK_MS = 5 * 60 * 1000;
const credentialPattern = /^[A-Za-z0-9_-]{40,128}$/;

export const recordGuestActivity = async (guestSession, {
  method = 'POST', action, resourceType = 'guest_session', resourceId = '', statusCode = 200,
} = {}) => {
  const actorId = String(guestSession?.publicId || '');
  if (!actorId) return null;
  const activity = { method, routeGroup: 'guest', actorRole: 'guest', actorId, actorName: 'Guest', action, resourceType, resourceId, statusCode };
  try {
    if (isMongoConnected()) return await recordMongoMutationActivity(activity);
    const event = recordLocalMutationActivity(activity);
    persistLocalStore();
    return event;
  } catch {
    console.error('[Audit] Guest activity write failed; this event may be missing.');
    return null;
  }
};

export const hashGuestCredential = (credential) => createHash('sha256').update(String(credential)).digest('hex');
export const isGuestCredentialShape = (credential) => typeof credential === 'string' && credentialPattern.test(credential);

export const findGuestSessionByCredential = async (credential) => {
  if (!isGuestCredentialShape(credential)) return null;
  const credentialHash = hashGuestCredential(credential);
  if (isMongoConnected()) {
    return GuestSession.findOne({ credentialHash }).select('_id publicId status expiresAt lastActiveAt convertedTo convertedAt writeLockUntil pdfAccess').lean();
  }
  return memoryStore.guestSessions.find((session) => session.credentialHash === credentialHash) || null;
};

export const issueGuestSession = async () => {
  const credential = randomBytes(32).toString('base64url');
  const publicId = `gst_${randomUUID()}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + GUEST_SESSION_DURATION_MS);
  const sessionData = {
    publicId,
    credentialHash: hashGuestCredential(credential),
    status: 'active',
    expiresAt,
    lastActiveAt: now,
    writeLockToken: null,
    writeLockUntil: null,
    pdfAccess: { enabled: false, allowedFields: [], expiresAt: null, downloadLimit: null, updatedBy: null, updatedAt: null },
  };

  let session;
  if (isMongoConnected()) {
    session = await GuestSession.create(sessionData);
  } else {
    session = {
      _id: `gs_${randomUUID()}`,
      ...sessionData,
      expiresAt: expiresAt.toISOString(),
      lastActiveAt: now.toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    memoryStore.guestSessions.unshift(session);
    persistLocalStore();
  }

  return {
    guestId: publicId,
    credential,
    expiresAt: expiresAt.toISOString(),
  };
};

export const requireActiveGuestSession = (session) => {
  if (!session || session.status !== 'active') {
    throw new ApiError(401, 'This guest session is no longer active.', [], 'GUEST_SESSION_INACTIVE');
  }
  const expiry = new Date(session.expiresAt).getTime();
  if (!Number.isFinite(expiry) || expiry <= Date.now()) {
    throw new ApiError(410, 'This guest session has expired. Its saved records remain stored; use the original credential during account registration to transfer them.', [], 'GUEST_SESSION_EXPIRED');
  }
  return session;
};

// Expiry closes anonymous access, but a guest who still holds the original
// high-entropy proof can convert the stored records instead of orphaning them.
export const requireConvertibleGuestSession = (session) => {
  if (!session || session.status !== 'active') {
    throw new ApiError(401, 'This guest-session credential is invalid or has already been converted.', [], 'GUEST_SESSION_INACTIVE');
  }
  return session;
};

export const withGuestWriteLock = async (session, operation) => {
  const now = new Date();
  const lockToken = randomUUID();
  const lockUntil = new Date(now.getTime() + GUEST_WRITE_LOCK_MS);
  let localSession;

  if (isMongoConnected()) {
    const acquired = await GuestSession.findOneAndUpdate({
      _id: session._id,
      status: 'active',
      expiresAt: { $gt: now },
      $or: [{ writeLockUntil: null }, { writeLockUntil: { $lte: now } }],
    }, {
      $set: { writeLockToken: lockToken, writeLockUntil: lockUntil, lastActiveAt: now },
    }, { new: true }).select('_id publicId status expiresAt');
    if (!acquired) {
      const current = await GuestSession.findById(session._id).select('status expiresAt writeLockUntil').lean();
      requireActiveGuestSession(current);
      throw new ApiError(409, 'Another guest-session save is still in progress. Retry shortly.', [], 'GUEST_SESSION_BUSY');
    }
  } else {
    localSession = memoryStore.guestSessions.find((item) => String(item._id) === String(session._id));
    requireActiveGuestSession(localSession);
    const lockUntilTime = localSession.writeLockUntil ? new Date(localSession.writeLockUntil).getTime() : 0;
    if (localSession.writeLockToken && lockUntilTime > now.getTime()) {
      throw new ApiError(409, 'Another guest-session save is still in progress. Retry shortly.', [], 'GUEST_SESSION_BUSY');
    }
    localSession.writeLockToken = lockToken;
    localSession.writeLockUntil = lockUntil.toISOString();
    localSession.lastActiveAt = now.toISOString();
    localSession.updatedAt = now.toISOString();
    persistLocalStore();
  }

  try {
    return await operation();
  } finally {
    if (isMongoConnected()) {
      await GuestSession.updateOne({ _id: session._id, writeLockToken: lockToken }, {
        $set: { writeLockToken: null, writeLockUntil: null, lastActiveAt: new Date() },
      });
    } else if (localSession?.writeLockToken === lockToken) {
      localSession.writeLockToken = null;
      localSession.writeLockUntil = null;
      localSession.lastActiveAt = new Date().toISOString();
      localSession.updatedAt = localSession.lastActiveAt;
      persistLocalStore();
    }
  }
};
