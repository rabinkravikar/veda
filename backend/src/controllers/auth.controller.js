import bcrypt from 'bcryptjs';
import { isMongoConnected } from '../config/db.js';
import { PRACTITIONER_ROLES, ROLES } from '../config/roles.js';
import { User, PanditProfile } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signAccessToken } from '../utils/jwt.js';
import { memoryStore } from '../utils/seedData.js';

const sanitizeUser = (u) => {
  if (!u) return null;
  const raw = typeof u.toObject === 'function' ? u.toObject() : { ...u };
  delete raw.passwordHash;
  return raw;
};

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone, role, preferredLanguage } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(password, 12);
  const safeRole = role || ROLES.USER;
  const isAutoVerified = !PRACTITIONER_ROLES.includes(safeRole);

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
      isVerified: isAutoVerified,
      lastLoginAt: new Date(),
    });

    if (PRACTITIONER_ROLES.includes(safeRole)) {
      await PanditProfile.create({
        user: created._id,
        displayName: fullName,
        practitionerType: safeRole,
        title: { en: `${safeRole.toUpperCase()} Practitioner` },
        bio: { en: 'Profile awaiting scholarly & credential verification.' },
        languagesSpoken: ['English', 'Nepali', 'Hindi'],
        verificationStatus: 'pending',
      });
    }

    const token = signAccessToken(created);
    return res
      .status(201)
      .json(new ApiResponse(201, { user: sanitizeUser(created), accessToken: token }, 'Registration successful'));
  }

  // In-memory seed fallback
  const existsMem = memoryStore.users.find((u) => u.email === normalizedEmail);
  if (existsMem) {
    throw new ApiError(409, 'An account with this email already exists.', [], 'EMAIL_EXISTS');
  }

  const newUser = {
    _id: `u_${Date.now()}`,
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
      timezone: 'Asia/Kathmandu',
      rashi: '',
      nakshatra: '',
      gotra: '',
    },
    bookmarks: { scriptures: [], mantras: [], articles: [] },
    isVerified: isAutoVerified,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  memoryStore.users.push(newUser);

  if (PRACTITIONER_ROLES.includes(safeRole)) {
    memoryStore.pandits.push({
      _id: `pan_${Date.now()}`,
      user: newUser._id,
      displayName: fullName,
      practitionerType: safeRole,
      title: { en: `Vedic ${safeRole.charAt(0).toUpperCase() + safeRole.slice(1)}` },
      bio: { en: 'Newly registered practitioner awaiting Veda Dharma council verification.' },
      sampradaya: 'Sanatana Parampara',
      experienceYears: 5,
      languagesSpoken: ['English', 'Nepali', 'Hindi'],
      specializations: ['Vedic Guidance'],
      servicesOffered: [
        {
          name: { en: 'Standard Spiritual Session' },
          durationMinutes: 45,
          baseDakshina: 45,
          currency: 'USD',
        },
      ],
      location: {
        city: 'Kathmandu',
        country: 'Nepal',
        timezone: 'Asia/Kathmandu',
        supportsOnline: true,
        supportsInPerson: false,
      },
      verificationStatus: 'pending',
      ratingAverage: 5.0,
      reviewsCount: 0,
    });
  }

  const token = signAccessToken(newUser);
  return res
    .status(201)
    .json(new ApiResponse(201, { user: sanitizeUser(newUser), accessToken: token }, 'Registration successful'));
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
    return res
      .status(200)
      .json(new ApiResponse(200, { user: sanitizeUser(user), accessToken: token }, 'Signed in successfully'));
  }

  const memUser = memoryStore.users.find((u) => u.email === normalizedEmail);
  if (!memUser || !(await bcrypt.compare(password, memUser.passwordHash))) {
    throw new ApiError(401, 'Invalid email or password.', [], 'INVALID_CREDENTIALS');
  }
  const token = signAccessToken(memUser);
  return res
    .status(200)
    .json(new ApiResponse(200, { user: sanitizeUser(memUser), accessToken: token }, 'Signed in successfully'));
});

export const getMe = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    return res.json(new ApiResponse(200, sanitizeUser(user)));
  }

  const memUser = memoryStore.users.find((u) => String(u._id) === String(req.user.id));
  if (!memUser) throw new ApiError(404, 'User not found');
  return res.json(new ApiResponse(200, sanitizeUser(memUser)));
});
