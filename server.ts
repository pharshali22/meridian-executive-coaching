import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db, initializeDatabase } from './server/db.ts';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  requireRole,
  sanitizeErrorMessage,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
  type UserRole,
} from './server/security.ts';
import { calculateAssessmentResult, matchCoachesForFounder } from './server/scoring.ts';
import { generateLeadershipInsights } from './server/ai.ts';

initializeDatabase();

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

// Helper utilities
function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function createNotification(userId: string, title: string, message: string, category: string, link = '/'): void {
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, message, category, link, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
  ).run(crypto.randomUUID(), userId, title, message, category, link);
}

function recordAuditLog(
  actorId: string | null,
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  metadata: Record<string, unknown> = {},
): void {
  db.prepare(
    'INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, metadata) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(crypto.randomUUID(), actorId, actorEmail, action, targetType, targetId, JSON.stringify(metadata));
}

function computeFounderCompletionPct(data: {
  fullName: string;
  designation: string;
  company: string;
  industry: string;
  yearsExperience: number;
  challenges: string[];
  goals: string[];
  preferredAreas: string[];
}): number {
  let score = 0;
  if (data.fullName.trim()) score += 15;
  if (data.designation.trim()) score += 15;
  if (data.company.trim()) score += 15;
  if (data.industry.trim()) score += 10;
  if (data.yearsExperience > 0) score += 10;
  if (data.challenges.length > 0) score += 15;
  if (data.goals.length > 0) score += 10;
  if (data.preferredAreas.length > 0) score += 10;
  return Math.min(100, score);
}

function getProfileSummary(userId: string) {
  const row = db
    .prepare(
      'SELECT id, email, full_name, avatar_url, role, status, onboarding_completed, is_demo, created_at FROM profiles WHERE id = ?',
    )
    .get(userId) as
    | {
        id: string;
        email: string;
        full_name: string;
        avatar_url: string;
        role: UserRole;
        status: string;
        onboarding_completed: number;
        is_demo: number;
        created_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    role: row.role,
    status: row.status,
    onboardingCompleted: Boolean(row.onboarding_completed),
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

// ==================== AUTH ROUTES ====================

app.get('/api/auth/admin-status', (_req, res) => {
  const adminRow = db.prepare("SELECT id, email FROM profiles WHERE role = 'admin' LIMIT 1").get() as
    | { id: string; email: string }
    | undefined;
  const hasEnvPasscode = Boolean(process.env.ADMIN_ACCESS_KEY && process.env.ADMIN_ACCESS_KEY.trim().length > 0);
  res.json({
    adminExists: Boolean(adminRow),
    envPasscodeConfigured: hasEnvPasscode,
    demoSeedEnabled: process.env.ALLOW_DEMO_SEED !== 'false',
  });
});

app.post('/api/auth/admin-claim', (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(8, 'Password must be at least 8 characters.'),
      fullName: z.string().min(2, 'Full name is required.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
      return;
    }

    const existingAdmin = db.prepare("SELECT id FROM profiles WHERE role = 'admin' LIMIT 1").get();
    if (existingAdmin) {
      res.status(409).json({ error: 'Administrator account has already been claimed. Please sign in.' });
      return;
    }

    const emailLower = parsed.data.email.trim().toLowerCase();
    const existingEmail = db.prepare('SELECT id FROM profiles WHERE email = ?').get(emailLower);
    if (existingEmail) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const adminId = crypto.randomUUID();
    const passwordHash = hashPassword(parsed.data.password);
    db.prepare(
      'INSERT INTO profiles (id, email, password_hash, full_name, avatar_url, role, status, onboarding_completed, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)',
    ).run(adminId, emailLower, passwordHash, parsed.data.fullName.trim(), '', 'admin', 'active');

    recordAuditLog(adminId, emailLower, 'admin_claimed', 'profile', adminId, { fullName: parsed.data.fullName });

    const token = signSessionToken({ userId: adminId, email: emailLower, role: 'admin' });
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: getProfileSummary(adminId) });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to initialize administrator account.') });
  }
});

app.post('/api/auth/register', (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email('Valid email is required.'),
      password: z.string().min(8, 'Password must be at least 8 characters.'),
      fullName: z.string().min(2, 'Full name is required.'),
      role: z.enum(['founder', 'coach']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
      return;
    }

    const emailLower = parsed.data.email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM profiles WHERE email = ?').get(emailLower);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(parsed.data.password);
    const fullName = parsed.data.fullName.trim();
    const role = parsed.data.role;

    db.prepare(
      'INSERT INTO profiles (id, email, password_hash, full_name, avatar_url, role, status, onboarding_completed, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)',
    ).run(userId, emailLower, passwordHash, fullName, '', role, 'active');

    if (role === 'founder') {
      db.prepare('INSERT INTO founder_profiles (id, user_id, completion_pct) VALUES (?, ?, ?)').run(
        crypto.randomUUID(),
        userId,
        15,
      );
      createNotification(
        userId,
        'Welcome to Meridian Executive',
        'Complete your executive onboarding profile and baseline leadership diagnostic to unlock tailored coach matches.',
        'onboarding',
        '/onboarding',
      );
    } else {
      db.prepare(
        "INSERT INTO coach_profiles (id, user_id, approval_status) VALUES (?, ?, 'pending')",
      ).run(crypto.randomUUID(), userId);
      createNotification(
        userId,
        'Coach Application Initialized',
        'Complete your executive coaching profile and submit it for administrator approval.',
        'coach_status',
        '/coach/onboarding',
      );
    }

    const token = signSessionToken({ userId, email: emailLower, role });
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: getProfileSummary(userId) });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Registration failed.') });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const emailLower = parsed.data.email.trim().toLowerCase();
    const userRow = db
      .prepare('SELECT id, email, password_hash, role, status FROM profiles WHERE email = ?')
      .get(emailLower) as
      | { id: string; email: string; password_hash: string; role: UserRole; status: string }
      | undefined;

    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (userRow.status !== 'active') {
      res.status(403).json({ error: `Account is currently ${userRow.status}. Contact an administrator.` });
      return;
    }

    const token = signSessionToken({ userId: userRow.id, email: userRow.email, role: userRow.role });
    setSessionCookie(req, res, token);
    res.json({ token, user: getProfileSummary(userRow.id) });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Sign in failed.') });
  }
});

app.post('/api/auth/admin-key-login', (req, res) => {
  try {
    const configuredKey = process.env.ADMIN_ACCESS_KEY?.trim();
    if (!configuredKey) {
      res.status(404).json({ error: 'Environment admin key is not configured.' });
      return;
    }
    const { passcode } = req.body as { passcode?: string };
    if (!passcode || passcode.length !== configuredKey.length) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    const match = crypto.timingSafeEqual(Buffer.from(passcode), Buffer.from(configuredKey));
    if (!match) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }

    let adminRow = db.prepare("SELECT id, email FROM profiles WHERE role = 'admin' LIMIT 1").get() as
      | { id: string; email: string }
      | undefined;
    if (!adminRow) {
      const adminId = crypto.randomUUID();
      const email = 'admin@meridian.exec';
      db.prepare(
        'INSERT INTO profiles (id, email, password_hash, full_name, role, status, onboarding_completed, is_demo) VALUES (?, ?, ?, ?, ?, ?, 1, 0)',
      ).run(adminId, email, hashPassword(crypto.randomBytes(32).toString('hex')), 'Platform Administrator', 'admin', 'active');
      adminRow = { id: adminId, email };
    }

    const token = signSessionToken({ userId: adminRow.id, email: adminRow.email, role: 'admin' });
    setSessionCookie(req, res, token);
    res.json({ token, user: getProfileSummary(adminRow.id) });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Administrator sign in failed.') });
  }
});

// Development sample switcher strictly for non-admin sample accounts
app.post('/api/auth/demo-login', (req, res) => {
  try {
    if (process.env.ALLOW_DEMO_SEED === 'false' || process.env.NODE_ENV === 'production') {
      res.status(403).json({ error: 'Demo sample access is disabled in production.' });
      return;
    }
    const schema = z.object({ email: z.string().email() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid sample email required.' });
      return;
    }
    const row = db
      .prepare("SELECT id, email, role, status FROM profiles WHERE email = ? AND is_demo = 1 AND role != 'admin'")
      .get(parsed.data.email.trim().toLowerCase()) as
      | { id: string; email: string; role: UserRole; status: string }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Sample account not found.' });
      return;
    }
    if (row.status !== 'active') {
      res.status(403).json({ error: `Account is currently ${row.status}.` });
      return;
    }
    const token = signSessionToken({ userId: row.id, email: row.email, role: row.role });
    setSessionCookie(req, res, token);
    res.json({ token, user: getProfileSummary(row.id) });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Sample sign in failed.') });
  }
});

