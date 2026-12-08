export const ADMIN_DASHBOARD_NAVIGATION = Object.freeze([
  { id: 'admin-overview', label: 'Overview', roles: ['admin', 'super_admin'] },
  { id: 'admin-queues', label: 'Booking & consultation queues', roles: ['admin', 'super_admin'] },
  { id: 'admin-practitioner-reviews', label: 'Practitioner review queue', roles: ['admin', 'super_admin'] },
  { id: 'admin-practitioner-profiles', label: 'Practitioner profiles', roles: ['super_admin'] },
  { id: 'admin-consultation-settings', label: 'Consultation settings', roles: ['super_admin'] },
  { id: 'admin-user-directory', label: 'User directory', roles: ['admin', 'super_admin'] },
  { id: 'admin-governance', label: 'People, roles & governance', roles: ['admin', 'super_admin'] },
  { id: 'admin-memberships', label: 'Membership settings', roles: ['super_admin'] },
  { id: 'admin-numerology', label: 'Numerology settings', roles: ['super_admin'] },
  { id: 'admin-jyotisha', label: 'Jyotisha settings', roles: ['super_admin'] },
  { id: 'admin-ai-interpretation', label: 'AI interpretation status', roles: ['super_admin'] },
  { id: 'admin-analytics', label: 'Analytics', roles: ['super_admin'] },
  { id: 'admin-activity-history', label: 'Activity history', roles: ['super_admin'] },
  { id: 'admin-contact-inquiries', label: 'Contact inquiries', roles: ['super_admin'] },
  { id: 'admin-content-entitlements', label: 'Individual access grants', roles: ['super_admin'] },
  { id: 'admin-sacred-content', label: 'Mantra, Shloka & Puja CMS', roles: ['super_admin'] },
  { id: 'admin-taxonomy', label: 'Content taxonomy', roles: ['super_admin'] },
  { id: 'admin-homepage-order', label: 'Homepage module order', roles: ['super_admin'] },
  { id: 'admin-navigation-structure', label: 'Header, dropdown & sidebar menus', roles: ['super_admin'] },
  { id: 'admin-articles', label: 'Articles & knowledge CMS', roles: ['admin', 'super_admin'] },
]);

export function getAdminDashboardNavigation(role) {
  return ADMIN_DASHBOARD_NAVIGATION.filter((item) => item.roles.includes(role));
}
