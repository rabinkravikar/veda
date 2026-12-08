import { Router } from 'express';
import { searchAllContent } from '../controllers/search.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';

const router = Router();
router.use(optionalAuthenticate);
router.get('/', searchAllContent);
export default router;
