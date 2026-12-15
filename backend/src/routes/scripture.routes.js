import { Router } from 'express';
import {
  getScriptures,
  getScriptureBySlug,
  getDailyShloka,
  getAllShlokas,
  getRelatedShlokas,
  getMantras,
  getBhajans,
  getPublicBhajanCategories,
} from '../controllers/scripture.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';

const router = Router();
router.use(optionalAuthenticate);

router.get('/daily-shloka', getDailyShloka);
router.get('/shlokas', getAllShlokas);
router.get('/related-verses', getRelatedShlokas);
router.get('/mantras', getMantras);
router.get('/bhajan-categories', getPublicBhajanCategories);
router.get('/bhajans', getBhajans);
router.get('/', getScriptures);
router.get('/:slug', getScriptureBySlug);

export default router;
