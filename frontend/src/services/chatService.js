import { apiClient } from './api.js';

export const chatService = {
  list: () => apiClient.get('/conversations'),
  openBooking: (bookingId) => apiClient.post(`/conversations/bookings/${encodeURIComponent(bookingId)}`),
  openConsultation: (consultationId) => apiClient.post(`/conversations/consultations/${encodeURIComponent(consultationId)}`),
  getMessages: (conversationId, limit = 50) =>
    apiClient.get(`/conversations/${encodeURIComponent(conversationId)}/messages`, { params: { limit } }),
  sendMessage: (conversationId, content) =>
    apiClient.post(`/conversations/${encodeURIComponent(conversationId)}/messages`, { content }),
};
