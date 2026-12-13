import { apiClient } from './api.js';

export const authService = {
  register: (payload) => apiClient.post('/auth/register', payload),
  login: (payload) => apiClient.post('/auth/login', payload),
  getMe: () => apiClient.get('/auth/me'),
  getCurrentAdminAccess: () => apiClient.get('/admin/access-control/me'),
  changePassword: (payload) => apiClient.post('/auth/change-password', payload),
  logout: () => apiClient.post('/auth/logout', {}),
  updateProfile: (payload) => apiClient.patch('/users/profile', payload),
  toggleBookmark: (payload) => apiClient.post('/users/bookmarks/toggle', payload),
  getBookmarks: () => apiClient.get('/users/bookmarks'),
  getNotifications: () => apiClient.get('/users/notifications'),
  getReadingHistory: () => apiClient.get('/users/reading-history'),
  markNotificationRead: (id) => apiClient.patch(`/users/notifications/${id}/read`, {}),
  getMyNumerologyReports: () => apiClient.get('/users/numerology-reports'),
  getMyJyotishaReports: () => apiClient.get('/users/jyotisha-reports'),
  getMyJyotishaReport: (id) => apiClient.get(`/users/jyotisha-reports/${encodeURIComponent(id)}`),
  downloadMyJyotishaReportPdf: (id, language = 'en_ne') => apiClient.get(`/users/jyotisha-reports/${encodeURIComponent(id)}/pdf`, { params: { language }, responseType: 'blob' }),
  createMyJyotishaReport: (payload) => apiClient.post('/users/jyotisha-reports', payload),
  deleteMyJyotishaReport: (id) => apiClient.delete(`/users/jyotisha-reports/${encodeURIComponent(id)}`),
};
