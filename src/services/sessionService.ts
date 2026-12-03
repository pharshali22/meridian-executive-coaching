import { apiRequest } from './apiClient';
import type { SessionItem, SessionStatus } from '../types';

export const sessionService = {
  list(): Promise<{ sessions: SessionItem[] }> {
    return apiRequest('/api/sessions');
  },

  book(payload: {
    coachId: string;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    timezone: string;
    sessionType: string;
    focusArea: string;
    agenda?: string;
  }): Promise<{ id: string; status: SessionStatus }> {
    return apiRequest('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateStatus(id: string, status: Exclude<SessionStatus, 'Requested'>, reason?: string): Promise<{ ok: boolean; status: SessionStatus }> {
    return apiRequest(`/api/sessions/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  },

  saveNotes(
    sessionId: string,
    payload: {
      notes: string;
      feedback?: string;
      actionItems?: string[];
      followUpRecommendations?: string;
      isSharedWithFounder?: boolean;
    },
  ): Promise<{ ok: boolean }> {
    return apiRequest(`/api/sessions/${encodeURIComponent(sessionId)}/notes`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};
