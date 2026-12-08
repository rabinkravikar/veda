import { Router } from 'express';
import {
  getAdminOverview,
  verifyPractitioner,
} from '../controllers/admin.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { ADMIN_ROLES } from '../config/roles.js';

const router = Router();

router.use(authenticate, authorizeRoles(...ADMIN_ROLES));
router.get('/overview', getAdminOverview);
router.patch('/pandits/:id/verify', verifyPractitioner);

export default router;
