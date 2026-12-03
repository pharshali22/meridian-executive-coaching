-- Meridian Executive Coaching Platform — Initial PostgreSQL / Supabase Schema
-- Covers core MVP entities, constraints, indexes, and Row Level Security (RLS) policies.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('founder', 'coach', 'admin')) DEFAULT 'founder',
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'suspended')) DEFAULT 'active',
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. FOUNDER PROFILES
CREATE TABLE IF NOT EXISTS public.founder_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  designation TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  years_experience INTEGER NOT NULL DEFAULT 0 CHECK (years_experience >= 0 AND years_experience <= 70),
  leadership_challenges JSONB NOT NULL DEFAULT '[]'::jsonb,
  coaching_goals JSONB NOT NULL DEFAULT '[]'::jsonb,
  preferred_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  bio TEXT NOT NULL DEFAULT '',
  completion_pct INTEGER NOT NULL DEFAULT 0 CHECK (completion_pct >= 0 AND completion_pct <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. COACH PROFILES
CREATE TABLE IF NOT EXISTS public.coach_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  headline TEXT NOT NULL DEFAULT '',
  biography TEXT NOT NULL DEFAULT '',
  qualifications TEXT NOT NULL DEFAULT '',
  certifications TEXT NOT NULL DEFAULT '',
  years_experience INTEGER NOT NULL DEFAULT 0 CHECK (years_experience >= 0 AND years_experience <= 70),
  coaching_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  industries JSONB NOT NULL DEFAULT '[]'::jsonb,
  languages JSONB NOT NULL DEFAULT '[]'::jsonb,
  coaching_approach TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  approval_status TEXT NOT NULL CHECK (approval_status IN ('pending', 'approved', 'rejected', 'deactivated')) DEFAULT 'pending',
  rejection_reason TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. COACH EXPERTISE
CREATE TABLE IF NOT EXISTS public.coach_expertise (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID NOT NULL REFERENCES public.coach_profiles(id) ON DELETE CASCADE,
  area_name TEXT NOT NULL,
  proficiency_level TEXT NOT NULL CHECK (proficiency_level IN ('Core', 'Advanced', 'Executive Specialist')) DEFAULT 'Core',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coach_id, area_name)
);

-- 5. COACH AVAILABILITY
CREATE TABLE IF NOT EXISTS public.coach_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID NOT NULL REFERENCES public.coach_profiles(id) ON DELETE CASCADE,
  available_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (start_time < end_time)
);

-- 6. ASSESSMENTS
CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. ASSESSMENT QUESTIONS
CREATE TABLE IF NOT EXISTS public.assessment_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'Leadership',
    'Decision Making',
    'Communication',
    'Emotional Intelligence',
    'Conflict Management',
    'Board/Stakeholder Management'
  )),
  prompt TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. ASSESSMENT OPTIONS
CREATE TABLE IF NOT EXISTS public.assessment_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.assessment_questions(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  score_value INTEGER NOT NULL CHECK (score_value >= 1 AND score_value <= 5),
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 9. ASSESSMENT RESPONSES
CREATE TABLE IF NOT EXISTS public.assessment_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_id UUID NOT NULL,
  question_id UUID NOT NULL REFERENCES public.assessment_questions(id) ON DELETE CASCADE,
  option_id UUID NOT NULL REFERENCES public.assessment_options(id) ON DELETE CASCADE,
  score_value INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attempt_id, question_id)
);

-- 10. ASSESSMENT RESULTS
CREATE TABLE IF NOT EXISTS public.assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_id UUID NOT NULL UNIQUE,
  overall_score INTEGER NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  category_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  development_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_focus JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggested_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. LEADERSHIP MODULES
CREATE TABLE IF NOT EXISTS public.leadership_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  area TEXT NOT NULL CHECK (area IN ('Leadership Psychology', 'Board Navigation', 'Conflict Management')),
  summary TEXT NOT NULL DEFAULT '',
  estimated_minutes INTEGER NOT NULL DEFAULT 30,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. MODULE CONTENT
CREATE TABLE IF NOT EXISTS public.module_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id UUID NOT NULL REFERENCES public.leadership_modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('overview', 'lesson', 'checklist', 'reflection')),
  body_markdown TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. MODULE PROGRESS
