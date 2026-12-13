export const ADMIN_DASHBOARD_NAVIGATION = Object.freeze([
  { id: 'admin-overview', label: 'Overview', roles: ['admin', 'super_admin'] },
  { id: 'admin-queues', label: 'Booking & consultation queues', roles: ['admin', 'super_admin'] },
  { id: 'admin-practitioner-reviews', label: 'Practitioner review queue', roles: ['admin', 'super_admin'] },
  { id: 'admin-practitioner-profiles', label: 'Practitioner profiles', roles: ['super_admin'] },
  { id: 'admin-consultation-settings', label: 'Consultation settings', roles: ['super_admin'] },
  { id: 'admin-user-directory', label: 'User directory', roles: ['admin', 'super_admin'] },
  { id: 'admin-governance', label: 'People, roles & governance', roles: ['admin', 'super_admin'] },
  { id: 'admin-associated-persons', label: 'Associated birth profiles', roles: ['super_admin'] },
  { id: 'admin-access-control', label: 'Admin workspaces & permissions', roles: ['super_admin'] },
  { id: 'admin-memberships', label: 'Membership settings', roles: ['super_admin'] },
  { id: 'admin-numerology', label: 'Numerology settings', roles: ['super_admin'] },
  { id: 'admin-jyotisha', label: 'Jyotisha settings', roles: ['super_admin'] },
  { id: 'admin-astrology-management', label: 'Astrology Knowledge management', roles: ['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin'] },
  { id: 'admin-astrology-taxonomy', label: 'Astrology taxonomy', roles: ['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin'] },
  { id: 'admin-astrology-news', label: 'Astrology News', roles: ['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin'] },
  { id: 'admin-religious-news', label: 'Religious News', roles: ['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin'] },
  { id: 'admin-calendar-events', label: 'Calendar events', roles: ['super_admin'] },
  { id: 'admin-ai-interpretation', label: 'AI interpretation status', roles: ['super_admin'] },
  { id: 'admin-analytics', label: 'Analytics', roles: ['super_admin'] },
  { id: 'admin-activity-history', label: 'Activity history', roles: ['super_admin'] },
  { id: 'admin-contact-inquiries', label: 'Contact inquiries', roles: ['super_admin'] },
  { id: 'admin-content-entitlements', label: 'Individual access grants', roles: ['super_admin'] },
  { id: 'admin-sacred-content', label: 'Sacred content CMS', roles: ['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin'] },
  { id: 'admin-taxonomy', label: 'Content taxonomy', roles: ['super_admin'] },
  { id: 'admin-homepage-order', label: 'Homepage module order', roles: ['super_admin'] },
  { id: 'admin-navigation-structure', label: 'Header, dropdown & sidebar menus', roles: ['super_admin'] },
  { id: 'admin-articles', label: 'Articles & knowledge CMS', roles: ['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin'] },
]);

export const SACRED_CONTENT_WORKSPACE_IDS = Object.freeze(['scriptures', 'mantras', 'bhajans', 'shlokas', 'puja-procedures']);

export function hasAdminPermission(role, adminAccess, permissionId, workspaceId) {
  if (role === 'super_admin') return true;
  if (!adminAccess || typeof adminAccess !== 'object') return false;
  return Array.isArray(adminAccess.permissions)
    && adminAccess.permissions.includes(permissionId)
    && Array.isArray(adminAccess.workspaces)
    && adminAccess.workspaces.includes(workspaceId);
}

export const hasAdminContentPermission = (role, adminAccess, scope, action) =>
  hasAdminPermission(role, adminAccess, `content.${scope}.${action}`, scope)
  || (action !== 'manage' && hasAdminPermission(role, adminAccess, `content.${scope}.manage`, scope));

