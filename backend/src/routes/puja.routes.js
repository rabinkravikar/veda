import { Router } from 'express';
import { getPujas, getPujaBySlug } from '../controllers/puja.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';

const router = Router();
router.use(optionalAuthenticate);

router.get('/', getPujas);
router.get('/:slug', getPujaBySlug);

export default router;
