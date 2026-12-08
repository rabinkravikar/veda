import { isMongoConnected } from '../config/db.js';
import { emitToUser } from '../config/socket.js';
import { Booking, Consultation, PanditProfile } from '../models/index.js';
import { createDakshinaIntent } from '../services/payment.service.js';
import { sendSacredNotificationEmail } from '../services/email.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const createPujaBooking = asyncHandler(async (req, res) => {
  const {
    panditId,
    ritualName,
    scheduledDate,
    timeSlot,
    mode,
    venueAddress,
    sankalpaDetails,
    amount,
    notes,
  } = req.body;

  const pandit =
    memoryStore.pandits.find((p) => String(p._id) === String(panditId)) ||
    (isMongoConnected() && panditId.match(/^[0-9a-fA-F]{24}$/)
      ? await PanditProfile.findById(panditId)
      : null);

  const bookingCode = `VD-PUJA-${Math.floor(1000 + Math.random() * 9000)}`;
  const paymentReceipt = await createDakshinaIntent({
    amount: amount || 51,
    referenceType: 'Booking',
    referenceId: bookingCode,
  });

  const record = {
    bookingCode,
    seekerName: req.user.fullName,
    seekerEmail: req.user.email,
    panditId,
    panditName: pandit?.displayName || 'Assigned Veda Dharma Acharya',
    ritualName,
    scheduledDate,
    timeSlot: timeSlot || '08:00 AM - 10:00 AM',
    mode: mode || 'online',
    venueAddress: venueAddress || '',
    sankalpaDetails: sankalpaDetails || {},
    status: 'requested',
    amount: amount || 51,
    currency: 'USD',
    notes: notes || '',
  };

  let saved = null;
  if (isMongoConnected() && req.user.id.match(/^[0-9a-fA-F]{24}$/)) {
    saved = await Booking.create({ ...record, seeker: req.user.id });
  } else {
    saved = {
      _id: `bkg_${Date.now()}`,
      seeker: req.user.id,
      ...record,
      paymentReceipt,
      createdAt: new Date().toISOString(),
    };
    memoryStore.bookings.unshift(saved);
  }

  emitToUser(req.user.id, 'booking:created', saved);
  await sendSacredNotificationEmail({
    to: req.user.email,
    subject: `Veda Dharma Booking Requested (${bookingCode})`,
    text: `Namaste ${req.user.fullName}, your ${ritualName} request for ${scheduledDate} has been logged.`,
  });

  return res
    .status(201)
    .json(new ApiResponse(201, { booking: saved, payment: paymentReceipt }, 'Puja booking requested successfully'));
});

export const createAstrologyConsultation = asyncHandler(async (req, res) => {
  const { practitionerId, domain, birthData, scheduledAt, durationMinutes, amount } = req.body;

  const practitioner =
    memoryStore.pandits.find((p) => String(p._id) === String(practitionerId)) ||
    (isMongoConnected() && practitionerId.match(/^[0-9a-fA-F]{24}$/)
      ? await PanditProfile.findById(practitionerId)
      : null);

  const consultationCode = `VD-JYO-${Math.floor(1000 + Math.random() * 9000)}`;
  const paymentReceipt = await createDakshinaIntent({
    amount: amount || 55,
    referenceType: 'Consultation',
    referenceId: consultationCode,
  });

  const record = {
    consultationCode,
    seekerName: req.user.fullName,
    seekerEmail: req.user.email,
    practitionerId,
    practitionerName: practitioner?.displayName || 'Veda Dharma Jyotishacharya',
    domain: domain || 'jyotisha',
    birthData,
    scheduledAt,
    durationMinutes: durationMinutes || 45,
    status: 'requested',
    amount: amount || 55,
    currency: 'USD',
  };

  let saved = null;
  if (isMongoConnected() && req.user.id.match(/^[0-9a-fA-F]{24}$/)) {
    saved = await Consultation.create({ ...record, seeker: req.user.id });
  } else {
    saved = {
      _id: `con_${Date.now()}`,
      seeker: req.user.id,
      ...record,
      paymentReceipt,
      createdAt: new Date().toISOString(),
    };
    memoryStore.consultations.unshift(saved);
  }

  emitToUser(req.user.id, 'consultation:created', saved);

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        { consultation: saved, payment: paymentReceipt },
        'Consultation scheduled successfully'
      )
    );
});

export const getMyBookingsAndConsultations = asyncHandler(async (req, res) => {
  const isPractitioner = ['pandit', 'astrologer', 'numerologist', 'admin', 'super_admin'].includes(
    req.user.role
  );

  if (isMongoConnected() && req.user.id.match(/^[0-9a-fA-F]{24}$/)) {
    const query = isPractitioner ? {} : { seeker: req.user.id };
    const [bookings, consultations] = await Promise.all([
      Booking.find(query).sort({ createdAt: -1 }),
      Consultation.find(query).sort({ createdAt: -1 }),
    ]);
    return res.json(new ApiResponse(200, { bookings, consultations }));
  }

  const bookings = isPractitioner
    ? memoryStore.bookings
    : memoryStore.bookings.filter(
        (b) => String(b.seeker) === String(req.user.id) || b.seekerEmail === req.user.email
      );
  const consultations = isPractitioner
    ? memoryStore.consultations
    : memoryStore.consultations.filter(
        (c) => String(c.seeker) === String(req.user.id) || c.seekerEmail === req.user.email
      );

  return res.json(new ApiResponse(200, { bookings, consultations }));
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const { kind, id } = req.params;
  const { status, meetingLink, summaryReport } = req.body;

  if (kind === 'puja') {
    const item = memoryStore.bookings.find((b) => String(b._id) === String(id));
    if (item) {
      if (status) item.status = status;
      if (meetingLink !== undefined) item.meetingLink = meetingLink;
      return res.json(new ApiResponse(200, item, 'Booking updated'));
    }
    if (isMongoConnected()) {
      const updated = await Booking.findByIdAndUpdate(
        id,
        { ...(status ? { status } : {}), ...(meetingLink ? { meetingLink } : {}) },
        { new: true }
      );
      if (updated) return res.json(new ApiResponse(200, updated, 'Booking updated'));
    }
  } else if (kind === 'consultation') {
    const item = memoryStore.consultations.find((c) => String(c._id) === String(id));
    if (item) {
      if (status) item.status = status;
      if (summaryReport !== undefined) item.summaryReport = summaryReport;
      return res.json(new ApiResponse(200, item, 'Consultation updated'));
    }
    if (isMongoConnected()) {
      const updated = await Consultation.findByIdAndUpdate(
        id,
        { ...(status ? { status } : {}), ...(summaryReport ? { summaryReport } : {}) },
        { new: true }
      );
      if (updated) return res.json(new ApiResponse(200, updated, 'Consultation updated'));
    }
  }

  throw new ApiError(404, 'Record not found');
});
