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
  if (routeGroup === 'auth') return true;
  if (routeGroup === 'contact' && segments.length === 1) return true;
  if (routeGroup === 'jyotisha' && resource === 'calculate') return true;
  if (routeGroup === 'calendar' && resource === 'numerology' && ['calculate', 'advanced'].includes(action)) return true;
  if (routeGroup === 'admin' && resource === 'ai-interpretation' && action === 'generate') return true;
  return false;
};

const report = (logger, message) => {
  if (typeof logger?.error === 'function') logger.error(message);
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
  res.once('finish', () => {
    void (async () => {
      const method = String(req.method || '').toUpperCase();
      const segments = getApiSegments(req.path);
      const routeGroup = segments[0];
      const actorRole = req.user?.role;
      const actorId = typeof req.user?.id === 'string' ? req.user.id.trim() : '';
      const authenticatedActor = AUDITABLE_ROLES.has(actorRole) && SAFE_ACTOR_ID.test(actorId);

      if (nodeEnv !== 'test'
        && MUTATION_METHODS.has(method)
        && segments.length > 0
        && !isExcludedMutation(segments)
        && authenticatedActor) {
        const activity = { method, routeGroup, actorRole, actorId, statusCode: res.statusCode };
        if (mongoConnected()) {
          try {
            await recordMongo(activity);
          } catch {
            report(logger, '[Audit] Mongo activity write failed after three attempts; this event may be missing.');
          }
        } else if (localStoreEnabled()) {
          try {
            recordLocal(activity);
          } catch {
            report(logger, '[Audit] Local activity write failed; this event may be missing.');
          }
        }
      }

      try {
        persistLocal();
      } catch {
        report(logger, '[DB] Local state persistence failed.');
      }
    })().catch(() => report(logger, '[Audit] Activity capture failed unexpectedly.'));
  });
  next();
};

export const activityAuditMiddleware = createActivityAuditMiddleware();
