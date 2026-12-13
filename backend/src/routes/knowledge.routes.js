import { Router } from 'express';
import {
  createArticle,
  getArticles,
  getArticleBySlug,
  getWebsitePageBySlug,
  getMyArticleDrafts,
  updateMyArticleDraft,
} from '../controllers/knowledge.controller.js';
import { authenticate, authorizeRoles, optionalAuthenticate } from '../middleware/auth.middleware.js';
import { EDITORIAL_ROLES } from '../config/roles.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createArticleSchema, updateArticleSchema } from '../validators/content.validator.js';

const router = Router();
router.use(optionalAuthenticate);

router.get('/articles', getArticles);
router.get('/articles/:slug', getArticleBySlug);
router.get('/pages/:slug', getWebsitePageBySlug);
router.get('/articles/drafts/mine', authenticate, authorizeRoles(...EDITORIAL_ROLES, 'astrologer'), getMyArticleDrafts);
router.post('/articles/drafts', authenticate, authorizeRoles(...EDITORIAL_ROLES, 'astrologer'), validateRequest(createArticleSchema), createArticle);
router.patch('/articles/drafts/:id', authenticate, authorizeRoles(...EDITORIAL_ROLES, 'astrologer'), validateRequest(updateArticleSchema), updateMyArticleDraft);

export default router;
