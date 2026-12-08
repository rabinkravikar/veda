import '../config/env.js';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { connectDB, isMongoConnected } from '../config/db.js';
import { ROLES } from '../config/roles.js';
import { Membership, User } from '../models/index.js';
import { memoryStore } from './seedData.js';
import { persistLocalStore } from './localStore.js';
import { findAvailableUsername, normalizeUsername, usernameFromEmail } from './username.js';

const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

if (!name || !email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6 || password.length > 20 || Buffer.byteLength(password, 'utf8') > 72) {
  console.error('Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and a 6–20 character password in backend/.env.');
  process.exit(1);
}

try {
  await connectDB();
  const username = await findAvailableUsername(usernameFromEmail(email), async (candidate) => (
    isMongoConnected()
      ? Boolean(await User.exists({ username: candidate }))
      : memoryStore.users.some((user) => normalizeUsername(user.username) === candidate)
  ));
  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  if (isMongoConnected()) {
    if (await User.countDocuments({ role: ROLES.SUPER_ADMIN })) throw new Error('A Master Admin already exists; bootstrap refused.');
    if (await User.findOne({ email })) throw new Error('That email already belongs to an account; bootstrap refused.');
    const user = await User.create({
      fullName: name,
      email,
      username,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      preferredLanguage: 'en',
      isVerified: true,
      isActive: true,
      membership: { planSlug: 'free', status: 'active', startedAt: now, expiresAt: null },
    });
    await Membership.create({ user: user._id, planSlug: 'free', status: 'active', paymentStatus: 'not_required', amount: 0, currency: 'USD', startedAt: now });
  } else {
    if (memoryStore.users.some((user) => user.role === ROLES.SUPER_ADMIN)) throw new Error('A Master Admin already exists; bootstrap refused.');
    if (memoryStore.users.some((user) => user.email === email)) throw new Error('That email already belongs to an account; bootstrap refused.');
    const id = `u_${randomUUID()}`;
    memoryStore.users.push({
      _id: id,
      fullName: name,
      email,
      username,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      preferredLanguage: 'en',
      isVerified: true,
      isActive: true,
      birthDetails: { dateOfBirth: '', timeOfBirth: '', placeOfBirth: '', timezone: '', rashi: '', nakshatra: '', gotra: '' },
      bookmarks: { scriptures: [], mantras: [], articles: [] },
      membership: { planSlug: 'free', status: 'active', startedAt: now.toISOString(), expiresAt: null },
      createdAt: now.toISOString(),
    });
    memoryStore.memberships.push({
      _id: `mem_${randomUUID()}`,
      user: id,
      planSlug: 'free',
      status: 'active',
      paymentStatus: 'not_required',
      amount: 0,
      currency: 'USD',
      startedAt: now.toISOString(),
      expiresAt: null,
    });
    persistLocalStore();
  }

  console.log(`Master Admin account created for ${email}. Remove bootstrap credentials from backend/.env now.`);
} catch (error) {
  console.error(`Master Admin bootstrap failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
