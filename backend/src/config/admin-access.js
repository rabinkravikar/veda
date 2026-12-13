export const ADMIN_ACCESS_ROLES = Object.freeze(['super_admin', 'admin', 'content_editor', 'vedic_scholar', 'astrologer']);
export const ADMIN_ASSIGNABLE_ROLES = Object.freeze(['admin', 'content_editor', 'vedic_scholar', 'astrologer']);

export const ADMIN_SACRED_CONTENT_MODULES = Object.freeze([
  Object.freeze({ id: 'scriptures', label: 'Scriptures' }),
  Object.freeze({ id: 'mantras', label: 'Mantras & Stotras' }),
  Object.freeze({ id: 'bhajans', label: 'Bhajans' }),
  Object.freeze({ id: 'shlokas', label: 'Shlokas' }),
  Object.freeze({ id: 'puja-procedures', label: 'Puja procedures' }),
]);
export const ADMIN_SACRED_CONTENT_ACTIONS = Object.freeze(['read', 'create', 'edit', 'approve', 'publish', 'delete', 'manage']);

export const ADMIN_ACCESS_WORKSPACES = Object.freeze([
  { id: 'overview', label: 'Admin overview' },
  { id: 'queues', label: 'Bookings and consultations' },
  { id: 'articles', label: 'Articles and knowledge CMS' },
  { id: 'astrology-knowledge', label: 'Astrology knowledge content' },
  { id: 'astrology-taxonomy', label: 'Astrology taxonomy' },
  { id: 'astrology-news', label: 'Astrology news' },
  { id: 'religious-news', label: 'Religious news' },
  { id: 'access-control', label: 'Role and access control' },
  { id: 'practitioners', label: 'Practitioner profiles' },
  { id: 'users', label: 'Account administration' },
  { id: 'taxonomy', label: 'Content taxonomy' },
  { id: 'sacred-content', label: 'All sacred content (legacy)' },
  ...ADMIN_SACRED_CONTENT_MODULES,
  { id: 'entitlements', label: 'Content access grants' },
  { id: 'homepage', label: 'Homepage configuration' },
  { id: 'navigation', label: 'Site navigation' },
  { id: 'memberships', label: 'Membership administration' },
  { id: 'numerology', label: 'Numerology configuration' },
  { id: 'astrology', label: 'Astrology configuration' },
  { id: 'consultations', label: 'Consultation configuration' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'activity', label: 'Activity history' },
  { id: 'ai-interpretation', label: 'AI interpretation (Master Admin)' },
  { id: 'scripture-imports', label: 'Scripture imports (Master Admin)' },
]);

const permission = (id, workspaceId, label, description = '') => ({ id, workspaceId, label, description });

