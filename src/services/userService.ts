import { authService } from './authService';
import type { UserProfile } from '../types';

export const userService = {
  async getCurrentProfile(): Promise<UserProfile | null> {
    const res = await authService.getSession();
    return res?.user ?? null;
  },
};
