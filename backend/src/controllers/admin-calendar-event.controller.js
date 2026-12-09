import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { CalendarEvent } from '../models/index.js';
import { calendarEventDataSchema } from '../validators/calendar-event-admin.validator.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const plain = (record) => record?.toObject ? record.toObject() : { ...record };
const statusOf = (record) => record.status || (record.sourceVerified === true ? 'published' : 'draft');
const adminEvent = (record) => ({ ...plain(record), status: statusOf(record) });
const actorIdOf = (req) => String(req.user?.id ?? req.user?._id ?? '');
const eventDataOf = (record) => ({
  gregorianDate: record.gregorianDate,
  bikramSambat: plain(record.bikramSambat || {}),
  panchanga: plain(record.panchanga || {}),
  specialObservances: record.specialObservances || [],
  festivals: (record.festivals || []).map(plain),
  isAuspiciousMuhurta: record.isAuspiciousMuhurta ?? false,
  sourceCitation: record.sourceCitation || '',
});

const findEvent = async (id) => {
  if (isMongoConnected()) {
    let record;
    try {
      record = await CalendarEvent.findById(id);
    } catch (error) {
      if (error?.name === 'CastError') throw new ApiError(404, 'Calendar event not found.', [], 'CALENDAR_EVENT_NOT_FOUND');
      throw error;
    }
    if (!record) throw new ApiError(404, 'Calendar event not found.', [], 'CALENDAR_EVENT_NOT_FOUND');
    return record;
  }
  const record = memoryStore.calendarEvents.find((item) => String(item._id ?? item.id) === String(id));
  if (!record) throw new ApiError(404, 'Calendar event not found.', [], 'CALENDAR_EVENT_NOT_FOUND');
  return record;
};

const updateEvent = async (id, changes) => {
  if (isMongoConnected()) {
    let record;
    try {
      record = await CalendarEvent.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true });
    } catch (error) {
      if (error?.name === 'CastError') throw new ApiError(404, 'Calendar event not found.', [], 'CALENDAR_EVENT_NOT_FOUND');
      throw error;
    }
    if (!record) throw new ApiError(404, 'Calendar event not found.', [], 'CALENDAR_EVENT_NOT_FOUND');
    return record;
  }
  const record = await findEvent(id);
  Object.assign(record, changes);
  persistLocalStore();
  return record;
};

export const getAdminCalendarEvents = asyncHandler(async (_req, res) => {
  const records = isMongoConnected()
    ? await CalendarEvent.find({}).sort({ gregorianDate: 1, createdAt: 1 })
    : [...memoryStore.calendarEvents].sort((a, b) => String(a.gregorianDate || '').localeCompare(String(b.gregorianDate || '')));
  return res.json(new ApiResponse(200, records.map(adminEvent)));
});

export const createAdminCalendarEvent = asyncHandler(async (req, res) => {
  const payload = calendarEventDataSchema.parse(req.body);
  const now = new Date();
  const common = {
    ...payload,
    status: 'draft',
    sourceVerified: false,
    createdBy: actorIdOf(req),
    updatedBy: actorIdOf(req),
    approvedBy: '',
    approvedAt: null,
    publishedBy: '',
    publishedAt: null,
    archivedBy: '',
    archivedAt: null,
  };
  let record;
  if (isMongoConnected()) {
    record = await CalendarEvent.create(common);
  } else {
    record = { _id: `cal_${randomUUID()}`, ...common, createdAt: now.toISOString(), updatedAt: now.toISOString() };
    memoryStore.calendarEvents.unshift(record);
    persistLocalStore();
  }
  return res.status(201).json(new ApiResponse(201, adminEvent(record), 'Calendar event saved as a draft.'));
});

export const updateAdminCalendarEvent = asyncHandler(async (req, res) => {
  const payload = calendarEventDataSchema.parse(req.body);
  const current = await findEvent(req.params.id);
  const record = await updateEvent(req.params.id, {
    ...payload,
    status: 'draft',
    sourceVerified: false,
    updatedBy: actorIdOf(req),
    approvedBy: '',
    approvedAt: null,
    publishedBy: '',
    publishedAt: null,
    archivedBy: '',
    archivedAt: null,
  });
  const message = statusOf(current) === 'published'
    ? 'Changes saved as a draft. The previously public version is no longer visible.'
    : 'Calendar event draft updated.';
  return res.json(new ApiResponse(200, adminEvent(record), message));
});

