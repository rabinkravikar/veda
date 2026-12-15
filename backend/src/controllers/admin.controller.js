import { isMongoConnected, getDbStatus } from '../config/db.js';
import { disconnectUserSockets } from '../config/socket.js';
import { randomUUID } from 'node:crypto';
import { ALL_ROLES, ROLES } from '../config/roles.js';
import { ADMIN_ASSIGNABLE_ROLES } from '../config/admin-access.js';
import { User, PanditProfile, Booking, Consultation, Article } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { incrementAuthVersion } from '../utils/auth-version.js';
import { memoryStore } from '../utils/seedData.js';
import { includeVerifiedConsultationPayment } from '../services/consultation-payment.service.js';
import { assertConsultationEligibility } from '../services/consultation-eligibility.service.js';
import { isSupportedCurrency } from '../utils/currency.js';
import { persistLocalStore } from '../utils/localStore.js';
import { articlePublicationGaps } from '../services/provenance.service.js';
import { getActiveArticleTaxonomyTopic, isAstrologyTaxonomyArticle } from '../services/content-taxonomy.service.js';
import { ensureArticleRevisionBaseline, recordArticleRevision } from '../services/article-revision.service.js';
import { assertAdminArticlePermission } from '../services/article-workspace-access.service.js';
import { buildAdminArticleMongoFilter, findMatchingArticleAuthorIds, parseAdminArticleListQuery, readLocalAdminArticlePage, readMongoAdminArticlePagination } from '../services/admin-article-list.service.js';
import { validateAdminAccessAssignment } from '../services/admin-access.service.js';
import { notifyAccountRoleChanged, notifyAccountStatusChanged, notifyQueueAssignment, notifyQueueStatusChange } from '../services/notification.service.js';

const withoutPrivateNotes = (record) => {
  const plain = record?.toObject ? record.toObject() : { ...record };
  delete plain.privateNotes;
  return plain;
};

const safeAdminUser = (record) => {
  const user = record?.toObject ? record.toObject() : record || {};
  return Object.fromEntries(['_id', 'fullName', 'email', 'role', 'preferredLanguage', 'isActive', 'isVerified', 'lastLoginAt', 'createdAt']
    .filter((key) => user[key] !== undefined)
    .map((key) => [key, user[key]]));
};

export const getAdminOverview = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    const [users, usersCount, pandits, recentBookings, recentConsultations, totalBookings, totalConsultations, articlesCount] = await Promise.all([
      User.find({}).select('fullName email role preferredLanguage isActive isVerified lastLoginAt createdAt').sort({ createdAt: -1 }).limit(500),
      User.countDocuments({}),
      PanditProfile.find({}),
      Booking.find({}).sort({ createdAt: -1 }).limit(10),
      Consultation.find({}).sort({ createdAt: -1 }).limit(10),
      Booking.countDocuments({}),
      Consultation.countDocuments({}),
      Article.countDocuments({ status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }),
    ]);

    return res.json(
      new ApiResponse(200, {
        metrics: {
          totalUsers: usersCount,
          totalPractitioners: pandits.length,
          pendingVerifications: pandits.filter((p) => p.verificationStatus === 'pending').length,
          totalBookings,
          totalConsultations,
          totalArticles: articlesCount,
        },
        dbStatus: getDbStatus(),
        practitioners: pandits,
        recentBookings,
        recentConsultations: req.user.role === ROLES.SUPER_ADMIN ? recentConsultations : recentConsultations.map(withoutPrivateNotes),
        users: users.map(safeAdminUser),
      })
    );
  }

  return res.json(
    new ApiResponse(200, {
      metrics: {
        totalUsers: memoryStore.users.length,
        totalPractitioners: memoryStore.pandits.length,
        pendingVerifications: memoryStore.pandits.filter(
          (p) => p.verificationStatus === 'pending'
        ).length,
        totalBookings: memoryStore.bookings.length,
        totalConsultations: memoryStore.consultations.length,
          totalArticles: memoryStore.articles.filter((article) => article.status === 'published' && Boolean(article.author) && Boolean(article.reviewedBy)).length,
      },
      dbStatus: getDbStatus(),
      practitioners: memoryStore.pandits,
      recentBookings: memoryStore.bookings,
      recentConsultations: req.user.role === ROLES.SUPER_ADMIN ? memoryStore.consultations : memoryStore.consultations.map(withoutPrivateNotes),
      users: memoryStore.users.map(safeAdminUser),
    })
  );
});

export const verifyPractitioner = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { verificationStatus } = req.body;
  if (!['verified', 'rejected', 'pending'].includes(verificationStatus)) {
    throw new ApiError(400, 'Invalid verification status');
  }

  const memItem = memoryStore.pandits.find((p) => String(p._id) === String(id));
  if (memItem) {
    memItem.verificationStatus = verificationStatus;
    persistLocalStore();
    return res.json(new ApiResponse(200, memItem, `Practitioner marked ${verificationStatus}`));
  }

  if (isMongoConnected()) {
    const updated = await PanditProfile.findByIdAndUpdate(
      id,
      { verificationStatus },
      { new: true }
    );
    if (updated) {
      return res.json(new ApiResponse(200, updated, `Practitioner marked ${verificationStatus}`));
    }
  }

  throw new ApiError(404, 'Practitioner not found');
});

const allowedPractitionerTypes = ['pandit', 'acharya', 'astrologer', 'numerologist'];
const localizedText = (value) =>
  value && typeof value === 'object' && typeof value.en === 'string' && value.en.trim();

