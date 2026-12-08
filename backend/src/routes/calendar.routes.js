import { Router } from 'express';
import {
  getTodayPanchanga,
  getCalendarEvents,
  postCalculateNumerology,
} from '../controllers/calendar.controller.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { numerologyCalcSchema } from '../validators/booking.validator.js';

const router = Router();

router.get('/today', getTodayPanchanga);
router.get('/events', getCalendarEvents);
router.post(
  '/numerology/calculate',
  validateRequest(numerologyCalcSchema),
  postCalculateNumerology
);

export default router;
