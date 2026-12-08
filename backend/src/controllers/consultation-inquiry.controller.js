import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { ConsultationInquiry } from '../models/ConsultationInquiry.model.js';
import { MASTER_ADMIN_ROLES } from '../config/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const makeRequestCode = () => `VD-INQ-${randomUUID().replaceAll('-', '').toUpperCase()}`;
const isMasterAdmin = (user) => MASTER_ADMIN_ROLES.includes(user.role);
const plain = (record) => record?.toObject ? record.toObject() : { ...record };

const seekerView = (record) => {
  const item = plain(record);
  delete item.reviewHistory;
  delete item.seeker;
  return item;
};

const adminView = (record) => {
  const item = plain(record);
  delete item.seeker;
  return item;
};

const matchOwner = (record, userId) => String(record.seekerId || record.seeker || '') === String(userId);

export const createConsultationInquiry = asyncHandler(async (req, res) => {
  const requestCode = makeRequestCode();
  const now = new Date();
  const record = {
    requestCode,
    seekerId: String(req.user.id),
    seekerName: String(req.user.fullName || req.body.birthInformation.fullName).slice(0, 120),
    seekerEmail: String(req.user.email || '').slice(0, 254),
    privacyAcknowledgedAt: now,
    privacyNoticeVersion: 'consultation-inquiry-v1',
    birthInformation: req.body.birthInformation,
    topics: req.body.topics,
    concerns: req.body.concerns,
    questions: req.body.questions,
    expectations: req.body.expectations,
    preferences: req.body.preferences,
    workflowStatus: 'pending',
    paymentStatus: 'awaiting_payment',
    paymentProviderStatus: 'not_configured',
    assignmentStatus: 'unassigned',
    appointmentConfirmed: false,
    reviewHistory: [],
    createdAt: now,
    updatedAt: now,
  };

  let saved;
  if (isMongoConnected()) {
    saved = await ConsultationInquiry.create({
      ...record,
      ...( /^[0-9a-fA-F]{24}$/.test(String(req.user.id)) ? { seeker: req.user.id } : {}),
    });
  } else {
    saved = { _id: `inq_${randomUUID()}`, ...record, createdAt: now.toISOString(), updatedAt: now.toISOString() };
    memoryStore.consultationInquiries.unshift(saved);
    persistLocalStore();
  }

  return res.status(201).json(new ApiResponse(201, seekerView(saved),
    'Inquiry saved as Pending. Payment is awaiting a future verified provider; no provider is configured. This is not paid, assigned, booked, or appointment-confirmed.'));
});

export const getMyConsultationInquiries = asyncHandler(async (req, res) => {
  const records = isMongoConnected()
    ? await ConsultationInquiry.find({ seekerId: String(req.user.id) }).sort({ createdAt: -1 }).lean()
    : memoryStore.consultationInquiries.filter((record) => matchOwner(record, req.user.id));
  return res.json(new ApiResponse(200, records.map(seekerView)));
});

export const getMyConsultationInquiry = asyncHandler(async (req, res) => {
  if (isMongoConnected() && !/^[0-9a-fA-F]{24}$/.test(String(req.params.id))) throw new ApiError(404, 'Inquiry not found.');
  const record = isMongoConnected()
    ? await ConsultationInquiry.findOne({ _id: req.params.id, seekerId: String(req.user.id) }).lean()
    : memoryStore.consultationInquiries.find((item) => String(item._id) === String(req.params.id) && matchOwner(item, req.user.id));
  if (!record) throw new ApiError(404, 'Inquiry not found.');
  return res.json(new ApiResponse(200, seekerView(record)));
});

export const getAdminConsultationInquiries = asyncHandler(async (_req, res) => {
  const records = isMongoConnected()
    ? await ConsultationInquiry.find({}).sort({ createdAt: -1 }).lean()
    : memoryStore.consultationInquiries;
  return res.json(new ApiResponse(200, records.map(adminView)));
});

export const addConsultationInquiryReview = asyncHandler(async (req, res) => {
  if (!isMasterAdmin(req.user)) throw new ApiError(403, 'Only the Master Admin may review consultation inquiries.');
  if (isMongoConnected() && !/^[0-9a-fA-F]{24}$/.test(String(req.params.id))) throw new ApiError(404, 'Inquiry not found.');
  const review = {
    reviewerId: String(req.user.id),
    reviewerName: String(req.user.fullName || req.user.email || req.user.id).slice(0, 120),
    reviewedAt: new Date(),
    note: req.body.note,
  };
  let updated;
  if (isMongoConnected()) {
    updated = await ConsultationInquiry.findById(req.params.id);
    if (!updated) throw new ApiError(404, 'Inquiry not found.');
    updated.reviewHistory.push(review);
    await updated.save();
  } else {
    updated = memoryStore.consultationInquiries.find((item) => String(item._id) === String(req.params.id));
    if (!updated) throw new ApiError(404, 'Inquiry not found.');
    updated.reviewHistory ||= [];
    updated.reviewHistory.push({ ...review, reviewedAt: review.reviewedAt.toISOString() });
    updated.updatedAt = new Date().toISOString();
    persistLocalStore();
  }
  return res.json(new ApiResponse(200, adminView(updated), 'Master Admin review note recorded. Payment, assignment, and appointment status are unchanged.'));
});