const validateProfileInput = (input, partial = false) => {
  const errors = [];
  if (!partial || input.displayName !== undefined) {
    if (typeof input.displayName !== 'string' || input.displayName.trim().length < 2 || input.displayName.length > 120) {
      errors.push('displayName must be between 2 and 120 characters.');
    }
  }
  if (!partial || input.practitionerType !== undefined) {
    if (!allowedPractitionerTypes.includes(input.practitionerType)) errors.push('Unsupported practitionerType.');
  }
  if (!partial || input.title !== undefined) {
    if (!localizedText(input.title)) errors.push('title.en is required.');
  }
  if (!partial || input.bio !== undefined) {
    if (!localizedText(input.bio)) errors.push('bio.en is required.');
  }
  if ((!partial || input.experienceYears !== undefined) && (!Number.isInteger(input.experienceYears) || input.experienceYears < 0 || input.experienceYears > 80)) {
    errors.push('experienceYears must be a whole number from 0 to 80.');
  }
  if (!partial || input.location !== undefined) {
    if (!input.location || typeof input.location.city !== 'string' || !input.location.city.trim() || typeof input.location.country !== 'string' || !input.location.country.trim()) {
      errors.push('A real city and country are required.');
    }
    if (!input.location?.supportsOnline && !input.location?.supportsInPerson) {
      errors.push('At least one real service mode (online or in-person) must be selected.');
    }
  }
  for (const key of ['qualification', 'educationalBackground', 'traditionalLearning', 'sampradaya', 'avatarUrl']) {
    if (input[key] !== undefined && (typeof input[key] !== 'string' || input[key].length > 4000)) errors.push(`${key} must be text no longer than 4,000 characters.`);
  }
  if (input.acceptingBookings !== undefined && typeof input.acceptingBookings !== 'boolean') errors.push('acceptingBookings must be a boolean.');
  if (input.availabilitySlots !== undefined) {
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const toMinutes = (value) => {
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || '')) return null;
      const [hour, minute] = value.split(':').map(Number);
      return hour * 60 + minute;
    };
    if (!Array.isArray(input.availabilitySlots) || input.availabilitySlots.some((slot) => {
      const start = toMinutes(slot?.startTime);
      const end = toMinutes(slot?.endTime);
      return !slot || !weekdays.includes(String(slot.dayOfWeek || '').trim().toLowerCase()) || start === null || end === null || start >= end;
    })) errors.push('availabilitySlots must use a full weekday and an ordered 24-hour start/end window (HH:MM).');
  }
  if (input.location !== undefined) {
    for (const key of ['stateProvince', 'localArea', 'address', 'timezone']) {
      if (input.location[key] !== undefined && (typeof input.location[key] !== 'string' || input.location[key].length > 500)) errors.push(`location.${key} must be text no longer than 500 characters.`);
    }
    if (input.location.timezone) {
      try { new Intl.DateTimeFormat('en-US', { timeZone: input.location.timezone }).format(); }
      catch { errors.push('location.timezone must be a valid IANA time-zone name.'); }
    }
  }
  for (const key of ['languagesSpoken', 'specializations']) {
    if (input[key] !== undefined && (!Array.isArray(input[key]) || input[key].some((value) => typeof value !== 'string'))) {
      errors.push(`${key} must be a list of text values.`);
    }
  }
  if ((!partial || input.servicesOffered !== undefined) && (!Array.isArray(input.servicesOffered) || input.servicesOffered.length === 0)) {
    errors.push('At least one real service offering is required.');
  }
  if (input.servicesOffered !== undefined) {
    if (!Array.isArray(input.servicesOffered)) errors.push('servicesOffered must be a list.');
    else for (const service of input.servicesOffered) {
      if (!localizedText(service?.name) || !Number.isFinite(Number(service.baseDakshina)) || Number(service.baseDakshina) < 0) {
        errors.push('Each service needs an English name and a non-negative baseDakshina.');
        break;
      }
      if (!isSupportedCurrency(service.currency)) {
        errors.push('Service currency must be a supported ISO 4217 currency code.');
        break;
      }
      if (service.category !== undefined && !['marriage', 'griha_pravesh', 'rudrabhishek', 'shraddha', 'sanskara', 'other'].includes(service.category)) {
        errors.push('Service category is not supported.');
        break;
      }
      if (service.active !== undefined && typeof service.active !== 'boolean') {
        errors.push('Service active must be a boolean.');
        break;
      }
      if (!Number.isInteger(Number(service.durationMinutes)) || Number(service.durationMinutes) < 1 || Number(service.durationMinutes) > 1440) {
        errors.push('Service durationMinutes must be a whole number from 1 to 1440.');
        break;
      }
    }
  }
  return errors;
};

const profileFields = [
  'displayName', 'practitionerType', 'title', 'bio', 'qualification', 'educationalBackground',
  'traditionalLearning', 'sampradaya', 'experienceYears', 'languagesSpoken', 'specializations',
  'servicesOffered', 'location', 'availabilitySlots', 'acceptingBookings', 'avatarUrl',
];

