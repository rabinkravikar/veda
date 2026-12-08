import { Router } from 'express';
import { getPandits, getPanditById } from '../controllers/pandit.controller.js';

const router = Router();

router.get('/', getPandits);
router.get('/:id', getPanditById);

export default router;
