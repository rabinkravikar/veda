import { env } from '../config/env.js';
import { isMongoConnected } from '../config/db.js';
import { ALL_ROLES } from '../config/roles.js';
import { isLocalStoreEnabled, persistLocalStore } from '../utils/localStore.js';
import { recordLocalMutationActivity, recordMongoMutationActivity } from '../services/activity-log.service.js';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const AUDITABLE_ROLES = new Set([...ALL_ROLES, 'scholar']);
const SAFE_ACTOR_ID = /^[A-Za-z0-9_-]{1,128}$/;

const getApiSegments = (pathname) => {
  const segments = String(pathname || '').split('/').filter(Boolean);
  return segments[0] === 'api' && segments[1] === 'v1' ? segments.slice(2) : [];
};

const isExcludedMutation = (segments) => {
  const [routeGroup, resource, action] = segments;
  if (routeGroup === 'auth' && !['login', 'logout'].includes(resource)) return true;
  if (routeGroup === 'contact' && segments.length === 1) return true;
  if (routeGroup === 'jyotisha' && resource === 'calculate') return true;
  if (routeGroup === 'admin' && resource === 'ai-interpretation' && action === 'generate') return true;
  return false;
};

const report = (logger, message) => {
  if (typeof logger?.error === 'function') logger.error(message);
};

const SAFE_RESOURCE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SAFE_ASSET_ID = /^[a-f0-9-]{36}$/i;
const SAFE_ASSET_FIELD = /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/;
const getResponseResourceId = (body) => {
  const candidates = [body, body?.data, body?.data?.data, body?.data?.article, body?.data?.item, body?.data?.record, body?.data?.user, body?.article, body?.item, body?.record, body?.user];
  for (const candidate of candidates) {
    const value = candidate?._id ?? candidate?.id;
    if (value === undefined || value === null) continue;
    const id = String(value);
    if (SAFE_RESOURCE_ID.test(id)) return id;
  }
  return '';
};

const getJyotishaMutationResourceId = (path, body) => {
  const pathname = String(path || '').split('?')[0];
  const responseItems = [body, body?.data, body?.data?.data, body?.data?.item, body?.item].filter(Boolean);
  const templateRoute = pathname.match(/\/jyotisha-templates(?:\/([^/]+))?(?:\/versions(?:\/([^/]+))?)?/i);
  if (templateRoute) {
    const templateId = templateRoute[1] || responseItems.find((item) => item?.templateId)?.templateId;
    if (templateId) {
      const version = templateRoute[2] || responseItems.find((item) => item?.templateId === templateId && item?.version)?.version;
      return SAFE_RESOURCE_ID.test(String(templateId))
        ? `${String(templateId)}${version ? `-v${String(version)}` : ''}`.slice(0, 128)
        : '';
    }
  }
  const assignmentRoute = pathname.match(/\/jyotisha-report-assignments(?:\/([^/]+))?/i);
  if (assignmentRoute) return assignmentRoute[1] || getResponseResourceId(body);
  return '';
};