export const createPractitioner = asyncHandler(async (req, res) => {
  const errors = validateProfileInput(req.body);
  if (errors.length) throw new ApiError(400, 'Practitioner profile is incomplete or invalid.', errors);
  if ((req.body.acceptingBookings === true || req.body.availabilitySlots?.length) && !req.body.location?.timezone) {
    throw new ApiError(400, 'Set the practitioner’s IANA time zone before enabling booking requests or weekly availability.');
  }
  if (!req.body.userId) throw new ApiError(400, 'A practitioner profile must be linked to a real account.');
  const profile = Object.fromEntries(profileFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
  profile.verificationStatus = 'pending';
  profile.ratingAverage = 0;
  profile.reviewsCount = 0;

  if (req.body.userId) {
    const linkedUser = isMongoConnected()
      ? await User.findById(req.body.userId)
      : memoryStore.users.find((user) => String(user._id) === String(req.body.userId));
    if (!linkedUser) throw new ApiError(404, 'The practitioner account to link was not found.');
    const roleMatch =
      (profile.practitionerType === 'astrologer' && linkedUser.role === 'astrologer') ||
      (profile.practitionerType === 'numerologist' && linkedUser.role === 'numerologist') ||
      (['pandit', 'acharya'].includes(profile.practitionerType) && linkedUser.role === 'pandit');
    if (!roleMatch) throw new ApiError(400, 'The linked account role does not match the practitioner type.');
    profile.user = linkedUser._id;
  }

  if (isMongoConnected()) {
    const created = await PanditProfile.create(profile);
    return res.status(201).json(new ApiResponse(201, created, 'Profile created and held for administrator review.'));
  }
  const created = { _id: `pan_${randomUUID()}`, ...profile, createdAt: new Date().toISOString() };
  memoryStore.pandits.unshift(created);
  persistLocalStore();
  return res.status(201).json(new ApiResponse(201, created, 'Profile created and held for administrator review.'));
});

export const updatePractitioner = asyncHandler(async (req, res) => {
  const updates = Object.fromEntries(profileFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
  if (!Object.keys(updates).length) throw new ApiError(400, 'No editable profile fields were supplied.');
  let profile;
  let mongoProfile = false;
  if (isMongoConnected() && /^[0-9a-fA-F]{24}$/.test(String(req.params.id))) {
    profile = await PanditProfile.findById(req.params.id);
    mongoProfile = Boolean(profile);
  }
  if (!profile) profile = memoryStore.pandits.find((item) => String(item._id) === String(req.params.id));
  if (!profile) throw new ApiError(404, 'Practitioner not found.');
  if (updates.location) {
    const existingLocation = profile.location?.toObject?.() || profile.location || {};
    updates.location = { ...existingLocation, ...updates.location };
  }
  if (((updates.acceptingBookings === true && profile.acceptingBookings !== true) || (Array.isArray(updates.availabilitySlots) && updates.availabilitySlots.length > 0)) && !(updates.location?.timezone || profile.location?.timezone)) {
    throw new ApiError(400, 'Set the practitioner’s IANA time zone before enabling booking requests or weekly availability.');
  }
  const errors = validateProfileInput(updates, true);
  if (errors.length) throw new ApiError(400, 'Practitioner profile is incomplete or invalid.', errors);
  Object.assign(profile, updates);
  if (mongoProfile) {
    await profile.save();
  } else {
    persistLocalStore();
  }
  return res.json(new ApiResponse(200, profile, 'Practitioner profile updated.'));
});

const reconcileAdminAccessForRole = (account, role, isMongo = false) => {
  if (!account?.adminAccess) return;
  let shouldClear = !ADMIN_ASSIGNABLE_ROLES.includes(role);
  if (!shouldClear && role !== 'admin') {
    try {
      validateAdminAccessAssignment({
        workspaceIds: account.adminAccess.workspaces,
        permissionIds: account.adminAccess.permissions,
        accountRole: role,
      });
    } catch {
      shouldClear = true;
    }
  }
  if (!shouldClear) return;
  if (isMongo) {
    account.adminAccess = undefined;
    account.markModified('adminAccess');
  } else {
    delete account.adminAccess;
  }
};

export const updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!ALL_ROLES.includes(role)) throw new ApiError(400, 'Unsupported account role.');
  if (String(req.user.id) === String(req.params.id) && role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(409, 'The active Master Admin cannot remove their own access.');
  }

  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(req.params.id))) throw new ApiError(400, 'Invalid account id.');
    const account = await User.findById(req.params.id);
    if (!account) throw new ApiError(404, 'Account not found.');
    const previousRole = account.role;
    if (role === ROLES.SUPER_ADMIN && account.role !== ROLES.SUPER_ADMIN) {
      const existingMasters = await User.countDocuments({ role: ROLES.SUPER_ADMIN });
      if (existingMasters > 0) throw new ApiError(409, 'A Master Admin already exists; another cannot be created through this route.');
    }
    account.role = role;
    reconcileAdminAccessForRole(account, role, true);
    if (previousRole !== role) incrementAuthVersion(account);
    await account.save();
    if (previousRole !== role) disconnectUserSockets(account._id);
    if (previousRole !== role) await notifyAccountRoleChanged({ accountId: account._id });
    const safeAccount = account.toObject();
    delete safeAccount.passwordHash;
    return res.json(new ApiResponse(200, safeAccount, 'Account role updated.'));
  }

  const account = memoryStore.users.find((item) => String(item._id) === String(req.params.id));
  if (!account) throw new ApiError(404, 'Account not found.');
  if (role === ROLES.SUPER_ADMIN && account.role !== ROLES.SUPER_ADMIN && memoryStore.users.some((item) => item.role === ROLES.SUPER_ADMIN)) {
    throw new ApiError(409, 'A Master Admin already exists; another cannot be created through this route.');
  }
  const previousRole = account.role;
  account.role = role;
  reconcileAdminAccessForRole(account, role);
  if (previousRole !== role) incrementAuthVersion(account);
  persistLocalStore();
  if (previousRole !== role) disconnectUserSockets(account._id);
  if (previousRole !== role) await notifyAccountRoleChanged({ accountId: account._id });
  const safeAccount = { ...account };
  delete safeAccount.passwordHash;
  return res.json(new ApiResponse(200, safeAccount, 'Account role updated.'));
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') throw new ApiError(400, 'isActive must be a boolean.');
  if (String(req.user.id) === String(req.params.id) && isActive === false) {
    throw new ApiError(409, 'The active Master Admin cannot suspend their own account.');
  }

  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(400, 'Invalid account id.');
    const account = await User.findById(req.params.id);
    if (!account) throw new ApiError(404, 'Account not found.');
    const previousActive = account.isActive !== false;
    if (!isActive && account.role === ROLES.SUPER_ADMIN) {
      const otherActiveMasters = await User.countDocuments({
        role: ROLES.SUPER_ADMIN,
        isActive: { $ne: false },
        _id: { $ne: account._id },
      });
      if (otherActiveMasters === 0) throw new ApiError(409, 'At least one other active Master Admin must remain.');
    }
    account.isActive = isActive;
    if (previousActive !== isActive) incrementAuthVersion(account);
    await account.save();
    if (previousActive !== isActive) disconnectUserSockets(account._id);
    if (previousActive !== isActive) await notifyAccountStatusChanged({ accountId: account._id, isActive });
    return res.json(new ApiResponse(200, safeAdminUser(account), `Account ${isActive ? 'reactivated' : 'suspended'}.`));
  }

  const account = memoryStore.users.find((item) => String(item._id) === String(req.params.id));
  if (!account) throw new ApiError(404, 'Account not found.');
  const previousActive = account.isActive !== false;
  if (!isActive && account.role === ROLES.SUPER_ADMIN && !memoryStore.users.some((item) =>
    String(item._id) !== String(account._id) && item.role === ROLES.SUPER_ADMIN && item.isActive !== false
  )) throw new ApiError(409, 'At least one other active Master Admin must remain.');
  account.isActive = isActive;
  if (previousActive !== isActive) incrementAuthVersion(account);
  persistLocalStore();
  if (previousActive !== isActive) disconnectUserSockets(account._id);
  if (previousActive !== isActive) await notifyAccountStatusChanged({ accountId: account._id, isActive });
  return res.json(new ApiResponse(200, safeAdminUser(account), `Account ${isActive ? 'reactivated' : 'suspended'}.`));
});

