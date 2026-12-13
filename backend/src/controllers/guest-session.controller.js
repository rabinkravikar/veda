import rateLimit from 'express-rate-limit';
import { issueGuestSession } from '../services/guest-session.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const guestSessionCreationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { statusCode: 429, message: 'Too many guest sessions were requested. Try again later.' },
});

export const createGuestSession = asyncHandler(async (_req, res) => {
  const session = await issueGuestSession();
  return res.status(201).json(new ApiResponse(201, session, 'Guest session created. Save this credential securely in this browser; it is shown only once.'));
});
