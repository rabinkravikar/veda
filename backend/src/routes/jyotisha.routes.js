import { Router } from 'express';
import {
  getJyotishaAccess,
  getJyotishaSettings,
  postCalculateJyotisha,
} from '../controllers/jyotisha.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { jyotishaCalculateSchema } from '../validators/panchanga-jyotisha.validator.js';

const router = Router();
router.get('/settings', getJyotishaSettings);
router.get('/access', optionalAuthenticate, getJyotishaAccess);
router.post('/calculate', optionalAuthenticate, validateRequest(jyotishaCalculateSchema), postCalculateJyotisha);
export default router;
