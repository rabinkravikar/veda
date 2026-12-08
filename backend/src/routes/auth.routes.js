import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login, getMe } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { registerSchema, loginSchema } from '../validators/auth.validator.js';

const router = Router();
const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { statusCode: 429, message: 'Too many unsuccessful sign-in or registration attempts. Try again later.' },
});

router.post('/register', authAttemptLimiter, validateRequest(registerSchema), register);
router.post('/login', authAttemptLimiter, validateRequest(loginSchema), login);
router.get('/me', authenticate, getMe);

export default router;
