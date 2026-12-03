import { apiRequest } from './apiClient';
import type { AssessmentResult, CoachDiscoveryItem, FounderProfile, GoalItem, SessionItem, UserProfile } from '../types';

export interface FounderDashboardData {
  profile: UserProfile;
  completionPct: number;
  hasAssessment: boolean;
  latestAssessment: AssessmentResult | null;
  upcomingSessions: SessionItem[];
  goals: GoalItem[];
  completedModulesCount: number;
  recommendedCoaches: {
    userId: string;
    fullName: string;
    avatarUrl: string;
    headline: string;
    coachingAreas: string[];
    yearsExperience: number;
    matchScore: number;
    matchExplanation: string;
  }[];
}

export interface FounderProgressData {
  activeGoalsCount: number;
  completedGoalsCount: number;
  averageGoalProgress: number;
  completedSessions: number;
  assessmentHistory: {
    id: string;
    overallScore: number;
    categoryScores: { category: string; percentage: number }[];
    completedAt: string;
  }[];
  moduleProgress: {
    moduleId: string;
    title: string;
    area: string;
    totalItems: number;
    completedItems: number;
    percentage: number;
  }[];
  goals: GoalItem[];
}

export const founderService = {
  getProfile(): Promise<{ profile: UserProfile; founderProfile: FounderProfile | null }> {
    return apiRequest('/api/founder/profile');
  },

  saveProfile(payload: {
    fullName: string;
    avatarUrl?: string;
    designation: string;
    company: string;
    industry: string;
    yearsExperience: number;
    leadershipChallenges: string[];
    coachingGoals: string[];
    preferredAreas: string[];
    bio?: string;
  }): Promise<{ user: UserProfile; completionPct: number }> {
    return apiRequest('/api/founder/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getDashboard(): Promise<FounderDashboardData> {
    return apiRequest('/api/founder/dashboard');
  },

  getProgress(): Promise<FounderProgressData> {
    return apiRequest('/api/founder/progress');
  },

  getCoachMatchList(params?: { q?: string; focus?: string }): Promise<{ coaches: CoachDiscoveryItem[] }> {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.focus) sp.set('focus', params.focus);
    const qs = sp.toString();
    return apiRequest(`/api/coaches${qs ? `?${qs}` : ''}`);
  },
};
