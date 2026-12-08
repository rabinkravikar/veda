import { Router } from 'express';
import { getPublicHomepageModuleOrder } from '../controllers/homepage-module-order.controller.js';

const router = Router();
router.get('/module-order', getPublicHomepageModuleOrder);

export default router;
