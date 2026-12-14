import { apiClient } from './api.js';

export const GUEST_SESSION_STORAGE_KEY = 'vd_guest_session';
export const getStoredGuestSession = () => {
  try {
    const session = JSON.parse(localStorage.getItem(GUEST_SESSION_STORAGE_KEY) || 'null');
    return session && typeof session.credential === 'string' ? session : null;
  } catch {
    return null;
  }
};

export const authService = {
  register: (payload) => {
    const guestSession = getStoredGuestSession();
    return apiClient.post('/auth/register', {
      ...payload,
      ...(guestSession ? { guestSessionCredential: guestSession.credential } : {}),
    });
  },
  login: (payload) => apiClient.post('/auth/login', payload),
  getMe: () => apiClient.get('/auth/me'),
  getCurrentAdminAccess: () => apiClient.get('/admin/access-control/me'),
  changePassword: (payload) => apiClient.post('/auth/change-password', payload),
  logout: () => apiClient.post('/auth/logout', {}),
  updateProfile: (payload) => apiClient.patch('/users/profile', payload),
  getAssociatedPersons: () => apiClient.get('/users/associated-persons'),
  createAssociatedPerson: (payload) => apiClient.post('/users/associated-persons', payload),
  updateAssociatedPerson: (id, payload) => apiClient.patch(`/users/associated-persons/${encodeURIComponent(id)}`, payload),
  deleteAssociatedPerson: (id) => apiClient.delete(`/users/associated-persons/${encodeURIComponent(id)}`),
  getAssociatedPersonHistory: (id) => apiClient.get(`/users/associated-persons/${encodeURIComponent(id)}/history`),
  toggleBookmark: (payload) => apiClient.post('/users/bookmarks/toggle', payload),
  getBookmarks: () => apiClient.get('/users/bookmarks'),
  getNotifications: () => apiClient.get('/users/notifications'),
  getReadingHistory: () => apiClient.get('/users/reading-history'),
  getMyActivityHistory: () => apiClient.get('/users/activity-history'),
  markNotificationRead: (id) => apiClient.patch(`/users/notifications/${id}/read`, {}),
  getMyNumerologyReports: () => apiClient.get('/users/numerology-reports'),
  getMyJyotishaReports: () => apiClient.get('/users/jyotisha-reports'),
  getMyJyotishaReport: (id) => apiClient.get(`/users/jyotisha-reports/${encodeURIComponent(id)}`),
  updateMyJyotishaReportLayout: (id, chartLayout) => apiClient.patch(`/users/jyotisha-reports/${encodeURIComponent(id)}/layout`, { chartLayout }),
  downloadMyJyotishaReportPdf: (id, language = 'en_ne') => apiClient.get(`/users/jyotisha-reports/${encodeURIComponent(id)}/pdf`, { params: { language }, responseType: 'blob' }),
  printMyJyotishaReportPdf: (id, language = 'en_ne') => apiClient.get(`/users/jyotisha-reports/${encodeURIComponent(id)}/print`, { params: { language }, responseType: 'blob' }),
  createMyJyotishaReport: (payload) => apiClient.post('/users/jyotisha-reports', payload),
  deleteMyJyotishaReport: (id) => apiClient.delete(`/users/jyotisha-reports/${encodeURIComponent(id)}`),
  createGuestSession: () => apiClient.post('/guest/sessions', {}),
  getMyGuestActivity: (credential) => apiClient.get('/guest/sessions/activity', { headers: { 'X-Guest-Session': credential } }),
  createGuestJyotishaReport: (credential, payload) => apiClient.post('/guest/sessions/reports', payload, { headers: { 'X-Guest-Session': credential } }),
  getMyGuestJyotishaReports: (credential) => apiClient.get('/guest/sessions/reports', { headers: { 'X-Guest-Session': credential } }),
  getMyGuestJyotishaReport: (credential, id) => apiClient.get(`/guest/sessions/reports/${encodeURIComponent(id)}`, { headers: { 'X-Guest-Session': credential } }),
  updateMyGuestJyotishaReportLayout: (credential, id, chartLayout) => apiClient.patch(`/guest/sessions/reports/${encodeURIComponent(id)}/layout`, { chartLayout }, { headers: { 'X-Guest-Session': credential } }),
  downloadMyGuestJyotishaReportPdf: (credential, id, language = 'en_ne') => apiClient.get(`/guest/sessions/reports/${encodeURIComponent(id)}/pdf`, { params: { language }, headers: { 'X-Guest-Session': credential }, responseType: 'blob' }),
  printMyGuestJyotishaReportPdf: (credential, id, language = 'en_ne') => apiClient.get(`/guest/sessions/reports/${encodeURIComponent(id)}/print`, { params: { language }, headers: { 'X-Guest-Session': credential }, responseType: 'blob' }),
  deleteMyGuestJyotishaReport: (credential, id) => apiClient.delete(`/guest/sessions/reports/${encodeURIComponent(id)}`, { headers: { 'X-Guest-Session': credential } }),
};
