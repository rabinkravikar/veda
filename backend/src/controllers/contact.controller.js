import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';
import { ContactInquiry } from '../models/index.js';
import { ROLES } from '../config/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

export const submitContactInquiry = asyncHandler(async (req, res) => {
  const data = { ...req.body, email: req.body.email.trim().toLowerCase(), status: 'new' };
  let id;
  if (isMongoConnected()) {
    const saved = await ContactInquiry.create(data);
    id = String(saved._id);
  } else {
    const now = new Date().toISOString();
    const saved = { _id: `inq_${randomUUID()}`, ...data, createdAt: now, updatedAt: now };
    memoryStore.contactInquiries.unshift(saved);
    persistLocalStore();
    id = saved._id;
  }
  return res.status(201).json(new ApiResponse(201, { id, status: 'received' }, 'Your inquiry was recorded. Email notifications are not configured, so an immediate reply cannot be guaranteed.'));
});

export const listContactInquiries = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.SUPER_ADMIN) throw new ApiError(403, 'Master Admin access is required for contact inquiries.');
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 200);
  const offset = (page - 1) * limit;
  let items;
  let total;
  if (isMongoConnected()) {
    [total, items] = await Promise.all([
      ContactInquiry.countDocuments({}),
      ContactInquiry.find({}).sort({ createdAt: -1, _id: -1 }).skip(offset).limit(limit).lean(),
    ]);
  } else {
    total = memoryStore.contactInquiries.length;
    items = memoryStore.contactInquiries.slice(offset, offset + limit);
  }
  return res.json(new ApiResponse(200, { items, total, page, limit, hasMore: offset + items.length < total }));
});

export const updateContactInquiryStatus = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.SUPER_ADMIN) throw new ApiError(403, 'Master Admin access is required to update contact inquiries.');
  if (isMongoConnected() && !mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid contact inquiry ID.');
  const item = isMongoConnected()
    ? await ContactInquiry.findById(req.params.id)
    : memoryStore.contactInquiries.find((entry) => String(entry._id) === String(req.params.id));
  if (!item) throw new ApiError(404, 'Contact inquiry not found.');
  item.status = req.body.status;
  item.reviewedBy = req.body.status === 'new' ? null : req.user.id;
  item.reviewedAt = req.body.status === 'new' ? null : new Date();
  if (isMongoConnected()) await item.save();
  else {
    item.updatedAt = new Date().toISOString();
    persistLocalStore();
  }
  return res.json(new ApiResponse(200, item, `Inquiry marked ${item.status}.`));
});
