import { apiRequest, setAuthToken } from './apiClient';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { UserProfile } from '../types';

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface AdminStatusResponse {
  adminExists: boolean;
  envPasscodeConfigured: boolean;
  demoSeedEnabled: boolean;
}

export const authService = {
  async getAdminStatus(): Promise<AdminStatusResponse> {
    return apiRequest<AdminStatusResponse>('/api/auth/admin-status', { timeoutMs: 5000 });
  },

  async claimAdmin(payload: { email: string; password: string; fullName: string }): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/admin-claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  async register(payload: {
    email: string;
    password: string;
    fullName: string;
    role: 'founder' | 'coach';
  }): Promise<AuthResponse> {
    if (import.meta.env.VITE_DATA_PROVIDER === 'supabase' && isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: { data: { full_name: payload.fullName, role: payload.role } },
      });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error('Registration did not return a user.');
      return {
        token: data.session?.access_token || '',
        user: {
          id: data.user.id,
          email: data.user.email || payload.email,
          fullName: payload.fullName,
          avatarUrl: '',
          role: payload.role,
          status: 'active',
          onboardingCompleted: false,
        },
      };
    }

    const res = await apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    if (import.meta.env.VITE_DATA_PROVIDER === 'supabase' && isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword(payload);
      if (error) throw new Error(error.message);
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
      return {
        token: data.session.access_token,
        user: {
          id: data.user.id,
          email: data.user.email || payload.email,
          fullName: profile?.full_name || '',
          avatarUrl: profile?.avatar_url || '',
          role: profile?.role || 'founder',
          status: profile?.status || 'active',
          onboardingCompleted: Boolean(profile?.onboarding_completed),
        },
      };
    }

    const res = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  async loginWithAdminKey(passcode: string): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/admin-key-login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    setAuthToken(res.token);
    return res;
  },

  async demoLogin(email: string): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    setAuthToken(res.token);
    return res;
  },

  async resetPassword(email: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getSession(): Promise<{ user: UserProfile } | null> {
    try {
      return await apiRequest<{ user: UserProfile }>('/api/auth/session', { timeoutMs: 5000 });
    } catch {
      return null;
    }
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },
};
