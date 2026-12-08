import mongoose from 'mongoose';

const rightsReviewEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true },
  eventType: { type: String, enum: ['created', 'reviewed', 'rejected', 'pending', 'reset'], required: true },
  status: { type: String, enum: ['pending', 'reviewed', 'rejected'], required: true },
  actorId: { type: String, required: true },
  at: { type: Date, required: true },
  sourceEdition: { type: String, default: '' },
  licenseBasis: { type: String, default: '' },
  note: { type: String, default: '' },
  previousStatus: { type: String, default: '' },
  previousFingerprint: { type: String, default: '' },
  contentFingerprint: { type: String, default: '' },
}, { _id: false, strict: true });

export const createRightsReviewSchema = () => new mongoose.Schema({
  status: { type: String, enum: ['pending', 'reviewed', 'rejected'], default: 'pending' },
  reviewerId: { type: String, default: '' },
  reviewedAt: { type: Date, default: null },
  sourceEdition: { type: String, default: '' },
  licenseBasis: { type: String, default: '' },
  reviewNote: { type: String, default: '' },
  contentFingerprint: { type: String, default: '' },
  history: { type: [rightsReviewEventSchema], default: [] },
}, { _id: false, strict: true });
