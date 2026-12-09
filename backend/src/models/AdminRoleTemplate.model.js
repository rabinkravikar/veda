import mongoose from 'mongoose';
import { ADMIN_ASSIGNABLE_ROLES } from '../config/admin-access.js';

const adminRoleTemplateSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  nameKey: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
  targetRoles: [{ type: String, enum: ADMIN_ASSIGNABLE_ROLES }],
  workspaceIds: [{ type: String, trim: true, maxlength: 80 }],
  permissionIds: [{ type: String, trim: true, maxlength: 80 }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { versionKey: false });

adminRoleTemplateSchema.index({ nameKey: 1 }, { unique: true });

export const AdminRoleTemplate = mongoose.models.AdminRoleTemplate || mongoose.model('AdminRoleTemplate', adminRoleTemplateSchema);
