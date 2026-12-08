import mongoose from 'mongoose';

const sourceLicenseSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    sourceLabel: { type: String, default: '' },
    spdxId: { type: String, default: '' },
    url: { type: String, default: '' },
    additionalConditionsNotice: { type: String, default: '' },
  },
  { _id: false, strict: true }
);

const sourceIndexSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    revisionId: { type: Number, default: null },
    revisionTimestamp: { type: String, default: '' },
    url: { type: String, default: '' },
  },
  { _id: false, strict: true }
);

export const scriptureImportProvenanceSchema = new mongoose.Schema(
  {
    importerId: { type: String, required: true },
    packageSchemaVersion: { type: String, required: true },
    packageSha256: { type: String, required: true },
    snapshotTimestamp: { type: String, required: true },
    importedAt: { type: Date, required: true },
    attribution: { type: String, required: true },
    sourceIndex: { type: sourceIndexSchema, required: true },
    license: { type: sourceLicenseSchema, required: true },
    packageStatus: { type: String, required: true },
    packagePublished: { type: Boolean, required: true },
    packagePubliclyVisible: { type: Boolean, required: true },
    packageReviewStatus: { type: String, required: true },
  },
  { _id: false, strict: true }
);

export const scriptureItemSourceProvenanceSchema = new mongoose.Schema(
  {
    importerId: { type: String, required: true },
    packageSha256: { type: String, required: true },
    snapshotTimestamp: { type: String, required: true },
    attribution: { type: String, required: true },
    site: { type: String, required: true },
    indexLinkedTitle: { type: String, default: '' },
    sourceTitle: { type: String, required: true },
    sourceRevisionId: { type: Number, required: true },
    sourceRevisionTimestamp: { type: String, required: true },
    sourceUrl: { type: String, required: true },
    indexTitle: { type: String, required: true },
    indexRevisionId: { type: Number, required: true },
    indexRevisionTimestamp: { type: String, required: true },
    indexUrl: { type: String, required: true },
    licenseName: { type: String, required: true },
    licenseSourceLabel: { type: String, required: true },
    licenseSpdxId: { type: String, required: true },
    licenseUrl: { type: String, required: true },
    licenseAdditionalConditionsNotice: { type: String, required: true },
    sourceOrder: { type: Number, default: null },
    sourceNumbering: { type: String, default: '' },
    packageItemStatus: { type: String, required: true },
    packageItemPublished: { type: Boolean, required: true },
    packageItemPubliclyVisible: { type: Boolean, required: true },
    packageReviewStatus: { type: String, required: true },
  },
  { _id: false, strict: true }
);
