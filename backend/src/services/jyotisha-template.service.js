import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { JyotishaReportAssignment, JyotishaReportTemplate } from '../models/index.js';
import { JYOTISHA_PDF_CONTENT_DEFAULTS } from './jyotisha-config.service.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { ApiError } from '../utils/ApiError.js';
import { isJyotishaReportViewField } from './jyotisha-report-projection.service.js';

const SUPPORTED_FIELDS = new Set(Object.keys(JYOTISHA_PDF_CONTENT_DEFAULTS));
const SUPPORTED_LANGUAGES = ['en', 'ne', 'en_ne'];
const plain = (record) => record?.toObject ? record.toObject() : record;
const asId = (value) => String(value?._id || value || '');
const clone = (value) => structuredClone(value);
const nowIso = () => new Date().toISOString();

export const sanitizeTemplateFields = (fields = []) => [...new Set((Array.isArray(fields) ? fields : []).filter((field) => SUPPORTED_FIELDS.has(field)))];
const sanitizeViewFields = (fields = []) => [...new Set((Array.isArray(fields) ? fields : []).filter(isJyotishaReportViewField))];

export const templatePayload = (record) => {
  const item = plain(record) || {};
  const pdfFields = sanitizeTemplateFields(item.pdfFields);
  const printFields = sanitizeTemplateFields(item.printFields === undefined ? item.pdfFields : item.printFields)
    .filter((field) => pdfFields.includes(field));
  return {
    id: String(item._id || ''),
    templateId: String(item.templateId || ''),
    version: Number(item.version || 1),
    name: String(item.name || ''),
    description: String(item.description || ''),
    status: item.status === 'published' ? 'published' : 'draft',
    classification: item.classification === 'paid' ? 'paid' : 'free',
    detailLevel: ['basic', 'standard', 'detailed'].includes(item.detailLevel) ? item.detailLevel : 'standard',
    viewFields: sanitizeViewFields(item.viewFields),
    pdfFields,
    printFields,
    languages: Array.isArray(item.languages) ? item.languages.filter((language) => SUPPORTED_LANGUAGES.includes(language)) : ['en', 'ne', 'en_ne'],
    permissions: {
      canView: item.permissions?.canView !== false,
      canDownload: item.permissions?.canDownload !== false,
      canPrint: item.permissions?.canPrint === true,
    },
    publishedAt: item.publishedAt || null,
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null,
  };
};

const normalizeTemplate = (source, prior = {}) => {
  const input = source || {};
  const permissions = input.permissions || prior.permissions || {};
  const pdfFields = sanitizeTemplateFields(input.pdfFields === undefined ? prior.pdfFields : input.pdfFields);
  const printFields = sanitizeTemplateFields(input.printFields === undefined
    ? (prior.printFields === undefined ? pdfFields : prior.printFields)
    : input.printFields);
  const invalidPrintField = printFields.find((field) => !pdfFields.includes(field));
  if (invalidPrintField) {
    throw new ApiError(400, 'Every printable field must also be enabled as a PDF field.', [], 'TEMPLATE_PRINT_FIELD_OUTSIDE_PDF');
  }
  return {
    name: input.name === undefined ? prior.name : String(input.name).trim(),
    description: input.description === undefined ? (prior.description || '') : String(input.description).trim(),
    classification: input.classification || prior.classification || 'free',
    detailLevel: input.detailLevel || prior.detailLevel || 'standard',
    viewFields: sanitizeViewFields(input.viewFields === undefined ? prior.viewFields : input.viewFields),
    pdfFields,
    printFields,
    languages: [...new Set((input.languages === undefined ? prior.languages : input.languages) || ['en', 'ne', 'en_ne'])].filter((language) => SUPPORTED_LANGUAGES.includes(language)),
    permissions: {
      canView: permissions.canView !== false,
      canDownload: permissions.canDownload !== false,
      canPrint: permissions.canPrint === true,
    },
  };
};

const localTemplateVersion = (templateId, version) => memoryStore.jyotishaReportTemplates.find((item) =>
  item.templateId === templateId && Number(item.version) === Number(version));