export const getAdminArticles = asyncHandler(async (req, res) => {
  const query = parseAdminArticleListQuery(req.query);
  let result;
  if (isMongoConnected()) {
    const matchingAuthorIds = await findMatchingArticleAuthorIds({ UserModel: User, search: query.search });
    const filter = buildAdminArticleMongoFilter({ user: req.user, query, matchingAuthorIds });
    result = await readMongoAdminArticlePagination({ ArticleModel: Article, filter, query });
  } else {
    result = readLocalAdminArticlePage({ records: memoryStore.articles, users: memoryStore.users, user: req.user, query });
  }
  return res.json(new ApiResponse(200, result.items, 'Admin articles loaded.', { pagination: result.pagination }));
});

const findArticleForModeration = async (id) => {
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(id))) throw new ApiError(400, 'Invalid article id.');
    const article = await Article.findById(id);
    if (!article) throw new ApiError(404, 'Article not found.');
    return article;
  }
  const article = memoryStore.articles.find((item) => String(item._id) === String(id));
  if (!article) throw new ApiError(404, 'Article not found.');
  return article;
};

const saveModeratedArticle = async (article, actor, action) => {
  await ensureArticleRevisionBaseline(article, actor);
  if (isMongoConnected()) await article.save();
  else {
    article.updatedAt = new Date().toISOString();
    persistLocalStore();
  }
  await recordArticleRevision({ article, actor, action });
};

const clearScheduledPublication = (article) => {
  article.scheduledPublishAt = undefined;
  article.scheduledBy = undefined;
  article.scheduleBlockedReason = '';
};

export const approveArticle = asyncHandler(async (req, res) => {
  const article = await findArticleForModeration(req.params.id);
  assertAdminArticlePermission(req.user, article, 'approve');
  if (article.status !== 'draft') throw new ApiError(409, 'Only a private draft can be approved; return archived or published content to draft first.');
  article.status = 'approved';
  article.reviewedBy = req.user.id;
  article.approvedBy = req.user.id;
  article.approvedAt = new Date();
  article.publishedBy = undefined;
  article.publishedAt = undefined;
  clearScheduledPublication(article);
  article.isScholarVerified = false;
  article.verifiedBy = undefined;
  await saveModeratedArticle(article, req.user, 'approved');
  return res.json(new ApiResponse(200, article, 'Article approved. It remains private until separately published.'));
});

export const publishArticle = asyncHandler(async (req, res) => {
  const article = await findArticleForModeration(req.params.id);
  assertAdminArticlePermission(req.user, article, 'publish');
  if (article.status !== 'approved' || !article.approvedBy) throw new ApiError(409, 'Only approved article content can be published.');
  if (!article.author) throw new ApiError(409, 'An article needs a linked real author account before it can be published.');
  const gaps = articlePublicationGaps(article);
  if (gaps.length) throw new ApiError(409, `Article publication is blocked until you record ${gaps.join(' and ')}.`);
  if (article.newsLane && !article.publicationDate) {
    article.publicationDate = new Date().toISOString().slice(0, 10);
    res.locals.auditChangedFields = ['publicationDate'];
  }
  article.status = 'published';
  article.publishedBy = req.user.id;
  article.publishedAt = new Date();
  clearScheduledPublication(article);
  await saveModeratedArticle(article, req.user, 'published');
  return res.json(new ApiResponse(200, article, 'Approved article published.'));
});

