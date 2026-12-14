import mongoose from 'mongoose';

const jyotishaReportAssignmentSchema = new mongoose.Schema({
  report: { type: mongoose.Schema.Types.ObjectId, ref: 'JyotishaReport', required: true, immutable: true, index: true },
  recipientType: { type: String, required: true, enum: ['user', 'astrologer', 'guest'], immutable: true, index: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true, index: true },
  originGuestId: { type: String, trim: true, maxlength: 64, default: null },
  templateId: { type: String, required: true, trim: true, maxlength: 80 },
  templateVersion: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
  canView: { type: Boolean, default: true },
  canDownload: { type: Boolean, default: false },
  canPrint: { type: Boolean, default: false },
  viewFields: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
  downloadFields: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
  printFields: { type: [{ type: String, trim: true, maxlength: 80 }], default: undefined },
  languages: { type: [{ type: String, enum: ['en', 'ne', 'en_ne'] }], default: ['en_ne'] },
  expiresAt: { type: Date, default: null },
  downloadLimit: { type: Number, min: 1, max: 1000, default: null },
  downloadsUsed: { type: Number, min: 0, default: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, versionKey: false, strict: 'throw' });

jyotishaReportAssignmentSchema.index(
  { report: 1, recipientType: 1, recipientId: 1 },
  { unique: true, name: 'unique_jyotisha_report_recipient_assignment' },
);
jyotishaReportAssignmentSchema.index({ recipientType: 1, recipientId: 1, status: 1, expiresAt: 1 });

export const JyotishaReportAssignment = mongoose.models.JyotishaReportAssignment
  || mongoose.model('JyotishaReportAssignment', jyotishaReportAssignmentSchema);
