import { Router } from 'express';
import { getPujas, getPujaBySlug } from '../controllers/puja.controller.js';

const router = Router();

router.get('/', getPujas);
router.get('/:slug', getPujaBySlug);

export default router;
