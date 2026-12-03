import { apiRequest } from './apiClient';
import type { LeadershipModule } from '../types';

export const contentService = {
  listModules(): Promise<{ modules: LeadershipModule[] }> {
    return apiRequest('/api/modules');
  },

  updateProgress(payload: {
    moduleId: string;
    contentId: string;
    completed: boolean;
    reflectionNotes?: string;
  }): Promise<{ ok: boolean }> {
    return apiRequest('/api/modules/progress', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