app.post('/api/auth/reset-password', (req, res) => {
  const schema = z.object({ email: z.string().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  // Always return a non-enumerating confirmation
  res.json({
    message: 'If an account matches that email, password reset instructions have been issued.',
  });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
      return;
    }
    const user = db.prepare('SELECT password_hash FROM profiles WHERE id = ?').get(req.auth!.userId) as
      | { password_hash: string }
      | undefined;
    if (!user || !verifyPassword(parsed.data.currentPassword, user.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    db.prepare("UPDATE profiles SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      hashPassword(parsed.data.newPassword),
      req.auth!.userId,
    );
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to update password.') });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = getProfileSummary(req.auth!.userId);
  if (!user || user.status !== 'active') {
    res.status(401).json({ error: 'Session is no longer valid.' });
    return;
  }
  res.json({ user });
});

// ==================== FOUNDER ROUTES ====================

app.get('/api/founder/profile', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  const profile = getProfileSummary(req.auth!.userId);
  const fp = db
    .prepare('SELECT * FROM founder_profiles WHERE user_id = ?')
    .get(req.auth!.userId) as Record<string, unknown> | undefined;

  res.json({
    profile,
    founderProfile: fp
      ? {
          id: fp.id,
          designation: fp.designation,
          company: fp.company,
          industry: fp.industry,
          yearsExperience: fp.years_experience,
          leadershipChallenges: safeJsonParse<string[]>(fp.leadership_challenges, []),
          coachingGoals: safeJsonParse<string[]>(fp.coaching_goals, []),
          preferredAreas: safeJsonParse<string[]>(fp.preferred_areas, []),
          bio: fp.bio,
          completionPct: fp.completion_pct,
        }
      : null,
  });
});

app.put('/api/founder/profile', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2, 'Full name is required.'),
      avatarUrl: z.string().max(500).optional().default(''),
      designation: z.string().min(2, 'Designation / Title is required.'),
      company: z.string().min(2, 'Company name is required.'),
      industry: z.string().min(2, 'Industry is required.'),
      yearsExperience: z.coerce.number().int().min(0).max(60),
      leadershipChallenges: z.array(z.string()).min(1, 'Select at least one leadership challenge.'),
      coachingGoals: z.array(z.string()).min(1, 'Add at least one coaching goal.'),
      preferredAreas: z.array(z.string()).min(1, 'Select at least one coaching area.'),
      bio: z.string().max(1500).optional().default(''),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
      return;
    }

    const d = parsed.data;
    const completionPct = computeFounderCompletionPct({
      fullName: d.fullName,
      designation: d.designation,
      company: d.company,
      industry: d.industry,
      yearsExperience: d.yearsExperience,
      challenges: d.leadershipChallenges,
      goals: d.coachingGoals,
      preferredAreas: d.preferredAreas,
    });
    const onboardingCompleted = completionPct >= 80 ? 1 : 0;

    db.prepare(
      "UPDATE profiles SET full_name = ?, avatar_url = ?, onboarding_completed = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(d.fullName.trim(), d.avatarUrl.trim(), onboardingCompleted, req.auth!.userId);

    const existing = db.prepare('SELECT id FROM founder_profiles WHERE user_id = ?').get(req.auth!.userId);
    if (existing) {
      db.prepare(
        `UPDATE founder_profiles
         SET designation = ?, company = ?, industry = ?, years_experience = ?, leadership_challenges = ?, coaching_goals = ?, preferred_areas = ?, bio = ?, completion_pct = ?, updated_at = datetime('now')
         WHERE user_id = ?`,
      ).run(
        d.designation.trim(),
        d.company.trim(),
        d.industry.trim(),
        d.yearsExperience,
        JSON.stringify(d.leadershipChallenges),
        JSON.stringify(d.coachingGoals),
        JSON.stringify(d.preferredAreas),
        d.bio.trim(),
        completionPct,
        req.auth!.userId,
      );
    } else {
      db.prepare(
        `INSERT INTO founder_profiles (id, user_id, designation, company, industry, years_experience, leadership_challenges, coaching_goals, preferred_areas, bio, completion_pct)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        crypto.randomUUID(),
        req.auth!.userId,
        d.designation.trim(),
        d.company.trim(),
        d.industry.trim(),
        d.yearsExperience,
        JSON.stringify(d.leadershipChallenges),
        JSON.stringify(d.coachingGoals),
        JSON.stringify(d.preferredAreas),
        d.bio.trim(),
        completionPct,
      );
    }

    res.json({
      user: getProfileSummary(req.auth!.userId),
      completionPct,
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to save founder profile.') });
  }
});

app.get('/api/founder/dashboard', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.auth!.userId;
    const profile = getProfileSummary(userId);
    const fp = db.prepare('SELECT * FROM founder_profiles WHERE user_id = ?').get(userId) as
      | Record<string, unknown>
      | undefined;

    const latestResult = db
      .prepare('SELECT * FROM assessment_results WHERE user_id = ? ORDER BY completed_at DESC LIMIT 1')
      .get(userId) as Record<string, unknown> | undefined;

    const upcomingSessions = db
      .prepare(
        `SELECT s.*, p.full_name AS coach_name, p.avatar_url AS coach_avatar, cp.headline AS coach_headline
         FROM sessions s
         JOIN profiles p ON p.id = s.coach_id
         LEFT JOIN coach_profiles cp ON cp.user_id = s.coach_id
         WHERE s.founder_id = ? AND s.status IN ('Requested', 'Confirmed')
         ORDER BY s.scheduled_date ASC, s.start_time ASC
         LIMIT 5`,
      )
      .all(userId);

    const goals = db
      .prepare('SELECT * FROM goals WHERE founder_id = ? ORDER BY updated_at DESC')
      .all(userId) as Record<string, unknown>[];

    const completedModulesCount = (
      db
        .prepare(
          `SELECT COUNT(DISTINCT module_id) AS cnt FROM module_progress WHERE user_id = ? AND completed = 1`,
        )
        .get(userId) as { cnt: number }
    ).cnt;

    const approvedCoaches = db
      .prepare(
        `SELECT p.id AS user_id, p.full_name, p.avatar_url, cp.id AS coach_profile_id, cp.headline, cp.years_experience, cp.coaching_areas, cp.timezone
         FROM coach_profiles cp
         JOIN profiles p ON p.id = cp.user_id
         WHERE cp.approval_status = 'approved' AND p.status = 'active'`,
      )
      .all() as Record<string, unknown>[];

    const candidates = approvedCoaches.map((c) => {
      const expRows = db
        .prepare('SELECT area_name FROM coach_expertise WHERE coach_id = ?')
        .all(c.coach_profile_id as string) as { area_name: string }[];
      const availRow = db
        .prepare(
          "SELECT id FROM coach_availability WHERE coach_id = ? AND is_available = 1 AND available_date >= date('now') LIMIT 1",
        )
        .get(c.coach_profile_id as string);
      return {
        userId: c.user_id as string,
        fullName: c.full_name as string,
        coachingAreas: safeJsonParse<string[]>(c.coaching_areas, []),
        expertiseAreas: expRows.map((e) => e.area_name),
        hasUpcomingAvailability: Boolean(availRow),
        yearsExperience: Number(c.years_experience || 0),
      };
    });

    const developmentAreas = latestResult ? safeJsonParse<string[]>(latestResult.development_areas, []) : [];
    const challenges = fp ? safeJsonParse<string[]>(fp.leadership_challenges, []) : [];
    const preferredAreas = fp ? safeJsonParse<string[]>(fp.preferred_areas, []) : [];

    const matches = matchCoachesForFounder({ challenges, preferredAreas, developmentAreas }, candidates);
    const recommendedCoaches = matches.slice(0, 3).map((m) => {
      const coachRow = approvedCoaches.find((c) => c.user_id === m.coachUserId)!;
      return {
        userId: m.coachUserId,
        fullName: coachRow.full_name,
        avatarUrl: coachRow.avatar_url,
        headline: coachRow.headline,
        coachingAreas: safeJsonParse<string[]>(coachRow.coaching_areas, []),
        yearsExperience: coachRow.years_experience,
        matchScore: m.score,
        matchExplanation: m.explanation,
      };
    });

    res.json({
      profile,
      completionPct: fp ? Number(fp.completion_pct) : 0,
      hasAssessment: Boolean(latestResult),
      latestAssessment: latestResult
        ? {
            id: latestResult.id,
            overallScore: latestResult.overall_score,
            categoryScores: safeJsonParse(latestResult.category_scores, []),
            strengths: safeJsonParse(latestResult.strengths, []),
            developmentAreas,
            recommendedFocus: safeJsonParse(latestResult.recommended_focus, []),
            completedAt: latestResult.completed_at,
          }
        : null,
      upcomingSessions,
      goals,
      completedModulesCount,
      recommendedCoaches,
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to load dashboard.') });
  }
});

app.get('/api/founder/progress', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.auth!.userId;
    const goals = db.prepare('SELECT * FROM goals WHERE founder_id = ? ORDER BY created_at DESC').all(userId) as Record<
      string,
      unknown
    >[];
    const results = db
      .prepare('SELECT id, overall_score, category_scores, completed_at FROM assessment_results WHERE user_id = ? ORDER BY completed_at ASC')
      .all(userId) as Record<string, unknown>[];

    const completedSessions = (
      db.prepare("SELECT COUNT(*) AS cnt FROM sessions WHERE founder_id = ? AND status = 'Completed'").get(userId) as {
        cnt: number;
      }
    ).cnt;

    const modules = db
      .prepare('SELECT id, title, area FROM leadership_modules WHERE is_published = 1 ORDER BY sort_order')
      .all() as { id: string; title: string; area: string }[];

    const moduleProgress = modules.map((m) => {
      const totalItems = (
        db.prepare('SELECT COUNT(*) AS cnt FROM module_content WHERE module_id = ? AND is_published = 1').get(m.id) as {
          cnt: number;
        }
      ).cnt;
      const doneItems = (
        db
          .prepare('SELECT COUNT(*) AS cnt FROM module_progress WHERE user_id = ? AND module_id = ? AND completed = 1')
          .get(userId, m.id) as { cnt: number }
      ).cnt;
      return {
        moduleId: m.id,
        title: m.title,
        area: m.area,
        totalItems,
        completedItems: doneItems,
        percentage: totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0,
      };
    });

    res.json({
      activeGoalsCount: goals.filter((g) => g.status === 'In Progress' || g.status === 'Not Started').length,
      completedGoalsCount: goals.filter((g) => g.status === 'Completed').length,
      averageGoalProgress:
        goals.length > 0 ? Math.round(goals.reduce((s, g) => s + Number(g.progress_pct || 0), 0) / goals.length) : 0,
      completedSessions,
      assessmentHistory: results.map((r) => ({
        id: r.id,
        overallScore: r.overall_score,
        categoryScores: safeJsonParse(r.category_scores, []),
        completedAt: r.completed_at,
      })),
      moduleProgress,
      goals,
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to load progress metrics.') });
  }
});

// ==================== ASSESSMENT ROUTES ====================

app.get('/api/assessments/active', requireAuth, (_req, res) => {
  try {
    const assessment = db.prepare('SELECT * FROM assessments WHERE is_active = 1 ORDER BY version DESC LIMIT 1').get() as
      | Record<string, unknown>
      | undefined;
    if (!assessment) {
      res.status(404).json({ error: 'No active assessment found.' });
      return;
    }

    const questions = db
      .prepare('SELECT * FROM assessment_questions WHERE assessment_id = ? AND is_active = 1 ORDER BY sort_order ASC')
      .all(assessment.id as string) as Record<string, unknown>[];

    const enrichedQuestions = questions.map((q) => {
      const options = db
        .prepare('SELECT id, label, score_value, sort_order FROM assessment_options WHERE question_id = ? ORDER BY sort_order ASC')
        .all(q.id as string);
      return { ...q, options };
    });

    res.json({ assessment, questions: enrichedQuestions });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to load assessment.') });
  }
});

app.post('/api/assessments/submit', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      assessmentId: z.string().min(1),
      answers: z
        .array(
          z.object({
            questionId: z.string().min(1),
            optionId: z.string().min(1),
          }),
        )
        .min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please answer all assessment questions before submitting.' });
      return;
    }

    const activeQuestions = db
      .prepare('SELECT id, category FROM assessment_questions WHERE assessment_id = ? AND is_active = 1')
      .all(parsed.data.assessmentId) as { id: string; category: string }[];

    if (activeQuestions.length === 0) {
      res.status(404).json({ error: 'Assessment has no active questions.' });
      return;
    }

    const answerMap = new Map(parsed.data.answers.map((a) => [a.questionId, a.optionId]));
    const missing = activeQuestions.filter((q) => !answerMap.has(q.id));
    if (missing.length > 0) {
      res.status(400).json({ error: `Please complete all ${activeQuestions.length} questions before submitting.` });
      return;
    }

    const attemptId = crypto.randomUUID();
    const userId = req.auth!.userId;
    const calcInputs: { category: string; scoreValue: number; maxOptionScore: number }[] = [];

    const insResp = db.prepare(
      'INSERT INTO assessment_responses (id, assessment_id, user_id, attempt_id, question_id, option_id, score_value) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );

    for (const q of activeQuestions) {
      const optionId = answerMap.get(q.id)!;
      const opt = db
        .prepare('SELECT id, score_value FROM assessment_options WHERE id = ? AND question_id = ?')
        .get(optionId, q.id) as { id: string; score_value: number } | undefined;
      if (!opt) {
        res.status(400).json({ error: 'Invalid option selected for assessment question.' });
        return;
      }
      const maxOpt = db
        .prepare('SELECT MAX(score_value) AS max_score FROM assessment_options WHERE question_id = ?')
        .get(q.id) as { max_score: number };

      insResp.run(crypto.randomUUID(), parsed.data.assessmentId, userId, attemptId, q.id, opt.id, opt.score_value);
      calcInputs.push({
        category: q.category,
        scoreValue: opt.score_value,
        maxOptionScore: maxOpt?.max_score || 5,
      });
    }

    const result = calculateAssessmentResult(calcInputs);
    const resultId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO assessment_results (id, assessment_id, user_id, attempt_id, overall_score, category_scores, strengths, development_areas, recommended_focus, suggested_topics)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      resultId,
      parsed.data.assessmentId,
      userId,
      attemptId,
      result.overallScore,
      JSON.stringify(result.categoryScores),
      JSON.stringify(result.strengths),
      JSON.stringify(result.developmentAreas),
      JSON.stringify(result.recommendedFocus),
      JSON.stringify(result.suggestedTopics),
    );

    createNotification(
      userId,
      'Executive Assessment Completed',
      `Your diagnostic score is ${result.overallScore}/100. View tailored coach matches and focus modules.`,
      'assessment',
      '/assessment/results',
    );

    res.status(201).json({
      id: resultId,
      attemptId,
      ...result,
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to score assessment.') });
  }
});

app.get('/api/assessments/results', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const rows = db
      .prepare('SELECT * FROM assessment_results WHERE user_id = ? ORDER BY completed_at DESC')
      .all(req.auth!.userId) as Record<string, unknown>[];

    res.json({
      results: rows.map((r) => ({
        id: r.id,
        assessmentId: r.assessment_id,
        attemptId: r.attempt_id,
        overallScore: r.overall_score,
        categoryScores: safeJsonParse(r.category_scores, []),
        strengths: safeJsonParse(r.strengths, []),
        developmentAreas: safeJsonParse(r.development_areas, []),
        recommendedFocus: safeJsonParse(r.recommended_focus, []),
        suggestedTopics: safeJsonParse(r.suggested_topics, []),
        completedAt: r.completed_at,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to fetch assessment results.') });
  }
});

// ==================== MODULES & CURRICULUM ====================

app.get('/api/modules', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.auth!.userId;
    const modules = db
      .prepare('SELECT * FROM leadership_modules WHERE is_published = 1 ORDER BY sort_order ASC')
      .all() as Record<string, unknown>[];

    const enriched = modules.map((m) => {
      const contents = db
        .prepare('SELECT * FROM module_content WHERE module_id = ? AND is_published = 1 ORDER BY sort_order ASC')
        .all(m.id as string) as Record<string, unknown>[];

      const progressRows = db
        .prepare('SELECT content_id, completed, reflection_notes, updated_at FROM module_progress WHERE user_id = ? AND module_id = ?')
        .all(userId, m.id as string) as { content_id: string; completed: number; reflection_notes: string; updated_at: string }[];

      const progMap = new Map(progressRows.map((p) => [p.content_id, p]));
      const items = contents.map((c) => {
        const prog = progMap.get(c.id as string);
        return {
          id: c.id,
          title: c.title,
          contentType: c.content_type,
          bodyMarkdown: c.body_markdown,
          sortOrder: c.sort_order,
          completed: Boolean(prog?.completed),
          reflectionNotes: prog?.reflection_notes || '',
        };
      });

      const completedCount = items.filter((i) => i.completed).length;
      return {
        id: m.id,
        slug: m.slug,
        title: m.title,
        area: m.area,
        summary: m.summary,
        estimatedMinutes: m.estimated_minutes,
        items,
        completedCount,
        totalCount: items.length,
        completionPct: items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0,
      };
    });

    res.json({ modules: enriched });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to fetch modules.') });
  }
});

app.post('/api/modules/progress', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      moduleId: z.string().min(1),
      contentId: z.string().min(1),
      completed: z.boolean(),
      reflectionNotes: z.string().max(4000).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid progress update payload.' });
      return;
    }
    const { moduleId, contentId, completed, reflectionNotes } = parsed.data;
    const existing = db
      .prepare('SELECT id FROM module_progress WHERE user_id = ? AND content_id = ?')
      .get(req.auth!.userId, contentId) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        "UPDATE module_progress SET completed = ?, reflection_notes = ?, updated_at = datetime('now') WHERE id = ?",
      ).run(completed ? 1 : 0, reflectionNotes, existing.id);
    } else {
      db.prepare(
        'INSERT INTO module_progress (id, user_id, module_id, content_id, completed, reflection_notes) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(crypto.randomUUID(), req.auth!.userId, moduleId, contentId, completed ? 1 : 0, reflectionNotes);
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to save module progress.') });
  }
});

// ==================== COACHES, DISCOVERY & AVAILABILITY ====================

app.get('/api/coaches', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const focus = String(req.query.focus || '').trim();

    const rows = db
      .prepare(
        `SELECT p.id AS user_id, p.full_name, p.avatar_url, cp.*
         FROM coach_profiles cp
         JOIN profiles p ON p.id = cp.user_id
         WHERE cp.approval_status = 'approved' AND p.status = 'active'
         ORDER BY cp.years_experience DESC`,
      )
      .all() as Record<string, unknown>[];

    let founderContext = {
      challenges: [] as string[],
      preferredAreas: [] as string[],
      developmentAreas: [] as string[],
    };

    if (req.auth!.role === 'founder') {
      const fp = db.prepare('SELECT leadership_challenges, preferred_areas FROM founder_profiles WHERE user_id = ?').get(
        req.auth!.userId,
      ) as { leadership_challenges: string; preferred_areas: string } | undefined;
      const latestRes = db
        .prepare('SELECT development_areas FROM assessment_results WHERE user_id = ? ORDER BY completed_at DESC LIMIT 1')
        .get(req.auth!.userId) as { development_areas: string } | undefined;
      founderContext = {
        challenges: fp ? safeJsonParse<string[]>(fp.leadership_challenges, []) : [],
        preferredAreas: fp ? safeJsonParse<string[]>(fp.preferred_areas, []) : [],
        developmentAreas: latestRes ? safeJsonParse<string[]>(latestRes.development_areas, []) : [],
      };
    }

    const enriched = rows
      .map((r) => {
        const expertise = db
          .prepare('SELECT area_name, proficiency_level FROM coach_expertise WHERE coach_id = ?')
          .all(r.id as string) as { area_name: string; proficiency_level: string }[];

        const availability = db
          .prepare(
            `SELECT ca.id, ca.available_date, ca.start_time, ca.end_time, ca.timezone
             FROM coach_availability ca
             WHERE ca.coach_id = ? AND ca.is_available = 1 AND ca.available_date >= date('now')
               AND NOT EXISTS (
                 SELECT 1 FROM sessions s
                 WHERE s.coach_id = ? AND s.scheduled_date = ca.available_date AND s.start_time = ca.start_time
                   AND s.status IN ('Requested', 'Confirmed')
               )
             ORDER BY ca.available_date ASC, ca.start_time ASC`,
          )
          .all(r.id as string, r.user_id as string);

        const coachingAreas = safeJsonParse<string[]>(r.coaching_areas, []);
        const industries = safeJsonParse<string[]>(r.industries, []);
        const languages = safeJsonParse<string[]>(r.languages, []);

        return {
          coachProfileId: r.id as string,
          userId: r.user_id as string,
          fullName: r.full_name as string,
          avatarUrl: r.avatar_url as string,
          headline: r.headline as string,
          biography: r.biography as string,
          qualifications: r.qualifications as string,
          certifications: r.certifications as string,
          yearsExperience: Number(r.years_experience || 0),
          coachingAreas,
          industries,
          languages,
          coachingApproach: r.coaching_approach as string,
          timezone: r.timezone as string,
          approvalStatus: r.approval_status as string,
          expertise,
          availability,
        };
      })
      .filter((coach) => {
        if (focus && focus !== 'All') {
          const matchesArea = coach.coachingAreas.some((a) => a.toLowerCase() === focus.toLowerCase());
          const matchesExp = coach.expertise.some((e) => e.area_name.toLowerCase() === focus.toLowerCase());
          if (!matchesArea && !matchesExp) return false;
        }
        if (q) {
          const haystack = [
            coach.fullName,
            coach.headline,
            coach.biography,
            coach.qualifications,
            ...coach.coachingAreas,
            ...coach.industries,
            ...coach.expertise.map((e) => e.area_name),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });

    const matches = matchCoachesForFounder(
      founderContext,
      enriched.map((c) => ({
        userId: c.userId,
        fullName: c.fullName,
        coachingAreas: c.coachingAreas,
        expertiseAreas: c.expertise.map((e) => e.area_name),
        hasUpcomingAvailability: c.availability.length > 0,
        yearsExperience: c.yearsExperience,
      })),
    );
    const matchMap = new Map(matches.map((m) => [m.coachUserId, m]));

    const finalCoaches = enriched
      .map((c) => {
        const m = matchMap.get(c.userId);
        return {
          ...c,
          matchScore: m?.score ?? 50,
          matchReasons: m?.reasons ?? [],
          matchExplanation: m?.explanation ?? '',
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore);

    res.json({ coaches: finalCoaches });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to load coaches.') });
  }
});

app.get('/api/coaches/:userId', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const targetUserId = String(req.params.userId);
    const row = db
      .prepare(
        `SELECT p.id AS user_id, p.full_name, p.avatar_url, cp.*
         FROM coach_profiles cp
         JOIN profiles p ON p.id = cp.user_id
         WHERE cp.user_id = ?`,
      )
      .get(targetUserId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Coach profile not found.' });
      return;
    }

    const canViewUnapproved = req.auth!.role === 'admin' || req.auth!.userId === targetUserId;
    if (row.approval_status !== 'approved' && !canViewUnapproved) {
      res.status(403).json({ error: 'This coach profile is not publicly available.' });
      return;
    }

    const expertise = db
      .prepare('SELECT area_name, proficiency_level FROM coach_expertise WHERE coach_id = ?')
      .all(row.id as string);

    const availability = db
      .prepare(
        `SELECT ca.id, ca.available_date, ca.start_time, ca.end_time, ca.timezone
         FROM coach_availability ca
         WHERE ca.coach_id = ? AND ca.is_available = 1 AND ca.available_date >= date('now')
           AND NOT EXISTS (
             SELECT 1 FROM sessions s
             WHERE s.coach_id = ? AND s.scheduled_date = ca.available_date AND s.start_time = ca.start_time
               AND s.status IN ('Requested', 'Confirmed')
           )
         ORDER BY ca.available_date ASC, ca.start_time ASC`,
      )
      .all(row.id as string, row.user_id as string);

    res.json({
      coach: {
        coachProfileId: row.id,
        userId: row.user_id,
        fullName: row.full_name,
        avatarUrl: row.avatar_url,
        headline: row.headline,
        biography: row.biography,
        qualifications: row.qualifications,
        certifications: row.certifications,
        yearsExperience: row.years_experience,
        coachingAreas: safeJsonParse(row.coaching_areas, []),
        industries: safeJsonParse(row.industries, []),
        languages: safeJsonParse(row.languages, []),
        coachingApproach: row.coaching_approach,
        timezone: row.timezone,
        approvalStatus: row.approval_status,
        rejectionReason: row.rejection_reason,
        expertise,
        availability,
      },
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to load coach profile.') });
  }
});

app.get('/api/coach/profile', requireAuth, requireRole('coach'), (req: AuthenticatedRequest, res) => {
  const profile = getProfileSummary(req.auth!.userId);
  const cp = db.prepare('SELECT * FROM coach_profiles WHERE user_id = ?').get(req.auth!.userId) as
    | Record<string, unknown>
    | undefined;
  const expertise = cp
    ? db.prepare('SELECT id, area_name, proficiency_level FROM coach_expertise WHERE coach_id = ?').all(cp.id as string)
    : [];

  res.json({
    profile,
    coachProfile: cp
      ? {
          id: cp.id,
          headline: cp.headline,
          biography: cp.biography,
          qualifications: cp.qualifications,
          certifications: cp.certifications,
          yearsExperience: cp.years_experience,
          coachingAreas: safeJsonParse<string[]>(cp.coaching_areas, []),
          industries: safeJsonParse<string[]>(cp.industries, []),
          languages: safeJsonParse<string[]>(cp.languages, []),
          coachingApproach: cp.coaching_approach,
          timezone: cp.timezone,
          approvalStatus: cp.approval_status,
          rejectionReason: cp.rejection_reason,
          expertise,
        }
      : null,
  });
});

app.put('/api/coach/profile', requireAuth, requireRole('coach'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2),
      avatarUrl: z.string().max(500).optional().default(''),
      headline: z.string().min(4, 'Headline is required.'),
      biography: z.string().min(20, 'Biography should be at least 20 characters.'),
      qualifications: z.string().min(2, 'Qualifications are required.'),
      certifications: z.string().optional().default(''),
      yearsExperience: z.coerce.number().int().min(1).max(60),
      coachingAreas: z.array(z.string()).min(1, 'Select at least one coaching area.'),
      industries: z.array(z.string()).min(1, 'Add at least one industry.'),
      languages: z.array(z.string()).min(1, 'Specify at least one language.'),
      coachingApproach: z.string().min(10, 'Describe your coaching approach.'),
      timezone: z.string().min(2),
      expertiseAreas: z.array(z.object({ areaName: z.string(), proficiencyLevel: z.string() })).optional().default([]),
      submitForApproval: z.boolean().optional().default(false),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid coach profile fields.' });
      return;
    }

    const d = parsed.data;
    db.prepare(
      "UPDATE profiles SET full_name = ?, avatar_url = ?, onboarding_completed = 1, updated_at = datetime('now') WHERE id = ?",
    ).run(d.fullName.trim(), d.avatarUrl.trim(), req.auth!.userId);

    const existing = db
      .prepare('SELECT id, approval_status FROM coach_profiles WHERE user_id = ?')
      .get(req.auth!.userId) as { id: string; approval_status: string } | undefined;

    let coachId = existing?.id;
    let nextStatus = existing?.approval_status || 'pending';
    if (d.submitForApproval && (nextStatus === 'rejected' || nextStatus === 'pending')) {
      nextStatus = 'pending';
    }

    if (existing) {
      db.prepare(
        `UPDATE coach_profiles
         SET headline = ?, biography = ?, qualifications = ?, certifications = ?, years_experience = ?, coaching_areas = ?, industries = ?, languages = ?, coaching_approach = ?, timezone = ?, approval_status = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        d.headline.trim(),
        d.biography.trim(),
        d.qualifications.trim(),
        d.certifications.trim(),
        d.yearsExperience,
        JSON.stringify(d.coachingAreas),
        JSON.stringify(d.industries),
        JSON.stringify(d.languages),
        d.coachingApproach.trim(),
        d.timezone.trim(),
        nextStatus,
        existing.id,
      );
    } else {
      coachId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO coach_profiles (id, user_id, headline, biography, qualifications, certifications, years_experience, coaching_areas, industries, languages, coaching_approach, timezone, approval_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        coachId,
        req.auth!.userId,
        d.headline.trim(),
        d.biography.trim(),
        d.qualifications.trim(),
        d.certifications.trim(),
        d.yearsExperience,
        JSON.stringify(d.coachingAreas),
        JSON.stringify(d.industries),
        JSON.stringify(d.languages),
        d.coachingApproach.trim(),
        d.timezone.trim(),
        'pending',
      );
    }

    if (coachId) {
      db.prepare('DELETE FROM coach_expertise WHERE coach_id = ?').run(coachId);
      const insExp = db.prepare(
        'INSERT INTO coach_expertise (id, coach_id, area_name, proficiency_level) VALUES (?, ?, ?, ?)',
      );
      const uniqueAreas = new Set<string>();
      for (const item of d.expertiseAreas) {
        if (!item.areaName.trim() || uniqueAreas.has(item.areaName.trim())) continue;
        uniqueAreas.add(item.areaName.trim());
        insExp.run(crypto.randomUUID(), coachId, item.areaName.trim(), item.proficiencyLevel || 'Core');
      }
    }

    if (d.submitForApproval) {
      createNotification(
        req.auth!.userId,
        'Profile Submitted for Review',
        'Your executive coach profile is in the admin review queue.',
        'coach_status',
        '/coach/dashboard',
      );
    }

    res.json({ user: getProfileSummary(req.auth!.userId), approvalStatus: nextStatus });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to save coach profile.') });
  }
});

