import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';
import { disconnectUserSockets } from '../config/socket.js';
import { ROLES } from '../config/roles.js';
import { GuestSession, JyotishaReport, Membership, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { jyotishaReportOwnerMongoFilter, matchesJyotishaReportOwner } from '../utils/jyotisha-report-owner.js';
import { signAccessToken } from '../utils/jwt.js';
import { authVersionFilter, getAuthVersion, incrementAuthVersion } from '../utils/auth-version.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { findAvailableUsername, isValidUsername, normalizeUsername, usernameFromEmail } from '../utils/username.js';
import { findGuestSessionByCredential, hashGuestCredential, recordGuestActivity, requireConvertibleGuestSession } from '../services/guest-session.service.js';

const sanitizeUser = (user) => {
  if (!user) return null;
  const raw = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete raw.passwordHash;
  return raw;
};

const usernameExists = async (username) => {
  if (isMongoConnected()) return Boolean(await User.exists({ username }));
  return memoryStore.users.some((candidate) => normalizeUsername(candidate.username) === username);
};

const resolveUsername = async (requestedUsername, email) => {
  const normalizedRequested = normalizeUsername(requestedUsername);
  if (normalizedRequested) {
    if (!isValidUsername(normalizedRequested)) {
      throw new ApiError(400, 'Username must be 3–20 characters and use letters, numbers, dots, underscores, or hyphens.', [], 'INVALID_USERNAME');
    }
    if (await usernameExists(normalizedRequested)) {
      throw new ApiError(409, 'That username is already in use.', [], 'USERNAME_EXISTS');
    }
    return normalizedRequested;
  }
  return findAvailableUsername(usernameFromEmail(email), usernameExists);
};

const guestReportQuotaAssignments = (reports) => {
  if (reports.length > 100) {
    throw new ApiError(409, 'Guest Kundalis exceed the account transfer limit. No records were transferred.', [], 'GUEST_REPORT_LIMIT_EXCEEDED');
  }
  const usedSlots = new Set();
  const assignments = new Map();
  for (const report of reports) {
    let slot = Number.isInteger(report.guestQuotaSlot) && report.guestQuotaSlot >= 0 && report.guestQuotaSlot < 100 && !usedSlots.has(report.guestQuotaSlot)
      ? report.guestQuotaSlot
      : null;
    if (slot === null) {
      slot = 0;
      while (usedSlots.has(slot) && slot < 100) slot += 1;
    }
    if (slot >= 100) {
      throw new ApiError(409, 'Guest Kundali quota slots could not be reconciled. No records were transferred.', [], 'GUEST_CONVERSION_CONFLICT');
    }
    usedSlots.add(slot);
    assignments.set(String(report._id), slot);
  }
  return assignments;
};

const convertMongoGuestToAccount = async ({ credential, accountFields, startedAt }) => {
  const userId = new mongoose.Types.ObjectId();
  const dbSession = await mongoose.startSession();
  let created;
  let guestConversion;
  try {
    await dbSession.withTransaction(async () => {
      const now = new Date();
      const guest = await GuestSession.findOneAndUpdate({
        credentialHash: hashGuestCredential(credential),
        status: 'active',
        $or: [{ writeLockUntil: null }, { writeLockUntil: { $lte: now } }],
      }, {
        $set: { status: 'converting', writeLockToken: null, writeLockUntil: null },
      }, { new: true, session: dbSession }).select('publicId');

      if (!guest) {
        const current = await GuestSession.findOne({ credentialHash: hashGuestCredential(credential) })
          .select('status expiresAt writeLockUntil').session(dbSession).lean();
        requireConvertibleGuestSession(current);
        throw new ApiError(409, 'A guest Kundali save is still being finalized. Retry account creation shortly.', [], 'GUEST_SESSION_BUSY');
      }

      [created] = await User.create([{ _id: userId, ...accountFields }], { session: dbSession });
      await Membership.create([{
        user: userId,
        planSlug: 'free',
        status: 'active',
        paymentStatus: 'not_required',
        amount: 0,
        currency: 'USD',
        startedAt,
      }], { session: dbSession });

      const guestReportFilter = jyotishaReportOwnerMongoFilter('guest', guest._id);
      const reports = await JyotishaReport.find(guestReportFilter)
        .select('_id guestQuotaSlot').sort({ _id: 1 }).session(dbSession).lean();
      const quotaAssignments = guestReportQuotaAssignments(reports);
      for (const report of reports) {
        const transferred = await JyotishaReport.updateOne({ _id: report._id, ...guestReportFilter }, {
          $set: { user: userId, quotaSlot: quotaAssignments.get(String(report._id)), originGuestId: guest.publicId },
          $unset: { guestSession: '', guestQuotaSlot: '' },
        }, { session: dbSession });
        if (transferred.modifiedCount !== 1) {
          throw new ApiError(409, 'A saved guest Kundali changed during account conversion. Retry registration.', [], 'GUEST_CONVERSION_CONFLICT');
        }
      }

      const finalized = await GuestSession.updateOne({ _id: guest._id, status: 'converting' }, {
        $set: { status: 'converted', convertedTo: userId, convertedAt: now, lastActiveAt: now },
      }, { session: dbSession });
      if (finalized.modifiedCount !== 1) {
        throw new ApiError(409, 'Guest-session conversion could not be finalized. Retry registration.', [], 'GUEST_CONVERSION_CONFLICT');
      }
      guestConversion = { converted: true, guestId: guest.publicId, transferredRecords: reports.length };
    });
    return { created, guestConversion };
  } finally {
    await dbSession.endSession();
  }
};

const recoverCompletedGuestRegistration = async ({ credential, account, password }) => {
  if (!credential || !account) return null;
  const credentialHash = hashGuestCredential(credential);
  let guestSession;
  if (isMongoConnected()) {
    guestSession = await GuestSession.findOne({
      credentialHash,
      status: 'converted',
      convertedTo: account._id,
    }).select('publicId');
    if (!guestSession || !(await account.comparePassword(password))) return null;
    return guestSession;
  }

  guestSession = memoryStore.guestSessions.find((session) => session.credentialHash === credentialHash
    && session.status === 'converted'
    && String(session.convertedTo) === String(account._id));
  if (!guestSession || !account.passwordHash || !(await bcrypt.compare(password, account.passwordHash))) return null;
  return guestSession;
};

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, username: requestedUsername, password, phone, preferredLanguage, guestSessionCredential } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  const safeRole = ROLES.USER;
  const startedAt = new Date();

  if (isMongoConnected()) {
    const existingQuery = User.findOne({ email: normalizedEmail });
    if (guestSessionCredential) existingQuery.select('+passwordHash');
    const existing = await existingQuery;
    if (existing) {
      const convertedGuest = await recoverCompletedGuestRegistration({ credential: guestSessionCredential, account: existing, password });
      if (convertedGuest) {
        if (!existing.isActive) throw new ApiError(403, 'This account has been deactivated.', [], 'ACCOUNT_DISABLED');
        existing.lastLoginAt = new Date();
        await existing.save();
        req.auditActor = { id: String(existing._id), role: existing.role, fullName: existing.fullName };
        const token = signAccessToken(existing);
        return res.status(200).json(new ApiResponse(200, {
          user: sanitizeUser(existing),
          accessToken: token,
          guestConversion: { converted: true, guestId: convertedGuest.publicId, transferredRecords: 0, replayed: true },
        }, 'Previous guest conversion recovered'));
      }
      throw new ApiError(409, 'An account with this email already exists.', [], 'EMAIL_EXISTS');
    }

    const username = await resolveUsername(requestedUsername, normalizedEmail);
    const passwordHash = await bcrypt.hash(password, 12);
    const accountFields = {
      fullName,
      email: normalizedEmail,
      username,
      passwordHash,
      phone,
      role: safeRole,
      preferredLanguage: preferredLanguage || 'en',
      isVerified: false,
      membership: { planSlug: 'free', status: 'active', startedAt, expiresAt: null },
      lastLoginAt: startedAt,
    };
    let created;
    let guestConversion;
    if (guestSessionCredential) {
      ({ created, guestConversion } = await convertMongoGuestToAccount({
        credential: guestSessionCredential,
        accountFields,
        startedAt,
      }));
    } else {
      created = await User.create(accountFields);
      await Membership.create({
        user: created._id,
        planSlug: 'free',
        status: 'active',
        paymentStatus: 'not_required',
        amount: 0,
        currency: 'USD',
        startedAt,
      });
    }

    if (guestConversion?.converted) {
      await recordGuestActivity({ publicId: guestConversion.guestId }, {
        method: 'POST', action: 'guest_records_transferred', resourceType: 'guest_session', resourceId: guestConversion.guestId, statusCode: 201,
      });
    }
    const token = signAccessToken(created);
    return res.status(201).json(
      new ApiResponse(201, { user: sanitizeUser(created), accessToken: token, ...(guestConversion ? { guestConversion } : {}) }, 'Registration successful')
    );
  }

  const exists = memoryStore.users.find((user) => user.email === normalizedEmail);
  if (exists) {
    const convertedGuest = await recoverCompletedGuestRegistration({ credential: guestSessionCredential, account: exists, password });
    if (convertedGuest) {
      if (!exists.isActive) throw new ApiError(403, 'This account has been deactivated.', [], 'ACCOUNT_DISABLED');
      exists.lastLoginAt = new Date().toISOString();
      persistLocalStore();
      req.auditActor = { id: String(exists._id), role: exists.role, fullName: exists.fullName };
      const token = signAccessToken(exists);
      return res.status(200).json(new ApiResponse(200, {
        user: sanitizeUser(exists),
        accessToken: token,
        guestConversion: { converted: true, guestId: convertedGuest.publicId, transferredRecords: 0, replayed: true },
      }, 'Previous guest conversion recovered'));
    }
    throw new ApiError(409, 'An account with this email already exists.', [], 'EMAIL_EXISTS');
  }

  const username = await resolveUsername(requestedUsername, normalizedEmail);
  const passwordHash = await bcrypt.hash(password, 12);
  let guestSession = null;
  if (guestSessionCredential) {
    guestSession = await findGuestSessionByCredential(guestSessionCredential);
    if (!guestSession) throw new ApiError(401, 'The guest-session credential is invalid.', [], 'GUEST_SESSION_INVALID');
    requireConvertibleGuestSession(guestSession);
    const guestLockUntil = guestSession.writeLockUntil ? new Date(guestSession.writeLockUntil).getTime() : 0;
    if (guestSession.writeLockToken && guestLockUntil > Date.now()) {
      throw new ApiError(409, 'A guest Kundali save is still being finalized. Retry account creation shortly.', [], 'GUEST_SESSION_BUSY');
    }
  }

  const userId = `u_${randomUUID()}`;
  const newUser = {
    _id: userId,
    fullName,
    email: normalizedEmail,
    username,
    passwordHash,
    authVersion: 0,
    phone: phone || '',
    role: safeRole,
    preferredLanguage: preferredLanguage || 'en',
    birthDetails: {
      dateOfBirth: '',
      timeOfBirth: '',
      placeOfBirth: '',
      timezone: '',
      rashi: '',
      nakshatra: '',
      gotra: '',
    },
    bookmarks: { scriptures: [], mantras: [], articles: [] },
    membership: { planSlug: 'free', status: 'active', startedAt: startedAt.toISOString(), expiresAt: null },
    isVerified: false,
    isActive: true,
    createdAt: startedAt.toISOString(),
  };
  const newMembership = {
    _id: `mem_${randomUUID()}`,
    user: userId,
    planSlug: 'free',
    status: 'active',
    paymentStatus: 'not_required',
    amount: 0,
    currency: 'USD',
    startedAt: startedAt.toISOString(),
    expiresAt: null,
  };
  const guestReports = guestSession
    ? memoryStore.jyotishaReports.filter((record) => matchesJyotishaReportOwner(record, 'guest', guestSession._id))
    : [];
  const quotaAssignments = guestSession ? guestReportQuotaAssignments(guestReports) : new Map();
  const reportSnapshots = guestReports.map((record) => ({ record, snapshot: { ...record } }));
  const guestSnapshot = guestSession ? { ...guestSession } : null;
  try {
    if (guestSession) {
      guestReports.forEach((record) => {
        record.user = userId;
        record.quotaSlot = quotaAssignments.get(String(record._id));
        record.originGuestId = guestSession.publicId;
        delete record.guestSession;
        delete record.guestQuotaSlot;
        record.updatedAt = startedAt.toISOString();
      });
      guestSession.status = 'converted';
      guestSession.convertedTo = userId;
      guestSession.convertedAt = startedAt.toISOString();
      guestSession.lastActiveAt = startedAt.toISOString();
      guestSession.writeLockToken = null;
      guestSession.writeLockUntil = null;
    }
    memoryStore.users.push(newUser);
    memoryStore.memberships.push(newMembership);
    persistLocalStore();
  } catch (error) {
    const userIndex = memoryStore.users.indexOf(newUser);
    if (userIndex >= 0) memoryStore.users.splice(userIndex, 1);
    const membershipIndex = memoryStore.memberships.indexOf(newMembership);
    if (membershipIndex >= 0) memoryStore.memberships.splice(membershipIndex, 1);
    reportSnapshots.forEach(({ record, snapshot }) => {
      for (const key of Object.keys(record)) delete record[key];
      Object.assign(record, snapshot);
    });
    if (guestSession && guestSnapshot) {
      for (const key of Object.keys(guestSession)) delete guestSession[key];
      Object.assign(guestSession, guestSnapshot);
    }
    throw error;
  }

  const token = signAccessToken(newUser);
  const guestConversion = guestSession ? {
    converted: true,
    guestId: guestSession.publicId,
    transferredRecords: guestReports.length,
  } : null;
  if (guestConversion) {
    await recordGuestActivity({ publicId: guestConversion.guestId }, {
      method: 'POST', action: 'guest_records_transferred', resourceType: 'guest_session', resourceId: guestConversion.guestId, statusCode: 201,
    });
  }
  return res.status(201).json(
    new ApiResponse(201, { user: sanitizeUser(newUser), accessToken: token, ...(guestConversion ? { guestConversion } : {}) }, 'Registration successful')
  );
});

