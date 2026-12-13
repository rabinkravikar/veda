import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';
import { GuestSession, JyotishaReport, User } from '../models/index.js';
import {
  assignmentPayload,
  createJyotishaTemplateDraft,
  createNextJyotishaTemplateVersion,
  findJyotishaTemplateVersion,
  findPublishedJyotishaTemplate,
  listJyotishaTemplateVersions,
  publishJyotishaTemplateVersion,
  revokeJyotishaReportAssignment,
  getAdminReportAssignments,
  sanitizeTemplateFields,
  templatePayload,
  updateJyotishaTemplateDraft,
  upsertJyotishaReportAssignment,
} from '../services/jyotisha-template.service.js';
import { JYOTISHA_PDF_CONTENT_DEFAULTS } from '../services/jyotisha-config.service.js';
import { renderJyotishaReportPdf } from '../services/jyotisha-pdf.service.js';
import { getAdminJyotishaTemplatePreviewReport } from './jyotisha-report.controller.js';
import { jyotishaTemplatePreviewQuerySchema } from '../validators/panchanga-jyotisha.validator.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

const validObjectId = (value) => mongoose.isValidObjectId(value);
const requireMongoId = (id, label) => {
  if (!validObjectId(id)) throw new ApiError(400, `Enter a valid ${label} ID.`, [], 'INVALID_ID');
};
const reportExists = async (reportId) => {
  if (isMongoConnected()) {
    requireMongoId(reportId, 'report');
    return Boolean(await JyotishaReport.exists({ _id: reportId }));
  }
  return memoryStore.jyotishaReports.some((item) => String(item._id) === String(reportId));
};

const resolveRecipient = async (recipientType, rawId) => {
  if (recipientType === 'guest') {
    const session = isMongoConnected()
      ? await GuestSession.findOne({ publicId: rawId }).select('_id publicId status expiresAt').lean()
      : memoryStore.guestSessions.find((item) => item.publicId === rawId);
    if (!session) throw new ApiError(404, 'Guest session not found for this Guest ID.', [], 'GUEST_SESSION_NOT_FOUND');
    const expiry = new Date(session.expiresAt).getTime();
    if (session.status !== 'active' || !Number.isFinite(expiry) || expiry <= Date.now()) {
      throw new ApiError(409, 'Assignments can be made only to an active, unexpired guest session.', [], 'GUEST_SESSION_NOT_ACTIVE');
    }
    return session;
  }

  if (isMongoConnected()) {
    requireMongoId(rawId, recipientType === 'astrologer' ? 'astrologer' : 'user');
    const user = await User.findById(rawId).select('_id role isActive').lean();
    if (!user || user.isActive === false) throw new ApiError(404, 'Recipient account not found or inactive.', [], 'RECIPIENT_NOT_FOUND');
    if (user.role !== recipientType) {
      throw new ApiError(400, `Select an account whose role is '${recipientType}'.`, [], 'RECIPIENT_ROLE_MISMATCH');
    }
    return user;
  }
  const user = memoryStore.users.find((item) => String(item._id) === String(rawId) && item.isActive !== false);
  if (!user) throw new ApiError(404, 'Recipient account not found or inactive.', [], 'RECIPIENT_NOT_FOUND');
  if (user.role !== recipientType) throw new ApiError(400, `Select an account whose role is '${recipientType}'.`, [], 'RECIPIENT_ROLE_MISMATCH');
  return user;
};

export const getAdminJyotishaTemplateVersions = asyncHandler(async (_req, res) => {
  const items = await listJyotishaTemplateVersions();
  return res.json(new ApiResponse(200, { items }));
});

export const createAdminJyotishaTemplate = asyncHandler(async (req, res) => {
  if (isMongoConnected()) requireMongoId(req.user.id, 'administrator');
  const item = await createJyotishaTemplateDraft(req.body, req.user.id);
  return res.status(201).json(new ApiResponse(201, item, 'Jyotisha template draft created.'));
});

export const createAdminJyotishaTemplateVersion = asyncHandler(async (req, res) => {
  const item = await createNextJyotishaTemplateVersion(req.params.templateId, req.user.id);
  return res.status(201).json(new ApiResponse(201, item, 'New Jyotisha template draft version created.'));
});

export const updateAdminJyotishaTemplateDraft = asyncHandler(async (req, res) => {
  const version = Number(req.params.version);
  if (!Number.isInteger(version) || version < 1) throw new ApiError(400, 'Enter a valid template version.', [], 'INVALID_TEMPLATE_VERSION');
  const item = await updateJyotishaTemplateDraft(req.params.templateId, version, req.body, req.user.id);
  return res.json(new ApiResponse(200, item, 'Jyotisha template draft updated.'));
});

export const publishAdminJyotishaTemplateVersion = asyncHandler(async (req, res) => {
  const version = Number(req.params.version);
  if (!Number.isInteger(version) || version < 1) throw new ApiError(400, 'Enter a valid template version.', [], 'INVALID_TEMPLATE_VERSION');
  const item = await publishJyotishaTemplateVersion(req.params.templateId, version, req.user.id);
  return res.json(new ApiResponse(200, item, 'Jyotisha template version published and locked.'));
});

