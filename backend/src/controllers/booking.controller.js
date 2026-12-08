import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { isMongoConnected } from '../config/db.js';
import { emitToUser } from '../config/socket.js';
import { ADMIN_ROLES, PRACTITIONER_ROLES, ROLES } from '../config/roles.js';
import { Booking, Consultation, PanditProfile } from '../models/index.js';
import { getPaymentAvailability } from '../services/payment.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { includeVerifiedConsultationPayment } from '../services/consultation-payment.service.js';
import { assertConsultationEligibility } from '../services/consultation-eligibility.service.js';
import { persistLocalStore } from '../utils/localStore.js';
import { notifyQueueStatusChange } from '../services/notification.service.js';

const makeCode = (prefix) => `${prefix}-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
const isAdmin = (user) => ADMIN_ROLES.includes(user.role);
const isPractitioner = (user) => PRACTITIONER_ROLES.includes(user.role);
const bookingLocks = new Map();

const acquireBookingSlotLock = async (key) => {
  const previous = bookingLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  bookingLocks.set(key, current);
  await previous;
  return () => {
    release();
    if (bookingLocks.get(key) === current) bookingLocks.delete(key);
  };
};

const getLocalProfileIds = (userId) =>
  memoryStore.pandits
    .filter((profile) => String(profile.user || profile.userId || '') === String(userId))
    .map((profile) => String(profile._id));

const getMongoProfileIds = async (userId) => {
  if (!isMongoConnected() || !/^[0-9a-fA-F]{24}$/.test(String(userId))) return [];
  const profiles = await PanditProfile.find({ user: userId }).select('_id');
  return profiles.map((profile) => String(profile._id));
};

const assignedTo = (record, profileIds, practitioner) => {
  const assignedId = record.panditProfile || record.practitioner || record.panditId || record.practitionerId;
  return profileIds.has(String(assignedId || '')) || String(assignedId || '') === String(practitioner.id);
};

const canManageRecord = (record, reqUser, profileIds) =>
  isAdmin(reqUser) || (isPractitioner(reqUser) && assignedTo(record, profileIds, reqUser));

const withoutPrivateNotes = (record) => {
  const plain = record?.toObject ? record.toObject() : { ...record };
  delete plain.privateNotes;
  return plain;
};

export const createPujaBooking = asyncHandler(async (req, res) => {
  const { panditId, serviceName, serviceCategory, ritualName, scheduledDate, timeSlot, mode, venueAddress, sankalpaDetails, notes } = req.body;
  if (!['online', 'in_person'].includes(mode)) throw new ApiError(400, 'Choose a service mode offered by the practitioner.');
  if (mode === 'in_person' && !venueAddress?.trim()) throw new ApiError(400, 'An in-person venue address is required.');
  const pandit =
    memoryStore.pandits.find((p) => String(p._id) === String(panditId)) ||
    (isMongoConnected() && /^[0-9a-fA-F]{24}$/.test(String(panditId))
      ? await PanditProfile.findById(panditId)
      : null);

  if (!pandit || pandit.verificationStatus !== 'verified') {
    throw new ApiError(404, 'An administrator-approved practitioner profile is required before a booking request can be made.');
  }
  if (pandit.acceptingBookings !== true) {
    throw new ApiError(409, 'This practitioner is not currently accepting booking requests. No booking was created.');
  }
  const timezone = pandit.location?.timezone || 'UTC';
  const requestedDateTime = DateTime.fromISO(`${scheduledDate}T${timeSlot}`, { zone: timezone });
  if (!requestedDateTime.isValid) throw new ApiError(400, 'The practitioner time zone or requested local date/time is invalid.');
  if (requestedDateTime.toMillis() <= DateTime.now().toMillis()) throw new ApiError(400, 'Choose a future date and time in the practitioner’s local time zone.');
  if (Array.isArray(pandit.availabilitySlots) && pandit.availabilitySlots.length) {
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const [year, month, day] = scheduledDate.split('-').map(Number);
    const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
    const toMinutes = (value) => {
      const [hour, minute] = String(value || '').split(':').map(Number);
      return hour * 60 + minute;
    };
    const requestedMinutes = toMinutes(timeSlot);
    const available = pandit.availabilitySlots.some((slot) =>
      String(slot.dayOfWeek || '').toLowerCase() === weekday.toLowerCase() &&
      requestedMinutes >= toMinutes(slot.startTime) && requestedMinutes < toMinutes(slot.endTime)
    );
    if (!available) throw new ApiError(409, `The requested time is outside this practitioner's listed availability in ${timezone}.`);
  }
  if ((mode === 'online' && !pandit.location?.supportsOnline) || (mode === 'in_person' && !pandit.location?.supportsInPerson)) {
    throw new ApiError(400, 'The selected practitioner does not offer that service mode.');
  }

  const normalize = (value) => String(value || '').trim().toLocaleLowerCase();
  const offer = pandit.servicesOffered?.find((service) => {
    const offeredName = typeof service.name === 'object' ? service.name.en : service.name;
    return service.active !== false && normalize(offeredName) === normalize(serviceName) &&
      (!serviceCategory || service.category === serviceCategory);
  });
  if (!offer || !Number.isFinite(Number(offer.baseDakshina)) || !offer.currency) {
    throw new ApiError(409, 'The selected service is no longer offered with a complete price; this request cannot be recorded.');
  }
  const durationMinutes = Number(offer.durationMinutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) {
    throw new ApiError(409, 'The selected service does not have a valid duration; this request cannot be scheduled.');
  }

  const releaseSlotLock = await acquireBookingSlotLock(`${pandit._id}:${scheduledDate}`);
  try {
    if (Array.isArray(pandit.availabilitySlots) && pandit.availabilitySlots.length) {
      const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const [year, month, day] = scheduledDate.split('-').map(Number);
      const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
      const [hour, minute] = timeSlot.split(':').map(Number);
      const requestedStart = hour * 60 + minute;
      const requestedEnd = requestedStart + durationMinutes;
      const fitsService = pandit.availabilitySlots.some((slot) => {
        const toMinutes = (value) => {
          const [slotHour, slotMinute] = String(value || '').split(':').map(Number);
          return slotHour * 60 + slotMinute;
        };
        return String(slot.dayOfWeek || '').toLowerCase() === weekday.toLowerCase() &&
          requestedStart >= toMinutes(slot.startTime) && requestedEnd <= toMinutes(slot.endTime);
      });
      if (!fitsService) throw new ApiError(409, `The full ${durationMinutes}-minute service does not fit within this practitioner's listed availability in ${timezone}.`);
    }

    const existingBookings = isMongoConnected()
      ? await Booking.find({ panditProfile: pandit._id, scheduledDate, status: { $nin: ['cancelled', 'completed'] } }).select('scheduledDate timeSlot durationMinutes timezone status').lean()
      : memoryStore.bookings.filter((item) => String(item.panditProfile || item.panditId) === String(pandit._id) && item.scheduledDate === scheduledDate && !['cancelled', 'completed'].includes(item.status));
    const requestedStartMs = requestedDateTime.toMillis();
    const requestedEndMs = requestedStartMs + durationMinutes * 60_000;
    const overlaps = existingBookings.some((booking) => {
      const existingStart = DateTime.fromISO(`${booking.scheduledDate}T${booking.timeSlot}`, { zone: booking.timezone || timezone });
      const existingDuration = Number(booking.durationMinutes);
      if (!existingStart.isValid || !Number.isInteger(existingDuration) || existingDuration < 1) return true;
      const existingStartMs = existingStart.toMillis();
      const existingEndMs = existingStartMs + existingDuration * 60_000;
      return requestedStartMs < existingEndMs && requestedEndMs > existingStartMs;
    });
    if (overlaps) throw new ApiError(409, 'This practitioner already has an active request overlapping that time. Choose another available slot.');

  const record = {
    bookingCode: makeCode('VD-PUJA'),
    seekerName: req.user.fullName,
    seekerEmail: req.user.email,
    panditId: String(pandit._id),
    panditName: pandit.displayName,
    serviceName: typeof offer.name === 'object' ? offer.name.en : offer.name,
    serviceCategory: offer.category || 'other',
    ritualName,
    scheduledDate,
    timeSlot,
    durationMinutes,
    mode,
    venueAddress: venueAddress || '',
    sankalpaDetails: sankalpaDetails || {},
    status: 'requested',
    paymentStatus: 'not_configured',
    amount: Number(offer.baseDakshina),
    currency: offer.currency,
    timezone,
    notes: notes || '',
  };

  let saved;
  if (isMongoConnected() && /^[0-9a-fA-F]{24}$/.test(String(req.user.id))) {
    saved = await Booking.create({
      ...record,
      seeker: req.user.id,
      panditProfile: pandit._id,
    });
    } else {
    saved = {
      _id: `bkg_${randomUUID()}`,
      seeker: req.user.id,
      panditProfile: String(pandit._id),
      ...record,
      createdAt: new Date().toISOString(),
    };
    memoryStore.bookings.unshift(saved);
    persistLocalStore();
  }

  emitToUser(req.user.id, 'booking:created', saved);
  return res.status(201).json(
    new ApiResponse(
      201,
      {
        booking: saved,
        payment: getPaymentAvailability(),
        confirmed: false,
      },
      'Request recorded. It is not paid or confirmed; payment setup is required before the booking can be confirmed.'
    )
  );
  } finally {
    releaseSlotLock();
  }
});

