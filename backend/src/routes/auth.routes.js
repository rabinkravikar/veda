import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login, getMe, changePassword, logout } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { registerSchema, loginSchema, changePasswordSchema } from '../validators/auth.validator.js';

const router = Router();
const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { statusCode: 429, message: 'Too many unsuccessful sign-in or registration attempts. Try again later.' },
});
const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { statusCode: 429, message: 'Too many unsuccessful password-change attempts. Try again later.' },
});

router.post('/register', authAttemptLimiter, validateRequest(registerSchema), register);
router.post('/login', authAttemptLimiter, validateRequest(loginSchema), login);
router.get('/me', authenticate, getMe);
router.post('/change-password', authenticate, passwordChangeLimiter, validateRequest(changePasswordSchema), changePassword);
router.post('/logout', authenticate, logout);

export default router;
