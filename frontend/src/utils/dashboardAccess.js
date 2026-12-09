const WORKSPACE_PERMISSION_PREFIXES = Object.freeze({
  overview: ['admin.overview.'],
  queues: ['admin.queues.'],
  articles: ['content.articles.'],
  'astrology-knowledge': ['content.astrology-knowledge.'],
  'astrology-news': ['content.astrology-news.'],
  'religious-news': ['content.religious-news.'],
  'sacred-content': ['content.sacred-content.'],
  scriptures: ['content.scriptures.'],
  mantras: ['content.mantras.'],
  bhajans: ['content.bhajans.'],
  shlokas: ['content.shlokas.'],
  'puja-procedures': ['content.puja-procedures.'],
});

const ASSIGNABLE_EDITOR_ROLES = new Set(['admin', 'content_editor', 'vedic_scholar', 'astrologer']);

export const getAssignedAdminWorkspaceIds = (adminAccess) => {
  const workspaces = Array.isArray(adminAccess?.workspaces) ? adminAccess.workspaces : [];
  const permissions = Array.isArray(adminAccess?.permissions) ? adminAccess.permissions : [];
  return [...new Set(workspaces.filter((workspaceId) => {
    const prefixes = WORKSPACE_PERMISSION_PREFIXES[workspaceId] || [];
    return prefixes.some((prefix) => permissions.some((permissionId) => typeof permissionId === 'string' && permissionId.startsWith(prefix)));
  }))];
};

export const hasAssignedAdminWorkspace = (adminAccess) => getAssignedAdminWorkspaceIds(adminAccess).length > 0;

export const getDashboardPathForRole = (role, adminAccess = null) => {
  if (role === 'super_admin') return '/dashboard/admin';
  if (ASSIGNABLE_EDITOR_ROLES.has(role) && hasAssignedAdminWorkspace(adminAccess)) return '/dashboard/admin';
  if (['pandit', 'astrologer', 'numerologist', 'vedic_scholar', 'content_editor', 'admin'].includes(role)) return '/dashboard/practitioner';
  return '/dashboard/user';
};
