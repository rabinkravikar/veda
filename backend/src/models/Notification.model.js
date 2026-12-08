import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['booking_update', 'consultation_update', 'calendar_reminder', 'system', 'message'],
      default: 'system',
    },
    title: { type: createLocalizedTextSchema(), required: true },
    message: { type: createLocalizedTextSchema(), required: true },
    actionUrl: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true }
);

export const Notification =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema);
