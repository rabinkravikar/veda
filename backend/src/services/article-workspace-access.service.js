import { ApiError } from '../utils/ApiError.js';

const ARTICLE_ACCESS_SCOPES = Object.freeze({
  articles: { workspaceId: 'articles', permissionPrefix: 'content.articles' },
  astrology_knowledge: { workspaceId: 'astrology-knowledge', permissionPrefix: 'content.astrology-knowledge' },
  astrology_news: { workspaceId: 'astrology-news', permissionPrefix: 'content.astrology-news' },
  religious_news: { workspaceId: 'religious-news', permissionPrefix: 'content.religious-news' },
});

export const getArticleAccessScope = (article = {}) => {
  if (article.newsLane === 'astrology_news') return ARTICLE_ACCESS_SCOPES.astrology_news;
  if (article.newsLane === 'religious_news') return ARTICLE_ACCESS_SCOPES.religious_news;
  if (article.moduleType === 'astrology_knowledge') return ARTICLE_ACCESS_SCOPES.astrology_knowledge;
  return ARTICLE_ACCESS_SCOPES.articles;
};

export const hasAdminArticlePermission = (user, article, action) => {
  if (article?.moduleType === 'website_page') return user?.role === 'super_admin';
  if (user?.role === 'super_admin') return true;
  const access = user?.adminAccess;
  if (!access || !Array.isArray(access.permissions) || !Array.isArray(access.workspaces)) return false;
  const scope = getArticleAccessScope(article);
  const permissionIds = action === 'approve' ? [`${scope.permissionPrefix}.approve`, `${scope.permissionPrefix}.review`] : [`${scope.permissionPrefix}.${action}`];
  return access.workspaces.includes(scope.workspaceId)
    && (access.permissions.includes(`${scope.permissionPrefix}.manage`) || permissionIds.some((permissionId) => access.permissions.includes(permissionId)));
};

export const assertAdminArticlePermission = (user, article, action) => {
  if (!hasAdminArticlePermission(user, article, action)) {
    throw new ApiError(403, 'This account is not assigned to the article module or action.', [], 'ADMIN_WORKSPACE_FORBIDDEN');
  }
};

export const canReadAnyAdminArticle = (user) => user?.role === 'super_admin' ||
  ['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'].some((workspaceId) => {
    const prefix = workspaceId === 'articles' ? 'content.articles' : `content.${workspaceId}`;
    return user?.adminAccess?.workspaces?.includes(workspaceId)
      && (user?.adminAccess?.permissions?.includes(`${prefix}.read`) || user?.adminAccess?.permissions?.includes(`${prefix}.manage`));
  });

export const getReadableAdminArticleScopeIds = (user) => {
  if (user?.role === 'super_admin') return Object.values(ARTICLE_ACCESS_SCOPES).map((scope) => scope.workspaceId);
  return Object.values(ARTICLE_ACCESS_SCOPES)
    .filter((scope) => user?.adminAccess?.workspaces?.includes(scope.workspaceId)
      && (user?.adminAccess?.permissions?.includes(`${scope.permissionPrefix}.read`)
        || user?.adminAccess?.permissions?.includes(`${scope.permissionPrefix}.manage`)))
    .map((scope) => scope.workspaceId);
};

export const hasAnyAdminArticlePermission = (user, action) => user?.role === 'super_admin' ||
  ['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'].some((workspaceId) => {
    const prefix = workspaceId === 'articles' ? 'content.articles' : `content.${workspaceId}`;
    return user?.adminAccess?.workspaces?.includes(workspaceId)
      && (user?.adminAccess?.permissions?.includes(`${prefix}.${action}`) || user?.adminAccess?.permissions?.includes(`${prefix}.manage`));
  });