export const listJyotishaTemplateVersions = async () => {
  if (isMongoConnected()) {
    const records = await JyotishaReportTemplate.find({}).sort({ templateId: 1, version: -1 }).lean();
    return records.map(templatePayload);
  }
  return memoryStore.jyotishaReportTemplates
    .slice()
    .sort((left, right) => String(left.templateId).localeCompare(String(right.templateId)) || Number(right.version) - Number(left.version))
    .map(templatePayload);
};

export const findJyotishaTemplateVersion = async (templateId, version) => {
  if (isMongoConnected()) {
    return JyotishaReportTemplate.findOne({ templateId, version: Number(version) }).lean();
  }
  return localTemplateVersion(templateId, version) || null;
};

export const findPublishedJyotishaTemplate = async (templateId, version) => {
  const record = await findJyotishaTemplateVersion(templateId, version);
  return record?.status === 'published' ? record : null;
};

export const createJyotishaTemplateDraft = async (body, actorId) => {
  const templateId = `jyt_${randomUUID()}`;
  const timestamp = isMongoConnected() ? new Date() : nowIso();
  const fields = normalizeTemplate(body);
  if (isMongoConnected()) {
    const created = await JyotishaReportTemplate.create({
      templateId, version: 1, ...fields, status: 'draft', createdBy: actorId, updatedBy: actorId,
    });
    return templatePayload(created);
  }
  const created = {
    _id: `${templateId}_v1`, templateId, version: 1, ...fields, status: 'draft',
    createdBy: String(actorId), updatedBy: String(actorId), publishedAt: null,
    createdAt: timestamp, updatedAt: timestamp,
  };
  memoryStore.jyotishaReportTemplates.push(created);
  persistLocalStore();
  return templatePayload(created);
};

export const updateJyotishaTemplateDraft = async (templateId, version, body, actorId) => {
  const prior = await findJyotishaTemplateVersion(templateId, version);
  if (!prior) throw new ApiError(404, 'Jyotisha template version not found.', [], 'TEMPLATE_VERSION_NOT_FOUND');
  if (prior.status !== 'draft') throw new ApiError(409, 'Published Jyotisha template versions are immutable. Create a new version to make changes.', [], 'PUBLISHED_TEMPLATE_IMMUTABLE');
  const updates = normalizeTemplate(body, prior);
  if (isMongoConnected()) {
    const saved = await JyotishaReportTemplate.findOneAndUpdate(
      { templateId, version: Number(version), status: 'draft' },
      { $set: { ...updates, updatedBy: actorId } },
      { new: true, runValidators: true },
    ).lean();
    if (!saved) throw new ApiError(409, 'The template changed while it was being updated.', [], 'TEMPLATE_UPDATE_CONFLICT');
    return templatePayload(saved);
  }
  Object.assign(prior, updates, { updatedBy: String(actorId), updatedAt: nowIso() });
  persistLocalStore();
  return templatePayload(prior);
};

export const createNextJyotishaTemplateVersion = async (templateId, actorId) => {
  const versions = isMongoConnected()
    ? await JyotishaReportTemplate.find({ templateId }).sort({ version: -1 }).lean()
    : memoryStore.jyotishaReportTemplates.filter((item) => item.templateId === templateId).sort((left, right) => Number(right.version) - Number(left.version));
  if (!versions.length) throw new ApiError(404, 'Jyotisha template not found.', [], 'TEMPLATE_NOT_FOUND');
  const newest = versions[0];
  if (newest.status === 'draft') throw new ApiError(409, 'Publish or update the existing draft before creating another version.', [], 'TEMPLATE_DRAFT_EXISTS');
  const source = versions.find((item) => item.status === 'published');
  if (!source) throw new ApiError(409, 'Publish an initial template version before creating a revision.', [], 'TEMPLATE_VERSION_REQUIRED');
  const fields = normalizeTemplate(source);
  const version = Number(newest.version) + 1;
  const timestamp = isMongoConnected() ? new Date() : nowIso();
  if (isMongoConnected()) {
    const created = await JyotishaReportTemplate.create({
      templateId, version, ...fields, status: 'draft', createdBy: actorId, updatedBy: actorId,
    });
    return templatePayload(created);
  }
  const created = {
    _id: `${templateId}_v${version}`, templateId, version, ...fields, status: 'draft',
    createdBy: String(actorId), updatedBy: String(actorId), publishedAt: null,
    createdAt: timestamp, updatedAt: timestamp,
  };
  memoryStore.jyotishaReportTemplates.push(created);
  persistLocalStore();
  return templatePayload(created);
};

