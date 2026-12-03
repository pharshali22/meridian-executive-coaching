import { apiRequest } from './apiClient';
import type { AssessmentQuestion, AssessmentResult } from '../types';

export const assessmentService = {
  getActive(): Promise<{
    assessment: { id: string; title: string; description: string; version: number };
    questions: AssessmentQuestion[];
  }> {
    return apiRequest('/api/assessments/active');
  },

  submit(payload: {
    assessmentId: string;
    answers: { questionId: string; optionId: string }[];
  }): Promise<AssessmentResult> {
    return apiRequest('/api/assessments/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getResults(): Promise<{ results: AssessmentResult[] }> {
    return apiRequest('/api/assessments/results');
  },
};
