import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { MASTER_ADMIN_ROLES } from '../config/roles.js';
import { Membership, MembershipAdminAudit, MembershipPlan, Payment, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { getPaymentAvailability } from '../services/payment.service.js';
import { isCurrentMembershipActive } from '../services/access.service.js';
import { persistLocalStore } from '../utils/localStore.js';

const ALLOWED_CURRENCIES = ['AED', 'USD', 'INR', 'NPR'];
const PLAN_FIELDS = ['slug', 'name', 'planType', 'description', 'billingInterval', 'amount', 'currency', 'isActive', 'checkoutEnabled', 'benefits', 'accessTags'];
const MEMBERSHIP_FIELDS = ['user', 'planSlug', 'status', 'paymentStatus', 'entitlementSource', 'startedAt', 'expiresAt', 'cancelledAt', 'cancelAtPeriodEnd', 'autoRenew', 'renewalStatus', 'amount', 'currency', 'grantedBy', 'grantedAt'];
const toPlain = (record) => record?.toObject ? record.toObject() : record;
const snapshotFields = (record, fields) => {
  const plain = toPlain(record) || {};
  return Object.fromEntries(fields.filter((key) => plain[key] !== undefined).map((key) => [key, plain[key]]));
};
const writeMembershipAudit = async ({ req, action, targetType, targetId, before, after }) => {
  const entry = {
    actorId: String(req.user.id), actorRole: req.user.role, action, targetType,
    targetId: String(targetId), before: before || null, after: after || null,
    createdAt: new Date().toISOString(),
  };
  if (isMongoConnected()) {
    await MembershipAdminAudit.create(entry);
    return;
  }
  memoryStore.membershipAdminAuditLogs ||= [];
  memoryStore.membershipAdminAuditLogs.unshift({ _id: `maa_${randomUUID()}`, ...entry });
  memoryStore.membershipAdminAuditLogs.splice(500);
  persistLocalStore();
};
const effectiveAdminMembership = (record) => {
  const plain = toPlain(record);
  const effectiveStatus = plain.status === 'active' && !isCurrentMembershipActive(plain) ? 'expired' : plain.status;
  return { ...plain, effectiveStatus };
};
const parseExpiry = (value) => {
  if (value === null || value === '') return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T23:59:59.999Z`);
  return new Date(value);
};

const DEFAULT_PLANS = [
  {
    slug: 'free',
    name: 'Free Member',
    planType: 'free',
    billingInterval: 'none',
    amount: 0,
    currency: 'USD',
    isActive: true,
    checkoutEnabled: false,
    benefits: ['Public scripture and learning content', 'Free public location-based Panchanga and Nepali Patro calculations (Bikram Sambat conversion is range-limited)', 'Practitioner directory (no administrator-approved profiles listed yet)'],
    accessTags: ['public'],
  },
  {
    slug: 'sangha-monthly',
    name: 'Veda Dharma Sangha — Monthly',
    planType: 'sangha',
    billingInterval: 'monthly',
    amount: null,
    currency: 'USD',
    isActive: false,
    checkoutEnabled: false,
    benefits: [],
    accessTags: ['sangha'],
  },
  {
    slug: 'sangha-annual',
    name: 'Veda Dharma Sangha — Annual',
    planType: 'sangha',
    billingInterval: 'annual',
    amount: null,
    currency: 'USD',
    isActive: false,
    checkoutEnabled: false,
    benefits: [],
    accessTags: ['sangha'],
  },
];

const ensureMongoPlans = async () => {
  for (const plan of DEFAULT_PLANS) {
    await MembershipPlan.updateOne({ slug: plan.slug }, { $setOnInsert: plan }, { upsert: true });
  }
  return MembershipPlan.find({}).sort({ planType: 1, billingInterval: 1 });
};

const ensureFreeMembership = async (user) => {
  if (isMongoConnected()) {
    const activeRecords = await Membership.find({ user: user._id, status: 'active' }).sort({ createdAt: -1 });
    let current = activeRecords.find((item) => isCurrentMembershipActive(item));
    for (const record of activeRecords) {
      if (!isCurrentMembershipActive(record)) {
        record.status = 'expired';
        await record.save();
      }
    }
    if (!current) {
      current = await Membership.create({
        user: user._id,
        planSlug: 'free',
        status: 'active',
        paymentStatus: 'not_required',
        entitlementSource: 'system_free',
        autoRenew: false,
        cancelAtPeriodEnd: false,
        renewalStatus: 'not_applicable',
        amount: 0,
        currency: 'USD',
      });
    }
    return current;
  }

  const activeRecords = memoryStore.memberships.filter(
    (item) => String(item.user) === String(user._id) && item.status === 'active'
  );
  const current = activeRecords.find((item) => isCurrentMembershipActive(item));
  for (const record of activeRecords) {
    if (!isCurrentMembershipActive(record)) record.status = 'expired';
  }
  persistLocalStore();
  if (!current) {
    const freeMembership = {
      _id: `mem_${randomUUID()}`,
      user: String(user._id),
      planSlug: 'free',
      status: 'active',
      paymentStatus: 'not_required',
      entitlementSource: 'system_free',
      autoRenew: false,
      cancelAtPeriodEnd: false,
      renewalStatus: 'not_applicable',
      amount: 0,
      currency: 'USD',
      startedAt: new Date().toISOString(),
      expiresAt: null,
    };
    memoryStore.memberships.push(freeMembership);
    persistLocalStore();
    return freeMembership;
  }
  return current;
};

const getCurrentUser = async (id) => {
  if (isMongoConnected()) return User.findById(id);
  return memoryStore.users.find((user) => String(user._id) === String(id));
};

export const getMembershipPlans = asyncHandler(async (_req, res) => {
  const plans = isMongoConnected()
    ? await ensureMongoPlans()
    : memoryStore.membershipPlans;
  return res.json(
    new ApiResponse(200, {
      plans,
      checkout: getPaymentAvailability(),
    })
  );
});

export const getMyMembership = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);
  if (!user) throw new ApiError(404, 'User not found');
  const membership = await ensureFreeMembership(user);
  const history = isMongoConnected()
    ? await Membership.find({ user: user._id }).sort({ createdAt: -1 })
    : memoryStore.memberships
        .filter((item) => String(item.user) === String(user._id))
        .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
  const paymentHistory = isMongoConnected()
    ? await Payment.find({ payer: user._id }).select('referenceType amount currency status paidAt createdAt').sort({ createdAt: -1 }).limit(100).lean()
    : memoryStore.paymentRecords
        .filter((item) => String(item.payer || '') === String(user._id))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, 100)
        .map((item) => Object.fromEntries(['_id', 'referenceType', 'amount', 'currency', 'status', 'paidAt', 'createdAt']
          .filter((key) => item[key] !== undefined)
          .map((key) => [key, item[key]])));
  return res.json(
    new ApiResponse(200, {
      current: membership,
      history,
      paymentHistory,
      checkout: getPaymentAvailability(),
    })
  );
});

export const startPaidSubscription = asyncHandler(async (_req, _res) => {
  throw new ApiError(
    503,
    'Paid membership checkout is unavailable. No gateway is onboarded, and no subscription or payment was created.',
    [],
    'PAYMENTS_NOT_CONFIGURED'
  );
});

export const getAdminMembershipData = asyncHandler(async (_req, res) => {
  if (isMongoConnected()) {
    const [plans, memberships, audit] = await Promise.all([
      ensureMongoPlans(),
      Membership.find({}).populate('user', 'fullName email role').sort({ createdAt: -1 }).limit(500),
      MembershipAdminAudit.find({}).sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    return res.json(new ApiResponse(200, {
      plans,
      memberships: memberships.map(effectiveAdminMembership),
      audit,
      checkout: getPaymentAvailability(),
      renewal: { enabled: false, status: 'not_configured', message: 'Automatic renewal is unavailable until a verified payment provider is configured.' },
    }));
  }
  return res.json(
    new ApiResponse(200, {
      plans: memoryStore.membershipPlans,
      memberships: memoryStore.memberships.map(effectiveAdminMembership),
      audit: memoryStore.membershipAdminAuditLogs || [],
      checkout: getPaymentAvailability(),
      renewal: { enabled: false, status: 'not_configured', message: 'Automatic renewal is unavailable until a verified payment provider is configured.' },
    })
  );
});

export const updateMembershipPlan = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const current = isMongoConnected()
    ? await MembershipPlan.findOne({ slug })
    : memoryStore.membershipPlans.find((plan) => plan.slug === slug);
  if (!current) throw new ApiError(404, 'Membership plan not found');

  const updates = {};
  const allowed = ['name', 'description', 'amount', 'currency', 'billingInterval', 'isActive', 'benefits', 'accessTags'];
  for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
  if (!Object.keys(updates).length) throw new ApiError(400, 'No editable plan fields were supplied.');
  if (updates.name !== undefined && (typeof updates.name !== 'string' || !updates.name.trim() || updates.name.length > 120)) {
    throw new ApiError(400, 'Plan name must contain 1 to 120 characters.');
  }
  if (updates.description !== undefined && (typeof updates.description !== 'string' || updates.description.length > 1000)) {
    throw new ApiError(400, 'Plan description must be text no longer than 1,000 characters.');
  }
  if (updates.currency !== undefined) {
    updates.currency = String(updates.currency).trim().toUpperCase();
    if (!ALLOWED_CURRENCIES.includes(updates.currency)) throw new ApiError(400, `Display currency must be one of ${ALLOWED_CURRENCIES.join(', ')}.`);
  }
  if (updates.amount !== undefined && updates.amount !== null && updates.amount !== '') {
    if (!Number.isFinite(Number(updates.amount)) || Number(updates.amount) < 0) throw new ApiError(400, 'Plan display price must be zero or greater.');
    updates.amount = Number(updates.amount);
  } else if (updates.amount === '') {
    updates.amount = null;
  }
  if (updates.isActive !== undefined && typeof updates.isActive !== 'boolean') throw new ApiError(400, 'isActive must be a boolean.');
  if (updates.billingInterval !== undefined && !['none', 'monthly', 'annual'].includes(updates.billingInterval)) {
    throw new ApiError(400, 'Billing interval must be none, monthly, or annual.');
  }
  const interval = updates.billingInterval ?? current.billingInterval;
  const validInterval = current.planType === 'sangha'
    ? ['monthly', 'annual'].includes(interval)
    : interval === 'none';
  if (!validInterval) {
    throw new ApiError(400, 'Sangha subscriptions use monthly or annual billing; free and individual purchase plans use no billing interval.');
  }
  if (updates.isActive === true && current.planType !== 'free') {
    const amount = updates.amount !== undefined ? updates.amount : current.amount;
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) throw new ApiError(400, 'Set a positive display price before making a paid plan visible.');
  }
  if (updates.benefits !== undefined && (!Array.isArray(updates.benefits) || updates.benefits.length > 100 || updates.benefits.some((item) => typeof item !== 'string' || item.trim().length > 300))) {
    throw new ApiError(400, 'Benefits must be a list of up to 100 text items, each no longer than 300 characters.');
  }
  if (updates.accessTags !== undefined && (!Array.isArray(updates.accessTags) || updates.accessTags.length > 20 || updates.accessTags.some((item) => typeof item !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(item.trim())))) {
    throw new ApiError(400, 'Access tags must be a list of up to 20 short tag names.');
  }
  if (updates.benefits) updates.benefits = updates.benefits.map((item) => item.trim());
  if (updates.accessTags) updates.accessTags = [...new Set(updates.accessTags.map((item) => item.trim().toLowerCase()))];
  updates.checkoutEnabled = false;
  if (MASTER_ADMIN_ROLES.includes(req.user.role) && isMongoConnected()) updates.updatedBy = req.user.id;

  const before = snapshotFields(current, PLAN_FIELDS);
  let updated;
  if (isMongoConnected()) {
    updated = await MembershipPlan.findOneAndUpdate({ slug }, { $set: updates }, { new: true, runValidators: true });
  } else {
    Object.assign(current, updates, { checkoutEnabled: false });
    updated = current;
  }
  if (!updated) throw new ApiError(404, 'Membership plan not found');
  await writeMembershipAudit({ req, action: 'plan.updated', targetType: 'membership_plan', targetId: slug, before, after: snapshotFields(updated, PLAN_FIELDS) });
  return res.json(new ApiResponse(200, updated, 'Plan saved. Pricing is display-only; checkout remains disabled and no entitlement or payment was created.'));
});

export const updateMembershipStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, expiresAt, adminGrant, cancelAtPeriodEnd } = req.body;
  if (!['active', 'cancelled', 'suspended', 'expired'].includes(status)) {
    throw new ApiError(400, 'Status must be active, cancelled, suspended, or expired.');
  }
  if (adminGrant !== undefined && typeof adminGrant !== 'boolean') throw new ApiError(400, 'adminGrant must be a boolean.');
  if (cancelAtPeriodEnd !== undefined && typeof cancelAtPeriodEnd !== 'boolean') throw new ApiError(400, 'cancelAtPeriodEnd must be a boolean.');
  const requestedExpiry = expiresAt === undefined ? undefined : parseExpiry(expiresAt);
  if (requestedExpiry && !Number.isFinite(requestedExpiry.getTime())) throw new ApiError(400, 'expiresAt must be a valid ISO date, date, or null.');
  const now = Date.now();
  const membership = isMongoConnected()
    ? await Membership.findById(id)
    : memoryStore.memberships.find((item) => String(item._id) === String(id));
  if (!membership) throw new ApiError(404, 'Membership not found');

  const current = toPlain(membership);
  const alreadyHadAdminGrant = current.entitlementSource === 'admin_grant';
  if (adminGrant === true && current.planSlug === 'free') throw new ApiError(400, 'The free plan does not need an admin-granted paid entitlement.');
  if (adminGrant === true && current.entitlementSource !== 'admin_grant' && status !== 'active') {
    throw new ApiError(400, 'An admin grant must be saved as active with a future expiry.');
  }
  const effectiveExpiry = requestedExpiry === undefined ? current.expiresAt : requestedExpiry;
  const expiryTime = effectiveExpiry ? new Date(effectiveExpiry).getTime() : NaN;
  if (status === 'active' && current.planSlug !== 'free' && (!Number.isFinite(expiryTime) || expiryTime <= now)) {
    throw new ApiError(409, 'An active paid membership needs a future expiry date.');
  }
  const nextSource = adminGrant === true
    ? 'admin_grant'
    : adminGrant === false && current.entitlementSource === 'admin_grant'
      ? 'verified_payment'
      : current.entitlementSource;
  if (status === 'active' && current.planSlug !== 'free' && current.paymentStatus !== 'paid' && nextSource !== 'admin_grant') {
    throw new ApiError(409, 'Paid membership cannot be activated without verified payment or an explicit Master Admin grant.');
  }
  if (adminGrant === false && current.entitlementSource === 'admin_grant' && status === 'active' && current.paymentStatus !== 'paid') {
    throw new ApiError(409, 'Revoking this admin grant would remove the only paid entitlement; choose suspended, cancelled, or expired instead.');
  }
  const nextCancelAtPeriodEnd = status !== 'active'
    ? false
    : cancelAtPeriodEnd === undefined
      ? Boolean(current.cancelAtPeriodEnd)
      : cancelAtPeriodEnd;
  if (nextCancelAtPeriodEnd && (current.planSlug === 'free' || status !== 'active' || !Number.isFinite(expiryTime) || expiryTime <= now)) {
    throw new ApiError(409, 'End-of-period cancellation requires an active paid entitlement with a future expiry.');
  }

  const before = snapshotFields(membership, MEMBERSHIP_FIELDS);
  const nextFields = {
    status,
    autoRenew: false,
    cancelAtPeriodEnd: nextCancelAtPeriodEnd,
    renewalStatus: status === 'cancelled'
      ? 'cancelled'
      : nextCancelAtPeriodEnd
        ? 'cancel_at_period_end'
        : (current.renewalStatus === 'cancel_at_period_end' || current.renewalStatus === 'cancelled'
          ? (current.planSlug === 'free' ? 'not_applicable' : 'not_configured')
          : current.renewalStatus || (current.planSlug === 'free' ? 'not_applicable' : 'not_configured')),
  };
  if (requestedExpiry !== undefined) nextFields.expiresAt = requestedExpiry;
  if (adminGrant !== undefined) nextFields.entitlementSource = nextSource || 'verified_payment';
  if (adminGrant === true) {
    nextFields.grantedBy = req.user.id;
    nextFields.grantedAt = new Date();
  }
  if (status === 'cancelled') nextFields.cancelledAt = new Date();
  if (isMongoConnected()) {
    Object.assign(membership, nextFields);
    await membership.save();
  } else {
    Object.assign(membership, nextFields);
    if (nextFields.expiresAt !== undefined) membership.expiresAt = nextFields.expiresAt ? nextFields.expiresAt.toISOString() : null;
    if (nextFields.cancelledAt) membership.cancelledAt = nextFields.cancelledAt.toISOString();
    if (nextFields.grantedAt) membership.grantedAt = nextFields.grantedAt.toISOString();
  }
  await writeMembershipAudit({
    req,
    action: adminGrant === true && !alreadyHadAdminGrant ? 'membership.admin_granted' : 'membership.updated',
    targetType: 'membership',
    targetId: id,
    before,
    after: snapshotFields(membership, MEMBERSHIP_FIELDS),
  });
  return res.json(new ApiResponse(200, membership, 'Membership metadata updated. No payment, refund, or renewal was recorded; automatic renewal remains unavailable.'));
});
