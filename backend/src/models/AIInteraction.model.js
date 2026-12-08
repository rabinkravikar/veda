import mongoose from 'mongoose';
import { SUPPORTED_LANGUAGES } from './plugins/localized.schema.js';

const aiMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    citations: [
      {
        source: { type: String },
        reference: { type: String },
        sanskritSnippet: { type: String },
      },
    ],
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const aiInteractionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    sessionId: { type: String, required: true, index: true },
    language: { type: String, enum: SUPPORTED_LANGUAGES, default: 'en' },
    topicCategory: {
      type: String,
      enum: ['scripture', 'mantra', 'jyotisha', 'puja', 'tantra', 'yoga', 'general'],
      default: 'general',
    },
    messages: [aiMessageSchema],
    modelUsed: { type: String, default: 'veda-mitra-scholarly-engine' },
  },
  { timestamps: true }
);

export const AIInteraction =
  mongoose.models.AIInteraction ||
  mongoose.model('AIInteraction', aiInteractionSchema);
