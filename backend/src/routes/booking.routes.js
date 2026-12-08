import { Router } from 'express';
import {
  createPujaBooking,
  createAstrologyConsultation,
  getMyBookingsAndConsultations,
  updateBookingStatus,
} from '../controllers/booking.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createPujaBookingSchema,
  createConsultationSchema,
} from '../validators/booking.validator.js';
import { ADMIN_ROLES, PRACTITIONER_ROLES } from '../config/roles.js';

const router = Router();

router.use(authenticate);
router.get('/my', getMyBookingsAndConsultations);
router.post('/puja', validateRequest(createPujaBookingSchema), createPujaBooking);
router.post(
  '/consultation',
  validateRequest(createConsultationSchema),
  createAstrologyConsultation
);
router.patch(
  '/:kind/:id/status',
  authorizeRoles(...PRACTITIONER_ROLES, ...ADMIN_ROLES),
  updateBookingStatus
);

export default router;
