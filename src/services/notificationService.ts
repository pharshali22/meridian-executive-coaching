import { apiRequest } from './apiClient';
import type { NotificationItem } from '../types';

export const notificationService = {
  list(): Promise<{ notifications: NotificationItem[] }> {
    return apiRequest('/api/notifications');
  },

  markRead(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },

  markAllRead(): Promise<{ ok: boolean }> {
    return apiRequest('/api/notifications/read-all', {
      method: 'POST',
    });
  },
};