app.get('/api/coach/availability', requireAuth, requireRole('coach'), (req: AuthenticatedRequest, res) => {
  const cp = db.prepare('SELECT id FROM coach_profiles WHERE user_id = ?').get(req.auth!.userId) as
    | { id: string }
    | undefined;
  if (!cp) {
    res.json({ slots: [] });
    return;
  }
  const slots = db
    .prepare('SELECT * FROM coach_availability WHERE coach_id = ? ORDER BY available_date ASC, start_time ASC')
    .all(cp.id);
  res.json({ slots });
});

app.post('/api/coach/availability', requireAuth, requireRole('coach'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      availableDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
      startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
      endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
      timezone: z.string().min(2),
      isAvailable: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid availability slot.' });
      return;
    }

    const { availableDate, startTime, endTime, timezone, isAvailable } = parsed.data;
    if (startTime >= endTime) {
      res.status(400).json({ error: 'End time must be after start time.' });
      return;
    }

    const cp = db.prepare('SELECT id FROM coach_profiles WHERE user_id = ?').get(req.auth!.userId) as
      | { id: string }
      | undefined;
    if (!cp) {
      res.status(400).json({ error: 'Create your coach profile before adding availability.' });
      return;
    }

    // Check overlapping slots on the same date
    const existingSlots = db
      .prepare('SELECT id, start_time, end_time FROM coach_availability WHERE coach_id = ? AND available_date = ?')
      .all(cp.id, availableDate) as { id: string; start_time: string; end_time: string }[];

    const overlaps = existingSlots.some((s) => startTime < s.end_time && endTime > s.start_time);
    if (overlaps) {
      res.status(409).json({ error: 'This time window overlaps with an existing availability slot on that date.' });
      return;
    }

    const id = crypto.randomUUID();
    db.prepare(
      'INSERT INTO coach_availability (id, coach_id, available_date, start_time, end_time, timezone, is_available) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(id, cp.id, availableDate, startTime, endTime, timezone, isAvailable ? 1 : 0);

    res.status(201).json({ id, available_date: availableDate, start_time: startTime, end_time: endTime, timezone, is_available: isAvailable ? 1 : 0 });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to add availability slot.') });
  }
});

