import { MASTER_ADMIN_ROLES, ADMIN_ROLES } from '../config/roles.js';
import { isMongoConnected } from '../config/db.js';
import { ContentEntitlement, Membership, MembershipPlan, Scripture } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';
import { isReviewedScripture, isReviewedShloka } from './publication.service.js';

const idOf = (value) => String(value?._id ?? value?.id ?? value ?? '');

export const isCurrentMembershipActive = (membership, now = Date.now()) => {
  if (!membership || membership.status !== 'active') return false;
  const planSlug = String(membership.planSlug || '');
  if (planSlug === 'free') {
    if (membership.paymentStatus && !['not_required', 'paid'].includes(membership.paymentStatus)) return false;
  } else {
    const verifiedPayment = membership.paymentStatus === 'paid';
    const explicitAdminGrant = membership.entitlementSource === 'admin_grant';
    if (!verifiedPayment && !explicitAdminGrant) return false;
    if (!membership.expiresAt) return false;
  }
  if (!membership.expiresAt) return planSlug === 'free';
  const expires = new Date(membership.expiresAt).getTime();
  return Number.isFinite(expires) && expires > now;
};

const getAccessContext = async (user) => {
  if (!user?.id) return { userId: '', role: '', memberships: [], plans: [], contentEntitlements: [] };
  if (isMongoConnected()) {
    const [memberships, contentEntitlements] = await Promise.all([
      Membership.find({ user: user.id, status: 'active' }).lean(),
      ContentEntitlement.find({ targetUserId: idOf(user.id), status: 'active' }).lean(),
    ]);
    const activeMemberships = memberships.filter((item) => isCurrentMembershipActive(item));
    const slugs = activeMemberships.map((item) => item.planSlug);
    const plans = slugs.length ? await MembershipPlan.find({ slug: { $in: slugs } }).lean() : [];
    return { userId: idOf(user.id), role: user.role || '', memberships: activeMemberships, plans, contentEntitlements };
  }
  const memberships = memoryStore.memberships
    .filter((item) => idOf(item.user) === idOf(user.id) && isCurrentMembershipActive(item));
  const slugs = new Set(memberships.map((item) => item.planSlug));
  const plans = memoryStore.membershipPlans.filter((plan) => slugs.has(plan.slug));
  const contentEntitlements = (memoryStore.contentEntitlements || []).filter((item) =>
    idOf(item.targetUserId) === idOf(user.id) && item.status === 'active'
  );
  return { userId: idOf(user.id), role: user.role || '', memberships, plans, contentEntitlements };
};

const accessTagsFor = (context) => {
  const tags = new Set();
  for (const membership of context.memberships || []) {
    const slug = String(membership.planSlug || '').toLowerCase();
    if (slug.startsWith('sangha')) tags.add('sangha');
    if (slug.startsWith('premium')) tags.add('premium');
    tags.add(slug);
  }
  for (const plan of context.plans || []) {
    for (const tag of plan.accessTags || []) tags.add(String(tag).toLowerCase());
  }
  return tags;
};

export const canAccessContentWithContext = (item, context, contentType = '', { adminBypass = true } = {}) => {
  const role = context?.role || '';
  if (adminBypass && (MASTER_ADMIN_ROLES.includes(role) || ADMIN_ROLES.includes(role))) return true;

  const policy = item?.accessPolicy ?? item?.access ?? null;
  if (!policy) return true;
  const anyOf = Array.isArray(policy.anyOf)
    ? policy.anyOf.map((value) => String(value).toLowerCase())
    : Array.isArray(policy.requirements)
      ? policy.requirements.map((value) => String(value).toLowerCase())
      : ['public'];
  if (anyOf.length === 0) return false;
  if (anyOf.some((requirement) => requirement === 'public' || requirement === 'free')) return true;

  const tags = accessTagsFor(context || {});
  const itemId = idOf(item?._id ?? item?.id);
  return anyOf.some((requirement) => {
    if (requirement === 'individual_purchase') {
      return Boolean(contentType && itemId && (context?.contentEntitlements || []).some((entitlement) =>
        entitlement.status === 'active' &&
        idOf(entitlement.targetUserId) === context?.userId &&
        entitlement.contentType === contentType &&
        String(entitlement.contentId || '') === itemId
      ));
    }
    if (requirement === 'paid') {
      // The generic paid alias has no configured semantics; premium membership uses "premium".
      return false;
    }
    if (requirement === 'sangha' || requirement === 'sangha_membership') return tags.has('sangha');
    if (requirement === 'premium' || requirement === 'premium_membership') return tags.has('premium');
    if (requirement === 'restricted') {
      return (policy.allowedUserIds || []).some((id) => idOf(id) === context?.userId);
    }
    return tags.has(requirement);
  });
};

export const canAccessContent = async (item, user, contentType = '', options = {}) =>
  canAccessContentWithContext(item, await getAccessContext(user), contentType, options);

export const filterAccessibleContent = async (items, user, { contentType = '' } = {}) => {
  const context = await getAccessContext(user);
  return items.filter((item) => canAccessContentWithContext(item, context, contentType));
};

export const filterAccessibleShlokas = async (items, user, options = {}) => {
  const slugs = [...new Set(items.map((item) => String(item?.scriptureSlug || '')).filter(Boolean))];
  if (!slugs.length) return [];

  const databaseScriptures = isMongoConnected()
    ? await Scripture.find({ slug: { $in: slugs } }).lean()
    : [];
  const scriptureBySlug = new Map(databaseScriptures.map((scripture) => [scripture.slug, scripture]));
  for (const scripture of memoryStore.scriptures) {
    if (slugs.includes(scripture.slug) && !scriptureBySlug.has(scripture.slug)) {
      scriptureBySlug.set(scripture.slug, scripture);
    }
  }

  const context = await getAccessContext(user);
  return items.filter((item) => {
    const parent = scriptureBySlug.get(String(item?.scriptureSlug || ''));
    return Boolean(
      parent &&
      isReviewedScripture(parent) &&
      isReviewedShloka(item) &&
      canAccessContentWithContext(parent, context, 'scripture', options) &&
      canAccessContentWithContext(item, context, 'shloka', options)
    );
  });
};

export const canAccessShloka = async (item, user, options = {}) =>
  (await filterAccessibleShlokas([item], user, options)).length > 0;

export const getActiveMembershipForUser = async (userId) => {
  if (isMongoConnected()) {
    const memberships = await Membership.find({ user: userId, status: 'active' }).sort({ createdAt: -1 });
    return memberships.find((membership) => isCurrentMembershipActive(membership)) || null;
  }
  return memoryStore.memberships
    .filter((item) => idOf(item.user) === idOf(userId))
    .sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')))
    .find((item) => isCurrentMembershipActive(item)) || null;
};
