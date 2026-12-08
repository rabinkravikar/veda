import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { contentService } from '../../services/contentService.js';

export const fetchHomeEssentials = createAsyncThunk(
  'knowledge/fetchHomeEssentials',
  async () => {
    const [shlokaRes, panchangaRes, scripturesRes, eventsRes] = await Promise.all([
      contentService.getDailyShloka(),
      contentService.getTodayPanchanga(),
      contentService.getScriptures(),
      contentService.getCalendarEvents(),
    ]);
    return {
      dailyShloka: shlokaRes.data,
      todayPanchanga: panchangaRes.data,
      scriptures: scripturesRes.data,
      calendarEvents: eventsRes.data,
    };
  }
);

const knowledgeSlice = createSlice({
  name: 'knowledge',
  initialState: {
    dailyShloka: null,
    todayPanchanga: null,
    scriptures: [],
    calendarEvents: [],
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchHomeEssentials.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchHomeEssentials.fulfilled, (state, action) => {
        state.loading = false;
        state.dailyShloka = action.payload.dailyShloka;
        state.todayPanchanga = action.payload.todayPanchanga;
        state.scriptures = action.payload.scriptures;
        state.calendarEvents = action.payload.calendarEvents;
      })
      .addCase(fetchHomeEssentials.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error?.message || 'Unable to load spiritual library';
      });
  },
});

export default knowledgeSlice.reducer;
