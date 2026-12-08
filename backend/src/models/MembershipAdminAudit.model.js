import mongoose from 'mongoose';

const membershipAdminAuditSchema = new mongoose.Schema(
  {
    actorId: { type: String, required: true, index: true },
    actorRole: { type: String, required: true },
    action: { type: String, enum: ['plan.updated', 'membership.updated', 'membership.admin_granted'], required: true, index: true },
    targetType: { type: String, enum: ['membership_plan', 'membership'], required: true },
    targetId: { type: String, required: true, index: true },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

export const MembershipAdminAudit =
  mongoose.models.MembershipAdminAudit || mongoose.model('MembershipAdminAudit', membershipAdminAuditSchema);