app.delete('/api/coach/availability/:id', requireAuth, requireRole('coach'), (req: AuthenticatedRequest, res) => {
  const cp = db.prepare('SELECT id FROM coach_profiles WHERE user_id = ?').get(req.auth!.userId) as
    | { id: string }
    | undefined;
  if (!cp) {
    res.status(404).json({ error: 'Coach profile not found.' });
    return;
  }
  const result = db
    .prepare('DELETE FROM coach_availability WHERE id = ? AND coach_id = ?')
    .run(String(req.params.id), cp.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Availability slot not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/coach/dashboard', requireAuth, requireRole('coach'), (req: AuthenticatedRequest, res) => {
  try {
    const coachUserId = req.auth!.userId;
    const profile = getProfileSummary(coachUserId);
    const cp = db.prepare('SELECT * FROM coach_profiles WHERE user_id = ?').get(coachUserId) as
      | Record<string, unknown>
      | undefined;

    const sessions = db
      .prepare(
        `SELECT s.*, p.full_name AS founder_name, p.avatar_url AS founder_avatar,
                fp.designation AS founder_designation, fp.company AS founder_company
         FROM sessions s
         JOIN profiles p ON p.id = s.founder_id
         LEFT JOIN founder_profiles fp ON fp.user_id = s.founder_id
         WHERE s.coach_id = ?
         ORDER BY s.scheduled_date ASC, s.start_time ASC`,
      )
      .all(coachUserId) as Record<string, unknown>[];

    const slotsCount = cp
      ? (
          db
            .prepare(
              "SELECT COUNT(*) AS cnt FROM coach_availability WHERE coach_id = ? AND is_available = 1 AND available_date >= date('now')",
            )
            .get(cp.id as string) as { cnt: number }
        ).cnt
      : 0;

    res.json({
      profile,
      approvalStatus: cp?.approval_status || 'pending',
      rejectionReason: cp?.rejection_reason || '',
      headline: cp?.headline || '',
      upcomingSessions: sessions.filter((s) => s.status === 'Confirmed' || s.status === 'Requested'),
      completedSessionsCount: sessions.filter((s) => s.status === 'Completed').length,
      pendingRequestsCount: sessions.filter((s) => s.status === 'Requested').length,
      openAvailabilitySlots: slotsCount,
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to load coach dashboard.') });
  }
});

// ==================== SESSIONS & WORKSPACE ====================

app.get('/api/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { userId, role } = req.auth!;
    let rows: Record<string, unknown>[] = [];

    if (role === 'founder') {
      rows = db
        .prepare(
          `SELECT s.*, p.full_name AS coach_name, p.avatar_url AS coach_avatar, cp.headline AS coach_headline
           FROM sessions s
           JOIN profiles p ON p.id = s.coach_id
           LEFT JOIN coach_profiles cp ON cp.user_id = s.coach_id
           WHERE s.founder_id = ?
           ORDER BY s.scheduled_date DESC, s.start_time DESC`,
        )
        .all(userId) as Record<string, unknown>[];
    } else if (role === 'coach') {
      rows = db
        .prepare(
          `SELECT s.*, p.full_name AS founder_name, p.avatar_url AS founder_avatar,
                  fp.designation AS founder_designation, fp.company AS founder_company,
                  fp.leadership_challenges AS founder_challenges
           FROM sessions s
           JOIN profiles p ON p.id = s.founder_id
           LEFT JOIN founder_profiles fp ON fp.user_id = s.founder_id
           WHERE s.coach_id = ?
           ORDER BY s.scheduled_date DESC, s.start_time DESC`,
        )
        .all(userId) as Record<string, unknown>[];
    } else {
      rows = db
        .prepare(
          `SELECT s.*, pf.full_name AS founder_name, pc.full_name AS coach_name
           FROM sessions s
           JOIN profiles pf ON pf.id = s.founder_id
           JOIN profiles pc ON pc.id = s.coach_id
           ORDER BY s.scheduled_date DESC, s.start_time DESC`,
        )
        .all() as Record<string, unknown>[];
    }

    const enriched = rows.map((s) => {
      const noteRow = db.prepare('SELECT * FROM session_notes WHERE session_id = ?').get(s.id as string) as
        | Record<string, unknown>
        | undefined;

      let sharedNote: Record<string, unknown> | null = null;
      if (noteRow) {
        if (role === 'coach' || role === 'admin' || Number(noteRow.is_shared_with_founder) === 1) {
          sharedNote = {
            id: noteRow.id,
            notes: noteRow.notes,
            feedback: noteRow.feedback,
            actionItems: safeJsonParse<string[]>(noteRow.action_items, []),
            followUpRecommendations: noteRow.follow_up_recommendations,
            isSharedWithFounder: Boolean(noteRow.is_shared_with_founder),
            updatedAt: noteRow.updated_at,
          };
        }
      }

      // Permitted founder context for coach workspace
      let clientContext: Record<string, unknown> | null = null;
      if (role === 'coach') {
        const latestRes = db
          .prepare('SELECT overall_score, development_areas, strengths FROM assessment_results WHERE user_id = ? ORDER BY completed_at DESC LIMIT 1')
          .get(s.founder_id as string) as
          | { overall_score: number; development_areas: string; strengths: string }
          | undefined;
        const clientGoals = db
          .prepare('SELECT id, title, category, status, progress_pct FROM goals WHERE founder_id = ?')
          .all(s.founder_id as string);
        clientContext = {
          challenges: safeJsonParse<string[]>(s.founder_challenges, []),
          latestAssessment: latestRes
            ? {
                overallScore: latestRes.overall_score,
                developmentAreas: safeJsonParse<string[]>(latestRes.development_areas, []),
                strengths: safeJsonParse<string[]>(latestRes.strengths, []),
              }
            : null,
          goals: clientGoals,
        };
      }

      return {
        ...s,
        sessionNote: sharedNote,
        clientContext,
      };
    });

    res.json({ sessions: enriched });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to fetch sessions.') });
  }
});

app.post('/api/sessions', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      coachId: z.string().min(1),
      scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date.'),
      startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid start time.'),
      endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid end time.'),
      timezone: z.string().min(2),
      sessionType: z.string().min(2),
      focusArea: z.string().min(2),
      agenda: z.string().max(1500).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking request.' });
      return;
    }

    const d = parsed.data;
    if (d.startTime >= d.endTime) {
      res.status(400).json({ error: 'End time must be after start time.' });
      return;
    }

    // Verify coach exists & is approved
    const coach = db
      .prepare(
        `SELECT cp.id, p.full_name FROM coach_profiles cp JOIN profiles p ON p.id = cp.user_id
         WHERE cp.user_id = ? AND cp.approval_status = 'approved' AND p.status = 'active'`,
      )
      .get(d.coachId) as { id: string; full_name: string } | undefined;

    if (!coach) {
      res.status(404).json({ error: 'Selected coach is not available for booking.' });
      return;
    }

    // Prevent double-booking across overlapping windows
    const conflict = db
      .prepare(
        `SELECT id FROM sessions
         WHERE coach_id = ? AND scheduled_date = ? AND status IN ('Requested', 'Confirmed')
           AND (? < end_time AND ? > start_time)
         LIMIT 1`,
      )
      .get(d.coachId, d.scheduledDate, d.startTime, d.endTime);

    if (conflict) {
      res.status(409).json({ error: 'This time slot is already booked with the selected coach.' });
      return;
    }

    const sessionId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO sessions (id, founder_id, coach_id, scheduled_date, start_time, end_time, timezone, session_type, focus_area, agenda, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Requested')`,
    ).run(
      sessionId,
      req.auth!.userId,
      d.coachId,
      d.scheduledDate,
      d.startTime,
      d.endTime,
      d.timezone,
      d.sessionType,
      d.focusArea,
      d.agenda.trim(),
    );

    const founder = getProfileSummary(req.auth!.userId);
    createNotification(
      d.coachId,
      'New Coaching Session Request',
      `${founder?.fullName || 'A founder'} requested a ${d.focusArea} session on ${d.scheduledDate} at ${d.startTime}.`,
      'session',
      '/coach/sessions',
    );
    createNotification(
      req.auth!.userId,
      'Session Request Sent',
      `Your ${d.focusArea} session request with ${coach.full_name} for ${d.scheduledDate} is pending confirmation.`,
      'session',
      '/sessions',
    );

    res.status(201).json({ id: sessionId, status: 'Requested' });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to book coaching session.') });
  }
});

