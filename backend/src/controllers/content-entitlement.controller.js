import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { ContentEntitlement, User } from '../models/index.js';
import { CONTENT_ENTITLEMENT_TYPES } from '../models/ContentEntitlement.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { findGrantableContentItem, contentItemLabel, listGrantableContentItems } from '../services/content-entitlement.service.js';

const idOf = (value) => String(value?._id ?? value?.id ?? value ?? '');
const safeUser = (user) => user ? ({
  id: idOf(user),
  fullName: typeof user.fullName === 'string' ? user.fullName : '',
  email: typeof user.email === 'string' ? user.email : '',
  role: typeof user.role === 'string' ? user.role : '',
}) : null;
const safeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const loadEntitlements = async () => isMongoConnected()
  ? ContentEntitlement.find({}).sort({ grantedAt: -1 }).limit(500).lean()
  : [...(memoryStore.contentEntitlements || [])].sort((a, b) => String(b.grantedAt || '').localeCompare(String(a.grantedAt || ''))).slice(0, 500);

export const getAdminContentEntitlements = asyncHandler(async (_req, res) => {
  const records = await loadEntitlements();
  const actorIds = [...new Set(records.flatMap((record) => [record.targetUserId, record.grantedBy, record.revokedBy].filter(Boolean).map(String)))];
  let users = [];
  if (isMongoConnected()) {
    const objectIds = actorIds.filter((id) => /^[0-9a-fA-F]{24}$/.test(id));
    if (objectIds.length) users = await User.find({ _id: { $in: objectIds } }).select('fullName email role').lean();
  } else {
    users = memoryStore.users.filter((user) => actorIds.includes(idOf(user)));
  }
  const userById = new Map(users.map((user) => [idOf(user), safeUser(user)]));
  const data = records.map((record) => ({
    ...record,
    targetUser: userById.get(String(record.targetUserId)) || null,
    grantedByUser: userById.get(String(record.grantedBy)) || null,
    revokedByUser: record.revokedBy ? userById.get(String(record.revokedBy)) || null : null,
  }));
  return res.json(new ApiResponse(200, data));
});

export const searchContentEntitlementUsers = asyncHandler(async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (query.length < 2 || query.length > 120) throw new ApiError(400, 'Search for a user with 2 to 120 characters.');
  let users;
  if (isMongoConnected()) {
    const expression = new RegExp(safeRegex(query), 'i');
    users = await User.find({ isActive: { $ne: false }, $or: [{ fullName: expression }, { email: expression }] })
      .select('fullName email role isActive').sort({ fullName: 1 }).limit(50).lean();
  } else {
    const needle = query.toLocaleLowerCase();
    users = memoryStore.users.filter((user) => user.isActive !== false &&
      `${user.fullName || ''} ${user.email || ''}`.toLocaleLowerCase().includes(needle))
      .sort((a, b) => String(a.fullName || '').localeCompare(String(b.fullName || ''))).slice(0, 50);
  }
  return res.json(new ApiResponse(200, users.map(safeUser)));
});

export const getGrantableContentItems = asyncHandler(async (req, res) => {
  const contentType = String(req.query.contentType || '');
  if (!CONTENT_ENTITLEMENT_TYPES.includes(contentType)) throw new ApiError(400, 'Choose a supported content type.');
  return res.json(new ApiResponse(200, await listGrantableContentItems(contentType)));
});

