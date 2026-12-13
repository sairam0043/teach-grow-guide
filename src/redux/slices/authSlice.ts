import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';
import API_URL from '@/config/api';

interface UserInfo {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  student_class?: string;
  student_board?: string;
  student_state?: string;
  student_name?: string;
  student_or_parent?: string;
  interested_subject?: string;
  subject_interests?: string[];
  role: 'admin' | 'hr' | 'coordinator' | 'student' | 'tutor';
  [key: string]: any;
}

interface AuthState {
  user: UserInfo | null;
  token: string | null;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: localStorage.getItem('user_info') ? JSON.parse(localStorage.getItem('user_info') as string) : null,
  token: localStorage.getItem('auth_token'),
  loading: false,
  error: null,
};

// Thunks
export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials: any, { rejectWithValue }) => {
    try {
      const response = await axios.post(`${API_URL}/auth/login`, credentials);
      return response.data; // { token, user }
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (userData: any, { rejectWithValue }) => {
    try {
      const response = await axios.post(`${API_URL}/auth/register`, userData);
      return response.data; // { token, user }
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const googleLogin = createAsyncThunk(
  'auth/google',
  async (payload: { idToken: string; role?: string; action?: 'login' | 'signup'; referredBy?: string; timezone?: string }, { rejectWithValue }) => {
    try {
      const response = await axios.post(`${API_URL}/auth/google`, payload);
      return response.data; // { token, user }
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.error = null;
      localStorage.removeItem('user_info');
      localStorage.removeItem('auth_token');
    },
    clearError: (state) => {
      state.error = null;
    },
    updateUser: (state, action: PayloadAction<Partial<UserInfo>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        localStorage.setItem('user_info', JSON.stringify(state.user));
      }
    }
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        localStorage.setItem('auth_token', action.payload.token);
        localStorage.setItem('user_info', JSON.stringify(action.payload.user));
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Register
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.token) {
          state.user = action.payload.user;
          state.token = action.payload.token;
          localStorage.setItem('auth_token', action.payload.token);
          localStorage.setItem('user_info', JSON.stringify(action.payload.user));
        } else {
          state.user = null;
          state.token = null;
          localStorage.removeItem('auth_token');
          localStorage.removeItem('user_info');
        }
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Google Login
      .addCase(googleLogin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(googleLogin.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.token) {
          state.user = action.payload.user;
          state.token = action.payload.token;
          localStorage.setItem('auth_token', action.payload.token);
          localStorage.setItem('user_info', JSON.stringify(action.payload.user));
        } else {
          state.user = null;
          state.token = null;
          localStorage.removeItem('auth_token');
          localStorage.removeItem('user_info');
        }
      })
      .addCase(googleLogin.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { logout, clearError, updateUser } = authSlice.actions;
export default authSlice.reducer;
