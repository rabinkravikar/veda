import { Router } from 'express';
import {
  createPractitioner,
  approveArticle,
  deleteAdminArticle,
  getAdminArticles,
  getAdminQueues,
  getAdminOverview,
  reviewArticle,
  publishArticle,
  scheduleArticle,
  unscheduleArticle,
  unpublishArticle,
  updateAdminArticle,
  updateAdminQueueRecord,
  updatePractitioner,
  updateUserRole,
  updateUserStatus,
  verifyPractitioner,
} from '../controllers/admin.controller.js';
import { createArticle } from '../controllers/knowledge.controller.js';
import {
  archiveAdminCalendarEvent,
  approveAdminCalendarEvent,
  createAdminCalendarEvent,
  deleteAdminCalendarEvent,
  getAdminCalendarEvents,
  publishAdminCalendarEvent,
  unpublishAdminCalendarEvent,
  updateAdminCalendarEvent,
} from '../controllers/admin-calendar-event.controller.js';
import { getAdminArticleRevisionHistory } from '../controllers/article-revision.controller.js';
import { getMasterAdminHomepageModuleOrder, patchMasterAdminHomepageModuleOrder } from '../controllers/homepage-module-order.controller.js';
import { getMasterAdminNavigationConfig, patchMasterAdminNavigationConfig } from '../controllers/navigation-config.controller.js';
import { getAdminNumerologySettings, patchAdminNumerologySettings } from '../controllers/numerology.controller.js';
import { getAdminJyotishaSettings, patchAdminJyotishaSettings } from '../controllers/jyotisha.controller.js';
import { getAdminJyotishaReportDownloads } from '../controllers/jyotisha-report.controller.js';
import {
  createAdminJyotishaReportAssignment,
  createAdminJyotishaTemplate,
  createAdminJyotishaTemplateVersion,
  getAdminJyotishaReportAssignments,
  getAdminJyotishaTemplateVersions,
  previewAdminJyotishaTemplateVersion,
  publishAdminJyotishaTemplateVersion,
  revokeAdminJyotishaReportAssignment,
  updateAdminJyotishaTemplateDraft,
} from '../controllers/jyotisha-template.controller.js';
import { getAdminGuestPdfAccess, updateAdminGuestPdfAccess } from '../controllers/guest-session.controller.js';
import { getConsultationSettings, updateConsultationSettings } from '../controllers/consultation-config.controller.js';
import { downloadAdminAnalyticsCsv, getAdminAnalytics } from '../controllers/admin-analytics.controller.js';
import { getAdminActivityHistory } from '../controllers/admin-activity.controller.js';
import { archiveAdminAssociatedPerson, getAdminAssociatedPersonHistory, listAllAssociatedPersons, updateAdminAssociatedPerson } from '../controllers/associated-person.controller.js';
import { getAdminAIInterpretationStatus, generateAdminAIInterpretation } from '../controllers/admin-ai-interpretation.controller.js';
import {
  getAdminMembershipData,
  updateMembershipPlan,
  updateMembershipStatus,
} from '../controllers/membership.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { uploadAdminLocalMedia } from '../controllers/local-media.controller.js';
import rateLimit from 'express-rate-limit';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createArticleSchema, scheduleArticleSchema, updateArticleSchema } from '../validators/content.validator.js';
import { approveCalendarEventSchema, createCalendarEventSchema, publishCalendarEventSchema, updateCalendarEventSchema } from '../validators/calendar-event-admin.validator.js';
import { numerologyConfigUpdateSchema } from '../validators/numerology.validator.js';
import { associatedPersonArchiveSchema, associatedPersonUpdateSchema } from '../validators/associated-person.validator.js';
import {
  guestPdfAccessUpdateSchema,
  jyotishaConfigUpdateSchema,
  jyotishaReportAssignmentSchema,
  jyotishaTemplateCreateSchema,
  jyotishaTemplateUpdateSchema,
} from '../validators/panchanga-jyotisha.validator.js';
import sacredContentAdminRoutes from './sacred-content.routes.js';
import { MASTER_ADMIN_ROLES } from '../config/roles.js';
import { ADMIN_ACCESS_ROLES } from '../config/admin-access.js';
import {
  createContentTaxonomyNode,
  deleteContentTaxonomyNode,
  getAdminContentTaxonomy,
  reorderContentTaxonomySiblings,
  updateContentTaxonomyNode,
} from '../controllers/content-taxonomy.controller.js';
import {
  createManualContentEntitlement,
  getAdminContentEntitlements,
  getGrantableContentItems,
  revokeManualContentEntitlement,
  searchContentEntitlementUsers,
} from '../controllers/content-entitlement.controller.js';
import {
  createContentTaxonomyNodeSchema,
  reorderContentTaxonomySchema,
  updateContentTaxonomyNodeSchema,
} from '../validators/content-taxonomy.validator.js';
import {
  createContentEntitlementSchema,
  revokeContentEntitlementSchema,
} from '../validators/content-entitlement.validator.js';
import { importBhagavadGitaSanskrit } from '../controllers/scripture-import.controller.js';
import { scriptureImportConfirmationSchema } from '../validators/scripture-import.validator.js';
import { updateHomepageModuleOrderSchema } from '../validators/homepage-module-order.validator.js';
import { updateNavigationConfigSchema } from '../validators/navigation-config.validator.js';
import { createAdminRoleTemplate, getAdminAccessControlAccounts, getAdminAccessControlCatalog, getAdminRoleTemplates, getCurrentAdminAccess, removeAdminRoleTemplate, updateAdminAccessAssignment, updateAdminRoleTemplate } from '../controllers/admin-access.controller.js';
import { adminAccessAssignmentSchema, adminRoleTemplateSchema } from '../validators/admin-access.validator.js';
import { enforceAssignedAdminAccess } from '../middleware/admin-access.middleware.js';

