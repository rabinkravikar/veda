import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { ALL_ROLES } from '../config/roles.js';
import { SUPPORTED_LANGUAGES } from '../models/plugins/localized.schema.js';
import { getEmailAvailability } from '../services/email.service.js';
import { getPaymentAvailability } from '../services/payment.service.js';
import { readLocalMedia } from '../controllers/local-media.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';
import authRoutes from './auth.routes.js';
import guestRoutes from './guest.routes.js';
import userRoutes from './user.routes.js';
import scriptureRoutes from './scripture.routes.js';
import knowledgeRoutes from './knowledge.routes.js';
import pujaRoutes from './puja.routes.js';
import calendarRoutes from './calendar.routes.js';
import jyotishaRoutes from './jyotisha.routes.js';
import panditRoutes from './pandit.routes.js';
import bookingRoutes from './booking.routes.js';
import consultationInquiryRoutes from './consultation-inquiry.routes.js';
import adminRoutes from './admin.routes.js';
import membershipRoutes from './membership.routes.js';
import searchRoutes from './search.routes.js';
import conversationRoutes from './conversation.routes.js';
import contactRoutes from './contact.routes.js';
import homepageRoutes from './homepage.routes.js';
import navigationRoutes from './navigation.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    platform: 'VEDA DHARMA API',
    version: '1.0.0',
    supportedLanguages: SUPPORTED_LANGUAGES,
    supportedRoles: ALL_ROLES,
    database: getDbStatus(),
    integrations: {
      payments: getPaymentAvailability(),
      email: getEmailAvailability(),
      astrology: { enabled: true, status: 'local_calculator_with_documented_limits' },
      voiceVideo: { enabled: false, status: 'not_configured' },
      sms: { enabled: false, status: 'not_configured' },
    },
    timestamp: new Date().toISOString(),
  });
});

router.get('/media/:assetId', optionalAuthenticate, readLocalMedia);

router.use('/auth', authRoutes);
router.use('/guest', guestRoutes);
router.use('/users', userRoutes);
router.use('/scriptures', scriptureRoutes);
router.use('/knowledge', knowledgeRoutes);
router.use('/pujas', pujaRoutes);
router.use('/calendar', calendarRoutes);
router.use('/jyotisha', jyotishaRoutes);
router.use('/pandits', panditRoutes);
router.use('/bookings', bookingRoutes);
router.use('/consultation-inquiries', consultationInquiryRoutes);
router.use('/admin', adminRoutes);
router.use('/membership', membershipRoutes);
router.use('/search', searchRoutes);
router.use('/conversations', conversationRoutes);
router.use('/contact', contactRoutes);
router.use('/homepage', homepageRoutes);
router.use('/navigation', navigationRoutes);

export default router;
