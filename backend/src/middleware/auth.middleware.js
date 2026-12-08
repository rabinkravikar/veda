import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { isMongoConnected } from '../config/db.js';
import { User } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';

const accountForToken = async (id) => {
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(id))) return null;
    return User.findById(id).select('email role fullName isActive').lean();
  }
  return memoryStore.users.find((user) => String(user._id) === String(id)) || null;
};

const applyTokenUser = (payload, account = null) => ({
  id: payload.sub,
  email: account?.email || payload.email,
  role: account?.role || payload.role,
  fullName: account?.fullName || payload.fullName,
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
    if (isMongoConnected() && !account) {
      return next(new ApiError(401, 'The account for this authentication token no longer exists.', [], 'INVALID_ACCOUNT'));
    }
    if (account?.isActive === false) {
      return next(new ApiError(403, 'This account is suspended. Contact an administrator.', [], 'ACCOUNT_SUSPENDED'));
    }
    req.user = applyTokenUser(payload, account);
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
        if (account?.isActive !== false && (!isMongoConnected() || account)) {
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
