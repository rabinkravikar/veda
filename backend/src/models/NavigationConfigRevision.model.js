import mongoose from 'mongoose';
import { NAVIGATION_ORDER_IDS, isValidNavigationStructure } from '../config/navigation-structure.js';

const navigationStructureSchema = new mongoose.Schema({
  headerOrder: { type: [{ type: String, enum: NAVIGATION_ORDER_IDS.headerOrder }], required: true, immutable: true },
  knowledgeOrder: { type: [{ type: String, enum: NAVIGATION_ORDER_IDS.knowledgeOrder }], required: true, immutable: true },
  servicesOrder: { type: [{ type: String, enum: NAVIGATION_ORDER_IDS.servicesOrder }], required: true, immutable: true },
  sidebarOrder: { type: [{ type: String, enum: NAVIGATION_ORDER_IDS.sidebarOrder }], required: true, immutable: true },
}, { _id: false, strict: 'throw' });

const navigationConfigRevisionSchema = new mongoose.Schema({
  revisionNumber: { type: Number, required: true, min: 1, immutable: true },
  structure: {
    type: navigationStructureSchema,
    required: true,
    immutable: true,
    validate: {
      validator: (value) => isValidNavigationStructure(value?.toObject ? value.toObject() : value),
      message: 'Navigation structure must contain every code-defined menu item exactly once.',
    },
  },
  actorId: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
  actorRole: { type: String, required: true, enum: ['super_admin'], immutable: true },
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
}, {
  timestamps: false,
  versionKey: false,
  strict: 'throw',
});

navigationConfigRevisionSchema.index({ revisionNumber: 1 }, { unique: true });

export const NavigationConfigRevision = mongoose.models.NavigationConfigRevision ||
  mongoose.model('NavigationConfigRevision', navigationConfigRevisionSchema);
