import { apiRequest } from './apiClient';
import type { AccountStatus, AuditLogItem, CoachApprovalStatus } from '../types';

export interface AdminOverviewData {
  metrics: {
    totalFounders: number;
    totalCoaches: number;
    pendingCoaches: number;
    approvedCoaches: number;
    totalSessions: number;
    upcomingSessions: number;
    completedSessions: number;
    activeUsers: number;
    assessmentsCompleted: number;
    activeGoals: number;
  };
  charts: {
    sessionBreakdown: { name: string; count: number }[];
    roleBreakdown: { name: string; count: number }[];
  };
}

export const adminService = {
  getOverview(): Promise<AdminOverviewData> {
    return apiRequest('/api/admin/overview');
  },

  listUsers(params?: { q?: string; role?: string }): Promise<{ users: Record<string, unknown>[] }> {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.role) sp.set('role', params.role);
    const qs = sp.toString();
    return apiRequest(`/api/admin/users${qs ? `?${qs}` : ''}`);
  },

  updateUserStatus(userId: string, status: AccountStatus): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  listCoaches(): Promise<{ coaches: Record<string, unknown>[] }> {
    return apiRequest('/api/admin/coaches');
  },

  updateCoachApproval(
    userId: string,
    approvalStatus: CoachApprovalStatus,
    rejectionReason = '',
  ): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/coaches/${encodeURIComponent(userId)}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus, rejectionReason }),
    });
  },

  getAssessments(): Promise<{
    assessments: Record<string, unknown>[];
    questions: Record<string, unknown>[];
  }> {
    return apiRequest('/api/admin/assessments');
  },

  createAssessmentQuestion(payload: {
    assessmentId: string;
    category: string;
    prompt: string;
    options: { label: string; scoreValue: number }[];
  }): Promise<{ id: string }> {
    return apiRequest('/api/admin/assessments/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAssessmentQuestion(
    id: string,
    payload: { prompt?: string; category?: string; isActive?: boolean },
  ): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/assessments/questions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getModules(): Promise<{ modules: Record<string, unknown>[] }> {
    return apiRequest('/api/admin/modules');
  },

  createModuleContent(payload: {
    moduleId: string;
    title: string;
    contentType: 'overview' | 'lesson' | 'checklist' | 'reflection';
    bodyMarkdown: string;
    isPublished?: boolean;
  }): Promise<{ id: string }> {
    return apiRequest('/api/admin/modules/content', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateModuleContent(
    id: string,
    payload: { title?: string; bodyMarkdown?: string; isPublished?: boolean },
  ): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/modules/content/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteModuleContent(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/modules/content/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  listSessions(status = 'all'): Promise<{ sessions: Record<string, unknown>[] }> {
    return apiRequest(`/api/admin/sessions?status=${encodeURIComponent(status)}`);
  },

  getAuditLogs(): Promise<{ logs: AuditLogItem[] }> {
    return apiRequest('/api/admin/audit-logs');
  },

  getSettings(): Promise<{ settings: Record<string, unknown>; updatedAt: string | null }> {
    return apiRequest('/api/admin/settings');
  },

  updateSettings(payload: {
    platformName: string;
    requireCoachApproval: boolean;
    aiInsightsEnabled: boolean;
    defaultSessionDurationMinutes: number;
  }): Promise<{ ok: boolean; settings: Record<string, unknown> }> {
    return apiRequest('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};
