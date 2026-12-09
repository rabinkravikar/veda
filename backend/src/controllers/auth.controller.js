import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { disconnectUserSockets } from '../config/socket.js';
import { ROLES } from '../config/roles.js';
import { Membership, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signAccessToken } from '../utils/jwt.js';
import { authVersionFilter, getAuthVersion, incrementAuthVersion } from '../utils/auth-version.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { findAvailableUsername, isValidUsername, normalizeUsername, usernameFromEmail } from '../utils/username.js';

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

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, username: requestedUsername, password, phone, preferredLanguage } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  const username = await resolveUsername(requestedUsername, normalizedEmail);
  const passwordHash = await bcrypt.hash(password, 12);
  const safeRole = ROLES.USER;
  const startedAt = new Date();

  if (isMongoConnected()) {
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists.', [], 'EMAIL_EXISTS');
    }

    const created = await User.create({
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
    });
    await Membership.create({
      user: created._id,
      planSlug: 'free',
      status: 'active',
      paymentStatus: 'not_required',
      amount: 0,
      currency: 'USD',
      startedAt,
    });

    const token = signAccessToken(created);
    return res.status(201).json(
      new ApiResponse(201, { user: sanitizeUser(created), accessToken: token }, 'Registration successful')
    );
  }

  const exists = memoryStore.users.find((user) => user.email === normalizedEmail);
  if (exists) {
    throw new ApiError(409, 'An account with this email already exists.', [], 'EMAIL_EXISTS');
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
  memoryStore.users.push(newUser);
  memoryStore.memberships.push({
    _id: `mem_${randomUUID()}`,
    user: userId,
    planSlug: 'free',
    status: 'active',
    paymentStatus: 'not_required',
    amount: 0,
    currency: 'USD',
    startedAt: startedAt.toISOString(),
    expiresAt: null,
  });
  persistLocalStore();

  const token = signAccessToken(newUser);
  return res.status(201).json(
    new ApiResponse(201, { user: sanitizeUser(newUser), accessToken: token }, 'Registration successful')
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