const getMutationAction = ({ routeGroup, segments, method, path, body, statusCode }) => {
  if (routeGroup === 'auth') return segments[1] === 'login' ? 'login' : 'logout';
  const route = String(path || '').toLowerCase();
  const status = String(body?.status || '').toLowerCase();
  if (route.includes('/jyotisha-templates')) {
    if (route.endsWith('/publish')) return 'jyotisha_template_version_published';
    if (method === 'POST' && route.includes('/versions')) return 'jyotisha_template_version_created';
    if (method === 'PATCH') return 'jyotisha_template_draft_updated';
    if (method === 'POST') return 'jyotisha_template_created';
  }
  if (route.includes('/jyotisha-report-assignments')) {
    if (method === 'DELETE') return 'jyotisha_report_assignment_revoked';
    if (method === 'POST') return 'jyotisha_report_assignment_created';
  }
  if (route.includes('/rights-review')) return 'rights_reviewed';
  if (route.includes('/calendar-events/') && route.endsWith('/approve')) return statusCode >= 400 ? 'approval_rejected' : 'approved';
  if (route.endsWith('/approve')) return 'approved';
  if (route.endsWith('/unpublish')) return 'unpublished';
  if (route.endsWith('/publish')) return 'published';
  if (route.endsWith('/archive')) return 'archived';
  if (route.includes('/review')) {
    if (status === 'published') return statusCode >= 400 ? 'publication_rejected' : 'published';
    if (status === 'approved') return 'approved';
    if (status === 'rejected') return 'rejected';
    if (status === 'archived') return 'archived';
    if (status === 'draft') return 'returned_to_draft';
    return 'reviewed';
  }
  if (route.includes('/access-control/templates')) {
    if (method === 'DELETE') return 'role_template_deleted';
    if (method === 'POST') return 'role_template_created';
    if (method === 'PUT' || method === 'PATCH') return 'role_template_updated';
  }
  if (route.includes('/access-control/accounts') && (method === 'PUT' || method === 'PATCH')) {
    return Array.isArray(body?.permissionIds) && body.permissionIds.length === 0
      && Array.isArray(body?.workspaceIds) && body.workspaceIds.length === 0
      ? 'permissions_revoked'
      : 'permissions_assigned';
  }
  if (method === 'POST') return 'created';
  if (method === 'DELETE') return 'deleted';
  if (method === 'PATCH' || method === 'PUT') return 'updated';
  return 'changed';
};

const getTransitionChangedFields = (path) => {
  const route = String(path || '').toLowerCase();
  if (route.includes('/calendar-events/') && route.endsWith('/approve')) return ['status', 'sourceVerified', 'approvedBy', 'approvedAt'];
  if (route.endsWith('/approve')) return ['status', 'reviewedBy', 'approvedBy', 'approvedAt', 'publishedBy', 'publishedAt', 'isScholarVerified', 'verifiedBy'];
  if (route.endsWith('/archive')) return ['status', 'archivedBy', 'archivedAt'];
  if (route.endsWith('/publish')) return ['status', 'publishedBy', 'publishedAt'];
  if (route.endsWith('/unpublish')) return ['status', 'publishedBy', 'publishedAt'];
  return [];
};

const getAssetUploadAuditReference = (req, res) => {
  const pathname = String(req.originalUrl || req.path || '').split('?')[0];
  if (req.method !== 'POST' || !/^\/api\/v1\/admin\/assets\/[^/]+\/[^/]+$/.test(pathname)) return null;
  const reference = res.locals?.auditAsset;
  if (!reference || !SAFE_ASSET_ID.test(String(reference.assetId || ''))) return null;
  const recordType = String(reference.targetRecordType || '');
  const recordId = String(reference.targetRecordId || '');
  const field = String(reference.targetField || '');
  if (!SAFE_RESOURCE_ID.test(recordType) || !SAFE_RESOURCE_ID.test(recordId) || !SAFE_ASSET_FIELD.test(field)) return null;
  return { assetId: String(reference.assetId), targetRecordType: recordType, targetRecordId: recordId, targetField: field };
};