const router = Router();
const applyAstrologyTaxonomyScope = (req, _res, next) => {
  req.taxonomyScope = 'astrology';
  return next();
};
const mediaUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Upload rate limit reached. Try again later.' },
});

router.get('/access-control/me', authenticate, authorizeRoles(...ADMIN_ACCESS_ROLES), getCurrentAdminAccess);
router.use(authenticate, authorizeRoles(...ADMIN_ACCESS_ROLES), enforceAssignedAdminAccess);
router.post('/assets/:recordType/:recordId', mediaUploadLimiter, uploadAdminLocalMedia);
router.get('/access-control/catalog', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminAccessControlCatalog);
router.get('/access-control/accounts', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminAccessControlAccounts);
router.get('/associated-persons', authorizeRoles(...MASTER_ADMIN_ROLES), listAllAssociatedPersons);
router.get('/associated-persons/:id/history', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminAssociatedPersonHistory);
router.patch('/associated-persons/:id', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(associatedPersonUpdateSchema), updateAdminAssociatedPerson);
router.delete('/associated-persons/:id', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(associatedPersonArchiveSchema), archiveAdminAssociatedPerson);
router.get('/access-control/templates', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminRoleTemplates);
router.post('/access-control/templates', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(adminRoleTemplateSchema), createAdminRoleTemplate);
router.put('/access-control/templates/:id', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(adminRoleTemplateSchema), updateAdminRoleTemplate);
router.delete('/access-control/templates/:id', authorizeRoles(...MASTER_ADMIN_ROLES), removeAdminRoleTemplate);
router.put('/access-control/accounts/:id', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(adminAccessAssignmentSchema), updateAdminAccessAssignment);
router.get('/overview', getAdminOverview);
router.get('/ai-interpretation/status', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminAIInterpretationStatus);
router.post('/ai-interpretation/generate', authorizeRoles(...MASTER_ADMIN_ROLES), generateAdminAIInterpretation);
router.get('/queues', getAdminQueues);
router.get('/bookings', (req, res, next) => { req.query.kind = 'booking'; return getAdminQueues(req, res, next); });
router.get('/consultations', (req, res, next) => { req.query.kind = 'consultation'; return getAdminQueues(req, res, next); });
router.patch('/queues/:kind/:id', updateAdminQueueRecord);
router.patch('/bookings/:id', (req, res, next) => { req.params.kind = 'booking'; return updateAdminQueueRecord(req, res, next); });
router.patch('/consultations/:id', (req, res, next) => { req.params.kind = 'consultation'; return updateAdminQueueRecord(req, res, next); });
router.post('/pandits', authorizeRoles(...MASTER_ADMIN_ROLES), createPractitioner);
router.patch('/pandits/:id', authorizeRoles(...MASTER_ADMIN_ROLES), updatePractitioner);
router.patch('/pandits/:id/verify', authorizeRoles(...MASTER_ADMIN_ROLES), verifyPractitioner);
router.patch('/users/:id/role', authorizeRoles(...MASTER_ADMIN_ROLES), updateUserRole);
router.patch('/users/:id/status', authorizeRoles(...MASTER_ADMIN_ROLES), updateUserStatus);
router.get('/calendar-events', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminCalendarEvents);
router.post('/calendar-events', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(createCalendarEventSchema), createAdminCalendarEvent);
router.patch('/calendar-events/:id', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(updateCalendarEventSchema), updateAdminCalendarEvent);
router.post('/calendar-events/:id/approve', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(approveCalendarEventSchema), approveAdminCalendarEvent);
router.post('/calendar-events/:id/publish', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(publishCalendarEventSchema), publishAdminCalendarEvent);
router.post('/calendar-events/:id/unpublish', authorizeRoles(...MASTER_ADMIN_ROLES), unpublishAdminCalendarEvent);
router.post('/calendar-events/:id/archive', authorizeRoles(...MASTER_ADMIN_ROLES), archiveAdminCalendarEvent);
router.delete('/calendar-events/:id', authorizeRoles(...MASTER_ADMIN_ROLES), deleteAdminCalendarEvent);
router.get('/taxonomy/astrology', applyAstrologyTaxonomyScope, getAdminContentTaxonomy);
router.post('/taxonomy/astrology', applyAstrologyTaxonomyScope, validateRequest(createContentTaxonomyNodeSchema), createContentTaxonomyNode);
router.patch('/taxonomy/astrology/reorder', applyAstrologyTaxonomyScope, validateRequest(reorderContentTaxonomySchema), reorderContentTaxonomySiblings);
router.patch('/taxonomy/astrology/:id', applyAstrologyTaxonomyScope, validateRequest(updateContentTaxonomyNodeSchema), updateContentTaxonomyNode);
router.delete('/taxonomy/astrology/:id', applyAstrologyTaxonomyScope, deleteContentTaxonomyNode);
router.get('/taxonomy', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminContentTaxonomy);
router.post('/taxonomy', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(createContentTaxonomyNodeSchema), createContentTaxonomyNode);
router.patch('/taxonomy/reorder', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(reorderContentTaxonomySchema), reorderContentTaxonomySiblings);
router.patch('/taxonomy/:id', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(updateContentTaxonomyNodeSchema), updateContentTaxonomyNode);
router.delete('/taxonomy/:id', authorizeRoles(...MASTER_ADMIN_ROLES), deleteContentTaxonomyNode);
router.get('/content-entitlements', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminContentEntitlements);
router.get('/content-entitlements/users', authorizeRoles(...MASTER_ADMIN_ROLES), searchContentEntitlementUsers);
router.get('/content-entitlements/items', authorizeRoles(...MASTER_ADMIN_ROLES), getGrantableContentItems);
router.post('/content-entitlements', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(createContentEntitlementSchema), createManualContentEntitlement);
router.patch('/content-entitlements/:id/revoke', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(revokeContentEntitlementSchema), revokeManualContentEntitlement);
  router.get('/articles', getAdminArticles);
  router.get('/articles/:id/revisions', getAdminArticleRevisionHistory);
  router.get('/homepage/module-order', authorizeRoles(...MASTER_ADMIN_ROLES), getMasterAdminHomepageModuleOrder);
