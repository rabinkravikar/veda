import { Router } from 'express';
import {
  getScriptures,
  getScriptureBySlug,
  getDailyShloka,
  getAllShlokas,
  getMantras,
} from '../controllers/scripture.controller.js';

const router = Router();

router.get('/daily-shloka', getDailyShloka);
router.get('/shlokas', getAllShlokas);
router.get('/mantras', getMantras);
router.get('/', getScriptures);
router.get('/:slug', getScriptureBySlug);

export default router;