export const createActivityAuditMiddleware = ({
  nodeEnv = env.nodeEnv,
  isMongoConnected: mongoConnected = isMongoConnected,
  isLocalStoreEnabled: localStoreEnabled = isLocalStoreEnabled,
  persistLocalStore: persistLocal = persistLocalStore,
  recordLocalMutationActivity: recordLocal = recordLocalMutationActivity,
  recordMongoMutationActivity: recordMongo = recordMongoMutationActivity,
  logger = console,
} = {}) => (req, res, next) => {
  let localAuditWriteAttempted = false;
  const originalJson = res.json;
  res.json = function captureAuditResourceId(body) {
    const responseId = getResponseResourceId(body);
    if (responseId) res.locals.auditResourceId = responseId;
    const jyotishaResourceId = getJyotishaMutationResourceId(String(req.originalUrl || req.path || '').split('?')[0], body);
    if (jyotishaResourceId) res.locals.auditJyotishaResourceId = jyotishaResourceId;
    return originalJson.call(this, body);
  };
  res.once('finish', () => {
    void (async () => {
      const method = String(req.method || '').toUpperCase();
      const auditPath = String(req.originalUrl || req.path || '').split('?')[0];
      const segments = getApiSegments(auditPath);
      const routeGroup = segments[0];
      const actor = req.auditActor || req.user || {};
      const actorRole = actor.role;
      const actorId = String(actor.id || actor._id || '').trim();
      const authenticatedActor = AUDITABLE_ROLES.has(actorRole) && SAFE_ACTOR_ID.test(actorId);

      if (nodeEnv !== 'test'
        && MUTATION_METHODS.has(method)
        && segments.length > 0
        && !isExcludedMutation(segments)
        && authenticatedActor) {
        const action = getMutationAction({ routeGroup, segments, method, path: auditPath, body: req.body, statusCode: res.statusCode });
        const permissionMutation = String(auditPath || '').includes('/access-control/accounts');
        const roleTemplateMutation = String(auditPath || '').includes('/access-control/templates');
        const jyotishaTemplateMutation = String(auditPath || '').includes('/jyotisha-templates');
        const jyotishaAssignmentMutation = String(auditPath || '').includes('/jyotisha-report-assignments');
        const resourceType = jyotishaTemplateMutation ? 'jyotisha_templates' : jyotishaAssignmentMutation ? 'jyotisha_report_assignments'
          : roleTemplateMutation ? 'role_templates' : permissionMutation ? 'permissions'
          : routeGroup === 'admin' && segments[1] === 'sacred' ? segments[2] : (segments[1] || routeGroup);
        const parameterId = typeof req.params?.id === 'string' && SAFE_RESOURCE_ID.test(req.params.id) ? req.params.id : '';
        const taxonomyReorderIds = auditPath.endsWith('/taxonomy/reorder')
          ? [req.body?.parentId, ...(Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [])]
          : [];
        const requestResourceId = taxonomyReorderIds.find((value) => typeof value === 'string' && SAFE_RESOURCE_ID.test(value)) || '';
        const jyotishaResourceId = (jyotishaTemplateMutation || jyotishaAssignmentMutation)
          ? (res.locals?.auditJyotishaResourceId || getJyotishaMutationResourceId(auditPath, req.body))
          : '';
        const resourceId = jyotishaResourceId || parameterId || res.locals?.auditResourceId || requestResourceId;
        const changedFields = res.statusCode >= 400 ? [] : [...new Set([...Object.keys(req.body || {}), ...getTransitionChangedFields(auditPath), ...(res.locals?.auditChangedFields || [])])]
          .filter((key) => !/(password|secret|token|authorization|card|cvv|otp)/i.test(key));
        const numerologyCalculation = routeGroup === 'calendar' && segments[1] === 'numerology'
          && ['calculate', 'advanced'].includes(segments[2]);
        const activity = numerologyCalculation
          ? {
            method,
            routeGroup,
            actorRole,
            actorId,
            action: segments[2] === 'advanced' ? 'numerology_advanced_calculated' : 'numerology_basic_calculated',
            statusCode: res.statusCode,
          }
          : { method, routeGroup, actorRole, actorId, actorName: actor.fullName || actor.name, action, resourceType, resourceId, changedFields, statusCode: res.statusCode };
        const assetReference = res.statusCode >= 400 ? null : getAssetUploadAuditReference(req, res);
        if (assetReference) Object.assign(activity, assetReference);
        if (mongoConnected()) {
          try {
            await recordMongo(activity);
          } catch {
            report(logger, '[Audit] Mongo activity write failed after three attempts; this event may be missing.');
          }
        } else if (localStoreEnabled()) {
          try {
            localAuditWriteAttempted = true;
            recordLocal(activity);
          } catch {
            report(logger, '[Audit] Local activity write failed; this event may be missing.');
          }
        }
      }

      const writeMethod = MUTATION_METHODS.has(method);
      const successfulWrite = writeMethod && res.statusCode < 400;
      const possiblyPartialWrite = writeMethod && res.statusCode >= 500;
      if ((successfulWrite || possiblyPartialWrite || localAuditWriteAttempted) && localStoreEnabled()) {
        try {
          persistLocal();
        } catch {
          report(logger, '[DB] Local state persistence failed.');
        }
      }
    })().catch(() => report(logger, '[Audit] Activity capture failed unexpectedly.'));
  });
  next();
};

export const activityAuditMiddleware = createActivityAuditMiddleware();
