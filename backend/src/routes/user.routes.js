import { Router } from 'express';
import {
  updateProfile,
  toggleBookmark,
  getMyNotifications,
} from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { updateProfileSchema } from '../validators/auth.validator.js';

const router = Router();

router.use(authenticate);
router.patch('/profile', validateRequest(updateProfileSchema), updateProfile);
router.post('/bookmarks/toggle', toggleBookmark);
router.get('/notifications', getMyNotifications);

export default router;