export const createManualContentEntitlement = asyncHandler(async (req, res) => {
  const targetUserId = String(req.body.targetUserId);
  if (targetUserId === String(req.user.id)) throw new ApiError(409, 'A Master Admin cannot grant an individual-purchase entitlement to their own account.');
  if (isMongoConnected() && !/^[0-9a-fA-F]{24}$/.test(targetUserId)) throw new ApiError(400, 'Invalid target user ID.');

  const targetUser = isMongoConnected()
    ? await User.findById(targetUserId).select('fullName email role isActive')
    : memoryStore.users.find((user) => idOf(user) === targetUserId);
  if (!targetUser) throw new ApiError(404, 'Target user not found.');
  if (targetUser.isActive === false) throw new ApiError(409, 'An inactive account cannot receive a new content entitlement.');

  const { contentType, contentId } = req.body;
  const item = await findGrantableContentItem(contentType, contentId);
  if (!item) throw new ApiError(409, 'Only already-published, reviewed content explicitly marked individual_purchase can receive a manual entitlement.');

  const duplicate = isMongoConnected()
    ? await ContentEntitlement.exists({ targetUserId, contentType, contentId: String(contentId), status: 'active' })
    : (memoryStore.contentEntitlements || []).some((entry) => entry.targetUserId === targetUserId &&
      entry.contentType === contentType && entry.contentId === String(contentId) && entry.status === 'active');
  if (duplicate) throw new ApiError(409, 'This user already has an active entitlement for that exact content item.');

  const now = new Date();
  const actorId = String(req.user.id);
  const grant = {
    targetUserId,
    contentType,
    contentId: String(contentId),
    contentLabelAtGrant: contentItemLabel(contentType, item),
    status: 'active',
    grantMethod: 'admin_manual_external_reference',
    externalPaymentReference: req.body.externalPaymentReference.trim(),
    verificationNote: req.body.verificationNote.trim(),
    grantedBy: actorId,
    grantedAt: now,
    auditTrail: [{
      action: 'granted',
      actorId,
      actorRole: req.user.role,
      recordedAt: now,
      externalPaymentReference: req.body.externalPaymentReference.trim(),
      verificationNote: req.body.verificationNote.trim(),
      revocationNote: '',
    }],
  };

  if (isMongoConnected()) {
    try {
      const created = await ContentEntitlement.create(grant);
      return res.status(201).json(new ApiResponse(201, {
        ...created.toObject(), targetUser: safeUser(targetUser),
      }, 'Manual entitlement recorded. The app did not process or independently verify the external payment.'));
    } catch (error) {
      if (error?.code === 11000) throw new ApiError(409, 'This user already has an active entitlement for that exact content item.');
      throw error;
    }
  }

  const created = {
    _id: `ent_${randomUUID()}`,
    ...grant,
    grantedAt: now.toISOString(),
    auditTrail: grant.auditTrail.map((event) => ({ ...event, recordedAt: now.toISOString() })),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  memoryStore.contentEntitlements.push(created);
  persistLocalStore();
  return res.status(201).json(new ApiResponse(201, {
    ...created, targetUser: safeUser(targetUser),
  }, 'Manual entitlement recorded. The app did not process or independently verify the external payment.'));
});

export const revokeManualContentEntitlement = asyncHandler(async (req, res) => {
  if (isMongoConnected() && !/^[0-9a-fA-F]{24}$/.test(String(req.params.id))) throw new ApiError(400, 'Invalid entitlement ID.');
  const record = isMongoConnected()
    ? await ContentEntitlement.findById(req.params.id)
    : (memoryStore.contentEntitlements || []).find((item) => idOf(item) === String(req.params.id));
  if (!record) throw new ApiError(404, 'Content entitlement not found.');
  if (record.status !== 'active') throw new ApiError(409, 'Only an active entitlement can be revoked.');

  const now = new Date();
  const actorId = String(req.user.id);
  record.status = 'revoked';
  record.revokedBy = actorId;
  record.revokedAt = now;
  record.revocationNote = req.body.revocationNote.trim();
  record.auditTrail.push({
    action: 'revoked', actorId, actorRole: req.user.role, recordedAt: now,
    externalPaymentReference: '', verificationNote: '', revocationNote: req.body.revocationNote.trim(),
  });

  if (isMongoConnected()) {
    await record.save();
    return res.json(new ApiResponse(200, record, 'Entitlement revoked; the grant and audit history were retained.'));
  }
  record.revokedAt = now.toISOString();
  record.auditTrail[record.auditTrail.length - 1].recordedAt = now.toISOString();
  record.updatedAt = now.toISOString();
  persistLocalStore();
  return res.json(new ApiResponse(200, record, 'Entitlement revoked; the grant and audit history were retained.'));
});
