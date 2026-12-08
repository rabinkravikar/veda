import { apiClient } from './api.js';

export const membershipService = {
  getPlans: () => apiClient.get('/membership/plans'),
  getMine: () => apiClient.get('/membership/me'),
  subscribe: (planSlug) => apiClient.post('/membership/subscribe', { planSlug }),
  getAdminData: () => apiClient.get('/admin/memberships'),
  updatePlan: (slug, payload) => apiClient.patch(`/admin/membership-plans/${slug}`, payload),
  updateStatus: (id, payload) => apiClient.patch(`/admin/memberships/${id}`, payload),
};
