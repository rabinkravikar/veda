import { Router } from 'express';
import {
  getScriptures,
  getScriptureBySlug,
  getDailyShloka,
  getAllShlokas,
  getRelatedShlokas,
  getMantras,
} from '../controllers/scripture.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';

const router = Router();
router.use(optionalAuthenticate);

router.get('/daily-shloka', getDailyShloka);
router.get('/shlokas', getAllShlokas);
router.get('/related-verses', getRelatedShlokas);
router.get('/mantras', getMantras);
router.get('/', getScriptures);
router.get('/:slug', getScriptureBySlug);

export default router;