app.patch('/api/sessions/:id/status', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      status: z.enum(['Confirmed', 'Rejected', 'Completed', 'Cancelled']),
      reason: z.string().max(500).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session status.' });
      return;
    }

    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(String(req.params.id)) as
      | Record<string, unknown>
      | undefined;
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const { role, userId } = req.auth!;
    const { status, reason } = parsed.data;

    if (role === 'founder') {
      if (session.founder_id !== userId || status !== 'Cancelled') {
        res.status(403).json({ error: 'Founders may only cancel their own sessions.' });
        return;
      }
    } else if (role === 'coach') {
      if (session.coach_id !== userId || !['Confirmed', 'Rejected', 'Completed', 'Cancelled'].includes(status)) {
        res.status(403).json({ error: 'Not authorized to update this session.' });
        return;
      }
    }

    db.prepare(
      "UPDATE sessions SET status = ?, cancellation_reason = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(status, reason.trim(), session.id as string);

    const notifyTarget = userId === session.founder_id ? (session.coach_id as string) : (session.founder_id as string);
    createNotification(
      notifyTarget,
      `Session ${status}`,
      `Your coaching session on ${session.scheduled_date} at ${session.start_time} was marked ${status}.`,
      'session',
      userId === session.founder_id ? '/coach/sessions' : '/sessions',
    );

    if (role === 'admin') {
      recordAuditLog(userId, req.auth!.email, `session_${status.toLowerCase()}`, 'session', session.id as string, {
        reason,
      });
    }

    res.json({ ok: true, status });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to update session status.') });
  }
});

