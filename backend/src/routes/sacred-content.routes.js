import { Router } from 'express';
import {
  createAdminBhajan,
  createAdminMantra,
  createAdminPujaProcedure,
  createAdminShloka,
  createAdminScripture,
  deleteAdminBhajan,
  deleteAdminMantra,
  deleteAdminPujaProcedure,
  deleteAdminShloka,
  deleteAdminScripture,
  getAdminBhajans,
  getAdminBhajanCategories,
  getAdminMantras,
  getAdminPujaProcedures,
  getAdminShlokas,
  getAdminScriptures,
  getAdminSacredTaxonomyTopics,
  getAdminSacredCategoryOptions,
  reviewAdminBhajan,
  reviewAdminBhajanRights,
  reviewAdminMantra,
  reviewAdminMantraRights,
  reviewAdminPujaProcedure,
  reviewAdminPujaProcedureRights,
  reviewAdminShloka,
  reviewAdminShlokaRights,
  reviewAdminScripture,
  reviewAdminScriptureRights,
  updateAdminBhajan,
  updateAdminMantra,
  updateAdminPujaProcedure,
  updateAdminShloka,
  updateAdminScripture,
} from '../controllers/sacred-content.controller.js';
import { getAdminContentRevisionHistory } from '../controllers/content-revision.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { ADMIN_ACCESS_ROLES } from '../config/admin-access.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createBhajanSchema,
  createMantraSchema,
  createPujaProcedureSchema,
  createShlokaSchema,
  createScriptureSchema,
  rightsReviewDecisionSchema,
  sacredReviewSchema,
  updateBhajanSchema,
  updateMantraSchema,
  updatePujaProcedureSchema,
  updateShlokaSchema,
  updateScriptureSchema,
} from '../validators/sacred-content.validator.js';

const router = Router();
router.use(authenticate, authorizeRoles(...ADMIN_ACCESS_ROLES));
router.get('/bhajan-categories', getAdminBhajanCategories);
router.get('/taxonomy-topics/:workspaceId', getAdminSacredTaxonomyTopics);
router.get('/category-options/:workspaceId', getAdminSacredCategoryOptions);
router.get('/:collection/:id/revisions', getAdminContentRevisionHistory);
router.get('/scriptures', getAdminScriptures);
router.post('/scriptures', validateRequest(createScriptureSchema), createAdminScripture);
router.patch('/scriptures/:id', validateRequest(updateScriptureSchema), updateAdminScripture);
router.patch('/scriptures/:id/review', validateRequest(sacredReviewSchema), reviewAdminScripture);
router.patch('/scriptures/:id/rights-review', validateRequest(rightsReviewDecisionSchema), reviewAdminScriptureRights);
router.delete('/scriptures/:id', deleteAdminScripture);
router.get('/mantras', getAdminMantras);
router.post('/mantras', validateRequest(createMantraSchema), createAdminMantra);
router.patch('/mantras/:id', validateRequest(updateMantraSchema), updateAdminMantra);
router.patch('/mantras/:id/review', validateRequest(sacredReviewSchema), reviewAdminMantra);
router.patch('/mantras/:id/rights-review', validateRequest(rightsReviewDecisionSchema), reviewAdminMantraRights);
router.delete('/mantras/:id', deleteAdminMantra);
router.get('/bhajans', getAdminBhajans);
router.post('/bhajans', validateRequest(createBhajanSchema), createAdminBhajan);
router.patch('/bhajans/:id', validateRequest(updateBhajanSchema), updateAdminBhajan);
router.patch('/bhajans/:id/review', validateRequest(sacredReviewSchema), reviewAdminBhajan);
router.patch('/bhajans/:id/rights-review', validateRequest(rightsReviewDecisionSchema), reviewAdminBhajanRights);
router.delete('/bhajans/:id', deleteAdminBhajan);
router.get('/shlokas', getAdminShlokas);
router.post('/shlokas', validateRequest(createShlokaSchema), createAdminShloka);
router.patch('/shlokas/:id', validateRequest(updateShlokaSchema), updateAdminShloka);
router.patch('/shlokas/:id/review', validateRequest(sacredReviewSchema), reviewAdminShloka);
router.patch('/shlokas/:id/rights-review', validateRequest(rightsReviewDecisionSchema), reviewAdminShlokaRights);
router.delete('/shlokas/:id', deleteAdminShloka);
router.get('/puja-procedures', getAdminPujaProcedures);
router.post('/puja-procedures', validateRequest(createPujaProcedureSchema), createAdminPujaProcedure);
router.patch('/puja-procedures/:id', validateRequest(updatePujaProcedureSchema), updateAdminPujaProcedure);
router.patch('/puja-procedures/:id/review', validateRequest(sacredReviewSchema), reviewAdminPujaProcedure);
router.patch('/puja-procedures/:id/rights-review', validateRequest(rightsReviewDecisionSchema), reviewAdminPujaProcedureRights);
router.delete('/puja-procedures/:id', deleteAdminPujaProcedure);

export default router;
