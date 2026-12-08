import mongoose from 'mongoose';
import { createLocalizedTextSchema } from './plugins/localized.schema.js';

const samagriItemSchema = new mongoose.Schema(
  {
    item: { type: createLocalizedTextSchema(), required: true },
    quantity: { type: String, default: 'As needed' },
    isOptional: { type: Boolean, default: false },
  },
  { _id: false }
);

const pujaStepSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true },
    title: { type: createLocalizedTextSchema(), required: true },
    sanskritMantra: { type: String, default: '' },
    instruction: { type: createLocalizedTextSchema(), required: true },
  },
  { _id: false }
);

const pujaProcedureSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: createLocalizedTextSchema(), required: true },
    deity: { type: String, required: true, index: true },
    occasion: { type: String, default: 'Daily / Nitya & Naimittika' },
    durationMinutes: { type: Number, default: 45 },
    difficultyLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Elaborate Vedic'],
      default: 'Beginner',
    },
    overview: { type: createLocalizedTextSchema(), required: true },
    samagriList: [samagriItemSchema],
    steps: [pujaStepSchema],
    vidhiNotes: { type: createLocalizedTextSchema({ requiredEn: false }) },
  },
  { timestamps: true }
);

export const PujaProcedure =
  mongoose.models.PujaProcedure ||
  mongoose.model('PujaProcedure', pujaProcedureSchema);