export const scheduleArticle = asyncHandler(async (req, res) => {
  const article = await findArticleForModeration(req.params.id);
  assertAdminArticlePermission(req.user, article, 'publish');
  const scheduledPublishAt = new Date(req.body.scheduledPublishAt);
  if (!Number.isFinite(scheduledPublishAt.getTime()) || scheduledPublishAt.getTime() <= Date.now()) {
    throw new ApiError(400, 'Choose a publication time in the future.');
  }
  if (article.status !== 'approved' || !article.approvedBy || !article.reviewedBy) {
    throw new ApiError(409, 'Only an approved article with a recorded review can be scheduled.');
  }
  if (!article.author) throw new ApiError(409, 'A linked author account is required before scheduling publication.');
  const authorAccount = isMongoConnected()
    ? await User.exists({ _id: article.author })
    : memoryStore.users.some((user) => String(user._id) === String(article.author?._id || article.author));
  if (!authorAccount) throw new ApiError(409, 'The linked author account no longer exists.');
  const gaps = articlePublicationGaps(article);
  if (gaps.length) throw new ApiError(409, `Article publication is blocked until you record ${gaps.join(' and ')}.`);

  article.status = 'scheduled';
  article.scheduledPublishAt = scheduledPublishAt;
  article.scheduledBy = req.user.id;
  article.scheduleBlockedReason = '';
  article.publishedBy = undefined;
  article.publishedAt = undefined;
  await saveModeratedArticle(article, req.user, 'scheduled');
  return res.json(new ApiResponse(200, article, 'Article scheduled. It remains private until the due-time publication checks pass.'));
});

export const unscheduleArticle = asyncHandler(async (req, res) => {
  const article = await findArticleForModeration(req.params.id);
  assertAdminArticlePermission(req.user, article, 'publish');
  if (article.status !== 'scheduled') throw new ApiError(409, 'Only a scheduled article can be returned to the approved queue.');
  article.status = 'approved';
  clearScheduledPublication(article);
  await saveModeratedArticle(article, req.user, 'unscheduled');
  return res.json(new ApiResponse(200, article, 'Schedule cancelled; article remains approved and private.'));
});

export const unpublishArticle = asyncHandler(async (req, res) => {
  const article = await findArticleForModeration(req.params.id);
  assertAdminArticlePermission(req.user, article, 'publish');
  if (article.status !== 'published') throw new ApiError(409, 'Only a published article can be unpublished.');
  article.status = 'approved';
  article.publishedBy = undefined;
  article.publishedAt = undefined;
  clearScheduledPublication(article);
  await saveModeratedArticle(article, req.user, 'unpublished');
  return res.json(new ApiResponse(200, article, 'Article unpublished and returned to the approved private queue.'));
});

export const reviewArticle = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const article = await findArticleForModeration(req.params.id);
  assertAdminArticlePermission(req.user, article, 'review');
  if (status === 'published') throw new ApiError(409, 'Publishing requires a separate approval and publish transition.');
  if (!['draft', 'archived'].includes(status)) throw new ApiError(400, 'Unsupported article status.');
  if (article.status === 'published' && req.user.role !== 'super_admin') assertAdminArticlePermission(req.user, article, 'publish');
  article.status = status;
  article.isScholarVerified = false;
  article.verifiedBy = undefined;
  clearScheduledPublication(article);
  if (status === 'draft') {
    article.reviewedBy = undefined;
    article.approvedBy = undefined;
    article.approvedAt = undefined;
    article.publishedBy = undefined;
    article.publishedAt = undefined;
  } else {
    article.publishedBy = undefined;
    article.publishedAt = undefined;
  }
  await saveModeratedArticle(article, req.user, status === 'archived' ? 'archived' : 'drafted');
  return res.json(new ApiResponse(200, article, 'Article status updated.'));
});


const adminArticleFields = ['slug', 'title', 'subtitle', 'description', 'summary', 'body', 'bodyFormat', 'notes', 'moduleType', 'jyotishaType', 'jyotishaDetails', 'jivanDarshanProfile', 'categoryLabel', 'taxonomyTopicId', 'contentPath', 'knowledgeDetails', 'sourceReferences', 'contentRights', 'tags', 'readingTimeMinutes', 'publicationDate', 'coverImage', 'coverImageRights', 'accessPolicy', 'seo'];

const normalizeJyotishaArticleUpdate = (article, updates) => {
  const nextModuleType = updates.moduleType || article.moduleType;
  if (nextModuleType !== 'astrology_knowledge' && (Object.hasOwn(updates, 'jyotishaType') || Object.hasOwn(updates, 'jyotishaDetails'))) {
    throw new ApiError(400, 'Jyotisha fields are only supported in the Astrology Knowledge module.');
  }
  if (Object.hasOwn(updates, 'moduleType') && nextModuleType !== 'astrology_knowledge') {
    updates.jyotishaType = '';
    updates.jyotishaDetails = {};
  }
};

const normalizeJivanDarshanArticleUpdate = (article, updates) => {
  const nextModuleType = updates.moduleType || article.moduleType;
  if (Object.hasOwn(updates, 'jivanDarshanProfile') && nextModuleType !== 'jivan_darshan') {
    throw new ApiError(400, 'Saint profile fields are only supported in the Jivan Darshan module.');
  }
  if (Object.hasOwn(updates, 'moduleType') && nextModuleType !== 'jivan_darshan') updates.jivanDarshanProfile = undefined;
};

const validateNewsArticleModuleType = (article, updates) => {
  if (article.newsLane && Object.hasOwn(updates, 'moduleType') && updates.moduleType !== 'blog') {
    throw new ApiError(409, 'News-lane articles must remain in the blog base module.');
  }
};

