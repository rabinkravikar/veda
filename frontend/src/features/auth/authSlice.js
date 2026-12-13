import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authService, GUEST_SESSION_STORAGE_KEY } from '../../services/authService.js';

const savedToken = localStorage.getItem('vd_access_token') || null;
const savedUserRaw = localStorage.getItem('vd_user');
const savedUser = savedUserRaw ? JSON.parse(savedUserRaw) : null;
const matchesAdminAccessAccount = (state, action) =>
  String(state.user?._id || state.user?.id || '') === String(action.meta.arg || '');

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async (credentials, { rejectWithValue }) => {
    try {
      const res = await authService.login(credentials);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || 'Login failed');
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/registerUser',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await authService.register(payload);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || 'Registration failed');
    }
  }
);

export const fetchCurrentUser = createAsyncThunk(
  'auth/fetchCurrentUser',
  async (_, { rejectWithValue }) => {
    try {
      const res = await authService.getMe();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchCurrentAdminAccess = createAsyncThunk(
  'auth/fetchCurrentAdminAccess',
  async (accountId, { rejectWithValue }) => {
    try {
      const res = await authService.getCurrentAdminAccess();
      return res.data?.adminAccess ?? null;
    } catch (err) {
      return rejectWithValue({ message: err.message, statusCode: err.statusCode });
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: savedUser,
    token: savedToken,
    isAuthenticated: Boolean(savedToken && savedUser),
    authChecked: !savedToken,
    adminAccessStatus: savedUser?.role === 'super_admin' ? 'succeeded' : 'idle',
    loading: false,
    error: null,
  },
  reducers: {
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.authChecked = true;
      state.adminAccessStatus = 'idle';
      state.error = null;
      localStorage.removeItem('vd_access_token');
      localStorage.removeItem('vd_user');
    },
    clearAuthError: (state) => {
      state.error = null;
    },
    setUserState: (state, action) => {
      const incomingUser = action.payload;
      const currentId = state.user?._id || state.user?.id;
      const incomingId = incomingUser?._id || incomingUser?.id;
      const preserveAdminAccess = incomingUser
        && String(currentId || '') === String(incomingId || '')
        && !Object.hasOwn(incomingUser, 'adminAccess');
      state.user = preserveAdminAccess
        ? { ...incomingUser, adminAccess: state.user?.adminAccess ?? null }
        : incomingUser;
      localStorage.setItem('vd_user', JSON.stringify(state.user));
    },
    setAdminAccessState: (state, action) => {
      if (!state.user) return;
      state.user = { ...state.user, adminAccess: action.payload ?? null };
      state.adminAccessStatus = 'succeeded';
      localStorage.setItem('vd_user', JSON.stringify(state.user));
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.accessToken;
        state.isAuthenticated = true;
        state.authChecked = true;
        state.adminAccessStatus = action.payload.user?.role === 'super_admin' ? 'succeeded' : 'idle';
        localStorage.setItem('vd_access_token', action.payload.accessToken);
        localStorage.setItem('vd_user', JSON.stringify(action.payload.user));
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.accessToken;
        state.isAuthenticated = true;
        state.authChecked = true;
        state.adminAccessStatus = action.payload.user?.role === 'super_admin' ? 'succeeded' : 'idle';
        localStorage.setItem('vd_access_token', action.payload.accessToken);
        localStorage.setItem('vd_user', JSON.stringify(action.payload.user));
        if (action.payload.guestConversion?.converted === true) {
          localStorage.removeItem(GUEST_SESSION_STORAGE_KEY);
        }
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchCurrentUser.pending, (state) => {
        state.authChecked = false;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        state.authChecked = true;
        state.adminAccessStatus = action.payload?.role === 'super_admin' ? 'succeeded' : 'idle';
        localStorage.setItem('vd_user', JSON.stringify(action.payload));
      })
      .addCase(fetchCurrentUser.rejected, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.authChecked = true;
        state.adminAccessStatus = 'idle';
        localStorage.removeItem('vd_access_token');
        localStorage.removeItem('vd_user');
      })
      .addCase(fetchCurrentAdminAccess.pending, (state, action) => {
        if (matchesAdminAccessAccount(state, action)) state.adminAccessStatus = 'loading';
      })
      .addCase(fetchCurrentAdminAccess.fulfilled, (state, action) => {
        if (!matchesAdminAccessAccount(state, action) || !state.user) return;
        state.user = { ...state.user, adminAccess: action.payload };
        state.adminAccessStatus = 'succeeded';
        localStorage.setItem('vd_user', JSON.stringify(state.user));
      })
      .addCase(fetchCurrentAdminAccess.rejected, (state, action) => {
        if (!matchesAdminAccessAccount(state, action)) return;
        state.adminAccessStatus = 'failed';
        if (action.payload?.statusCode === 403 && state.user) {
          state.user = { ...state.user, adminAccess: null };
          localStorage.setItem('vd_user', JSON.stringify(state.user));
        }
      });
  },
});

export const { logout, clearAuthError, setUserState, setAdminAccessState } = authSlice.actions;
export default authSlice.reducer;
