import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { ROLES } from '../config/roles.js';
import { Membership, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signAccessToken } from '../utils/jwt.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const sanitizeUser = (user) => {
  if (!user) return null;
  const raw = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete raw.passwordHash;
  return raw;
};

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone, preferredLanguage } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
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
    passwordHash,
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
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  if (isMongoConnected()) {
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new ApiError(401, 'Invalid email or password.', [], 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) {
      throw new ApiError(403, 'This account has been deactivated.', [], 'ACCOUNT_DISABLED');
    }
    user.lastLoginAt = new Date();
    await user.save();
    const token = signAccessToken(user);
    return res.status(200).json(
      new ApiResponse(200, { user: sanitizeUser(user), accessToken: token }, 'Signed in successfully')
    );
  }

  const user = memoryStore.users.find((candidate) => candidate.email === normalizedEmail);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Invalid email or password.', [], 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'This account has been deactivated.', [], 'ACCOUNT_DISABLED');
  }
  user.lastLoginAt = new Date().toISOString();
  persistLocalStore();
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
