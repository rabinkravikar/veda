import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { ALL_ROLES } from '../config/roles.js';
import { SUPPORTED_LANGUAGES } from '../models/plugins/localized.schema.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import scriptureRoutes from './scripture.routes.js';
import knowledgeRoutes from './knowledge.routes.js';
import pujaRoutes from './puja.routes.js';
import calendarRoutes from './calendar.routes.js';
import panditRoutes from './pandit.routes.js';
import bookingRoutes from './booking.routes.js';
import aiRoutes from './ai.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    platform: 'VEDA DHARMA API',
    version: '1.0.0',
    supportedLanguages: SUPPORTED_LANGUAGES,
    supportedRoles: ALL_ROLES,
    database: getDbStatus(),
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/scriptures', scriptureRoutes);
router.use('/knowledge', knowledgeRoutes);
router.use('/pujas', pujaRoutes);
router.use('/calendar', calendarRoutes);
router.use('/pandits', panditRoutes);
router.use('/bookings', bookingRoutes);
router.use('/ai', aiRoutes);
router.use('/admin', adminRoutes);

export default router;
