import { Router } from 'express';
import {
  getArticles,
  getArticleBySlug,
} from '../controllers/knowledge.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';

const router = Router();
router.use(optionalAuthenticate);

router.get('/articles', getArticles);
router.get('/articles/:slug', getArticleBySlug);

export default router;