const validateArticleTaxonomyAssignment = async (updates, article) => {
  const currentArticle = article.toObject?.() || article;
  const nextArticle = { ...currentArticle, ...updates };
  const taxonomyTopicChanged = Object.hasOwn(updates, 'taxonomyTopicId');
  const entersAstrologyScope = isAstrologyTaxonomyArticle(nextArticle) && !isAstrologyTaxonomyArticle(currentArticle);
  if (!taxonomyTopicChanged && !entersAstrologyScope) return;
  const topicId = taxonomyTopicChanged ? updates.taxonomyTopicId : currentArticle.taxonomyTopicId;
  if (!topicId) {
    if (taxonomyTopicChanged) {
      updates.taxonomyTopicId = '';
      updates.contentPath = undefined;
    }
    return;
  }
  const taxonomy = await getActiveArticleTaxonomyTopic(topicId, nextArticle);
  if (!taxonomy) throw new ApiError(400, 'Choose an active topic with a complete section-to-topic hierarchy.');
  if (taxonomyTopicChanged) updates.taxonomyTopicId = String(topicId);
  updates.contentPath = {
    ...(currentArticle.contentPath?.toObject?.() || currentArticle.contentPath || {}),
    ...(updates.contentPath || {}),
    ...taxonomy.contentPath,
  };
};

export const updateAdminArticle = asyncHandler(async (req, res) => {
  const updates = Object.fromEntries(adminArticleFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
  if (!Object.keys(updates).length) throw new ApiError(400, 'No editable article fields were supplied.');
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(req.params.id))) throw new ApiError(400, 'Invalid article id.');
    const article = await Article.findById(req.params.id);
    if (!article) throw new ApiError(404, 'Article not found.');
    normalizeJyotishaArticleUpdate(article, updates);
    normalizeJivanDarshanArticleUpdate(article, updates);
    assertAdminArticlePermission(req.user, article, 'edit');
    validateNewsArticleModuleType(article, updates);
    assertAdminArticlePermission(req.user, { ...(article.toObject?.() || article), ...updates }, 'edit');
    await validateArticleTaxonomyAssignment(updates, article);
    if (updates.slug && updates.slug !== article.slug && await Article.exists({ slug: updates.slug })) throw new ApiError(409, 'That article slug is already in use.');
    if (updates.contentPath) updates.contentPath = { ...(article.contentPath?.toObject?.() || article.contentPath || {}), ...updates.contentPath };
    await ensureArticleRevisionBaseline(article, req.user);
    Object.assign(article, updates);
    article.editedBy = req.user.id;
    if (['approved', 'scheduled', 'published'].includes(article.status)) {
      article.status = 'draft';
      article.reviewedBy = undefined;
      article.approvedBy = undefined;
      article.approvedAt = undefined;
      article.publishedBy = undefined;
      article.publishedAt = undefined;
      clearScheduledPublication(article);
      article.isScholarVerified = false;
      article.verifiedBy = undefined;
    }
    await article.save();
    await recordArticleRevision({ article, actor: req.user, action: 'edited' });
    return res.json(new ApiResponse(200, article, 'Article saved as a private draft; a fresh review is required before publication.'));
  }
  const article = memoryStore.articles.find((item) => String(item._id) === String(req.params.id));
  if (!article) throw new ApiError(404, 'Article not found.');
  normalizeJyotishaArticleUpdate(article, updates);
  normalizeJivanDarshanArticleUpdate(article, updates);
  assertAdminArticlePermission(req.user, article, 'edit');
  validateNewsArticleModuleType(article, updates);
  assertAdminArticlePermission(req.user, { ...article, ...updates }, 'edit');
  await validateArticleTaxonomyAssignment(updates, article);
  if (updates.slug && updates.slug !== article.slug && memoryStore.articles.some((item) => item.slug === updates.slug)) throw new ApiError(409, 'That article slug is already in use.');
  if (updates.contentPath) updates.contentPath = { ...(article.contentPath || {}), ...updates.contentPath };
  await ensureArticleRevisionBaseline(article, req.user);
  Object.assign(article, updates);
  article.editedBy = req.user.id;
  if (['approved', 'scheduled', 'published'].includes(article.status)) {
    article.status = 'draft';
    article.reviewedBy = '';
    article.approvedBy = '';
    article.approvedAt = null;
    article.publishedBy = '';
    article.publishedAt = null;
    article.scheduledPublishAt = null;
    article.scheduledBy = '';
    article.scheduleBlockedReason = '';
    article.isScholarVerified = false;
    article.verifiedBy = '';
  }
  article.updatedAt = new Date().toISOString();
  await recordArticleRevision({ article, actor: req.user, action: 'edited' });
  return res.json(new ApiResponse(200, article, 'Article saved as a private draft; a fresh review is required before publication.'));
});

export const deleteAdminArticle = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(req.params.id))) throw new ApiError(400, 'Invalid article id.');
    const article = await Article.findById(req.params.id);
    if (!article) throw new ApiError(404, 'Article not found.');
    assertAdminArticlePermission(req.user, article, 'delete');
    if (article.status === 'published') throw new ApiError(409, 'Archive a published article before deleting it.');
    await ensureArticleRevisionBaseline(article, req.user);
    await recordArticleRevision({ article, actor: req.user, action: 'deleted' });
    await article.deleteOne();
    return res.json(new ApiResponse(200, { id: req.params.id }, 'Archived/draft article deleted.'));
  }
  const index = memoryStore.articles.findIndex((item) => String(item._id) === String(req.params.id));
  if (index < 0) throw new ApiError(404, 'Article not found.');
  const article = memoryStore.articles[index];
  assertAdminArticlePermission(req.user, article, 'delete');
  if (article.status === 'published') throw new ApiError(409, 'Archive the published article before deleting it.');
  await ensureArticleRevisionBaseline(article, req.user);
  const [deleted] = memoryStore.articles.splice(index, 1);
  try {
    await recordArticleRevision({ article: deleted, actor: req.user, action: 'deleted' });
  } catch (error) {
    memoryStore.articles.splice(index, 0, deleted);
    throw error;
  }
  return res.json(new ApiResponse(200, { id: deleted._id }, 'Archived/draft article deleted.'));
});