app.put('/api/sessions/:id/notes', requireAuth, requireRole('coach'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      notes: z.string().min(1, 'Session notes cannot be empty.'),
      feedback: z.string().optional().default(''),
      actionItems: z.array(z.string()).optional().default([]),
      followUpRecommendations: z.string().optional().default(''),
      isSharedWithFounder: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid session notes.' });
      return;
    }

    const session = db.prepare('SELECT * FROM sessions WHERE id = ? AND coach_id = ?').get(
      String(req.params.id),
      req.auth!.userId,
    ) as Record<string, unknown> | undefined;

    if (!session) {
      res.status(404).json({ error: 'Session not found or access denied.' });
      return;
    }

    const d = parsed.data;
    const existing = db.prepare('SELECT id FROM session_notes WHERE session_id = ?').get(session.id as string) as
      | { id: string }
      | undefined;

    if (existing) {
      db.prepare(
        `UPDATE session_notes
         SET notes = ?, feedback = ?, action_items = ?, follow_up_recommendations = ?, is_shared_with_founder = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        d.notes.trim(),
        d.feedback.trim(),
        JSON.stringify(d.actionItems.filter((a) => a.trim())),
        d.followUpRecommendations.trim(),
        d.isSharedWithFounder ? 1 : 0,
        existing.id,
      );
    } else {
      db.prepare(
        `INSERT INTO session_notes (id, session_id, coach_id, notes, feedback, action_items, follow_up_recommendations, is_shared_with_founder)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        crypto.randomUUID(),
        session.id as string,
        req.auth!.userId,
        d.notes.trim(),
        d.feedback.trim(),
        JSON.stringify(d.actionItems.filter((a) => a.trim())),
        d.followUpRecommendations.trim(),
        d.isSharedWithFounder ? 1 : 0,
      );
    }

    if (d.isSharedWithFounder) {
      createNotification(
        session.founder_id as string,
        'Session Notes & Action Items Updated',
        `Your coach added notes and follow-up recommendations for your ${session.scheduled_date} session.`,
        'session',
        '/sessions',
      );
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to save session notes.') });
  }
});

// ==================== GOALS ====================

app.get('/api/goals', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  const goals = db
    .prepare('SELECT * FROM goals WHERE founder_id = ? ORDER BY updated_at DESC')
    .all(req.auth!.userId) as Record<string, unknown>[];

  const enriched = goals.map((g) => {
    const updates = db
      .prepare('SELECT * FROM goal_updates WHERE goal_id = ? ORDER BY created_at DESC')
      .all(g.id as string);
    return { ...g, updates };
  });
  res.json({ goals: enriched });
});

