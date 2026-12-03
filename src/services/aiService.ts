import { apiRequest } from './apiClient';
import type { AiInsights } from '../types';

export const aiService = {
  getInsights(): Promise<AiInsights> {
    return apiRequest('/api/ai/insights', { method: 'POST', body: JSON.stringify({}) });
  },
};
