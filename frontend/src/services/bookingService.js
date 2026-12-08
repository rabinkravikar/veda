import { apiClient } from './api.js';

export const bookingService = {
  getPandits: (params) => apiClient.get('/pandits', { params }),
  getPanditById: (id) => apiClient.get(`/pandits/${id}`),
  bookPuja: (payload) => apiClient.post('/bookings/puja', payload),
  bookConsultation: (payload) => apiClient.post('/bookings/consultation', payload),
  getMyBookings: () => apiClient.get('/bookings/my'),
  updateStatus: (kind, id, payload) =>
    apiClient.patch(`/bookings/${kind}/${id}/status`, payload),
  getAdminOverview: () => apiClient.get('/admin/overview'),
  createPractitioner: (payload) => apiClient.post('/admin/pandits', payload),
  updatePractitioner: (id, payload) => apiClient.patch(`/admin/pandits/${id}`, payload),
  verifyPractitioner: (id, verificationStatus) =>
    apiClient.patch(`/admin/pandits/${id}/verify`, { verificationStatus }),
  updateUserRole: (id, role) => apiClient.patch(`/admin/users/${id}/role`, { role }),
  updateUserStatus: (id, isActive) => apiClient.patch(`/admin/users/${id}/status`, { isActive }),
};
