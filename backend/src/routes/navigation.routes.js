import { Router } from 'express';
import { getPublicNavigationConfig } from '../controllers/navigation-config.controller.js';

const router = Router();
router.get('/config', getPublicNavigationConfig);

export default router;