app.post('/api/goals', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().min(3, 'Goal title is required.'),
      description: z.string().max(1500).optional().default(''),
      category: z.string().min(2),
      targetMetric: z.string().max(300).optional().default(''),
      deadline: z.string().optional().nullable(),
      status: z.enum(['Not Started', 'In Progress', 'Completed', 'Paused']).optional().default('Not Started'),
      progressPct: z.coerce.number().int().min(0).max(100).optional().default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid goal details.' });
      return;
    }

    const d = parsed.data;
    const goalId = crypto.randomUUID();
    const resolvedStatus = d.progressPct === 100 ? 'Completed' : d.status;

    db.prepare(
      `INSERT INTO goals (id, founder_id, title, description, category, target_metric, deadline, status, progress_pct)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      goalId,
      req.auth!.userId,
      d.title.trim(),
      d.description.trim(),
      d.category,
      d.targetMetric.trim(),
      d.deadline || null,
      resolvedStatus,
      d.progressPct,
    );

    db.prepare(
      'INSERT INTO goal_updates (id, goal_id, user_id, previous_pct, new_pct, status, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(crypto.randomUUID(), goalId, req.auth!.userId, 0, d.progressPct, resolvedStatus, 'Goal created.');

    res.status(201).json({ id: goalId });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to create goal.') });
  }
});

app.patch('/api/goals/:id', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      progressPct: z.coerce.number().int().min(0).max(100),
      status: z.enum(['Not Started', 'In Progress', 'Completed', 'Paused']),
      note: z.string().max(1000).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid goal update.' });
      return;
    }

    const goal = db
      .prepare('SELECT * FROM goals WHERE id = ? AND founder_id = ?')
      .get(String(req.params.id), req.auth!.userId) as Record<string, unknown> | undefined;
    if (!goal) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }

    const resolvedStatus = parsed.data.progressPct === 100 ? 'Completed' : parsed.data.status;
    db.prepare(
      "UPDATE goals SET progress_pct = ?, status = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(parsed.data.progressPct, resolvedStatus, goal.id as string);

    db.prepare(
      'INSERT INTO goal_updates (id, goal_id, user_id, previous_pct, new_pct, status, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(
      crypto.randomUUID(),
      goal.id as string,
      req.auth!.userId,
      Number(goal.progress_pct || 0),
      parsed.data.progressPct,
      resolvedStatus,
      parsed.data.note.trim() || `Updated progress to ${parsed.data.progressPct}%`,
    );

    createNotification(
      req.auth!.userId,
      'Goal Progress Updated',
      `Goal "${goal.title}" is now at ${parsed.data.progressPct}% (${resolvedStatus}).`,
      'goal',
      '/goals',
    );

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to update goal.') });
  }
});

app.delete('/api/goals/:id', requireAuth, requireRole('founder'), (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM goals WHERE id = ? AND founder_id = ?')
    .run(String(req.params.id), req.auth!.userId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Goal not found.' });
    return;
  }
  res.json({ ok: true });
});

// ==================== NOTIFICATIONS ====================

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.auth!.userId);
  res.json({ notifications });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    String(req.params.id),
    req.auth!.userId,
  );
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.auth!.userId);
  res.json({ ok: true });
});

// ==================== AI INSIGHTS ====================

app.post('/api/ai/insights', requireAuth, requireRole('founder'), async (req: AuthenticatedRequest, res) => {
  try {
    const settingsRow = db.prepare("SELECT value FROM platform_settings WHERE key = 'general'").get() as
      | { value: string }
      | undefined;
    const settings = settingsRow ? safeJsonParse<{ aiInsightsEnabled?: boolean }>(settingsRow.value, {}) : {};
    if (settings.aiInsightsEnabled === false) {
      res.status(503).json({ error: 'AI insights are currently disabled by platform settings.' });
      return;
    }

    const userId = req.auth!.userId;
    const profile = getProfileSummary(userId);
    const fp = db.prepare('SELECT designation, leadership_challenges FROM founder_profiles WHERE user_id = ?').get(userId) as
      | { designation: string; leadership_challenges: string }
      | undefined;
    const latestRes = db
      .prepare('SELECT overall_score, development_areas FROM assessment_results WHERE user_id = ? ORDER BY completed_at DESC LIMIT 1')
      .get(userId) as { overall_score: number; development_areas: string } | undefined;
    const activeGoals = db
      .prepare("SELECT title, category, progress_pct FROM goals WHERE founder_id = ? AND status != 'Completed'")
      .all(userId) as { title: string; category: string; progress_pct: number }[];

    const insights = await generateLeadershipInsights({
      founderName: profile?.fullName || 'Executive',
      designation: fp?.designation || 'Founder / Executive',
      overallScore: latestRes ? Number(latestRes.overall_score) : null,
      developmentAreas: latestRes ? safeJsonParse<string[]>(latestRes.development_areas, []) : [],
      challenges: fp ? safeJsonParse<string[]>(fp.leadership_challenges, []) : [],
      activeGoals,
    });

    res.json(insights);
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Unable to generate AI insights.') });
  }
});

// ==================== ADMIN ROUTES ====================

app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
  try {
    const count = (sql: string) => (db.prepare(sql).get() as { cnt: number }).cnt;
    const totalFounders = count("SELECT COUNT(*) AS cnt FROM profiles WHERE role = 'founder'");
    const totalCoaches = count("SELECT COUNT(*) AS cnt FROM profiles WHERE role = 'coach'");
    const pendingCoaches = count("SELECT COUNT(*) AS cnt FROM coach_profiles WHERE approval_status = 'pending'");
    const approvedCoaches = count("SELECT COUNT(*) AS cnt FROM coach_profiles WHERE approval_status = 'approved'");
    const totalSessions = count('SELECT COUNT(*) AS cnt FROM sessions');
    const upcomingSessions = count("SELECT COUNT(*) AS cnt FROM sessions WHERE status IN ('Requested', 'Confirmed')");
    const completedSessions = count("SELECT COUNT(*) AS cnt FROM sessions WHERE status = 'Completed'");
    const activeUsers = count("SELECT COUNT(*) AS cnt FROM profiles WHERE status = 'active'");
    const assessmentsCompleted = count('SELECT COUNT(DISTINCT user_id) AS cnt FROM assessment_results');
    const activeGoals = count("SELECT COUNT(*) AS cnt FROM goals WHERE status IN ('Not Started', 'In Progress')");

    const sessionBreakdown = db
      .prepare('SELECT status AS name, COUNT(*) AS count FROM sessions GROUP BY status')
      .all();
    const roleBreakdown = db
      .prepare('SELECT role AS name, COUNT(*) AS count FROM profiles GROUP BY role')
      .all();

    res.json({
      metrics: {
        totalFounders,
        totalCoaches,
        pendingCoaches,
        approvedCoaches,
        totalSessions,
        upcomingSessions,
        completedSessions,
        activeUsers,
        assessmentsCompleted,
        activeGoals,
      },
      charts: {
        sessionBreakdown,
        roleBreakdown,
      },
    });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to load admin overview.') });
  }
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const roleFilter = String(req.query.role || 'all');

  const users = db
    .prepare('SELECT id, email, full_name, avatar_url, role, status, onboarding_completed, is_demo, created_at FROM profiles ORDER BY created_at DESC')
    .all() as Record<string, unknown>[];

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (q) {
      const text = `${u.full_name} ${u.email} ${u.role}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  res.json({ users: filtered });
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      status: z.enum(['active', 'inactive', 'suspended']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const targetId = String(req.params.id);
    if (targetId === req.auth!.userId && parsed.data.status !== 'active') {
      res.status(400).json({ error: 'You cannot deactivate your own active administrator account.' });
      return;
    }
    const result = db
      .prepare("UPDATE profiles SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .run(parsed.data.status, targetId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    recordAuditLog(req.auth!.userId, req.auth!.email, `user_status_${parsed.data.status}`, 'profile', targetId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to update user status.') });
  }
});