export const publishJyotishaTemplateVersion = async (templateId, version, actorId) => {
  const prior = await findJyotishaTemplateVersion(templateId, version);
  if (!prior) throw new ApiError(404, 'Jyotisha template version not found.', [], 'TEMPLATE_VERSION_NOT_FOUND');
  if (prior.status === 'published') return templatePayload(prior);
  const fields = normalizeTemplate(prior);
  if (fields.languages.length === 0 || (fields.permissions.canView && fields.viewFields.length === 0)
    || (fields.permissions.canDownload && fields.pdfFields.length === 0)
    || (fields.permissions.canPrint && fields.printFields.length === 0)) {
    throw new ApiError(400, 'A published template needs supported language and field selections for every enabled permission.', [], 'TEMPLATE_CONFIGURATION_INCOMPLETE');
  }
  const publishedAt = isMongoConnected() ? new Date() : nowIso();
  if (isMongoConnected()) {
    const saved = await JyotishaReportTemplate.findOneAndUpdate(
      { templateId, version: Number(version), status: 'draft' },
      { $set: { ...fields, status: 'published', publishedAt, updatedBy: actorId } },
      { new: true, runValidators: true },
    ).lean();
    if (!saved) throw new ApiError(409, 'The template changed while it was being published.', [], 'TEMPLATE_PUBLISH_CONFLICT');
    return templatePayload(saved);
  }
  Object.assign(prior, fields, { status: 'published', publishedAt, updatedBy: String(actorId), updatedAt: publishedAt });
  persistLocalStore();
  return templatePayload(prior);
};

const assignmentPlain = (record) => {
  const item = plain(record) || {};
  return {
    id: asId(item._id),
    reportId: asId(item.report),
    recipientType: item.recipientType,
    recipientId: asId(item.recipientId),
    guestId: item.originGuestId || '',
    templateId: item.templateId,
    templateVersion: Number(item.templateVersion),
    status: item.status === 'revoked' ? 'revoked' : 'active',
    canView: item.canView === true,
    canDownload: item.canDownload === true,
    canPrint: item.canPrint === true,
    viewFields: sanitizeViewFields(item.viewFields),
    downloadFields: sanitizeTemplateFields(item.downloadFields),
    printFields: Array.isArray(item.printFields) ? sanitizeTemplateFields(item.printFields) : undefined,
    languages: Array.isArray(item.languages) ? item.languages.filter((language) => SUPPORTED_LANGUAGES.includes(language)) : [],
    expiresAt: item.expiresAt || null,
    downloadLimit: Number.isInteger(item.downloadLimit) ? item.downloadLimit : null,
    downloadsUsed: Number.isInteger(item.downloadsUsed) ? item.downloadsUsed : 0,
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null,
  };
};

export const getJyotishaReportAssignment = async (reportId, recipientType, recipientId) => {
  if (isMongoConnected()) {
    return JyotishaReportAssignment.findOne({ report: reportId, recipientType, recipientId }).lean();
  }
  return memoryStore.jyotishaReportAssignments.find((item) =>
    String(item.report) === String(reportId) && item.recipientType === recipientType && String(item.recipientId) === String(recipientId)) || null;
};

export const getJyotishaRecipientAssignments = async (recipientType, recipientId) => {
  if (isMongoConnected()) {
    return JyotishaReportAssignment.find({ recipientType, recipientId }).sort({ createdAt: -1 }).lean();
  }
  return memoryStore.jyotishaReportAssignments
    .filter((item) => item.recipientType === recipientType && String(item.recipientId) === String(recipientId))
    .slice()
    .sort((left, right) => Date.parse(right.createdAt || 0) - Date.parse(left.createdAt || 0));
};

