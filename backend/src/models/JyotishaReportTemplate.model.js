import mongoose from 'mongoose';

const templatePermissionsSchema = new mongoose.Schema({
  canView: { type: Boolean, default: true },
  canDownload: { type: Boolean, default: true },
  canPrint: { type: Boolean, default: false },
}, { _id: false });

const jyotishaReportTemplateSchema = new mongoose.Schema({
  templateId: { type: String, required: true, trim: true, maxlength: 80, index: true },
  version: { type: Number, required: true, min: 1, max: 100000 },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
  classification: { type: String, enum: ['free', 'paid'], default: 'free' },
  detailLevel: { type: String, enum: ['basic', 'standard', 'detailed'], default: 'standard' },
  viewFields: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
  pdfFields: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
  printFields: { type: [{ type: String, trim: true, maxlength: 80 }], default: undefined },
  languages: { type: [{ type: String, enum: ['en', 'ne', 'en_ne'] }], default: ['en', 'ne', 'en_ne'] },
  permissions: { type: templatePermissionsSchema, default: () => ({}) },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  publishedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false, strict: 'throw' });

jyotishaReportTemplateSchema.index({ templateId: 1, version: 1 }, { unique: true });
jyotishaReportTemplateSchema.index({ status: 1, updatedAt: -1 });

export const JyotishaReportTemplate = mongoose.models.JyotishaReportTemplate
  || mongoose.model('JyotishaReportTemplate', jyotishaReportTemplateSchema);