export const createAstrologyConsultation = asyncHandler(async (_req, _res) => {
  throw new ApiError(
    503,
    'Paid consultations are unavailable until a real payment provider is configured and verified. No consultation or payment was created.',
    [],
    'CONSULTATIONS_NOT_CONFIGURED'
  );
});

export const getMyBookingsAndConsultations = asyncHandler(async (req, res) => {
  const admin = isAdmin(req.user);
  const practitioner = isPractitioner(req.user);
  const profileIds = new Set(
    isMongoConnected() ? await getMongoProfileIds(req.user.id) : getLocalProfileIds(req.user.id)
  );

  if (isMongoConnected() && /^[0-9a-fA-F]{24}$/.test(String(req.user.id))) {
    const bookingQuery = admin
      ? {}
      : practitioner
        ? { panditProfile: { $in: [...profileIds] } }
        : { seeker: req.user.id };
    const consultationQuery = admin
      ? {}
      : practitioner
        ? { practitioner: { $in: [...profileIds] } }
        : { seeker: req.user.id };
    const [bookings, consultations] = await Promise.all([
      Booking.find(bookingQuery).sort({ createdAt: -1 }),
      Consultation.find(consultationQuery).sort({ createdAt: -1 }),
    ]);
    const visibleConsultations = await includeVerifiedConsultationPayment(consultations);
    return res.json(new ApiResponse(200, {
      bookings,
      consultations: req.user.role === ROLES.SUPER_ADMIN || practitioner ? visibleConsultations : visibleConsultations.map(withoutPrivateNotes),
    }));
  }

  const bookings = memoryStore.bookings.filter((item) =>
    admin ? true : practitioner ? canManageRecord(item, req.user, profileIds) : String(item.seeker) === String(req.user.id)
  );
  const consultations = memoryStore.consultations.filter((item) =>
    admin ? true : practitioner ? canManageRecord(item, req.user, profileIds) : String(item.seeker) === String(req.user.id)
  );
  const visibleConsultations = await includeVerifiedConsultationPayment(consultations);
  return res.json(new ApiResponse(200, {
    bookings,
    consultations: req.user.role === ROLES.SUPER_ADMIN || practitioner ? visibleConsultations : visibleConsultations.map(withoutPrivateNotes),
  }));
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const { kind, id } = req.params;
  const { status, meetingLink, summaryReport, privateNotes } = req.body;
  const isBooking = kind === 'puja';
  const isConsultation = kind === 'consultation';
  if (!isBooking && !isConsultation) throw new ApiError(400, 'Unknown record type');

  const allowedStatuses = isBooking
    ? ['requested', 'confirmed', 'in_progress', 'completed', 'cancelled']
    : ['requested', 'scheduled', 'completed', 'cancelled'];
  if (status && !allowedStatuses.includes(status)) throw new ApiError(400, 'Invalid status transition value');
  if (meetingLink !== undefined) throw new ApiError(503, 'Voice/video meeting links are unavailable until a real call provider is configured.');
  if (summaryReport !== undefined && (!isConsultation || typeof summaryReport !== 'string' || summaryReport.length > 20000)) {
    throw new ApiError(400, 'Consultation reports must be text of at most 20,000 characters.');
  }
  if (privateNotes !== undefined && (!isConsultation || typeof privateNotes !== 'string' || privateNotes.length > 10000)) {
    throw new ApiError(400, 'Private consultation notes must be text of at most 10,000 characters.');
  }
  if (privateNotes !== undefined && isAdmin(req.user) && req.user.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Only the assigned specialist or Master Admin may manage private consultation notes.');
  }
  if (!status && summaryReport === undefined && privateNotes === undefined) throw new ApiError(400, 'Provide a status change, consultation report, or private note.');
  const transitions = isBooking
    ? { requested: ['confirmed', 'cancelled'], confirmed: ['in_progress', 'cancelled'], in_progress: ['completed', 'cancelled'], completed: [], cancelled: [] }
    : { requested: ['scheduled', 'cancelled'], scheduled: ['completed', 'cancelled'], completed: [], cancelled: [] };
  const assertTransition = (record) => {
    if (status && !transitions[record.status]?.includes(status)) throw new ApiError(409, `Status cannot transition from ${record.status} to ${status}.`);
  };
  const assertPaidConsultation = async (record) => {
    if (isConsultation && (status === 'scheduled' || status === 'completed' || summaryReport !== undefined || privateNotes !== undefined)) {
      const [verified] = await includeVerifiedConsultationPayment([record]);
      if (!verified?.paymentVerified) throw new ApiError(409, 'Consultation scheduling, reports, and private notes require a verified successful payment.');
    }
  };
  const assertConsultationReadyToSchedule = async (record) => {
    if (isConsultation && status === 'scheduled') {
      const practitionerId = record.practitioner?._id || record.practitioner || record.practitionerId;
      await assertConsultationEligibility(record, practitionerId);
    }
    if (isConsultation && status === 'completed' && !(record.practitioner?._id || record.practitioner || record.practitionerId)) {
      throw new ApiError(409, 'An assigned specialist is required before this consultation can be completed.');
    }
  };

  const collection = isBooking ? memoryStore.bookings : memoryStore.consultations;
  const item = collection.find((record) => String(record._id) === String(id));
  const profileIds = new Set(
    isMongoConnected() ? await getMongoProfileIds(req.user.id) : getLocalProfileIds(req.user.id)
  );

  if (item) {
    if (!canManageRecord(item, req.user, profileIds)) throw new ApiError(403, 'You are not assigned to this record.');
    assertTransition(item);
    await assertPaidConsultation(item);
    await assertConsultationReadyToSchedule(item);
    const previousStatus = item.status;
    if (status) {
      if (isBooking && status === 'confirmed' && item.paymentStatus !== 'paid') {
        throw new ApiError(409, 'A booking cannot be confirmed without a verified payment.');
      }
      item.status = status;
    }
    if (summaryReport !== undefined && isConsultation) item.summaryReport = summaryReport;
    if (privateNotes !== undefined && isConsultation) item.privateNotes = privateNotes;
    item.updatedAt = new Date().toISOString();
    persistLocalStore();
    if (status && previousStatus !== status) await notifyQueueStatusChange({ kind: isBooking ? 'booking' : 'consultation', record: item, status });
    return res.json(new ApiResponse(200, item, 'Record updated'));
  }

  if (isMongoConnected() && /^[0-9a-fA-F]{24}$/.test(String(id))) {
    const Model = isBooking ? Booking : Consultation;
    const query = isAdmin(req.user)
      ? { _id: id }
      : isBooking
        ? { _id: id, panditProfile: { $in: [...profileIds] } }
        : { _id: id, practitioner: { $in: [...profileIds] } };
    const update = {
      ...(status ? { status } : {}),
      ...(summaryReport !== undefined && isConsultation ? { summaryReport } : {}),
      ...(privateNotes !== undefined && isConsultation ? { privateNotes } : {}),
    };
    const updated = await Model.findOne(query);
    if (!updated) throw new ApiError(404, 'Record not found or you are not assigned to it.');
    assertTransition(updated);
    await assertPaidConsultation(updated);
    await assertConsultationReadyToSchedule(updated);
    const previousStatus = updated.status;
    if (isBooking && status === 'confirmed' && updated.paymentStatus !== 'paid') {
      throw new ApiError(409, 'A booking cannot be confirmed without a verified payment.');
    }
    Object.assign(updated, update);
    await updated.save();
    if (status && previousStatus !== status) await notifyQueueStatusChange({ kind: isBooking ? 'booking' : 'consultation', record: updated, status });
    return res.json(new ApiResponse(200, updated, 'Record updated'));
  }

  throw new ApiError(404, 'Record not found');
});