export const previewAdminJyotishaTemplateVersion = asyncHandler(async (req, res) => {
  const query = jyotishaTemplatePreviewQuerySchema.safeParse(req.query);
  if (!query.success) {
    throw new ApiError(400, 'Validation failed', query.error.issues.map((issue) => ({
      field: issue.path.join('.'), message: issue.message,
    })), 'VALIDATION_ERROR');
  }
  const version = Number(req.params.version);
  if (!Number.isInteger(version) || version < 1 || version > 100000) {
    throw new ApiError(400, 'Enter a valid template version.', [], 'INVALID_TEMPLATE_VERSION');
  }
  const record = await findJyotishaTemplateVersion(req.params.templateId, version);
  if (!record) throw new ApiError(404, 'Jyotisha template version not found.', [], 'TEMPLATE_VERSION_NOT_FOUND');
  const template = templatePayload(record);
  if (template.status !== 'draft') {
    throw new ApiError(409, 'Only a saved draft version can be previewed before publishing.', [], 'TEMPLATE_PREVIEW_DRAFT_REQUIRED');
  }
  if (!template.languages.includes(query.data.language)) {
    throw new ApiError(400, 'Choose a language enabled in this draft template.', [], 'TEMPLATE_PREVIEW_LANGUAGE_NOT_ENABLED');
  }
  const pdfFields = sanitizeTemplateFields(template.pdfFields);
  if (!pdfFields.length) {
    throw new ApiError(409, 'Select at least one PDF field before previewing this template.', [], 'TEMPLATE_PREVIEW_FIELDS_REQUIRED');
  }
  if (isMongoConnected()) requireMongoId(query.data.reportId, 'report');
  const reportView = await getAdminJyotishaTemplatePreviewReport(query.data.reportId);
  if (!reportView) throw new ApiError(404, 'Saved Jyotisha report not found.', [], 'REPORT_NOT_FOUND');

  const selectedFields = new Set(pdfFields);
  const pdfContent = Object.fromEntries(
    Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS).map((field) => [field, selectedFields.has(field)]),
  );
  const rendered = await renderJyotishaReportPdf({
    reportView,
    pdfContent,
    language: query.data.language,
    template,
    strictFieldsOnly: true,
  });
  if (!rendered.includedFields.length) {
    throw new ApiError(409, 'The selected saved report has no values for this template preview.', [], 'TEMPLATE_PREVIEW_NO_AVAILABLE_FIELDS');
  }
  return res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="veda-dharma-template-preview-v${version}.pdf"`,
    'Content-Length': String(rendered.buffer.length),
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
  }).send(rendered.buffer);
});

export const getAdminJyotishaReportAssignments = asyncHandler(async (req, res) => {
  const { reportId } = req.query;
  if (typeof reportId !== 'string' || !reportId.trim()) throw new ApiError(400, 'Provide a reportId query parameter.', [], 'REPORT_ID_REQUIRED');
  if (!await reportExists(reportId)) throw new ApiError(404, 'Jyotisha report not found.', [], 'REPORT_NOT_FOUND');
  const items = await getAdminReportAssignments(reportId);
  return res.json(new ApiResponse(200, { items }));
});

export const createAdminJyotishaReportAssignment = asyncHandler(async (req, res) => {
  if (!await reportExists(req.body.reportId)) throw new ApiError(404, 'Jyotisha report not found.', [], 'REPORT_NOT_FOUND');
  const recipient = await resolveRecipient(req.body.recipientType, req.body.recipientId);
  const template = await findPublishedJyotishaTemplate(req.body.templateId, req.body.templateVersion);
  if (!template) throw new ApiError(404, 'Choose a published Jyotisha template version.', [], 'PUBLISHED_TEMPLATE_NOT_FOUND');
  const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
  if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date())) {
    throw new ApiError(400, 'Assignment expiry must be in the future.', [], 'INVALID_ASSIGNMENT_EXPIRY');
  }
  if (req.body.recipientType === 'guest' && expiresAt && expiresAt > new Date(recipient.expiresAt)) {
    throw new ApiError(400, 'Assignment expiry cannot exceed the guest-session expiry.', [], 'INVALID_ASSIGNMENT_EXPIRY');
  }
  if (isMongoConnected()) requireMongoId(req.user.id, 'administrator');
  const item = await upsertJyotishaReportAssignment({
    reportId: req.body.reportId,
    recipient,
    recipientType: req.body.recipientType,
    template,
    values: req.body,
    actorId: req.user.id,
  });
  return res.status(201).json(new ApiResponse(201, item, 'Jyotisha report access assigned to the selected recipient.'));
});

export const revokeAdminJyotishaReportAssignment = asyncHandler(async (req, res) => {
  if (isMongoConnected()) requireMongoId(req.params.assignmentId, 'assignment');
  const item = await revokeJyotishaReportAssignment(req.params.assignmentId, req.user.id);
  if (!item) throw new ApiError(404, 'Jyotisha report assignment not found.', [], 'ASSIGNMENT_NOT_FOUND');
  return res.json(new ApiResponse(200, item, 'Jyotisha report assignment revoked.'));
});