const QUEUE_KINDS = ['booking', 'consultation'];
const bookingStatuses = ['requested', 'confirmed', 'in_progress', 'completed', 'cancelled'];
const consultationStatuses = ['requested', 'scheduled', 'completed', 'cancelled'];
const bookingTransitions = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};
const consultationTransitions = {
  requested: ['scheduled', 'cancelled'],
  scheduled: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};
const validObjectId = (value) => /^[0-9a-fA-F]{24}$/.test(String(value));
const queueKind = (value) => (value === 'bookings' || value === 'puja' ? 'booking' : value === 'consultations' ? 'consultation' : value);
const queueSearch = (record, search) => {
  if (!search) return true;
  const needle = String(search).toLowerCase();
  return [record.bookingCode, record.consultationCode, record.seekerName, record.seekerEmail, record.panditName, record.practitionerName, record.ritualName, record.domain]
    .some((value) => String(value || '').toLowerCase().includes(needle));
};

const findVerifiedPractitioner = async (id, kind) => {
  if (!id) throw new ApiError(400, 'A practitioner assignment is required.');
  const allowedTypes = kind === 'booking' ? ['pandit', 'acharya'] : ['astrologer', 'numerologist'];
  const allowedRoles = kind === 'booking' ? ['pandit'] : ['astrologer', 'numerologist'];
  if (isMongoConnected()) {
    if (!validObjectId(id)) throw new ApiError(400, 'Invalid practitioner profile id.');
    const profile = await PanditProfile.findById(id);
    if (!profile || profile.verificationStatus !== 'verified' || !profile.user || !allowedTypes.includes(profile.practitionerType)) {
      throw new ApiError(409, 'Only an existing, verified practitioner account can be assigned.');
    }
    const account = await User.findById(profile.user).select('fullName role email');
    if (!account || !allowedRoles.includes(account.role)) {
      throw new ApiError(409, 'Only an existing, verified practitioner account can be assigned.');
    }
    return { profile, account };
  }
  const profile = memoryStore.pandits.find((item) => String(item._id) === String(id));
  const account = profile && memoryStore.users.find((item) => String(item._id) === String(profile.user || profile.userId));
  if (!profile || profile.verificationStatus !== 'verified' || !allowedTypes.includes(profile.practitionerType) || !account || !allowedRoles.includes(account.role)) {
    throw new ApiError(409, 'Only an existing, verified practitioner account can be assigned.');
  }
  return { profile, account };
};

const queueQuery = (kind, req) => {
  const { status, practitionerId, search } = req.query;
  const statuses = kind === 'booking' ? bookingStatuses : consultationStatuses;
  if (status && !statuses.includes(status)) return { _id: { $exists: false } };
  const query = {};
  if (status) query.status = status;
  if (practitionerId) query[kind === 'booking' ? 'panditProfile' : 'practitioner'] = practitionerId;
  if (search?.trim()) {
    const expression = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = kind === 'booking'
      ? [{ bookingCode: expression }, { seekerName: expression }, { seekerEmail: expression }, { panditName: expression }, { ritualName: expression }]
      : [{ consultationCode: expression }, { seekerName: expression }, { seekerEmail: expression }, { practitionerName: expression }, { domain: expression }];
  }
  return query;
};

export const getAdminQueues = asyncHandler(async (req, res) => {
  const requestedKind = queueKind(req.query.kind || 'all');
  if (requestedKind !== 'all' && !QUEUE_KINDS.includes(requestedKind)) throw new ApiError(400, 'Unknown queue kind.');
  if (req.query.status && ![...new Set([...bookingStatuses, ...consultationStatuses])].includes(req.query.status)) throw new ApiError(400, 'Unsupported queue status filter.');
  const kinds = requestedKind === 'all' ? QUEUE_KINDS : [requestedKind];
  if (isMongoConnected()) {
    const records = await Promise.all(kinds.map(async (kind) => {
      const Model = kind === 'booking' ? Booking : Consultation;
      const items = await Model.find(queueQuery(kind, req)).sort({ createdAt: -1 }).populate(kind === 'booking' ? 'panditProfile' : 'practitioner');
      return [kind === 'booking' ? 'bookings' : 'consultations', items];
    }));
    const result = Object.fromEntries(records);
    if (result.consultations) {
      result.consultations = await includeVerifiedConsultationPayment(result.consultations);
      if (req.user.role !== ROLES.SUPER_ADMIN) result.consultations = result.consultations.map(withoutPrivateNotes);
    }
    return res.json(new ApiResponse(200, result));
  }
  const filter = (kind, item) => {
    const status = req.query.status;
    const practitionerId = req.query.practitionerId;
    return (!status || item.status === status) && (!practitionerId || String(item[kind === 'booking' ? 'panditProfile' : 'practitioner']) === String(practitionerId)) && queueSearch(item, req.query.search);
  };
  const result = {};
  if (kinds.includes('booking')) result.bookings = memoryStore.bookings.filter((item) => filter('booking', item));
  if (kinds.includes('consultation')) {
    result.consultations = await includeVerifiedConsultationPayment(
      memoryStore.consultations.filter((item) => filter('consultation', item))
    );
    if (req.user.role !== ROLES.SUPER_ADMIN) result.consultations = result.consultations.map(withoutPrivateNotes);
  }
  return res.json(new ApiResponse(200, result));
});

