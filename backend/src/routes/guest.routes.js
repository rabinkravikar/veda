import { Router } from 'express';
import {
  createGuestJyotishaReport,
  deleteGuestJyotishaReport,
  downloadGuestJyotishaReportPdf,
  getGuestJyotishaReport,
  getGuestJyotishaReports,
  printGuestJyotishaReportPdf,
  updateGuestJyotishaReportLayout,
} from '../controllers/jyotisha-report.controller.js';
import { createGuestSession, getGuestSessionActivity, guestSessionCreationLimiter } from '../controllers/guest-session.controller.js';
import { authenticateGuestSession } from '../middleware/guest-session.middleware.js';
import privateNoStore from '../middleware/private-no-store.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { jyotishaCalculateSchema } from '../validators/panchanga-jyotisha.validator.js';
import { jyotishaReportLayoutUpdateSchema } from '../validators/jyotisha-report-layout.validator.js';

const router = Router();

router.use('/sessions', privateNoStore);
router.post('/sessions', guestSessionCreationLimiter, createGuestSession);
router.use('/sessions', authenticateGuestSession);
router.get('/sessions/activity', getGuestSessionActivity);
router.post('/sessions/reports', validateRequest(jyotishaCalculateSchema), createGuestJyotishaReport);
router.get('/sessions/reports', getGuestJyotishaReports);
router.get('/sessions/reports/:id/pdf', downloadGuestJyotishaReportPdf);
router.get('/sessions/reports/:id/print', printGuestJyotishaReportPdf);
router.patch('/sessions/reports/:id/layout', validateRequest(jyotishaReportLayoutUpdateSchema), updateGuestJyotishaReportLayout);
router.get('/sessions/reports/:id', getGuestJyotishaReport);
router.delete('/sessions/reports/:id', deleteGuestJyotishaReport);

export default router;
