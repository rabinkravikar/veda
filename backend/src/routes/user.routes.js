import { Router } from 'express';
import {
  updateProfile,
  toggleBookmark,
  getMyNotifications,
  getMyBookmarks,
  getMyReadingHistory,
  recordReadingHistory,
  markNotificationRead,
  getMyCourseProgress,
  updateMyCourseProgress,
} from '../controllers/user.controller.js';
import { getMyActivityHistory } from '../controllers/user-activity.controller.js';
import {
  createMyAssociatedPerson,
  deleteMyAssociatedPerson,
  getMyAssociatedPerson,
  getMyAssociatedPersonHistory,
  listMyAssociatedPersons,
  updateMyAssociatedPerson,
} from '../controllers/associated-person.controller.js';
import {
  createMyNumerologyReport,
  getMyNumerologyReports,
  getMyNumerologyReport,
  deleteMyNumerologyReport,
} from '../controllers/numerology.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import privateNoStore from '../middleware/private-no-store.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { updateProfileSchema } from '../validators/auth.validator.js';
import { numerologyReportCreateSchema } from '../validators/numerology.validator.js';
import { courseProgressUpdateSchema } from '../validators/content.validator.js';
import { jyotishaCalculateSchema } from '../validators/panchanga-jyotisha.validator.js';
import {
  createMyJyotishaReport,
  deleteMyJyotishaReport,
  downloadMyJyotishaReportPdf,
  getMyJyotishaReport,
  getMyJyotishaReports,
  printMyJyotishaReportPdf,
  updateMyJyotishaReportLayout,
} from '../controllers/jyotisha-report.controller.js';
import { associatedPersonCreateSchema, associatedPersonUpdateSchema } from '../validators/associated-person.validator.js';
import { jyotishaReportLayoutUpdateSchema } from '../validators/jyotisha-report-layout.validator.js';

const router = Router();

router.use('/jyotisha-reports', privateNoStore);
router.use('/numerology-reports', privateNoStore);
router.use(authenticate);
router.patch('/profile', validateRequest(updateProfileSchema), updateProfile);
router.get('/associated-persons', listMyAssociatedPersons);
router.post('/associated-persons', validateRequest(associatedPersonCreateSchema), createMyAssociatedPerson);
router.get('/associated-persons/:id/history', getMyAssociatedPersonHistory);
router.get('/associated-persons/:id', getMyAssociatedPerson);
router.patch('/associated-persons/:id', validateRequest(associatedPersonUpdateSchema), updateMyAssociatedPerson);
router.delete('/associated-persons/:id', deleteMyAssociatedPerson);
router.post('/bookmarks/toggle', toggleBookmark);
router.get('/bookmarks', getMyBookmarks);
router.get('/reading-history', getMyReadingHistory);
router.get('/activity-history', getMyActivityHistory);
router.post('/reading-history', recordReadingHistory);
router.get('/course-progress/:slug', getMyCourseProgress);
router.put('/course-progress/:slug', validateRequest(courseProgressUpdateSchema), updateMyCourseProgress);
router.get('/notifications', getMyNotifications);
router.patch('/notifications/:id/read', markNotificationRead);
router.post('/numerology-reports', validateRequest(numerologyReportCreateSchema), createMyNumerologyReport);
router.get('/numerology-reports', getMyNumerologyReports);
router.get('/numerology-reports/:id', getMyNumerologyReport);
router.delete('/numerology-reports/:id', deleteMyNumerologyReport);
router.post('/jyotisha-reports', validateRequest(jyotishaCalculateSchema), createMyJyotishaReport);
router.get('/jyotisha-reports', getMyJyotishaReports);
router.get('/jyotisha-reports/:id/pdf', downloadMyJyotishaReportPdf);
router.get('/jyotisha-reports/:id/print', printMyJyotishaReportPdf);
router.patch('/jyotisha-reports/:id/layout', validateRequest(jyotishaReportLayoutUpdateSchema), updateMyJyotishaReportLayout);
router.get('/jyotisha-reports/:id', getMyJyotishaReport);
router.delete('/jyotisha-reports/:id', deleteMyJyotishaReport);

export default router;
