import mongoose from 'mongoose';

export const createContentPathSchema = () => new mongoose.Schema({
  section: { type: String, trim: true, maxlength: 120 },
  subsection: { type: String, trim: true, maxlength: 120 },
  category: { type: String, trim: true, maxlength: 120 },
  subcategory: { type: String, trim: true, maxlength: 120 },
  topic: { type: String, trim: true, maxlength: 120 },
}, { _id: false, strict: true });
