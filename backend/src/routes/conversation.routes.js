import { Router } from 'express';
import {
  createConversationMessage,
  getConversationMessages,
  listMyConversations,
  openBookingConversation,
  openConsultationConversation,
} from '../controllers/conversation.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();
router.use(authenticate);
router.get('/', listMyConversations);
router.post('/bookings/:id', openBookingConversation);
router.post('/consultations/:id', openConsultationConversation);
router.get('/:id/messages', getConversationMessages);
router.post('/:id/messages', createConversationMessage);

export default router;