export const approveAdminCalendarEvent = asyncHandler(async (req, res) => {
  const current = await findEvent(req.params.id);
  if (statusOf(current) === 'archived') throw new ApiError(409, 'Restore this archived event by editing it before review.', [], 'CALENDAR_EVENT_ARCHIVED');
  if (statusOf(current) === 'published') throw new ApiError(409, 'Unpublish or edit this event before approving it again.', [], 'CALENDAR_EVENT_ALREADY_PUBLISHED');
  if (!String(current.sourceCitation || '').trim()) {
    throw new ApiError(409, 'Add a source citation before approving this calendar event.', [], 'CALENDAR_EVENT_SOURCE_REQUIRED');
  }
  const validatedEvent = calendarEventDataSchema.safeParse(eventDataOf(current));
  if (!validatedEvent.success) {
    throw new ApiError(409, 'Complete and validate the calendar details before approval.', validatedEvent.error.issues, 'CALENDAR_EVENT_INCOMPLETE');
  }
  const now = new Date();
  const record = await updateEvent(req.params.id, {
    status: 'approved',
    sourceVerified: true,
    approvedBy: actorIdOf(req),
    approvedAt: now,
    updatedBy: actorIdOf(req),
    publishedBy: '',
    publishedAt: null,
    archivedBy: '',
    archivedAt: null,
  });
  return res.json(new ApiResponse(200, adminEvent(record), 'Calendar details approved and source-verified.'));
});

export const publishAdminCalendarEvent = asyncHandler(async (req, res) => {
  const current = await findEvent(req.params.id);
  if (statusOf(current) === 'archived') throw new ApiError(409, 'Restore this archived event by editing it before publication.', [], 'CALENDAR_EVENT_ARCHIVED');
  if (statusOf(current) === 'published') throw new ApiError(409, 'Calendar event is already published.', [], 'CALENDAR_EVENT_ALREADY_PUBLISHED');
  if (statusOf(current) !== 'approved' || current.sourceVerified !== true) {
    throw new ApiError(409, 'Approve and source-verify this calendar event before publication.', [], 'CALENDAR_EVENT_APPROVAL_REQUIRED');
  }
  if (!String(current.sourceCitation || '').trim()) {
    throw new ApiError(409, 'Add a source citation before publishing this calendar event.', [], 'CALENDAR_EVENT_SOURCE_REQUIRED');
  }
  const validatedEvent = calendarEventDataSchema.safeParse(eventDataOf(current));
  if (!validatedEvent.success) {
    throw new ApiError(409, 'Complete and validate the calendar details before publishing.', validatedEvent.error.issues, 'CALENDAR_EVENT_INCOMPLETE');
  }
  const now = new Date();
  const record = await updateEvent(req.params.id, {
    status: 'published',
    sourceVerified: true,
    publishedBy: actorIdOf(req),
    publishedAt: now,
    updatedBy: actorIdOf(req),
    archivedBy: '',
    archivedAt: null,
  });
  return res.json(new ApiResponse(200, adminEvent(record), 'Source-reviewed calendar event published.'));
});

export const unpublishAdminCalendarEvent = asyncHandler(async (req, res) => {
  const current = await findEvent(req.params.id);
  if (statusOf(current) !== 'published') throw new ApiError(409, 'Only a published calendar event can be unpublished.', [], 'CALENDAR_EVENT_NOT_PUBLISHED');
  const changes = {
    status: current.status === undefined ? 'draft' : 'approved',
    publishedBy: '',
    publishedAt: null,
    updatedBy: actorIdOf(req),
  };
  if (current.status === undefined) {
    changes.sourceVerified = false;
    changes.approvedBy = '';
    changes.approvedAt = null;
  }
  const record = await updateEvent(req.params.id, changes);
  const message = changes.status === 'approved' ? 'Calendar event unpublished and returned to its approved state.' : 'Legacy calendar event unpublished and returned to draft for source review.';
  return res.json(new ApiResponse(200, adminEvent(record), message));
});

export const archiveAdminCalendarEvent = asyncHandler(async (req, res) => {
  const current = await findEvent(req.params.id);
  if (statusOf(current) === 'archived') throw new ApiError(409, 'Calendar event is already archived.', [], 'CALENDAR_EVENT_ALREADY_ARCHIVED');
  const now = new Date();
  const record = await updateEvent(req.params.id, {
    status: 'archived',
    archivedBy: actorIdOf(req),
    archivedAt: now,
    updatedBy: actorIdOf(req),
  });
  return res.json(new ApiResponse(200, adminEvent(record), 'Calendar event archived and removed from public view.'));
});

export const deleteAdminCalendarEvent = asyncHandler(async (req, res) => {
  const current = await findEvent(req.params.id);
  if (statusOf(current) === 'published') {
    throw new ApiError(409, 'Unpublish or archive a public calendar event before deleting it.', [], 'CALENDAR_EVENT_DELETE_BLOCKED');
  }
  if (isMongoConnected()) {
    try {
      await CalendarEvent.findByIdAndDelete(req.params.id);
    } catch (error) {
      if (error?.name === 'CastError') throw new ApiError(404, 'Calendar event not found.', [], 'CALENDAR_EVENT_NOT_FOUND');
      throw error;
    }
  } else {
    const index = memoryStore.calendarEvents.findIndex((item) => String(item._id ?? item.id) === String(req.params.id));
    if (index < 0) throw new ApiError(404, 'Calendar event not found.', [], 'CALENDAR_EVENT_NOT_FOUND');
    memoryStore.calendarEvents.splice(index, 1);
    persistLocalStore();
  }
  return res.json(new ApiResponse(200, { id: String(current._id ?? current.id), deleted: true }, 'Unpublished calendar event deleted.'));
});