CREATE TABLE IF NOT EXISTS public.module_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.leadership_modules(id) ON DELETE CASCADE,
  content_id UUID NOT NULL REFERENCES public.module_content(id) ON DELETE CASCADE,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  reflection_notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, content_id)
);

-- 14. SESSIONS
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  founder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  session_type TEXT NOT NULL DEFAULT 'Executive Coaching',
  focus_area TEXT NOT NULL DEFAULT 'Leadership Psychology',
  agenda TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Requested', 'Confirmed', 'Rejected', 'Completed', 'Cancelled')) DEFAULT 'Requested',
  cancellation_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (founder_id <> coach_id)
);

-- Prevent double-booking active sessions for the same coach/date/start_time
CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_no_double_booking
  ON public.sessions (coach_id, scheduled_date, start_time)
  WHERE status IN ('Requested', 'Confirmed');

-- 15. SESSION NOTES
CREATE TABLE IF NOT EXISTS public.session_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL UNIQUE REFERENCES public.sessions(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notes TEXT NOT NULL DEFAULT '',
  feedback TEXT NOT NULL DEFAULT '',
  action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  follow_up_recommendations TEXT NOT NULL DEFAULT '',
  is_shared_with_founder BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. GOALS
CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  founder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Leadership Psychology',
  target_metric TEXT NOT NULL DEFAULT '',
  deadline DATE,
  status TEXT NOT NULL CHECK (status IN ('Not Started', 'In Progress', 'Completed', 'Paused')) DEFAULT 'Not Started',
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. GOAL UPDATES
CREATE TABLE IF NOT EXISTS public.goal_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  previous_pct INTEGER NOT NULL,
  new_pct INTEGER NOT NULL,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system',
  link TEXT NOT NULL DEFAULT '/',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. PLATFORM SETTINGS
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_coach_profiles_status ON public.coach_profiles(approval_status);
CREATE INDEX IF NOT EXISTS idx_coach_availability_lookup ON public.coach_availability(coach_id, available_date);
CREATE INDEX IF NOT EXISTS idx_assessment_results_user ON public.assessment_results(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_founder ON public.sessions(founder_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_sessions_coach ON public.sessions(coach_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_goals_founder ON public.goals(founder_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- HELPER FUNCTION FOR RLS
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.founder_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_expertise ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leadership_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- RLS POLICIES
-- Profiles: users read/update own profile; admins read/update all; founders can read approved coach profiles
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR (role = 'coach' AND EXISTS (
      SELECT 1 FROM public.coach_profiles cp WHERE cp.user_id = profiles.id AND cp.approval_status = 'approved'
    ))
    OR (role = 'founder' AND EXISTS (
      SELECT 1 FROM public.sessions s WHERE s.founder_id = profiles.id AND s.coach_id = auth.uid()
    ))
  );

CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.current_user_role() = 'admin');

-- Founder Profiles
CREATE POLICY founder_profiles_select ON public.founder_profiles
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR EXISTS (SELECT 1 FROM public.sessions s WHERE s.founder_id = founder_profiles.user_id AND s.coach_id = auth.uid())
  );

CREATE POLICY founder_profiles_modify ON public.founder_profiles
  FOR ALL USING (user_id = auth.uid() OR public.current_user_role() = 'admin');

-- Coach Profiles: approved coaches visible to authenticated users; own profile visible to coach; all visible to admin
CREATE POLICY coach_profiles_select ON public.coach_profiles
  FOR SELECT USING (
    approval_status = 'approved'
    OR user_id = auth.uid()
    OR public.current_user_role() = 'admin'
  );

CREATE POLICY coach_profiles_modify ON public.coach_profiles
  FOR ALL USING (user_id = auth.uid() OR public.current_user_role() = 'admin');

-- Coach Expertise & Availability
CREATE POLICY coach_expertise_select ON public.coach_expertise
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.coach_profiles cp
      WHERE cp.id = coach_expertise.coach_id
        AND (cp.approval_status = 'approved' OR cp.user_id = auth.uid() OR public.current_user_role() = 'admin')
    )
  );

