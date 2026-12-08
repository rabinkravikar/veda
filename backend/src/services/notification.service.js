import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';
import { Notification } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const notificationTypes = new Set(['booking_update', 'consultation_update', 'calendar_reminder', 'system', 'message']);
const idOf = (value) => String(value?._id ?? value?.id ?? value ?? '').trim();
const localized = (en, ne) => ({ en, ne });

export const createInAppNotification = async ({ recipient, type = 'system', title, message, actionUrl = '' }) => {
  const recipientId = idOf(recipient);
  if (!recipientId || !notificationTypes.has(type) || !title?.en?.trim() || !message?.en?.trim()) return null;

  const data = {
    recipient: recipientId,
    type,
    title,
    message,
    actionUrl: typeof actionUrl === 'string' ? actionUrl : '',
    isRead: false,
  };

  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(recipientId)) return null;
    return Notification.create(data);
  }

  const createdAt = new Date().toISOString();
  const record = {
    _id: `notif_${randomUUID()}`,
    ...data,
    createdAt,
    updatedAt: createdAt,
    readAt: null,
  };
  memoryStore.notifications.unshift(record);
  persistLocalStore();
  return record;
};

export const notifyNewConversationMessage = async ({ recipient, conversationId }) => {
  const safeConversationId = idOf(conversationId);
  if (!safeConversationId) return null;
  return createInAppNotification({
    recipient,
    type: 'message',
    title: localized('New conversation message', 'संवादमा नयाँ सन्देश'),
    message: localized('You have a new message in your conversation.', 'तपाईंको संवादमा नयाँ सन्देश छ।'),
    actionUrl: `/dashboard/chat/${encodeURIComponent(safeConversationId)}`,
  });
};

export const notifyQueueAssignment = async ({ kind, record, practitionerAccount, practitionerName }) => {
  const isConsultation = kind === 'consultation';
  const type = isConsultation ? 'consultation_update' : 'booking_update';
  const practitioner = String(practitionerName || 'your practitioner').trim().slice(0, 120);
  const itemName = isConsultation ? 'consultation' : 'puja booking';
  const practitionerTitle = isConsultation ? 'New consultation assignment' : 'New puja booking assignment';
  const customerTitle = isConsultation ? 'Consultation specialist assigned' : 'Puja practitioner assigned';

  const results = await Promise.all([
    createInAppNotification({
      recipient: practitionerAccount,
      type,
      title: localized(practitionerTitle, isConsultation ? 'नयाँ परामर्श जिम्मेवारी' : 'नयाँ पूजा बुकिङ जिम्मेवारी'),
      message: localized(
        `A ${itemName} has been assigned to you. Sign in to review its details.`,
        `${isConsultation ? 'परामर्श' : 'पूजा बुकिङ'} तपाईंलाई जिम्मा दिइएको छ। विवरण हेर्न साइन इन गर्नुहोस्।`,
      ),
      actionUrl: '/dashboard/practitioner',
    }),
    createInAppNotification({
      recipient: record?.seeker,
      type,
      title: localized(customerTitle, isConsultation ? 'परामर्श विशेषज्ञ तोकियो' : 'पूजाका लागि पुरोहित तोकियो'),
      message: localized(
        `Your ${itemName} has been assigned to ${practitioner}.`,
        `तपाईंको ${isConsultation ? 'परामर्श' : 'पूजा बुकिङ'} ${practitioner} लाई तोकिएको छ।`,
      ),
      actionUrl: '/dashboard/user',
    }),
  ]);
  return results.filter(Boolean);
};

const statusCopy = {
  requested: ['requested', 'अनुरोध गरिएको'],
  confirmed: ['confirmed', 'पुष्टि गरिएको'],
  scheduled: ['scheduled', 'तालिका बनाइएको'],
  in_progress: ['in progress', 'सञ्चालनमा'],
  completed: ['completed', 'सम्पन्न'],
  cancelled: ['cancelled', 'रद्द गरिएको'],
};

export const notifyQueueStatusChange = async ({ kind, record, status }) => {
  const isConsultation = kind === 'consultation';
  const itemName = isConsultation ? 'consultation' : 'puja booking';
  const itemNameNe = isConsultation ? 'परामर्श' : 'पूजा बुकिङ';
  const [statusEn, statusNe] = statusCopy[status] || [String(status), String(status)];
  return createInAppNotification({
    recipient: record?.seeker,
    type: isConsultation ? 'consultation_update' : 'booking_update',
    title: localized(isConsultation ? 'Consultation status updated' : 'Puja booking status updated', isConsultation ? 'परामर्शको अवस्था अद्यावधिक भयो' : 'पूजा बुकिङको अवस्था अद्यावधिक भयो'),
    message: localized(
      `Your ${itemName} is now ${statusEn}.`,
      `तपाईंको ${itemNameNe} अहिले ${statusNe} छ।`,
    ),
    actionUrl: '/dashboard/user',
  });
};

export const notifyAccountRoleChanged = async ({ accountId }) => createInAppNotification({
  recipient: accountId,
  type: 'system',
  title: localized('Account access updated', 'खाता पहुँच अद्यावधिक भयो'),
  message: localized('An administrator updated the role on your Veda Dharma account. Sign in to see the workspace available to you.', 'प्रशासकले तपाईंको Veda Dharma खाताको भूमिका अद्यावधिक गर्नुभएको छ। उपलब्ध कार्यक्षेत्र हेर्न साइन इन गर्नुहोस्।'),
  actionUrl: '/dashboard',
});

export const notifyAccountStatusChanged = async ({ accountId, isActive }) => createInAppNotification({
  recipient: accountId,
  type: 'system',
  title: localized('Account status updated', 'खाताको अवस्था अद्यावधिक भयो'),
  message: localized(
    `An administrator changed your account status to ${isActive ? 'active' : 'inactive'}.`,
    `प्रशासकले तपाईंको खाताको अवस्था ${isActive ? 'सक्रिय' : 'निष्क्रिय'} बनाउनुभएको छ।`,
  ),
  actionUrl: '/dashboard',
});