export const hasAdminSacredContentAction = (role, adminAccess, action, moduleId = '') => {
  const moduleScopes = moduleId ? [moduleId] : SACRED_CONTENT_WORKSPACE_IDS;
  return moduleScopes.some((scope) => hasAdminPermission(role, adminAccess, `content.${scope}.${action}`, scope)
      || hasAdminPermission(role, adminAccess, `content.${scope}.manage`, scope))
    || hasAdminPermission(role, adminAccess, `content.sacred-content.${action}`, 'sacred-content')
    || hasAdminPermission(role, adminAccess, 'content.sacred-content.manage', 'sacred-content');
};

export const getArticleWorkspaceScope = (article = {}) => article.newsLane === 'astrology_news'
  ? ['content.astrology-news', 'astrology-news']
  : article.newsLane === 'religious_news'
    ? ['content.religious-news', 'religious-news']
    : article.moduleType === 'astrology_knowledge'
      ? ['content.astrology-knowledge', 'astrology-knowledge']
      : ['content.articles', 'articles'];

export const hasAdminArticleAction = (role, adminAccess, article, action) => {
  const [permissionPrefix, workspaceId] = getArticleWorkspaceScope(article);
  const permissionIds = action === 'approve'
    ? [`${permissionPrefix}.approve`, `${permissionPrefix}.review`]
    : [`${permissionPrefix}.${action}`];
  return hasAdminPermission(role, adminAccess, `${permissionPrefix}.manage`, workspaceId)
    || permissionIds.some((permissionId) => hasAdminPermission(role, adminAccess, permissionId, workspaceId));
};

const REQUIRED_ACCESS = {
  'admin-overview': ['admin.overview.read', 'overview'],
  'admin-queues': ['admin.queues.read', 'queues'],
  'admin-practitioner-reviews': ['admin.overview.read', 'overview'],
  'admin-user-directory': ['admin.overview.read', 'overview'],
  'admin-governance': ['admin.overview.read', 'overview'],
  'admin-articles': ['content.articles.read', 'articles'],
};

export function canReadAstrologyWorkspace(role, adminAccess) {
  return hasAdminPermission(role, adminAccess, 'content.astrology-knowledge.read', 'astrology-knowledge')
    || hasAdminPermission(role, adminAccess, 'content.astrology-knowledge.manage', 'astrology-knowledge');
}

export function canManageAstrologyTaxonomy(role, adminAccess) {
  return hasAdminPermission(role, adminAccess, 'content.astrology-taxonomy.manage', 'astrology-taxonomy');
}

export function canReadAstrologyNewsWorkspace(role, adminAccess) {
  return hasAdminPermission(role, adminAccess, 'content.astrology-news.read', 'astrology-news')
    || hasAdminPermission(role, adminAccess, 'content.astrology-news.manage', 'astrology-news');
}

export function getAdminDashboardNavigation(role, adminAccess = undefined) {
  return ADMIN_DASHBOARD_NAVIGATION.filter((item) => {
    if (!item.roles.includes(role)) return false;
    const required = REQUIRED_ACCESS[item.id];
    if (item.id === 'admin-astrology-management') return canReadAstrologyWorkspace(role, adminAccess);
    if (item.id === 'admin-astrology-taxonomy') return canManageAstrologyTaxonomy(role, adminAccess);
    if (item.id === 'admin-astrology-news') return canReadAstrologyNewsWorkspace(role, adminAccess);
    if (item.id === 'admin-religious-news') return hasAdminContentPermission(role, adminAccess, 'religious-news', 'read');
    if (item.id === 'admin-articles') return canReadAnyArticleWorkspace(role, adminAccess);
    if (item.id === 'admin-sacred-content') return hasAdminSacredContentAction(role, adminAccess, 'read');
    return !required || hasAdminPermission(role, adminAccess, required[0], required[1]);
  });
}

export function canReadAnyArticleWorkspace(role, adminAccess) {
  if (role === 'super_admin') return true;
  return ['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'].some((scope) => {
    const prefix = scope === 'articles' ? 'content.articles' : `content.${scope}`;
    return adminAccess?.workspaces?.includes(scope)
      && (adminAccess?.permissions?.includes(`${prefix}.read`) || adminAccess?.permissions?.includes(`${prefix}.manage`));
  });
}