export const login = asyncHandler(async (req, res) => {
  const { identifier, email: legacyEmail, password } = req.body;
  const normalizedIdentifier = String(identifier ?? legacyEmail ?? '').normalize('NFKC').trim().toLowerCase();
  const lookup = normalizedIdentifier.includes('@')
    ? { email: normalizedIdentifier }
    : { username: normalizeUsername(normalizedIdentifier) };

  if (isMongoConnected()) {
    const user = await User.findOne(lookup).select('+passwordHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new ApiError(401, 'Invalid email, username, or password.', [], 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) {
      throw new ApiError(403, 'This account has been deactivated.', [], 'ACCOUNT_DISABLED');
    }
    user.lastLoginAt = new Date();
    await user.save();
    req.auditActor = { id: String(user._id), role: user.role, fullName: user.fullName };
    const token = signAccessToken(user);
    return res.status(200).json(
      new ApiResponse(200, { user: sanitizeUser(user), accessToken: token }, 'Signed in successfully')
    );
  }

  const user = memoryStore.users.find((candidate) => (lookup.email
    ? candidate.email === lookup.email
    : normalizeUsername(candidate.username) === lookup.username));
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Invalid email, username, or password.', [], 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'This account has been deactivated.', [], 'ACCOUNT_DISABLED');
  }
  user.lastLoginAt = new Date().toISOString();
  persistLocalStore();
  req.auditActor = { id: String(user._id), role: user.role, fullName: user.fullName };
  const token = signAccessToken(user);
  return res.status(200).json(
    new ApiResponse(200, { user: sanitizeUser(user), accessToken: token }, 'Signed in successfully')
  );
});

