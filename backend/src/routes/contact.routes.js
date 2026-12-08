import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { listContactInquiries, submitContactInquiry, updateContactInquiryStatus } from '../controllers/contact.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { contactStatusSchema, contactSubmissionSchema } from '../validators/contact.validator.js';
import { ROLES } from '../config/roles.js';

const router = Router();
const submissionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many inquiries. Please try again later.' },
});

router.post('/', submissionLimit, validateRequest(contactSubmissionSchema), submitContactInquiry);
router.get('/admin', authenticate, authorizeRoles(ROLES.SUPER_ADMIN), listContactInquiries);
router.patch('/admin/:id/status', authenticate, authorizeRoles(ROLES.SUPER_ADMIN), validateRequest(contactStatusSchema), updateContactInquiryStatus);

export default router;
