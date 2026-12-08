import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const calendarEventSchema = new mongoose.Schema(
  {
    gregorianDate: { type: String, required: true, index: true }, // YYYY-MM-DD
    bikramSambat: {
      year: { type: Number, required: true },
      month: { type: Number, required: true },
      monthName: { type: createLocalizedTextSchema(), required: true },
      day: { type: Number, required: true },
    },
    panchanga: {
      tithi: { type: createLocalizedTextSchema(), required: true },
      paksha: { type: String, enum: ['Shukla', 'Krishna'], default: 'Shukla' },
      nakshatra: { type: createLocalizedTextSchema(), required: true },
      yoga: { type: createLocalizedTextSchema({ requiredEn: false }) },
      karana: { type: createLocalizedTextSchema({ requiredEn: false }) },
      sunrise: { type: String, default: '06:38 AM' },
      sunset: { type: String, default: '05:12 PM' },
    },
    specialObservances: [
      {
        type: String,
        enum: ['Ekadashi', 'Purnima', 'Amavasya', 'Sankranti', 'Chaturthi', 'Pradosh', 'Shivaratri', 'Festival', 'Vrata', 'Muhurta'],
      },
    ],
    festivals: [
      {
        name: { type: createLocalizedTextSchema(), required: true },
        description: { type: createLocalizedTextSchema({ requiredEn: false }) },
      },
    ],
    isAuspiciousMuhurta: { type: Boolean, default: false },
    sourceVerified: { type: Boolean, default: false, index: true },
    sourceCitation: { type: String, default: '' },
  },
  { timestamps: true }
);

export const CalendarEvent =
  mongoose.models.CalendarEvent ||
  mongoose.model('CalendarEvent', calendarEventSchema);
