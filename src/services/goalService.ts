import { apiRequest } from './apiClient';
import type { GoalItem, GoalStatus } from '../types';

export const goalService = {
  list(): Promise<{ goals: GoalItem[] }> {
    return apiRequest('/api/goals');
  },

  create(payload: {
    title: string;
    description?: string;
    category: string;
    targetMetric?: string;
    deadline?: string | null;
    status?: GoalStatus;
    progressPct?: number;
  }): Promise<{ id: string }> {
    return apiRequest('/api/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(
    id: string,
    payload: { progressPct: number; status: GoalStatus; note?: string },
  ): Promise<{ ok: boolean }> {
    return apiRequest(`/api/goals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/goals/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