export const getAdminReportAssignments = async (reportId) => {
  const records = isMongoConnected()
    ? await JyotishaReportAssignment.find({ report: reportId }).sort({ createdAt: -1 }).lean()
    : memoryStore.jyotishaReportAssignments.filter((item) => String(item.report) === String(reportId));
  return records.map(assignmentPlain);
};

export const assignmentPayload = assignmentPlain;

export const upsertJyotishaReportAssignment = async ({ reportId, recipient, recipientType, template, values, actorId }) => {
  const templateConfig = templatePayload(template);
  const viewFields = sanitizeViewFields(values.viewFields);
  const downloadFields = sanitizeTemplateFields(values.downloadFields);
  const printFields = sanitizeTemplateFields(values.printFields === undefined ? templateConfig.printFields : values.printFields);
  if (viewFields.some((field) => !templateConfig.viewFields.includes(field))) {
    throw new ApiError(400, 'A viewing field is not included in the selected published template.', [], 'ASSIGNMENT_FIELD_OUTSIDE_TEMPLATE');
  }
  if (downloadFields.some((field) => !templateConfig.pdfFields.includes(field))) {
    throw new ApiError(400, 'A download field is not included in the selected published template.', [], 'ASSIGNMENT_FIELD_OUTSIDE_TEMPLATE');
  }
  if (printFields.some((field) => !templateConfig.printFields.includes(field))) {
    throw new ApiError(400, 'A print field is not included in the selected published template.', [], 'ASSIGNMENT_FIELD_OUTSIDE_TEMPLATE');
  }
  if (values.canView && !templateConfig.permissions.canView) {
    throw new ApiError(400, 'This template version does not allow report viewing.', [], 'TEMPLATE_VIEW_DISABLED');
  }
  if (values.canDownload && !templateConfig.permissions.canDownload) {
    throw new ApiError(400, 'This template version does not allow PDF downloads.', [], 'TEMPLATE_DOWNLOAD_DISABLED');
  }
  if (values.canPrint && !templateConfig.permissions.canPrint) {
    throw new ApiError(400, 'This template version does not allow printing.', [], 'TEMPLATE_PRINT_DISABLED');
  }
  if (values.canPrint && printFields.length === 0) {
    throw new ApiError(400, 'Select at least one print field when printing is enabled.', [], 'ASSIGNMENT_PRINT_FIELDS_REQUIRED');
  }
  if (values.languages.some((language) => !templateConfig.languages.includes(language))) {
    throw new ApiError(400, 'An assigned language is not enabled in this template version.', [], 'ASSIGNMENT_LANGUAGE_OUTSIDE_TEMPLATE');
  }
  const expiresAt = values.expiresAt ? new Date(values.expiresAt) : null;
  const set = {
    templateId: templateConfig.templateId,
    templateVersion: templateConfig.version,
    status: 'active',
    canView: values.canView,
    canDownload: values.canDownload,
    canPrint: values.canPrint === true,
    viewFields,
    downloadFields,
    printFields,
    languages: [...values.languages],
    expiresAt,
    downloadLimit: values.downloadLimit ?? null,
    downloadsUsed: 0,
    updatedBy: actorId,
  };
  if (isMongoConnected()) {
    const key = { report: reportId, recipientType, recipientId: recipient._id };
    const existing = await JyotishaReportAssignment.findOne(key).select('_id createdBy').lean();
    const saved = await JyotishaReportAssignment.findOneAndUpdate(key, {
      $set: { ...set, originGuestId: recipientType === 'guest' ? recipient.publicId : null },
      $setOnInsert: { createdBy: actorId },
    }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).lean();
    return assignmentPayload(saved);
  }
  const existing = memoryStore.jyotishaReportAssignments.find((item) =>
    String(item.report) === String(reportId) && item.recipientType === recipientType && String(item.recipientId) === String(recipient._id));
  const timestamp = nowIso();
  if (existing) {
    Object.assign(existing, set, {
      originGuestId: recipientType === 'guest' ? recipient.publicId : null,
      updatedBy: String(actorId), updatedAt: timestamp,
    });
    persistLocalStore();
    return assignmentPayload(existing);
  }
  const created = {
    _id: `jya_${randomUUID()}`, report: String(reportId), recipientType, recipientId: String(recipient._id),
    originGuestId: recipientType === 'guest' ? recipient.publicId : null,
    ...set, createdBy: String(actorId), createdAt: timestamp, updatedAt: timestamp,
  };
  memoryStore.jyotishaReportAssignments.push(created);
  persistLocalStore();
  return assignmentPayload(created);
};

