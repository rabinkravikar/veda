import { Router } from 'express';
import {
  getMembershipPlans,
  getMyMembership,
  startPaidSubscription,
} from '../controllers/membership.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();
router.get('/plans', getMembershipPlans);
router.get('/me', authenticate, getMyMembership);
router.post('/subscribe', authenticate, startPaidSubscription);

export default router;
