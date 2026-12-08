import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { bookingService } from '../../services/bookingService.js';

export const fetchPandits = createAsyncThunk(
  'booking/fetchPandits',
  async (params = {}) => {
    const res = await bookingService.getPandits(params);
    return res.data;
  }
);

export const fetchMyBookings = createAsyncThunk(
  'booking/fetchMyBookings',
  async () => {
    const res = await bookingService.getMyBookings();
    return res.data;
  }
);

const bookingSlice = createSlice({
  name: 'booking',
  initialState: {
    pandits: [],
    myBookings: [],
    myConsultations: [],
    loading: false,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchPandits.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchPandits.fulfilled, (state, action) => {
        state.loading = false;
        state.pandits = action.payload;
      })
      .addCase(fetchPandits.rejected, (state) => {
        state.loading = false;
      })
      .addCase(fetchMyBookings.fulfilled, (state, action) => {
        state.myBookings = action.payload.bookings || [];
        state.myConsultations = action.payload.consultations || [];
      });
  },
});

export default bookingSlice.reducer;