router.patch('/homepage/module-order', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(updateHomepageModuleOrderSchema), patchMasterAdminHomepageModuleOrder);
router.get('/navigation/config', authorizeRoles(...MASTER_ADMIN_ROLES), getMasterAdminNavigationConfig);
router.patch('/navigation/config', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(updateNavigationConfigSchema), patchMasterAdminNavigationConfig);
router.post('/articles', validateRequest(createArticleSchema), createArticle);
router.patch('/articles/:id', validateRequest(updateArticleSchema), updateAdminArticle);
router.delete('/articles/:id', deleteAdminArticle);
router.patch('/articles/:id/approve', approveArticle);
router.patch('/articles/:id/publish', publishArticle);
router.patch('/articles/:id/schedule', validateRequest(scheduleArticleSchema), scheduleArticle);
router.patch('/articles/:id/unschedule', unscheduleArticle);
router.patch('/articles/:id/unpublish', unpublishArticle);
router.patch('/articles/:id/review', reviewArticle);
router.get('/memberships', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminMembershipData);
router.patch('/membership-plans/:slug', authorizeRoles(...MASTER_ADMIN_ROLES), updateMembershipPlan);
router.patch('/memberships/:id', authorizeRoles(...MASTER_ADMIN_ROLES), updateMembershipStatus);
router.get('/numerology-settings', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminNumerologySettings);
router.patch('/numerology-settings', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(numerologyConfigUpdateSchema), patchAdminNumerologySettings);
router.get('/jyotisha-settings', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminJyotishaSettings);
router.patch('/jyotisha-settings', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(jyotishaConfigUpdateSchema), patchAdminJyotishaSettings);
router.get('/jyotisha-report-downloads', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminJyotishaReportDownloads);
router.get('/jyotisha-templates', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminJyotishaTemplateVersions);
router.post('/jyotisha-templates', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(jyotishaTemplateCreateSchema), createAdminJyotishaTemplate);
router.post('/jyotisha-templates/:templateId/versions', authorizeRoles(...MASTER_ADMIN_ROLES), createAdminJyotishaTemplateVersion);
router.patch('/jyotisha-templates/:templateId/versions/:version', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(jyotishaTemplateUpdateSchema), updateAdminJyotishaTemplateDraft);
router.get('/jyotisha-templates/:templateId/versions/:version/preview', authorizeRoles(...MASTER_ADMIN_ROLES), previewAdminJyotishaTemplateVersion);
router.post('/jyotisha-templates/:templateId/versions/:version/publish', authorizeRoles(...MASTER_ADMIN_ROLES), publishAdminJyotishaTemplateVersion);
router.get('/jyotisha-report-assignments', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminJyotishaReportAssignments);
router.post('/jyotisha-report-assignments', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(jyotishaReportAssignmentSchema), createAdminJyotishaReportAssignment);
router.delete('/jyotisha-report-assignments/:assignmentId', authorizeRoles(...MASTER_ADMIN_ROLES), revokeAdminJyotishaReportAssignment);
router.get('/guest-sessions/:guestId/pdf-access', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminGuestPdfAccess);
router.patch('/guest-sessions/:guestId/pdf-access', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(guestPdfAccessUpdateSchema), updateAdminGuestPdfAccess);
router.get('/consultation-settings', authorizeRoles(...MASTER_ADMIN_ROLES), getConsultationSettings);
router.patch('/consultation-settings', authorizeRoles(...MASTER_ADMIN_ROLES), updateConsultationSettings);
router.get('/analytics', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminAnalytics);
router.get('/analytics.csv', authorizeRoles(...MASTER_ADMIN_ROLES), downloadAdminAnalyticsCsv);
router.get('/activity', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminActivityHistory);
router.post('/scripture-imports/bhagavad-gita-sanskrit', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(scriptureImportConfirmationSchema), importBhagavadGitaSanskrit);
router.use('/sacred', sacredContentAdminRoutes);

export default router;
