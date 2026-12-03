export type UserRole = 'founder' | 'coach' | 'admin';
export type AccountStatus = 'active' | 'inactive' | 'suspended';
export type CoachApprovalStatus = 'pending' | 'approved' | 'rejected' | 'deactivated';
export type SessionStatus = 'Requested' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled';
export type GoalStatus = 'Not Started' | 'In Progress' | 'Completed' | 'Paused';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  role: UserRole;
  status: AccountStatus;
  onboardingCompleted: boolean;
  isDemo?: boolean;
  createdAt?: string;
}

export interface FounderProfile {
  id: string;
  designation: string;
  company: string;
  industry: string;
  yearsExperience: number;
  leadershipChallenges: string[];
  coachingGoals: string[];
  preferredAreas: string[];
  bio: string;
  completionPct: number;
}

export interface CoachExpertiseItem {
  id?: string;
  area_name: string;
  proficiency_level: string;
}

export interface CoachAvailabilitySlot {
  id: string;
  available_date: string;
  start_time: string;
  end_time: string;
  timezone: string;
  is_available: number | boolean;
}

export interface CoachDiscoveryItem {
  coachProfileId: string;
  userId: string;
  fullName: string;
  avatarUrl: string;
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
  rejectionReason?: string;
  expertise: CoachExpertiseItem[];
  availability: CoachAvailabilitySlot[];
  matchScore?: number;
  matchReasons?: string[];
  matchExplanation?: string;
}

export interface CategoryScore {
  category: string;
  score: number;
  maxScore: number;
  percentage: number;
  questionCount: number;
}

export interface AssessmentResult {
  id: string;
  assessmentId: string;
  attemptId: string;
  overallScore: number;
  categoryScores: CategoryScore[];
  strengths: string[];
  developmentAreas: string[];
  recommendedFocus: string[];
  suggestedTopics: string[];
  completedAt: string;
}

export interface AssessmentOption {
  id: string;
  label: string;
  score_value: number;
  sort_order: number;
}

export interface AssessmentQuestion {
  id: string;
  assessment_id: string;
  category: string;
  prompt: string;
  sort_order: number;
  is_active: number;
  options: AssessmentOption[];
}

export interface ModuleContentItem {
  id: string;
  title: string;
  contentType: 'overview' | 'lesson' | 'checklist' | 'reflection';
  bodyMarkdown: string;
  sortOrder: number;
  completed: boolean;
  reflectionNotes: string;
}

export interface LeadershipModule {
  id: string;
  slug: string;
  title: string;
  area: 'Leadership Psychology' | 'Board Navigation' | 'Conflict Management';
  summary: string;
  estimatedMinutes: number;
  items: ModuleContentItem[];
  completedCount: number;
  totalCount: number;
  completionPct: number;
}

export interface SessionNote {
  id: string;
  notes: string;
  feedback: string;
  actionItems: string[];
  followUpRecommendations: string;
  isSharedWithFounder: boolean;
  updatedAt: string;
}

export interface SessionItem {
  id: string;
  founder_id: string;
  coach_id: string;
  coach_name?: string;
  coach_avatar?: string;
  coach_headline?: string;
  founder_name?: string;
  founder_avatar?: string;
  founder_designation?: string;
  founder_company?: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  timezone: string;
  session_type: string;
  focus_area: string;
  agenda: string;
  status: SessionStatus;
  cancellation_reason?: string;
  sessionNote?: SessionNote | null;
  clientContext?: {
    challenges: string[];
    latestAssessment: {
      overallScore: number;
      developmentAreas: string[];
      strengths: string[];
    } | null;
    goals: {
      id: string;
      title: string;
      category: string;
      status: GoalStatus;
      progress_pct: number;
    }[];
  } | null;
}

export interface GoalUpdateItem {
  id: string;
  previous_pct: number;
  new_pct: number;
  status: GoalStatus;
  note: string;
  created_at: string;
}

export interface GoalItem {
  id: string;
  founder_id: string;
  title: string;
  description: string;
  category: string;
  target_metric: string;
  deadline: string | null;
  status: GoalStatus;
  progress_pct: number;
  created_at: string;
  updated_at: string;
  updates?: GoalUpdateItem[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  link: string;
  is_read: number | boolean;
  created_at: string;
}

export interface AiInsights {
  available: boolean;
  provider: string;
  disclaimer: string;
  suggestedFocusAreas: string[];
  reflectionQuestions: string[];
  suggestedActivities: string[];
  coachingTopics: string[];
  error?: string;
}

export interface AuditLogItem {
  id: string;
  actor_id: string | null;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}