app.get('/api/admin/coaches', requireAuth, requireRole('admin'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.id AS user_id, p.email, p.full_name, p.avatar_url, p.status AS account_status, cp.*
       FROM coach_profiles cp
       JOIN profiles p ON p.id = cp.user_id
       ORDER BY CASE cp.approval_status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, cp.updated_at DESC`,
    )
    .all() as Record<string, unknown>[];

  res.json({
    coaches: rows.map((r) => ({
      ...r,
      coachingAreas: safeJsonParse<string[]>(r.coaching_areas, []),
      industries: safeJsonParse<string[]>(r.industries, []),
      languages: safeJsonParse<string[]>(r.languages, []),
    })),
  });
});

app.patch('/api/admin/coaches/:userId/approval', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      approvalStatus: z.enum(['approved', 'rejected', 'deactivated', 'pending']),
      rejectionReason: z.string().max(1000).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coach approval status.' });
      return;
    }
    const targetUserId = String(req.params.userId);
    const { approvalStatus, rejectionReason } = parsed.data;
    if (approvalStatus === 'rejected' && !rejectionReason.trim()) {
      res.status(400).json({ error: 'Please provide a rejection reason when rejecting a coach application.' });
      return;
    }

    const result = db
      .prepare(
        "UPDATE coach_profiles SET approval_status = ?, rejection_reason = ?, updated_at = datetime('now') WHERE user_id = ?",
      )
      .run(approvalStatus, rejectionReason.trim(), targetUserId);

    if (result.changes === 0) {
      res.status(404).json({ error: 'Coach profile not found.' });
      return;
    }

    recordAuditLog(
      req.auth!.userId,
      req.auth!.email,
      `coach_${approvalStatus}`,
      'coach_profile',
      targetUserId,
      { rejectionReason: rejectionReason.trim() },
    );

    createNotification(
      targetUserId,
      `Coach Profile ${approvalStatus.charAt(0).toUpperCase() + approvalStatus.slice(1)}`,
      approvalStatus === 'approved'
        ? 'Your executive coach profile is now approved and discoverable by founders.'
        : approvalStatus === 'rejected'
        ? `Your coach application requires updates: ${rejectionReason.trim()}`
        : `Your coach profile status was updated to ${approvalStatus}.`,
      'coach_status',
      '/coach/dashboard',
    );

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to update coach approval status.') });
  }
});

app.get('/api/admin/assessments', requireAuth, requireRole('admin'), (_req, res) => {
  const assessments = db.prepare('SELECT * FROM assessments ORDER BY version DESC').all() as Record<string, unknown>[];
  const questions = db
    .prepare('SELECT * FROM assessment_questions ORDER BY sort_order ASC, created_at ASC')
    .all() as Record<string, unknown>[];
  const enrichedQuestions = questions.map((q) => ({
    ...q,
    options: db
      .prepare('SELECT * FROM assessment_options WHERE question_id = ? ORDER BY sort_order ASC')
      .all(q.id as string),
  }));
  res.json({ assessments, questions: enrichedQuestions });
});

app.post('/api/admin/assessments/questions', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      assessmentId: z.string().min(1),
      category: z.enum([
        'Leadership',
        'Decision Making',
        'Communication',
        'Emotional Intelligence',
        'Conflict Management',
        'Board/Stakeholder Management',
      ]),
      prompt: z.string().min(10, 'Question prompt must be at least 10 characters.'),
      options: z
        .array(
          z.object({
            label: z.string().min(2),
            scoreValue: z.coerce.number().int().min(1).max(5),
          }),
        )
        .min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid question payload.' });
      return;
    }

    const qId = crypto.randomUUID();
    const maxSort = (
      db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM assessment_questions').get() as { m: number }
    ).m;

    db.prepare(
      'INSERT INTO assessment_questions (id, assessment_id, category, prompt, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)',
    ).run(qId, parsed.data.assessmentId, parsed.data.category, parsed.data.prompt.trim(), maxSort + 1);

    const insOpt = db.prepare(
      'INSERT INTO assessment_options (id, question_id, label, score_value, sort_order) VALUES (?, ?, ?, ?, ?)',
    );
    parsed.data.options.forEach((opt, idx) => {
      insOpt.run(crypto.randomUUID(), qId, opt.label.trim(), opt.scoreValue, idx + 1);
    });

    recordAuditLog(req.auth!.userId, req.auth!.email, 'assessment_question_created', 'assessment_question', qId, {
      category: parsed.data.category,
    });

    res.status(201).json({ id: qId });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to create assessment question.') });
  }
});

app.patch('/api/admin/assessments/questions/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(10).optional(),
      category: z
        .enum([
          'Leadership',
          'Decision Making',
          'Communication',
          'Emotional Intelligence',
          'Conflict Management',
          'Board/Stakeholder Management',
        ])
        .optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid question update.' });
      return;
    }

    const qId = String(req.params.id);
    const existing = db.prepare('SELECT * FROM assessment_questions WHERE id = ?').get(qId) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    db.prepare('UPDATE assessment_questions SET prompt = ?, category = ?, is_active = ? WHERE id = ?').run(
      parsed.data.prompt?.trim() ?? String(existing.prompt),
      parsed.data.category ?? String(existing.category),
      parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : Number(existing.is_active),
      qId,
    );

    recordAuditLog(req.auth!.userId, req.auth!.email, 'assessment_question_updated', 'assessment_question', qId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to update question.') });
  }
});

app.get('/api/admin/modules', requireAuth, requireRole('admin'), (_req, res) => {
  const modules = db.prepare('SELECT * FROM leadership_modules ORDER BY sort_order ASC').all() as Record<
    string,
    unknown
  >[];
  const enriched = modules.map((m) => ({
    ...m,
    contents: db.prepare('SELECT * FROM module_content WHERE module_id = ? ORDER BY sort_order ASC').all(m.id as string),
  }));
  res.json({ modules: enriched });
});

app.post('/api/admin/modules/content', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      moduleId: z.string().min(1),
      title: z.string().min(3),
      contentType: z.enum(['overview', 'lesson', 'checklist', 'reflection']),
      bodyMarkdown: z.string().min(10),
      isPublished: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid module content.' });
      return;
    }

    const cId = crypto.randomUUID();
    const maxSort = (
      db
        .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM module_content WHERE module_id = ?')
        .get(parsed.data.moduleId) as { m: number }
    ).m;

    db.prepare(
      'INSERT INTO module_content (id, module_id, title, content_type, body_markdown, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(
      cId,
      parsed.data.moduleId,
      parsed.data.title.trim(),
      parsed.data.contentType,
      parsed.data.bodyMarkdown.trim(),
      maxSort + 1,
      parsed.data.isPublished ? 1 : 0,
    );

    recordAuditLog(req.auth!.userId, req.auth!.email, 'module_content_created', 'module_content', cId, {
      title: parsed.data.title,
    });

    res.status(201).json({ id: cId });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to create module content.') });
  }
});

app.patch('/api/admin/modules/content/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().min(3).optional(),
      bodyMarkdown: z.string().min(10).optional(),
      isPublished: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid content update.' });
      return;
    }
    const cId = String(req.params.id);
    const existing = db.prepare('SELECT * FROM module_content WHERE id = ?').get(cId) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Content item not found.' });
      return;
    }
    db.prepare(
      "UPDATE module_content SET title = ?, body_markdown = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(
      parsed.data.title?.trim() ?? String(existing.title),
      parsed.data.bodyMarkdown?.trim() ?? String(existing.body_markdown),
      parsed.data.isPublished !== undefined ? (parsed.data.isPublished ? 1 : 0) : Number(existing.is_published),
      cId,
    );
    recordAuditLog(req.auth!.userId, req.auth!.email, 'module_content_updated', 'module_content', cId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: sanitizeErrorMessage(err, 'Failed to update content.') });
  }
});

app.delete('/api/admin/modules/content/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  const cId = String(req.params.id);
  const result = db.prepare('DELETE FROM module_content WHERE id = ?').run(cId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Content item not found.' });
    return;
  }
  recordAuditLog(req.auth!.userId, req.auth!.email, 'module_content_deleted', 'module_content', cId);
  res.json({ ok: true });
});

app.get('/api/admin/sessions', requireAuth, requireRole('admin'), (req, res) => {
  const statusFilter = String(req.query.status || 'all');
  const rows = db
    .prepare(
      `SELECT s.*, pf.full_name AS founder_name, pc.full_name AS coach_name
       FROM sessions s
       JOIN profiles pf ON pf.id = s.founder_id
       JOIN profiles pc ON pc.id = s.coach_id
       ORDER BY s.scheduled_date DESC, s.start_time DESC`,
    )
    .all() as Record<string, unknown>[];

  const filtered = statusFilter === 'all' ? rows : rows.filter((r) => r.status === statusFilter);
  res.json({ sessions: filtered });
});

app.get('/api/admin/audit-logs', requireAuth, requireRole('admin'), (_req, res) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100').all() as Record<
    string,
    unknown
  >[];
  res.json({
    logs: logs.map((l) => ({
      ...l,
      metadata: safeJsonParse(l.metadata, {}),
    })),
  });
});

app.get('/api/admin/settings', requireAuth, requireRole('admin'), (_req, res) => {
  const row = db.prepare("SELECT value, updated_at FROM platform_settings WHERE key = 'general'").get() as
    | { value: string; updated_at: string }
    | undefined;
  res.json({
    settings: row ? safeJsonParse(row.value, {}) : {},
    updatedAt: row?.updated_at || null,
  });
});

app.put('/api/admin/settings', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    platformName: z.string().min(2),
    requireCoachApproval: z.boolean(),
    aiInsightsEnabled: z.boolean(),
    defaultSessionDurationMinutes: z.coerce.number().int().min(15).max(180),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings values.' });
    return;
  }
  db.prepare(
    "INSERT INTO platform_settings (key, value, updated_by, updated_at) VALUES ('general', ?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at",
  ).run(JSON.stringify(parsed.data), req.auth!.userId);

  recordAuditLog(req.auth!.userId, req.auth!.email, 'platform_settings_updated', 'platform_settings', 'general');
  res.json({ ok: true, settings: parsed.data });
});

// ==================== SERVER STARTUP & VITE ====================

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Executive server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
