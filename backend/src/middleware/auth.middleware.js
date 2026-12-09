import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { authVersionMatches, getTokenAuthVersion } from '../utils/auth-version.js';
import { isMongoConnected } from '../config/db.js';
import { User } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';

const accountForToken = async (id) => {
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(id))) return null;
    return User.findById(id).select('email role fullName isActive authVersion adminAccess').lean();
  }
  return memoryStore.users.find((user) => String(user._id) === String(id)) || null;
};

const applyTokenUser = (payload, account = null) => ({
  id: payload.sub,
  email: account?.email || payload.email,
  role: account?.role || payload.role,
  fullName: account?.fullName || payload.fullName,
  adminAccess: account?.adminAccess ? {
    permissions: Array.isArray(account.adminAccess.permissions) ? [...account.adminAccess.permissions] : [],
    workspaces: Array.isArray(account.adminAccess.workspaces) ? [...account.adminAccess.workspaces] : [],
    assignmentTitle: String(account.adminAccess.assignmentTitle || ''),
    templateId: String(account.adminAccess.templateId || ''),
  } : undefined,
});

export const authenticate = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required. Please sign in.', [], 'UNAUTHORIZED'));
  }

  let payload;
  try {
    payload = verifyAccessToken(authHeader.split(' ')[1]);
  } catch {
    return next(new ApiError(401, 'Invalid or expired authentication token.', [], 'INVALID_TOKEN'));
  }

  try {
    const account = await accountForToken(payload.sub);
    if (!account) {
      return next(new ApiError(401, 'The account for this authentication token no longer exists.', [], 'INVALID_ACCOUNT'));
    }
    if (account?.isActive === false) {
      return next(new ApiError(403, 'This account is suspended. Contact an administrator.', [], 'ACCOUNT_SUSPENDED'));
    }
    if (!authVersionMatches(payload, account)) {
      return next(new ApiError(401, 'This session is no longer valid. Please sign in again.', [], 'SESSION_REVOKED'));
    }
    req.user = applyTokenUser(payload, account);
    req.authVersion = getTokenAuthVersion(payload);
    return next();
  } catch (error) {
    return next(error);
  }
};

export const optionalAuthenticate = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    let payload;
    try {
      payload = verifyAccessToken(authHeader.split(' ')[1]);
    } catch {
      // Ignore invalid optional token
    }
    if (payload) {
      try {
        const account = await accountForToken(payload.sub);
        if (account && account.isActive !== false && authVersionMatches(payload, account)) {
          req.user = applyTokenUser(payload, account);
        }
      } catch {
        // A public endpoint remains public if optional account lookup is unavailable.
      }
    }
  }
  return next();
};

export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.', [], 'UNAUTHORIZED'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(
        403,
        `Access denied. Role '${req.user.role}' is not authorized for this resource.`,
        [],
        'FORBIDDEN'
      )
    );
  }
  return next();
};
