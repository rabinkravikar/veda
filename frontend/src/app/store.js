import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice.js';
import uiReducer from '../features/ui/uiSlice.js';
import knowledgeReducer from '../features/knowledge/knowledgeSlice.js';
import bookingReducer from '../features/booking/bookingSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    knowledge: knowledgeReducer,
    booking: bookingReducer,
  },
});