export const ADMIN_ACCESS_PERMISSIONS = Object.freeze([
  permission('admin.overview.read', 'overview', 'View overview and directory'),
  permission('admin.queues.read', 'queues', 'View booking and consultation queues'),
  permission('admin.queues.manage', 'queues', 'Update queue status and practitioner assignment'),
  permission('content.articles.read', 'articles', 'Read articles and revisions'),
  permission('content.articles.create', 'articles', 'Create articles'),
  permission('content.articles.edit', 'articles', 'Edit articles'),
  permission('content.articles.review', 'articles', 'Legacy review permission (approval only)'),
  permission('content.articles.approve', 'articles', 'Approve article content'),
  permission('content.articles.publish', 'articles', 'Publish and unpublish articles'),
  permission('content.articles.delete', 'articles', 'Delete unpublished articles'),
  permission('content.articles.manage', 'articles', 'Manage general articles'),
  ...['read', 'create', 'edit', 'review', 'approve', 'publish', 'delete', 'manage'].map((action) => permission(`content.astrology-knowledge.${action}`, 'astrology-knowledge', `${action[0].toUpperCase()}${action.slice(1)} Jyotisha knowledge`)),
  permission('content.astrology-taxonomy.manage', 'astrology-taxonomy', 'Manage only Astrology taxonomy branches'),
  ...['read', 'create', 'edit', 'review', 'approve', 'publish', 'delete', 'manage'].map((action) => permission(`content.astrology-news.${action}`, 'astrology-news', `${action[0].toUpperCase()}${action.slice(1)} Astrology News`)),
  ...['read', 'create', 'edit', 'review', 'approve', 'publish', 'delete', 'manage'].map((action) => permission(`content.religious-news.${action}`, 'religious-news', `${action[0].toUpperCase()}${action.slice(1)} Religious News`)),
  permission('admin.access.manage', 'access-control', 'Assign admin workspaces and permissions'),
  permission('admin.practitioners.manage', 'practitioners', 'Create, edit, and verify practitioner profiles'),
  permission('admin.users.manage', 'users', 'Manage account roles and status'),
  permission('content.taxonomy.manage', 'taxonomy', 'Manage content taxonomy'),
  ...['read', 'create', 'edit', 'approve', 'publish', 'delete'].map((action) => permission(`content.sacred-content.${action}`, 'sacred-content', `${action[0].toUpperCase()}${action.slice(1)} scriptures, mantras, shlokas, bhajans, and puja procedures`)),
  permission('content.sacred-content.manage', 'sacred-content', 'Legacy full access to sacred content (backward compatibility)'),
  ...ADMIN_SACRED_CONTENT_MODULES.flatMap(({ id, label }) => ADMIN_SACRED_CONTENT_ACTIONS.map((action) => {
    const actionLabel = action === 'read' ? 'View' : action === 'create' ? 'Add' : action === 'edit' ? 'Edit' : action === 'approve' ? 'Approve rights review for' : action === 'publish' ? 'Publish/archive' : action === 'delete' ? 'Delete unpublished' : 'Manage';
    return permission(`content.${id}.${action}`, id, `${actionLabel} ${label}`);
  })),
  permission('content.entitlements.manage', 'entitlements', 'Grant or revoke individual content access'),
  permission('content.homepage.manage', 'homepage', 'Configure homepage module order'),
  permission('content.navigation.manage', 'navigation', 'Configure public navigation'),
  permission('admin.memberships.manage', 'memberships', 'Manage membership plans and subscriber status'),
  permission('admin.numerology.manage', 'numerology', 'Manage Numerology settings'),
  permission('admin.astrology.manage', 'astrology', 'Manage Jyotisha settings'),
  permission('admin.consultations.manage', 'consultations', 'Manage consultation settings'),
  permission('admin.analytics.read', 'analytics', 'View analytics'),
  permission('admin.activity.read', 'activity', 'View activity history'),
  permission('admin.ai-interpretation.manage', 'ai-interpretation', 'Manage AI interpretation tools'),
  permission('admin.scripture-imports.manage', 'scripture-imports', 'Run verified scripture imports'),
]);

// Existing route-level Master Admin guards remain the upper bound for the admin role.
export const ADMIN_ROLE_ASSIGNABLE_PERMISSION_IDS = Object.freeze([
  'admin.overview.read',
  'admin.queues.read',
  'admin.queues.manage',
  'content.articles.read',
  'content.articles.create',
  'content.articles.edit',
  'content.articles.review',
  'content.articles.approve',
  'content.articles.publish',
  'content.articles.delete',
  'content.articles.manage',
  ...['astrology-knowledge', 'astrology-news', 'religious-news'].flatMap((scope) => ['read', 'create', 'edit', 'review', 'approve', 'publish', 'delete', 'manage'].map((action) => `content.${scope}.${action}`)),
  'content.astrology-taxonomy.manage',
  ...['read', 'create', 'edit', 'approve', 'publish', 'delete'].map((action) => `content.sacred-content.${action}`),
  'content.sacred-content.manage',
  ...ADMIN_SACRED_CONTENT_MODULES.flatMap(({ id }) => ADMIN_SACRED_CONTENT_ACTIONS.map((action) => `content.${id}.${action}`)),
]);

const pathMatches = (path, expression) => expression.test(path);