export const revokeJyotishaReportAssignment = async (assignmentId, actorId) => {
  if (isMongoConnected()) {
    const saved = await JyotishaReportAssignment.findByIdAndUpdate(assignmentId, {
      $set: { status: 'revoked', updatedBy: actorId },
    }, { new: true, runValidators: true }).lean();
    return saved ? assignmentPayload(saved) : null;
  }
  const record = memoryStore.jyotishaReportAssignments.find((item) => String(item._id) === String(assignmentId));
  if (!record) return null;
  record.status = 'revoked';
  record.updatedBy = String(actorId);
  record.updatedAt = nowIso();
  persistLocalStore();
  return assignmentPayload(record);
};

export const assertJyotishaAssignmentUsable = (assignment, action) => {
  if (!assignment || assignment.status !== 'active') throw new ApiError(403, 'This report assignment is not active.', [], 'REPORT_ASSIGNMENT_INACTIVE');
  const expiry = assignment.expiresAt ? new Date(assignment.expiresAt).getTime() : null;
  if (expiry !== null && (!Number.isFinite(expiry) || expiry <= Date.now())) {
    throw new ApiError(403, 'This report assignment has expired.', [], 'REPORT_ASSIGNMENT_EXPIRED');
  }
  if (action === 'view' && assignment.canView !== true) throw new ApiError(403, 'Report viewing is not included in this assignment.', [], 'REPORT_VIEW_NOT_ASSIGNED');
  if (action === 'download' && assignment.canDownload !== true) throw new ApiError(403, 'PDF downloading is not included in this assignment.', [], 'REPORT_DOWNLOAD_NOT_ASSIGNED');
  if (action === 'print' && assignment.canPrint !== true) throw new ApiError(403, 'Printing is not included in this assignment.', [], 'REPORT_PRINT_NOT_ASSIGNED');
};

export const claimJyotishaAssignmentDownload = async (assignment) => {
  const id = String(assignment?._id || '');
  if (isMongoConnected()) {
    const query = { _id: assignment._id, status: 'active', canDownload: true, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] };
    if (Number.isInteger(assignment.downloadLimit)) query.downloadsUsed = { $lt: assignment.downloadLimit };
    const claimed = await JyotishaReportAssignment.findOneAndUpdate(query, { $inc: { downloadsUsed: 1 } }, { new: true }).lean();
    if (!claimed) {
      if (Number.isInteger(assignment.downloadLimit) && assignment.downloadsUsed >= assignment.downloadLimit) {
        throw new ApiError(403, 'This report assignment has reached its PDF download limit.', [], 'REPORT_DOWNLOAD_LIMIT_REACHED');
      }
      throw new ApiError(403, 'This report assignment has expired or was revoked.', [], 'REPORT_ASSIGNMENT_INACTIVE');
    }
    return assignmentPayload(claimed);
  }
  const local = memoryStore.jyotishaReportAssignments.find((item) => String(item._id) === id);
  assertJyotishaAssignmentUsable(local, 'download');
  if (Number.isInteger(local.downloadLimit) && local.downloadsUsed >= local.downloadLimit) {
    throw new ApiError(403, 'This report assignment has reached its PDF download limit.', [], 'REPORT_DOWNLOAD_LIMIT_REACHED');
  }
  local.downloadsUsed = (Number(local.downloadsUsed) || 0) + 1;
  local.updatedAt = nowIso();
  persistLocalStore();
  return assignmentPayload(local);
};

export const assignmentIsCurrent = (assignment) => {
  if (!assignment || assignment.status !== 'active') return false;
  if (!assignment.expiresAt) return true;
  const expiry = new Date(assignment.expiresAt).getTime();
  return Number.isFinite(expiry) && expiry > Date.now();
};
