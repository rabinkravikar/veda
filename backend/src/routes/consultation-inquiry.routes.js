import { Router } from 'express';
import {
  addConsultationInquiryReview,
  createConsultationInquiry,
  getAdminConsultationInquiries,
  getMyConsultationInquiry,
  getMyConsultationInquiries,
} from '../controllers/consultation-inquiry.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { MASTER_ADMIN_ROLES } from '../config/roles.js';
import { createConsultationInquirySchema, reviewConsultationInquirySchema } from '../validators/consultation-inquiry.validator.js';

const router = Router();
router.use(authenticate);
router.post('/', validateRequest(createConsultationInquirySchema), createConsultationInquiry);
router.get('/mine', getMyConsultationInquiries);
router.get('/mine/:id', getMyConsultationInquiry);
router.get('/admin', authorizeRoles(...MASTER_ADMIN_ROLES), getAdminConsultationInquiries);
router.post('/admin/:id/reviews', authorizeRoles(...MASTER_ADMIN_ROLES), validateRequest(reviewConsultationInquirySchema), addConsultationInquiryReview);

export default router;
