import { Router } from 'express';
import {
  createAdminMantra,
  createAdminPujaProcedure,
  createAdminShloka,
  createAdminScripture,
  deleteAdminMantra,
  deleteAdminPujaProcedure,
  deleteAdminShloka,
  deleteAdminScripture,
  getAdminMantras,
  getAdminPujaProcedures,
  getAdminShlokas,
  getAdminScriptures,
  reviewAdminMantra,
  reviewAdminPujaProcedure,
  reviewAdminShloka,
  reviewAdminScripture,
  updateAdminMantra,
  updateAdminPujaProcedure,
  updateAdminShloka,
  updateAdminScripture,
} from '../controllers/sacred-content.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createMantraSchema,
  createPujaProcedureSchema,
  createShlokaSchema,
  createScriptureSchema,
  sacredReviewSchema,
  updateMantraSchema,
  updatePujaProcedureSchema,
  updateShlokaSchema,
  updateScriptureSchema,
} from '../validators/sacred-content.validator.js';

const router = Router();
router.use(authenticate, authorizeRoles('super_admin'));
router.get('/scriptures', getAdminScriptures);
router.post('/scriptures', validateRequest(createScriptureSchema), createAdminScripture);
router.patch('/scriptures/:id', validateRequest(updateScriptureSchema), updateAdminScripture);
router.patch('/scriptures/:id/review', validateRequest(sacredReviewSchema), reviewAdminScripture);
router.delete('/scriptures/:id', deleteAdminScripture);
router.get('/mantras', getAdminMantras);
router.post('/mantras', validateRequest(createMantraSchema), createAdminMantra);
router.patch('/mantras/:id', validateRequest(updateMantraSchema), updateAdminMantra);
router.patch('/mantras/:id/review', validateRequest(sacredReviewSchema), reviewAdminMantra);
router.delete('/mantras/:id', deleteAdminMantra);
router.get('/shlokas', getAdminShlokas);
router.post('/shlokas', validateRequest(createShlokaSchema), createAdminShloka);
router.patch('/shlokas/:id', validateRequest(updateShlokaSchema), updateAdminShloka);
router.patch('/shlokas/:id/review', validateRequest(sacredReviewSchema), reviewAdminShloka);
router.delete('/shlokas/:id', deleteAdminShloka);
router.get('/puja-procedures', getAdminPujaProcedures);
router.post('/puja-procedures', validateRequest(createPujaProcedureSchema), createAdminPujaProcedure);
router.patch('/puja-procedures/:id', validateRequest(updatePujaProcedureSchema), updateAdminPujaProcedure);
router.patch('/puja-procedures/:id/review', validateRequest(sacredReviewSchema), reviewAdminPujaProcedure);
router.delete('/puja-procedures/:id', deleteAdminPujaProcedure);

export default router;
