import mongoose from 'mongoose';
import { HOMEPAGE_MODULE_IDS, isValidHomepageModuleOrder, isValidHomepageModuleVisibility } from '../config/homepage-modules.js';

const homepageModuleOrderRevisionSchema = new mongoose.Schema({
  revisionNumber: { type: Number, required: true, min: 1, immutable: true },
  moduleOrder: {
    type: [{ type: String, enum: HOMEPAGE_MODULE_IDS }],
    required: true,
    immutable: true,
    validate: {
      validator: isValidHomepageModuleOrder,
      message: 'Homepage module order must contain every allowlisted module exactly once.',
    },
  },
  visibleModuleIds: {
    type: [{ type: String, enum: HOMEPAGE_MODULE_IDS }],
    required: false,
    immutable: true,
    validate: {
      validator: isValidHomepageModuleVisibility,
      message: 'Visible homepage module IDs must be a unique subset of the allowlist.',
    },
  },
  actorId: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
  actorRole: { type: String, required: true, trim: true, maxlength: 40, immutable: true },
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
}, { timestamps: false, versionKey: false, strict: 'throw' });

homepageModuleOrderRevisionSchema.index({ revisionNumber: 1 }, { unique: true });

export const HomepageModuleOrderRevision = mongoose.models.HomepageModuleOrderRevision ||
  mongoose.model('HomepageModuleOrderRevision', homepageModuleOrderRevisionSchema);
