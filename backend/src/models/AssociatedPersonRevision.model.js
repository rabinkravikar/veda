import mongoose from 'mongoose';

const associatedPersonRevisionSchema = new mongoose.Schema({
  person: { type: mongoose.Schema.Types.ObjectId, ref: 'AssociatedPerson', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  version: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  action: { type: String, enum: ['created', 'updated', 'deleted'], required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

associatedPersonRevisionSchema.index({ person: 1, version: 1 }, { unique: true });
associatedPersonRevisionSchema.index({ owner: 1, person: 1, createdAt: -1 });

export const AssociatedPersonRevision = mongoose.models.AssociatedPersonRevision || mongoose.model('AssociatedPersonRevision', associatedPersonRevisionSchema);