CREATE POLICY coach_expertise_modify ON public.coach_expertise
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.coach_profiles cp WHERE cp.id = coach_expertise.coach_id AND cp.user_id = auth.uid())
    OR public.current_user_role() = 'admin'
  );

CREATE POLICY coach_availability_select ON public.coach_availability
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.coach_profiles cp
      WHERE cp.id = coach_availability.coach_id
        AND (cp.approval_status = 'approved' OR cp.user_id = auth.uid() OR public.current_user_role() = 'admin')
    )
  );

CREATE POLICY coach_availability_modify ON public.coach_availability
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.coach_profiles cp WHERE cp.id = coach_availability.coach_id AND cp.user_id = auth.uid())
    OR public.current_user_role() = 'admin'
  );

-- Assessments & Questions (read by authenticated; written by admin)
CREATE POLICY assessments_read ON public.assessments FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY assessments_admin ON public.assessments FOR ALL USING (public.current_user_role() = 'admin');
CREATE POLICY questions_read ON public.assessment_questions FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY questions_admin ON public.assessment_questions FOR ALL USING (public.current_user_role() = 'admin');
CREATE POLICY options_read ON public.assessment_options FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY options_admin ON public.assessment_options FOR ALL USING (public.current_user_role() = 'admin');

-- Assessment Responses & Results (founder owns; coach sees only if booked session exists; admin sees all)
CREATE POLICY responses_owner ON public.assessment_responses
  FOR ALL USING (user_id = auth.uid() OR public.current_user_role() = 'admin');

CREATE POLICY results_select ON public.assessment_results
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR EXISTS (SELECT 1 FROM public.sessions s WHERE s.founder_id = assessment_results.user_id AND s.coach_id = auth.uid())
  );
CREATE POLICY results_insert ON public.assessment_results FOR INSERT WITH CHECK (user_id = auth.uid());

-- Modules & Content
CREATE POLICY modules_read ON public.leadership_modules FOR SELECT USING (is_published = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY modules_admin ON public.leadership_modules FOR ALL USING (public.current_user_role() = 'admin');
CREATE POLICY module_content_read ON public.module_content FOR SELECT USING (is_published = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY module_content_admin ON public.module_content FOR ALL USING (public.current_user_role() = 'admin');
CREATE POLICY module_progress_owner ON public.module_progress FOR ALL USING (user_id = auth.uid() OR public.current_user_role() = 'admin');

-- Sessions & Notes
CREATE POLICY sessions_access ON public.sessions
  FOR SELECT USING (founder_id = auth.uid() OR coach_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY sessions_insert ON public.sessions
  FOR INSERT WITH CHECK (founder_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY sessions_update ON public.sessions
  FOR UPDATE USING (founder_id = auth.uid() OR coach_id = auth.uid() OR public.current_user_role() = 'admin');

CREATE POLICY session_notes_select ON public.session_notes
  FOR SELECT USING (
    coach_id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR (is_shared_with_founder = TRUE AND EXISTS (
      SELECT 1 FROM public.sessions s WHERE s.id = session_notes.session_id AND s.founder_id = auth.uid()
    ))
  );
CREATE POLICY session_notes_coach_write ON public.session_notes
  FOR ALL USING (coach_id = auth.uid() OR public.current_user_role() = 'admin');

-- Goals & Goal Updates
CREATE POLICY goals_select ON public.goals
  FOR SELECT USING (
    founder_id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR EXISTS (SELECT 1 FROM public.sessions s WHERE s.founder_id = goals.founder_id AND s.coach_id = auth.uid())
  );
CREATE POLICY goals_modify ON public.goals FOR ALL USING (founder_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY goal_updates_access ON public.goal_updates
  FOR ALL USING (
    user_id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR EXISTS (SELECT 1 FROM public.goals g JOIN public.sessions s ON s.founder_id = g.founder_id WHERE g.id = goal_updates.goal_id AND s.coach_id = auth.uid())
  );

-- Notifications, Audit Logs, Settings
CREATE POLICY notifications_owner ON public.notifications FOR ALL USING (user_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY audit_logs_admin ON public.audit_logs FOR SELECT USING (public.current_user_role() = 'admin');
CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY settings_read ON public.platform_settings FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY settings_admin ON public.platform_settings FOR ALL USING (public.current_user_role() = 'admin');