export const updateAdminQueueRecord = asyncHandler(async (req, res) => {
  const kind = queueKind(req.params.kind);
  if (!QUEUE_KINDS.includes(kind)) throw new ApiError(400, 'Unknown queue kind.');
  const { status, practitionerId } = req.body || {};
  const statuses = kind === 'booking' ? bookingStatuses : consultationStatuses;
  if (status && !statuses.includes(status)) throw new ApiError(400, 'Unsupported status value.');
  if (!status && !practitionerId) throw new ApiError(400, 'Provide a permitted status transition or practitioner assignment.');
  const assignment = practitionerId ? await findVerifiedPractitioner(practitionerId, kind) : null;
  const assertConsultationPaid = async (record) => {
    if (kind === 'consultation' && (status === 'scheduled' || status === 'completed' || assignment)) {
      const [verified] = await includeVerifiedConsultationPayment([record]);
      if (!verified?.paymentVerified) throw new ApiError(409, 'Consultations can only be assigned, scheduled, or completed after verified payment.');
    }
  };
  if (isMongoConnected()) {
    if (!validObjectId(req.params.id)) throw new ApiError(400, 'Invalid queue record id.');
    const Model = kind === 'booking' ? Booking : Consultation;
    const record = await Model.findById(req.params.id);
    if (!record) throw new ApiError(404, 'Queue record not found.');
    await assertConsultationPaid(record);
    if (kind === 'consultation' && assignment) await assertConsultationEligibility(record, assignment.profile._id);
    if (kind === 'consultation' && status === 'scheduled' && !assignment) await assertConsultationEligibility(record, record.practitioner?._id || record.practitioner || record.practitionerId);
    if (kind === 'consultation' && status === 'completed' && !(record.practitioner?._id || record.practitioner || record.practitionerId) && !assignment) throw new ApiError(409, 'An assigned specialist is required before this consultation can be completed.');
    if (status && !((kind === 'booking' ? bookingTransitions : consultationTransitions)[record.status] || []).includes(status)) {
      throw new ApiError(409, `Status cannot transition from ${record.status} to ${status}.`);
    }
    if (kind === 'booking' && status === 'confirmed' && record.paymentStatus !== 'paid') throw new ApiError(409, 'A booking cannot be confirmed without a verified payment.');
    const previousStatus = record.status;
    const previousPractitionerId = String(kind === 'booking' ? (record.panditProfile?._id || record.panditProfile || record.panditId) : (record.practitioner?._id || record.practitioner || record.practitionerId) || '');
    if (status) record.status = status;
    if (assignment) {
      if (kind === 'booking') Object.assign(record, { panditProfile: assignment.profile._id, panditId: String(assignment.profile._id), panditName: assignment.profile.displayName });
      else Object.assign(record, { practitioner: assignment.profile._id, practitionerId: String(assignment.profile._id), practitionerName: assignment.profile.displayName });
    }
    await record.save();
    const currentPractitionerId = String(kind === 'booking' ? (record.panditProfile?._id || record.panditProfile || record.panditId) : (record.practitioner?._id || record.practitioner || record.practitionerId) || '');
    if (assignment && previousPractitionerId !== currentPractitionerId) {
      await notifyQueueAssignment({ kind, record, practitionerAccount: assignment.account._id, practitionerName: assignment.profile.displayName });
    }
    if (status && previousStatus !== status) await notifyQueueStatusChange({ kind, record, status });
    return res.json(new ApiResponse(200, kind === 'consultation' && req.user.role !== ROLES.SUPER_ADMIN ? withoutPrivateNotes(record) : record, 'Queue record updated without changing payment state.'));
  }
  const collection = kind === 'booking' ? memoryStore.bookings : memoryStore.consultations;
  const record = collection.find((item) => String(item._id) === String(req.params.id));
  if (!record) throw new ApiError(404, 'Queue record not found.');
  await assertConsultationPaid(record);
  if (kind === 'consultation' && assignment) await assertConsultationEligibility(record, assignment.profile._id);
  if (kind === 'consultation' && status === 'scheduled' && !assignment) await assertConsultationEligibility(record, record.practitioner?._id || record.practitioner || record.practitionerId);
  if (kind === 'consultation' && status === 'completed' && !(record.practitioner?._id || record.practitioner || record.practitionerId) && !assignment) throw new ApiError(409, 'An assigned specialist is required before this consultation can be completed.');
  if (status && !((kind === 'booking' ? bookingTransitions : consultationTransitions)[record.status] || []).includes(status)) throw new ApiError(409, `Status cannot transition from ${record.status} to ${status}.`);
  if (kind === 'booking' && status === 'confirmed' && record.paymentStatus !== 'paid') throw new ApiError(409, 'A booking cannot be confirmed without a verified payment.');
  const previousStatus = record.status;
  const previousPractitionerId = String(kind === 'booking' ? (record.panditProfile?._id || record.panditProfile || record.panditId) : (record.practitioner?._id || record.practitioner || record.practitionerId) || '');
  if (status) record.status = status;
  if (assignment) {
    if (kind === 'booking') Object.assign(record, { panditProfile: String(assignment.profile._id), panditId: String(assignment.profile._id), panditName: assignment.profile.displayName });
    else Object.assign(record, { practitioner: String(assignment.profile._id), practitionerId: String(assignment.profile._id), practitionerName: assignment.profile.displayName });
  }
  record.updatedAt = new Date().toISOString();
  persistLocalStore();
  const currentPractitionerId = String(kind === 'booking' ? (record.panditProfile?._id || record.panditProfile || record.panditId) : (record.practitioner?._id || record.practitioner || record.practitionerId) || '');
  if (assignment && previousPractitionerId !== currentPractitionerId) {
    await notifyQueueAssignment({ kind, record, practitionerAccount: assignment.account._id, practitionerName: assignment.profile.displayName });
  }
  if (status && previousStatus !== status) await notifyQueueStatusChange({ kind, record, status });
  return res.json(new ApiResponse(200, kind === 'consultation' && req.user.role !== ROLES.SUPER_ADMIN ? withoutPrivateNotes(record) : record, 'Queue record updated without changing payment state.'));
});
