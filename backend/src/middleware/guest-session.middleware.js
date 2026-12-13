import { findGuestSessionByCredential, requireActiveGuestSession } from '../services/guest-session.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticateGuestSession = asyncHandler(async (req, _res, next) => {
  const credential = req.get('x-guest-session');
  if (!credential) throw new ApiError(401, 'A guest-session credential is required.', [], 'GUEST_SESSION_REQUIRED');
  const session = await findGuestSessionByCredential(credential);
  if (!session) throw new ApiError(401, 'The guest-session credential is invalid.', [], 'GUEST_SESSION_INVALID');
  req.guestSession = requireActiveGuestSession(session);
  return next();
});
