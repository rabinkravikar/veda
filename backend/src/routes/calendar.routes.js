import { Router } from 'express';
import {
  getTodayPanchanga,
  getPanchangaRange,
  getCalendarEvents,
  getNumerologyAccess,
  postCalculateNumerology,
  postAdvancedNumerology,
} from '../controllers/calendar.controller.js';
import { getNumerologySettings } from '../controllers/numerology.controller.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware.js';
import privateNoStore from '../middleware/private-no-store.middleware.js';
import { numerologyCalcSchema } from '../validators/booking.validator.js';
import {
  calendarEventsQuerySchema,
  panchangaQuerySchema,
  panchangaRangeQuerySchema,
} from '../validators/panchanga-jyotisha.validator.js';

const router = Router();

router.get('/today', validateRequest(panchangaQuerySchema, 'query'), getTodayPanchanga);
router.get('/range', validateRequest(panchangaRangeQuerySchema, 'query'), getPanchangaRange);
router.get('/events', validateRequest(calendarEventsQuerySchema, 'query'), getCalendarEvents);
router.get('/numerology/access', privateNoStore, optionalAuthenticate, getNumerologyAccess);
router.get('/numerology/settings', getNumerologySettings);
router.post(
  '/numerology/calculate',
  privateNoStore,
  optionalAuthenticate,
  validateRequest(numerologyCalcSchema),
  postCalculateNumerology
);
router.post(
  '/numerology/advanced',
  privateNoStore,
  authenticate,
  validateRequest(numerologyCalcSchema),
  postAdvancedNumerology
);

export default router;
