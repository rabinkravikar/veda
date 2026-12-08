import { createSlice } from '@reduxjs/toolkit';

const savedLang =
  localStorage.getItem('vd_lang') ||
  import.meta.env.VITE_DEFAULT_LANG ||
  'en';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    language: ['en', 'ne', 'hi', 'sa'].includes(savedLang) ? savedLang : 'en',
    toast: null,
  },
  reducers: {
    setLanguage: (state, action) => {
      if (['en', 'ne', 'hi', 'sa'].includes(action.payload)) {
        state.language = action.payload;
        localStorage.setItem('vd_lang', action.payload);
      }
    },
    showToast: (state, action) => {
      state.toast = action.payload; // { type: 'success' | 'error' | 'info', message: '' }
    },
    clearToast: (state) => {
      state.toast = null;
    },
  },
});

export const { setLanguage, showToast, clearToast } = uiSlice.actions;
export default uiSlice.reducer;
