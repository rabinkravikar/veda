import { Router } from 'express';
import {
  askSpiritualAssistant,
  getAIHistory,
} from '../controllers/ai.controller.js';
import {
  authenticate,
  optionalAuthenticate,
} from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { askAIAssistantSchema } from '../validators/ai.validator.js';

const router = Router();

router.post(
  '/ask',
  optionalAuthenticate,
  validateRequest(askAIAssistantSchema),
  askSpiritualAssistant
);
router.get('/history', authenticate, getAIHistory);

export default router;
