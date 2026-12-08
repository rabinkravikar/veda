import mongoose from 'mongoose';

export const createLocalizedTextSchema = ({ requiredEn = true } = {}) =>
  new mongoose.Schema(
    {
      en: { type: String, required: requiredEn, trim: true, default: '' },
      ne: { type: String, trim: true, default: '' },
      hi: { type: String, trim: true, default: '' },
      sa: { type: String, trim: true, default: '' },
    },
    { _id: false }
  );

export const SUPPORTED_LANGUAGES = ['en', 'ne', 'hi', 'sa'];
