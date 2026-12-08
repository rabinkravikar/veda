import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { emitToConversation } from '../config/socket.js';
import { ADMIN_ROLES } from '../config/roles.js';
import { Booking, Consultation, Conversation, PanditProfile, Payment } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { notifyNewConversationMessage } from '../services/notification.service.js';

const idOf = (value) => String(value?._id ?? value?.id ?? value ?? '');
const isMongoId = (value) => /^[0-9a-fA-F]{24}$/.test(String(value || ''));
const dateValue = (value) => {
  const timestamp = new Date(value || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
};
const isAdmin = (user) => ADMIN_ROLES.includes(user?.role);
const canRead = (user, conversation) =>
  isAdmin(user) || (conversation?.participants || []).some((participant) => idOf(participant) === String(user?.id));

const toMessage = (message) => ({
  id: idOf(message._id),
  senderId: idOf(message.sender),
  senderName: String(message.senderName || ''),
  content: String(message.content || ''),
  sentAt: message.sentAt || null,
});

const toConversationSummary = (conversation) => {
  const messages = [...(conversation.messages || [])].sort((a, b) => dateValue(a.sentAt) - dateValue(b.sentAt));
  const lastMessage = messages.at(-1);
  return {
    id: idOf(conversation._id),
    participants: (conversation.participants || []).map(idOf),
    kind: conversation.relatedBooking ? 'booking' : conversation.relatedConsultation ? 'consultation' : 'direct',
    relatedBooking: conversation.relatedBooking ? idOf(conversation.relatedBooking) : null,
    relatedConsultation: conversation.relatedConsultation ? idOf(conversation.relatedConsultation) : null,
    lastMessageAt: conversation.lastMessageAt || lastMessage?.sentAt || conversation.updatedAt || null,
    lastMessage: lastMessage ? toMessage(lastMessage) : null,
    messageCount: messages.length,
  };
};

const findConversation = async (id) => {
  if (isMongoConnected()) {
    if (!isMongoId(id)) return null;
    return Conversation.findById(id);
  }
  return memoryStore.conversations.find((item) => idOf(item._id) === String(id)) || null;
};

export const listMyConversations = asyncHandler(async (req, res) => {
  const conversations = isMongoConnected()
    ? await Conversation.find(isAdmin(req.user) ? {} : { participants: req.user.id }).sort({ lastMessageAt: -1, updatedAt: -1 })
    : memoryStore.conversations.filter((item) => isAdmin(req.user) || (item.participants || []).some((id) => idOf(id) === String(req.user.id)));
  const sorted = [...conversations].sort((a, b) => dateValue(b.lastMessageAt || b.updatedAt) - dateValue(a.lastMessageAt || a.updatedAt));
  return res.json(new ApiResponse(200, sorted.map(toConversationSummary)));
});

const loadServiceRecord = async (kind, id) => {
  if (isMongoConnected()) {
    if (!isMongoId(id)) return null;
    const Model = kind === 'booking' ? Booking : Consultation;
    const record = await Model.findById(id).lean();
    if (!record) return null;
    const profileId = kind === 'booking' ? record.panditProfile || record.panditId : record.practitioner;
    const profile = isMongoId(profileId)
      ? await PanditProfile.findById(profileId).select('_id user verificationStatus').lean()
      : null;
    return { record, profile };
  }

  const records = kind === 'booking' ? memoryStore.bookings : memoryStore.consultations;
  const record = records.find((item) => idOf(item._id) === String(id));
  if (!record) return null;
  const profileId = kind === 'booking' ? record.panditProfile || record.panditId : record.practitioner;
  const profile = memoryStore.pandits.find((item) => idOf(item._id) === String(profileId)) || null;
  return { record, profile };
};

const isConsultationPaid = async (consultation) => {
  if (isMongoConnected()) {
    const payment = await Payment.findOne({
      referenceType: 'Consultation',
      referenceId: consultation._id,
      status: 'succeeded',
    }).select('_id').lean();
    return Boolean(payment);
  }
  return memoryStore.paymentRecords.some((payment) =>
    payment.referenceType === 'Consultation' &&
    idOf(payment.referenceId) === idOf(consultation._id) &&
    payment.status === 'succeeded'
  );
};

const getExistingServiceConversation = async (kind, recordId) => {
  const key = kind === 'booking' ? 'relatedBooking' : 'relatedConsultation';
  if (isMongoConnected()) return Conversation.findOne({ [key]: recordId });
  return memoryStore.conversations.find((item) => idOf(item[key]) === idOf(recordId)) || null;
};

const openServiceConversation = (kind) => asyncHandler(async (req, res) => {
  const loaded = await loadServiceRecord(kind, req.params.id);
  if (!loaded) throw new ApiError(404, `${kind === 'booking' ? 'Booking' : 'Consultation'} not found.`);
  const { record, profile } = loaded;
  const seekerId = idOf(record.seeker);
  const practitionerId = idOf(profile?.user || profile?.userId);
  if (!seekerId || !practitionerId || seekerId === practitionerId) {
    throw new ApiError(409, 'A linked customer account and practitioner account are required before chat can be opened.');
  }

  const participants = [seekerId, practitionerId];
  if (!isAdmin(req.user) && !participants.includes(String(req.user.id))) {
    throw new ApiError(403, 'You are not a participant in this service request.');
  }
  if (profile?.verificationStatus !== 'verified') {
    throw new ApiError(409, 'Chat is unavailable because this practitioner is not currently administrator-approved.');
  }
  if (record.status === 'cancelled') throw new ApiError(409, 'Chat cannot be opened for a cancelled service request.');

  if (kind === 'booking') {
    if (record.paymentStatus !== 'paid' || !['confirmed', 'in_progress', 'completed'].includes(record.status)) {
      throw new ApiError(409, 'Chat opens only after the booking has a verified payment and an approved status. No payment or confirmation was created.');
    }
  } else {
    if (!['scheduled', 'completed'].includes(record.status) || !(await isConsultationPaid(record))) {
      throw new ApiError(409, 'Consultation chat requires an assigned appointment and a verified successful payment.');
    }
  }

  let conversation = await getExistingServiceConversation(kind, record._id);
  if (conversation) {
    if (!canRead(req.user, conversation)) throw new ApiError(403, 'Conversation access denied.');
    return res.json(new ApiResponse(200, { conversation: toConversationSummary(conversation) }, 'Existing service conversation opened.'));
  }

  const conversationData = {
    participants,
    ...(kind === 'booking' ? { relatedBooking: record._id } : { relatedConsultation: record._id }),
    lastMessageAt: new Date(),
    messages: [],
  };
  if (isMongoConnected()) {
    if (!participants.every(isMongoId)) throw new ApiError(409, 'Both service participants must have linked accounts before chat can be opened.');
    conversation = await Conversation.create(conversationData);
  } else {
    conversation = {
      _id: `conv_${randomUUID()}`,
      ...conversationData,
      lastMessageAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    memoryStore.conversations.unshift(conversation);
    persistLocalStore();
  }
  return res.status(201).json(new ApiResponse(201, { conversation: toConversationSummary(conversation) }, 'Service conversation opened.'));
});

export const openBookingConversation = openServiceConversation('booking');
export const openConsultationConversation = openServiceConversation('consultation');

export const getConversationMessages = asyncHandler(async (req, res) => {
  const conversation = await findConversation(req.params.id);
  if (!conversation) throw new ApiError(404, 'Conversation not found.');
  if (!canRead(req.user, conversation)) throw new ApiError(403, 'Conversation access denied.');

  const parsedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isInteger(parsedLimit) ? Math.min(100, Math.max(1, parsedLimit)) : 50;
  let changed = false;
  if (!isAdmin(req.user)) {
    for (const message of conversation.messages || []) {
      if (!Array.isArray(message.readBy)) message.readBy = [];
      if (!message.readBy.some((reader) => idOf(reader) === String(req.user.id))) {
        message.readBy.push(req.user.id);
        changed = true;
      }
    }
    if (changed && isMongoConnected()) await conversation.save();
    else if (changed) persistLocalStore();
  }
  const messages = [...(conversation.messages || [])]
    .sort((a, b) => dateValue(a.sentAt) - dateValue(b.sentAt))
    .slice(-limit)
    .map(toMessage);
  return res.json(new ApiResponse(200, { conversation: toConversationSummary(conversation), messages }));
});

export const createConversationMessage = asyncHandler(async (req, res) => {
  const conversation = await findConversation(req.params.id);
  if (!conversation) throw new ApiError(404, 'Conversation not found.');
  if (!canRead(req.user, conversation)) throw new ApiError(403, 'Conversation access denied.');
  if (req.body?.attachments !== undefined) {
    throw new ApiError(503, 'File sharing is disabled until secure media storage and access controls are configured. This chat accepts text only.');
  }
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content || content.length > 5000) throw new ApiError(400, 'Message text must contain 1 to 5,000 characters.');
  if (isMongoConnected() && !isMongoId(req.user.id)) throw new ApiError(401, 'A valid account id is required to send messages.');

  const messageData = {
    sender: req.user.id,
    senderName: String(req.user.fullName || ''),
    content,
    attachments: [],
    readBy: [req.user.id],
    sentAt: new Date(),
  };
  let message;
  if (isMongoConnected()) {
    conversation.messages.push(messageData);
    conversation.lastMessageAt = messageData.sentAt;
    await conversation.save();
    message = conversation.messages.at(-1);
  } else {
    message = { _id: `msg_${randomUUID()}`, ...messageData, sentAt: messageData.sentAt.toISOString() };
    conversation.messages ||= [];
    conversation.messages.push(message);
    conversation.lastMessageAt = message.sentAt;
    conversation.updatedAt = message.sentAt;
    persistLocalStore();
  }

  const output = toMessage(message);
  emitToConversation(idOf(conversation._id), 'conversation:message', output);
  const recipientIds = [...new Set((conversation.participants || []).map(idOf).filter((participantId) => participantId && participantId !== String(req.user.id)))];
  let recipientNotificationStatus = recipientIds.length ? 'stored' : 'not_applicable';
  if (recipientIds.length) {
    const results = await Promise.allSettled(recipientIds.map((recipient) =>
      notifyNewConversationMessage({ recipient, conversationId: idOf(conversation._id) })
    ));
    const storedCount = results.filter((result) => result.status === 'fulfilled' && Boolean(result.value)).length;
    recipientNotificationStatus = storedCount === recipientIds.length ? 'stored' : storedCount === 0 ? 'failed' : 'partial';
    if (recipientNotificationStatus === 'failed' || recipientNotificationStatus === 'partial') {
      console.error('[notifications] One or more chat message notices could not be persisted.');
    }
  }
  const responseMessage = recipientNotificationStatus === 'failed'
    ? 'Message sent, but the recipient notification could not be saved.'
    : recipientNotificationStatus === 'partial'
      ? 'Message sent, but one or more recipient notifications could not be saved.'
      : 'Message sent.';
  return res.status(201).json(new ApiResponse(201, output, responseMessage, { recipientNotificationStatus }));
});
