import { apiRequest } from './apiClient';
import type {
  CoachApprovalStatus,
  CoachAvailabilitySlot,
  CoachDiscoveryItem,
  CoachExpertiseItem,
  SessionItem,
  UserProfile,
} from '../types';

export interface CoachProfileData {
  id: string;
  headline: string;
  biography: string;
  qualifications: string;
  certifications: string;
  yearsExperience: number;
  coachingAreas: string[];
  industries: string[];
  languages: string[];
  coachingApproach: string;
  timezone: string;
  approvalStatus: CoachApprovalStatus;
  rejectionReason: string;
  expertise: CoachExpertiseItem[];
}

export interface CoachDashboardData {
  profile: UserProfile;
  approvalStatus: CoachApprovalStatus;
  rejectionReason: string;
  headline: string;
  upcomingSessions: SessionItem[];
  completedSessionsCount: number;
  pendingRequestsCount: number;
  openAvailabilitySlots: number;
}

export const coachService = {
  discover(params?: { q?: string; focus?: string }): Promise<{ coaches: CoachDiscoveryItem[] }> {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.focus) sp.set('focus', params.focus);
    const qs = sp.toString();
    return apiRequest(`/api/coaches${qs ? `?${qs}` : ''}`);
  },

  getById(userId: string): Promise<{ coach: CoachDiscoveryItem }> {
    return apiRequest(`/api/coaches/${encodeURIComponent(userId)}`);
  },

  getMyProfile(): Promise<{ profile: UserProfile; coachProfile: CoachProfileData | null }> {
    return apiRequest('/api/coach/profile');
  },

  saveMyProfile(payload: {
    fullName: string;
    avatarUrl?: string;
    headline: string;
    biography: string;
    qualifications: string;
    certifications?: string;
    yearsExperience: number;
    coachingAreas: string[];
    industries: string[];
    languages: string[];
    coachingApproach: string;
    timezone: string;
    expertiseAreas: { areaName: string; proficiencyLevel: string }[];
    submitForApproval?: boolean;
  }): Promise<{ user: UserProfile; approvalStatus: CoachApprovalStatus }> {
    return apiRequest('/api/coach/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getAvailability(): Promise<{ slots: CoachAvailabilitySlot[] }> {
    return apiRequest('/api/coach/availability');
  },

  addAvailability(payload: {
    availableDate: string;
    startTime: string;
    endTime: string;
    timezone: string;
    isAvailable?: boolean;
  }): Promise<CoachAvailabilitySlot> {
    return apiRequest('/api/coach/availability', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteAvailability(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/coach/availability/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getDashboard(): Promise<CoachDashboardData> {
    return apiRequest('/api/coach/dashboard');
  },
};