export const getAdminAccessRequirement = (method, rawPath) => {
  const verb = String(method || '').toUpperCase();
  const path = `/${String(rawPath || '').split('?')[0].replace(/^\/+|\/+$/g, '')}`;

  if (path === '/overview' && verb === 'GET') return { permissionId: 'admin.overview.read', workspaceId: 'overview' };
  if (['/queues', '/bookings', '/consultations'].includes(path) && verb === 'GET') return { permissionId: 'admin.queues.read', workspaceId: 'queues' };
  if ((path === '/queues' || pathMatches(path, /^\/queues\/[^/]+\/[^/]+$/) || pathMatches(path, /^\/(?:bookings|consultations)\/[^/]+$/)) && verb === 'PATCH') return { permissionId: 'admin.queues.manage', workspaceId: 'queues' };

  const articleScopes = ['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'];
  if (pathMatches(path, /^\/articles\/[^/]+\/approve$/) && verb === 'PATCH') {
    return { anyOf: articleScopes.flatMap((scope) => [...['approve', 'review'].map((action) => ({ permissionId: `content.${scope}.${action}`, workspaceId: scope })), { permissionId: `content.${scope}.manage`, workspaceId: scope }]) };
  }
  if (pathMatches(path, /^\/articles\/[^/]+\/(?:publish|unpublish)$/) && verb === 'PATCH') {
    return { anyOf: articleScopes.flatMap((scope) => [{ permissionId: `content.${scope}.publish`, workspaceId: scope }, { permissionId: `content.${scope}.manage`, workspaceId: scope }]) };
  }
  if (pathMatches(path, /^\/articles\/[^/]+\/review$/) && verb === 'PATCH') {
    return { anyOf: articleScopes.flatMap((scope) => [...['approve', 'review'].map((action) => ({ permissionId: `content.${scope}.${action}`, workspaceId: scope })), { permissionId: `content.${scope}.manage`, workspaceId: scope }]) };
  }
  const articleAction = path === '/articles' && verb === 'GET' ? 'read' : path === '/articles' && verb === 'POST' ? 'create' : pathMatches(path, /^\/articles\/[^/]+\/revisions$/) && verb === 'GET' ? 'read' : pathMatches(path, /^\/articles\/[^/]+$/) && verb === 'PATCH' ? 'edit' : pathMatches(path, /^\/articles\/[^/]+$/) && verb === 'DELETE' ? 'delete' : '';
  if (articleAction) {
    return { anyOf: articleScopes.flatMap((scope) => [{ permissionId: `content.${scope}.${articleAction}`, workspaceId: scope }, { permissionId: `content.${scope}.manage`, workspaceId: scope }]) };
  }
  if (pathMatches(path, /^\/assets\/article\/[^/]+$/) && verb === 'POST') {
    return { anyOf: articleScopes.flatMap((scope) => [{ permissionId: `content.${scope}.edit`, workspaceId: scope }, { permissionId: `content.${scope}.manage`, workspaceId: scope }]) };
  }
  const mediaSacredMatch = path.match(/^\/assets\/(scripture|mantra|bhajan|shloka|puja)\/[^/]+$/);
  if (mediaSacredMatch && verb === 'POST') {
    const workspaceId = ({ scripture: 'scriptures', mantra: 'mantras', bhajan: 'bhajans', shloka: 'shlokas', puja: 'puja-procedures' })[mediaSacredMatch[1]];
    return { anyOf: [
      { permissionId: `content.${workspaceId}.edit`, workspaceId },
      { permissionId: `content.${workspaceId}.manage`, workspaceId },
      { permissionId: 'content.sacred-content.edit', workspaceId: 'sacred-content' },
      { permissionId: 'content.sacred-content.manage', workspaceId: 'sacred-content' },
    ] };
  }
  if (path === '/sacred/bhajan-categories' && verb === 'GET') {
    const actions = ['read', 'create', 'edit', 'manage'];
    return { anyOf: [
      ...actions.map((action) => ({ permissionId: `content.bhajans.${action}`, workspaceId: 'bhajans' })),
      ...actions.map((action) => ({ permissionId: `content.sacred-content.${action}`, workspaceId: 'sacred-content' })),
    ] };
  }
  const sacredCategoryOptionsMatch = path.match(/^\/sacred\/category-options\/(mantras|puja-procedures)$/);
  if (sacredCategoryOptionsMatch && verb === 'GET') {
    const [, moduleId] = sacredCategoryOptionsMatch;
    const actions = ['read', 'create', 'edit', 'manage'];
    return { anyOf: [
      ...actions.map((action) => ({ permissionId: `content.${moduleId}.${action}`, workspaceId: moduleId })),
      ...actions.map((action) => ({ permissionId: `content.sacred-content.${action}`, workspaceId: 'sacred-content' })),
    ] };
  }
  const sacredTaxonomyTopicsMatch = path.match(/^\/sacred\/taxonomy-topics\/(scriptures|mantras|bhajans|shlokas|puja-procedures)$/);
  if (sacredTaxonomyTopicsMatch && verb === 'GET') {
    const [, moduleId] = sacredTaxonomyTopicsMatch;
    const actions = ['read', 'create', 'edit', 'manage'];
    return { anyOf: [
      ...actions.map((action) => ({ permissionId: `content.${moduleId}.${action}`, workspaceId: moduleId })),
      ...actions.map((action) => ({ permissionId: `content.sacred-content.${action}`, workspaceId: 'sacred-content' })),
    ] };
  }
  const sacredMatch = path.match(/^\/sacred\/(scriptures|mantras|bhajans|shlokas|puja-procedures)(?:\/([^/]+)(?:\/(review|rights-review|revisions))?)?$/);
  if (sacredMatch) {
    const [, moduleId, recordId, suffix] = sacredMatch;
    let action = '';
    if (!recordId && verb === 'GET') action = 'read';
    else if (!recordId && verb === 'POST') action = 'create';
    else if (recordId && !suffix && verb === 'GET') action = 'read';
    else if (recordId && suffix === 'revisions' && verb === 'GET') action = 'read';
    else if (recordId && suffix === 'rights-review' && verb === 'PATCH') action = 'approve';
    else if (recordId && suffix === 'review' && verb === 'PATCH') action = 'publish';
    else if (recordId && !suffix && verb === 'PATCH') action = 'edit';
    else if (recordId && !suffix && verb === 'DELETE') action = 'delete';
    if (action) return { anyOf: [
      { permissionId: `content.${moduleId}.${action}`, workspaceId: moduleId },
      { permissionId: `content.${moduleId}.manage`, workspaceId: moduleId },
      { permissionId: `content.sacred-content.${action}`, workspaceId: 'sacred-content' },
      { permissionId: 'content.sacred-content.manage', workspaceId: 'sacred-content' },
    ] };
  }
  if (path === '/articles' && verb === 'POST') return { permissionId: 'content.articles.create', workspaceId: 'articles' };
  if (pathMatches(path, /^\/articles\/[^/]+\/revisions$/) && verb === 'GET') return { permissionId: 'content.articles.read', workspaceId: 'articles' };
  if (pathMatches(path, /^\/articles\/[^/]+\/review$/) && verb === 'PATCH') return { permissionId: 'content.articles.review', workspaceId: 'articles' };
  if (pathMatches(path, /^\/articles\/[^/]+$/) && verb === 'PATCH') return { permissionId: 'content.articles.edit', workspaceId: 'articles' };
  if (pathMatches(path, /^\/articles\/[^/]+$/) && verb === 'DELETE') return { permissionId: 'content.articles.delete', workspaceId: 'articles' };

  if (path === '/access-control/catalog' && verb === 'GET') return { permissionId: 'admin.access.manage', workspaceId: 'access-control' };
  if (path === '/access-control/accounts' && verb === 'GET') return { permissionId: 'admin.access.manage', workspaceId: 'access-control' };
  if (pathMatches(path, /^\/access-control\/accounts\/[^/]+$/) && verb === 'PUT') return { permissionId: 'admin.access.manage', workspaceId: 'access-control' };

  if (pathMatches(path, /^\/pandits(?:\/[^/]+(?:\/verify)?)?$/) && ['POST', 'PATCH'].includes(verb)) return { permissionId: 'admin.practitioners.manage', workspaceId: 'practitioners' };
  if (pathMatches(path, /^\/users\/[^/]+\/(?:role|status)$/) && verb === 'PATCH') return { permissionId: 'admin.users.manage', workspaceId: 'users' };
  if (path === '/taxonomy/astrology' && ['GET', 'POST'].includes(verb)) return { permissionId: 'content.astrology-taxonomy.manage', workspaceId: 'astrology-taxonomy' };
  if (path === '/taxonomy/astrology/reorder' && verb === 'PATCH') return { permissionId: 'content.astrology-taxonomy.manage', workspaceId: 'astrology-taxonomy' };
  if (pathMatches(path, /^\/taxonomy\/astrology\/[^/]+$/) && ['PATCH', 'DELETE'].includes(verb)) return { permissionId: 'content.astrology-taxonomy.manage', workspaceId: 'astrology-taxonomy' };
  if (path === '/taxonomy' && ['GET', 'POST'].includes(verb)) return { permissionId: 'content.taxonomy.manage', workspaceId: 'taxonomy' };
  if (path === '/taxonomy/reorder' && verb === 'PATCH') return { permissionId: 'content.taxonomy.manage', workspaceId: 'taxonomy' };
  if (pathMatches(path, /^\/taxonomy\/[^/]+$/) && ['PATCH', 'DELETE'].includes(verb)) return { permissionId: 'content.taxonomy.manage', workspaceId: 'taxonomy' };
  if (pathMatches(path, /^\/content-entitlements(?:\/users|\/items)?$/) && ['GET', 'POST'].includes(verb)) return { permissionId: 'content.entitlements.manage', workspaceId: 'entitlements' };
  if (pathMatches(path, /^\/content-entitlements\/[^/]+\/revoke$/) && verb === 'PATCH') return { permissionId: 'content.entitlements.manage', workspaceId: 'entitlements' };
  if (path === '/homepage/module-order' && ['GET', 'PATCH'].includes(verb)) return { permissionId: 'content.homepage.manage', workspaceId: 'homepage' };
  if (path === '/navigation/config' && ['GET', 'PATCH'].includes(verb)) return { permissionId: 'content.navigation.manage', workspaceId: 'navigation' };
  if (path === '/memberships' && verb === 'GET' || pathMatches(path, /^\/(?:membership-plans\/[^/]+|memberships\/[^/]+)$/) && verb === 'PATCH') return { permissionId: 'admin.memberships.manage', workspaceId: 'memberships' };
  if (path === '/numerology-settings' && ['GET', 'PATCH'].includes(verb)) return { permissionId: 'admin.numerology.manage', workspaceId: 'numerology' };
  if (path === '/jyotisha-settings' && ['GET', 'PATCH'].includes(verb)) return { permissionId: 'admin.astrology.manage', workspaceId: 'astrology' };
  if (pathMatches(path, /^\/jyotisha-templates(?:\/.*)?$/) || pathMatches(path, /^\/jyotisha-report-assignments(?:\/.*)?$/) || path === '/jyotisha-report-downloads') {
    return { permissionId: 'admin.astrology.manage', workspaceId: 'astrology' };
  }
  if (pathMatches(path, /^\/guest-sessions\/[^/]+\/pdf-access$/) && ['GET', 'PATCH'].includes(verb)) return { permissionId: 'admin.astrology.manage', workspaceId: 'astrology' };
  if (path === '/consultation-settings' && ['GET', 'PATCH'].includes(verb)) return { permissionId: 'admin.consultations.manage', workspaceId: 'consultations' };
  if ((path === '/analytics' || path === '/analytics.csv') && verb === 'GET') return { permissionId: 'admin.analytics.read', workspaceId: 'analytics' };
  if (path === '/activity' && verb === 'GET') return { permissionId: 'admin.activity.read', workspaceId: 'activity' };
  if (pathMatches(path, /^\/ai-interpretation\/(?:status|generate)$/) && ['GET', 'POST'].includes(verb)) return { permissionId: 'admin.ai-interpretation.manage', workspaceId: 'ai-interpretation' };
  if (path === '/scripture-imports/bhagavad-gita-sanskrit' && verb === 'POST') return { permissionId: 'admin.scripture-imports.manage', workspaceId: 'scripture-imports' };
  return null;
};
