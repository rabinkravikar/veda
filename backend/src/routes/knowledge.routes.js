import { Router } from 'express';
import {
  getArticles,
  getArticleBySlug,
  createArticle,
} from '../controllers/knowledge.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createArticleSchema } from '../validators/content.validator.js';
import { EDITORIAL_ROLES } from '../config/roles.js';

const router = Router();

router.get('/articles', getArticles);
router.get('/articles/:slug', getArticleBySlug);
router.post(
  '/articles',
  authenticate,
  authorizeRoles(...EDITORIAL_ROLES),
  validateRequest(createArticleSchema),
  createArticle
);

export default router;