export const getMe = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    return res.json(new ApiResponse(200, sanitizeUser(user)));
  }

  const user = memoryStore.users.find((candidate) => String(candidate._id) === String(req.user.id));
  if (!user) throw new ApiError(404, 'User not found');
  return res.json(new ApiResponse(200, sanitizeUser(user)));
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (isMongoConnected()) {
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) throw new ApiError(404, 'User not found.');
    if (getAuthVersion(user) !== req.authVersion) {
      throw new ApiError(401, 'This session is no longer valid. Please sign in again.', [], 'SESSION_REVOKED');
    }
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new ApiError(401, 'Current password is incorrect.', [], 'INVALID_CURRENT_PASSWORD');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updated = await User.findOneAndUpdate(
      { _id: user._id, passwordHash: user.passwordHash, ...authVersionFilter(req.authVersion) },
      { $set: { passwordHash }, $inc: { authVersion: 1 } },
      { new: true, runValidators: true }
    );
    if (!updated) throw new ApiError(409, 'Account credentials changed during this request. Sign in again.', [], 'CREDENTIALS_CHANGED');
    disconnectUserSockets(user._id);
    return res.json(new ApiResponse(200, null, 'Password updated. All existing sessions have been signed out.'));
  }

  const user = memoryStore.users.find((candidate) => String(candidate._id) === String(req.user.id));
  if (!user) throw new ApiError(404, 'User not found.');
  if (getAuthVersion(user) !== req.authVersion) {
    throw new ApiError(401, 'This session is no longer valid. Please sign in again.', [], 'SESSION_REVOKED');
  }
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(401, 'Current password is incorrect.', [], 'INVALID_CURRENT_PASSWORD');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  if (getAuthVersion(user) !== req.authVersion) {
    throw new ApiError(409, 'Account credentials changed during this request. Sign in again.', [], 'CREDENTIALS_CHANGED');
  }
  user.passwordHash = passwordHash;
  incrementAuthVersion(user);
  persistLocalStore();
  disconnectUserSockets(user._id);
  return res.json(new ApiResponse(200, null, 'Password updated. All existing sessions have been signed out.'));
});

export const logout = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    const result = await User.updateOne(
      { _id: req.user.id, ...authVersionFilter(req.authVersion) },
      { $inc: { authVersion: 1 } }
    );
    if (result.matchedCount !== 1) {
      throw new ApiError(401, 'This session is no longer valid. Please sign in again.', [], 'SESSION_REVOKED');
    }
    disconnectUserSockets(req.user.id);
    return res.json(new ApiResponse(200, null, 'Signed out. All existing sessions have been revoked.'));
  }

  const user = memoryStore.users.find((candidate) => String(candidate._id) === String(req.user.id));
  if (!user || getAuthVersion(user) !== req.authVersion) {
    throw new ApiError(401, 'This session is no longer valid. Please sign in again.', [], 'SESSION_REVOKED');
  }
  incrementAuthVersion(user);
  persistLocalStore();
  disconnectUserSockets(user._id);
  return res.json(new ApiResponse(200, null, 'Signed out. All existing sessions have been revoked.'));
});
