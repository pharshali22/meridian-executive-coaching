import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './security.ts';
import { calculateAssessmentResult } from './scoring.ts';

const dbPath = path.resolve(process.env.SQLITE_DB_PATH || './data/meridian.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK (role IN ('founder', 'coach', 'admin')) DEFAULT 'founder',
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'suspended')) DEFAULT 'active',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS founder_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
      designation TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      industry TEXT NOT NULL DEFAULT '',
      years_experience INTEGER NOT NULL DEFAULT 0,
      leadership_challenges TEXT NOT NULL DEFAULT '[]',
      coaching_goals TEXT NOT NULL DEFAULT '[]',
      preferred_areas TEXT NOT NULL DEFAULT '[]',
      bio TEXT NOT NULL DEFAULT '',
      completion_pct INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coach_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
      headline TEXT NOT NULL DEFAULT '',
      biography TEXT NOT NULL DEFAULT '',
      qualifications TEXT NOT NULL DEFAULT '',
      certifications TEXT NOT NULL DEFAULT '',
      years_experience INTEGER NOT NULL DEFAULT 0,
      coaching_areas TEXT NOT NULL DEFAULT '[]',
      industries TEXT NOT NULL DEFAULT '[]',
      languages TEXT NOT NULL DEFAULT '[]',
      coaching_approach TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT 'America/New_York',
      approval_status TEXT NOT NULL CHECK (approval_status IN ('pending', 'approved', 'rejected', 'deactivated')) DEFAULT 'pending',
      rejection_reason TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coach_expertise (
      id TEXT PRIMARY KEY,
      coach_id TEXT NOT NULL REFERENCES coach_profiles(id) ON DELETE CASCADE,
      area_name TEXT NOT NULL,
      proficiency_level TEXT NOT NULL DEFAULT 'Core',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (coach_id, area_name)
    );

    CREATE TABLE IF NOT EXISTS coach_availability (
      id TEXT PRIMARY KEY,
      coach_id TEXT NOT NULL REFERENCES coach_profiles(id) ON DELETE CASCADE,
      available_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'UTC',
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (start_time < end_time)
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assessment_questions (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      prompt TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assessment_options (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      score_value INTEGER NOT NULL CHECK (score_value >= 1 AND score_value <= 5),
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS assessment_responses (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      attempt_id TEXT NOT NULL,
      question_id TEXT NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
      option_id TEXT NOT NULL REFERENCES assessment_options(id) ON DELETE CASCADE,
      score_value INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS assessment_results (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      attempt_id TEXT NOT NULL UNIQUE,
      overall_score INTEGER NOT NULL,
      category_scores TEXT NOT NULL DEFAULT '[]',
      strengths TEXT NOT NULL DEFAULT '[]',
      development_areas TEXT NOT NULL DEFAULT '[]',
      recommended_focus TEXT NOT NULL DEFAULT '[]',
      suggested_topics TEXT NOT NULL DEFAULT '[]',
      completed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leadership_modules (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      area TEXT NOT NULL CHECK (area IN ('Leadership Psychology', 'Board Navigation', 'Conflict Management')),
      summary TEXT NOT NULL DEFAULT '',
      estimated_minutes INTEGER NOT NULL DEFAULT 30,
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS module_content (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES leadership_modules(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content_type TEXT NOT NULL CHECK (content_type IN ('overview', 'lesson', 'checklist', 'reflection')),
      body_markdown TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS module_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      module_id TEXT NOT NULL REFERENCES leadership_modules(id) ON DELETE CASCADE,
      content_id TEXT NOT NULL REFERENCES module_content(id) ON DELETE CASCADE,
      completed INTEGER NOT NULL DEFAULT 0,
      reflection_notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, content_id)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      founder_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      coach_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      scheduled_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'UTC',
      session_type TEXT NOT NULL DEFAULT 'Executive Coaching',
      focus_area TEXT NOT NULL DEFAULT 'Leadership Psychology',
      agenda TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('Requested', 'Confirmed', 'Rejected', 'Completed', 'Cancelled')) DEFAULT 'Requested',
      cancellation_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (founder_id <> coach_id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_no_double_booking
      ON sessions (coach_id, scheduled_date, start_time)
      WHERE status IN ('Requested', 'Confirmed');

    CREATE TABLE IF NOT EXISTS session_notes (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
      coach_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      notes TEXT NOT NULL DEFAULT '',
      feedback TEXT NOT NULL DEFAULT '',
      action_items TEXT NOT NULL DEFAULT '[]',
      follow_up_recommendations TEXT NOT NULL DEFAULT '',
      is_shared_with_founder INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      founder_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Leadership Psychology',
      target_metric TEXT NOT NULL DEFAULT '',
      deadline TEXT,
      status TEXT NOT NULL CHECK (status IN ('Not Started', 'In Progress', 'Completed', 'Paused')) DEFAULT 'Not Started',
      progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS goal_updates (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      previous_pct INTEGER NOT NULL,
      new_pct INTEGER NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'system',
      link TEXT NOT NULL DEFAULT '/',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      actor_email TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '{}',
      updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedPlatformDefaults();
  if (process.env.ALLOW_DEMO_SEED !== 'false') {
    seedDevelopmentSampleData();
  }
}

function seedPlatformDefaults(): void {
  const existingAssessment = db.prepare('SELECT id FROM assessments LIMIT 1').get() as { id: string } | undefined;
  if (!existingAssessment) {
    const assessmentId = '11111111-1111-4111-8111-111111111111';
    db.prepare(
      'INSERT INTO assessments (id, title, description, is_active, version) VALUES (?, ?, ?, 1, 1)',
    ).run(
      assessmentId,
      'Executive Leadership Diagnostic v1',
      'Evaluates executive readiness across six core C-suite competencies: Leadership, Decision Making, Communication, Emotional Intelligence, Conflict Management, and Board/Stakeholder Management.',
    );

    const questions: { category: string; prompt: string; options: [string, number][] }[] = [
      {
        category: 'Leadership',
        prompt: 'When strategic priorities shift mid-quarter, how consistently do you realign functional leaders without taking over their execution?',
        options: [
          ['I frequently step in and manage daily execution directly', 1],
          ['I communicate the shift but struggle to reset ownership boundaries', 2],
          ['I align key leads occasionally, though ambiguity lingers', 3],
          ['I reset outcomes clearly and hold weekly ownership checkpoints', 4],
          ['I cascade clear intent, decision rights, and accountability smoothly', 5],
        ],
      },
      {
        category: 'Leadership',
        prompt: 'How intentionally do you structure succession and leadership leverage across your senior team?',
        options: [
          ['Key decisions still bottleneck with me daily', 1],
          ['I delegate tasks, though strategic judgment remains centralized', 2],
          ['Senior leads own functional roadmaps with moderate escalation', 3],
          ['Most operational decisions are resolved below the CEO/C-suite level', 4],
          ['My executive bench operates autonomously with clear governance', 5],
        ],
      },
      {
        category: 'Decision Making',
        prompt: 'When facing incomplete data on an irreversible strategic bet, how disciplined is your decision process?',
        options: [
          ['Decisions stall until certainty feels comfortable', 1],
          ['I rely primarily on intuition without structured premortems', 2],
          ['I gather select input, though tradeoffs are rarely documented', 3],
          ['I separate reversible vs. irreversible bets and assign owners', 4],
          ['I run structured decision memos, premortems, and clear commitment dates', 5],
        ],
      },
      {
        category: 'Decision Making',
        prompt: 'After a major strategic decision underperforms, how effectively does your leadership team extract learning without blame?',
        options: [
          ['Retrospectives rarely happen or turn defensive', 1],
          ['We acknowledge misses informally without changing systems', 2],
          ['Post-mortems occur for major incidents only', 3],
          ['We review decision assumptions objectively on quarterly cadence', 4],
          ['Decision logs and blameless reviews systematically sharpen judgment', 5],
        ],
      },
      {
        category: 'Communication',
        prompt: 'How clearly can your extended leadership team articulate your top three company priorities and tradeoffs?',
        options: [
          ['Teams often interpret priorities differently across departments', 1],
          ['Priorities are shared at all-hands but fade in weekly execution', 2],
          ['Senior leads align, though middle management loses clarity', 3],
          ['Written memos and recurring rhythms keep most teams aligned', 4],
          ['Every functional roadmap mirrors the same crisp strategic narrative', 5],
        ],
      },
      {
        category: 'Communication',
        prompt: 'How well do you adapt your executive narrative across engineers, commercial teams, and institutional investors?',
        options: [
          ['I deliver roughly the same operational detail to every audience', 1],
          ['I adjust tone slightly, though key messages get lost', 2],
          ['I tailor updates for investors, less consistently internally', 3],
          ['I frame context, risk, and asks clearly for each stakeholder group', 4],
          ['My narrative consistently bridges operational reality and strategic vision', 5],
        ],
      },
      {
        category: 'Emotional Intelligence',
        prompt: 'Under acute runway pressure or public setbacks, how steady is your emotional regulation in executive meetings?',
        options: [
          ['Stress visibly narrows my patience and listening bandwidth', 1],
          ['I stay composed publicly but carry reactive urgency into 1:1s', 2],
          ['I manage composure most days, with occasional sharp reactions', 3],
          ['I pause before responding and maintain psychological safety', 4],
          ['I model calm curiosity under pressure and stabilize the room', 5],
        ],
      },
      {
        category: 'Emotional Intelligence',
        prompt: 'How accurately do you sense unspoken resistance or burnout signals among your co-founders and direct reports?',
        options: [
          ['Issues usually surface only after formal resignations or escalations', 1],
          ['I notice tension late, once delivery begins slipping', 2],
          ['I pick up signals in 1:1s when explicitly raised', 3],
          ['I proactively check energy levels and read meeting subtext well', 4],
          ['I surface hidden dynamics early through high-trust inquiry', 5],
        ],
      },
      {
        category: 'Conflict Management',
        prompt: 'When two senior executives disagree sharply on ownership or strategy, how do you intervene?',
        options: [
          ['I avoid direct confrontation hoping teams work it out', 1],
          ['I resolve it bilaterally in separate 1:1s to keep peace', 2],
          ['I mediate when conflict escalates enough to block delivery', 3],
          ['I bring both leaders together to align on shared constraints', 4],
          ['I coach leaders to surface productive dissent and commit cleanly', 5],
        ],
      },
      {
        category: 'Conflict Management',
        prompt: 'How timely and direct are your conversations when a loyal early leader is outscaled by company growth?',
        options: [
          ['I delay hard conversations for quarters to protect relationships', 1],
          ['I drop hints in reviews without explicit role expectations', 2],
          ['I address performance gaps once metrics miss repeatedly', 3],
          ['I deliver candid feedback with clear 60-day milestones', 4],
          ['I pair radical candor with dignified role transitions early', 5],
        ],
      },
      {
        category: 'Board/Stakeholder Management',
        prompt: 'How effectively do your board materials shift meetings from backward-looking reporting to strategic debate?',
        options: [
          ['Meetings are consumed by slide-by-slide status walkthroughs', 1],
          ['Pre-reads go out late, leaving limited time for strategic discussion', 2],
          ['Metrics are clear, though board input remains tactical', 3],
          ['Pre-reads arrive 72 hours ahead with 2-3 framed strategic questions', 4],
          ['Directors engage deeply on high-leverage risks, capital, and leadership', 5],
        ],
      },
      {
        category: 'Board/Stakeholder Management',
        prompt: 'When delivering bad news or missing a forecast to investors, how proactively do you manage trust?',
        options: [
          ['I wait until the formal board meeting to disclose misses', 1],
          ['I share partial context while trying to soften the narrative', 2],
          ['I inform lead investors shortly before the board packet', 3],
          ['I communicate early with root cause and corrective plan', 4],
          ['No-surprise cadence builds deep board conviction through volatility', 5],
        ],
      },
    ];

    const insertQ = db.prepare(
      'INSERT INTO assessment_questions (id, assessment_id, category, prompt, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)',
    );
    const insertOpt = db.prepare(
      'INSERT INTO assessment_options (id, question_id, label, score_value, sort_order) VALUES (?, ?, ?, ?, ?)',
    );

    questions.forEach((q, qIdx) => {
      const qId = crypto.randomUUID();
      insertQ.run(qId, assessmentId, q.category, q.prompt, qIdx + 1);
      q.options.forEach(([label, score], oIdx) => {
        insertOpt.run(crypto.randomUUID(), qId, label, score, oIdx + 1);
      });
    });
  }

  const existingModules = db.prepare('SELECT id FROM leadership_modules LIMIT 1').get() as { id: string } | undefined;
  if (!existingModules) {
    const modules = [
      {
        id: '22222222-2222-4222-8222-222222222201',
        slug: 'leadership-psychology',
        title: 'Leadership Psychology',
        area: 'Leadership Psychology',
        summary: 'Master executive self-awareness, emotional regulation under ambiguity, cognitive load management, and high-leverage leadership behavior.',
        estimated_minutes: 45,
        sort_order: 1,
        contents: [
          {
            title: 'Module Overview: The Inner Operating System of the Founder',
            content_type: 'overview',
            body_markdown: 'At seed and Series A, founder grit solves existential problems. Beyond 40 employees, the founder’s nervous system becomes the organization’s emotional thermostat. This module examines how stress responses, control bias, and unexamined identity narratives shape executive decision quality and team autonomy.',
          },
          {
            title: 'Lesson 1: Self-Awareness & Cognitive Traps Under Pressure',
            content_type: 'lesson',
            body_markdown: 'High-stakes founders frequently mistake urgency for strategic leverage. Learn to distinguish between Type 1 (irreversible) and Type 2 (reversible) decisions, recognize rescue-behavior patterns that weaken VPs, and build deliberate pause rituals before high-consequence replies.',
          },
          {
            title: 'Lesson 2: Emotional Intelligence & Executive Presence',
            content_type: 'lesson',
            body_markdown: 'Executive presence combines grounded composure with candid clarity. Explore somatic grounding techniques before contentious reviews, active listening frameworks for 1:1s, and techniques to invite dissent without diluting final decision ownership.',
          },
          {
            title: 'Reflection Exercise: Leadership Leverage Audit',
            content_type: 'reflection',
            body_markdown: 'Identify three decisions you personally made in the past 14 days that could have been delegated to a functional lead. Note what internal fear or standard kept you involved, and write one clear decision-rights boundary for next week.',
          },
        ],
      },
      {
        id: '22222222-2222-4222-8222-222222222202',
        slug: 'board-navigation',
        title: 'Board Navigation',
        area: 'Board Navigation',
        summary: 'Transform board meetings from compliance updates into high-trust strategic working sessions with disciplined investor communication.',
        estimated_minutes: 40,
        sort_order: 2,
        contents: [
          {
            title: 'Module Overview: Governance as a Strategic Asset',
            content_type: 'overview',
            body_markdown: 'Great boards amplify founder clarity; poorly managed boards drain weeks of executive energy. Learn how to architect pre-reads, pre-wire sensitive topics 1:1, and establish a no-surprises cadence across institutional directors.',
          },
          {
            title: 'Lesson 1: Designing the 72-Hour Strategic Pre-Read',
            content_type: 'lesson',
            body_markdown: 'Move KPIs and operational updates into a crisp written pre-read distributed three days prior. Dedicate 70% of live boardroom minutes to 2–3 open strategic tensions, capital allocation tradeoffs, and executive talent calibration.',
          },
          {
            title: 'Board Preparation Checklist',
            content_type: 'checklist',
            body_markdown: '1. Send pre-read packet 72 hours ahead.\n2. Run 15-minute 1:1 pre-wire calls with lead directors on sensitive misses or executive changes.\n3. Frame each agenda block around a specific question or decision.\n4. Document action owners and follow-up dates within 24 hours post-meeting.',
          },
          {
            title: 'Reflection Exercise: Stakeholder Trust Mapping',
            content_type: 'reflection',
            body_markdown: 'List your current board members and major observers. Where is alignment strongest, and what unspoken concern might each director bring to the next meeting? Draft one proactive pre-wire talking point.',
          },
        ],
      },
      {
        id: '22222222-2222-4222-8222-222222222203',
        slug: 'conflict-management',
        title: 'Conflict Management',
        area: 'Conflict Management',
        summary: 'Navigate co-founder misalignment, C-suite turf friction, and tough accountability conversations with precision and psychological safety.',
        estimated_minutes: 40,
        sort_order: 3,
        contents: [
          {
            title: 'Module Overview: Productive Dissent vs. Destructive Friction',
            content_type: 'overview',
            body_markdown: 'Unresolved conflict at the executive table fractures downward into functional silos. Distinguish task conflict (healthy debate over strategy) from relationship conflict (eroding trust), and intervene early before silent misalignment hardens.',
          },
          {
            title: 'Lesson 1: The High-Stakes Difficult Conversation Protocol',
            content_type: 'lesson',
            body_markdown: 'Structure tough conversations in four stages: Observation (unarguable facts), Impact (business and team consequences), Inquiry (listening for unseen constraints), and Explicit Commitment (clear timeline and accountability metric).',
          },
          {
            title: 'Lesson 2: Mediating Executive & Co-Founder Deadlocks',
            content_type: 'lesson',
            body_markdown: 'When two executives disagree over roadmap or ownership, avoid shuttle diplomacy. Convene a structured joint session focused on shared customer outcomes, surface non-negotiable constraints, and assign a single DRI (Directly Responsible Individual).',
          },
          {
            title: 'Reflection Exercise: Preparing a Delayed Conversation',
            content_type: 'reflection',
            body_markdown: 'Describe one workplace disagreement or performance conversation you have postponed. Draft your opening two sentences using neutral, fact-based framing and identify the specific commitment you want to leave the room with.',
          },
        ],
      },
    ];

    const insMod = db.prepare(
      'INSERT INTO leadership_modules (id, slug, title, area, summary, estimated_minutes, is_published, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
    );
    const insContent = db.prepare(
      'INSERT INTO module_content (id, module_id, title, content_type, body_markdown, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, 1)',
    );

    for (const m of modules) {
      insMod.run(m.id, m.slug, m.title, m.area, m.summary, m.estimated_minutes, m.sort_order);
      m.contents.forEach((c, idx) => {
        insContent.run(crypto.randomUUID(), m.id, c.title, c.content_type, c.body_markdown, idx + 1);
      });
    }
  }

  const existingSettings = db.prepare('SELECT key FROM platform_settings LIMIT 1').get();
  if (!existingSettings) {
    db.prepare('INSERT INTO platform_settings (key, value) VALUES (?, ?)').run(
      'general',
      JSON.stringify({
        platformName: 'Meridian Executive',
        requireCoachApproval: true,
        aiInsightsEnabled: true,
        defaultSessionDurationMinutes: 60,
      }),
    );
  }
}

function seedDevelopmentSampleData(): void {
  const existingUsers = db.prepare('SELECT id FROM profiles LIMIT 1').get();
  if (existingUsers) return;

  // Non-admin sample credentials use isolated per-seed random hashes;
  // Demo switcher calls /api/auth/demo-login in dev mode (never used for admin).
  const randomSampleSecret = crypto.randomBytes(24).toString('hex');
  const sampleHash = hashPassword(randomSampleSecret);

  const founderId = '33333333-3333-4333-8333-333333333301';
  const coachElenaId = '44444444-4444-4444-8444-444444444401';
  const coachMarcusId = '44444444-4444-4444-8444-444444444402';
  const coachPriyaId = '44444444-4444-4444-8444-444444444403';
  const coachJulianId = '44444444-4444-4444-8444-444444444404';

  const insProfile = db.prepare(
    'INSERT INTO profiles (id, email, password_hash, full_name, avatar_url, role, status, onboarding_completed, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
  );

  insProfile.run(
    founderId,
    'alex.rivera@apexventures.io',
    sampleHash,
    'Alex Rivera',
    '/src/assets/images/founder_alex_rivera_1796229767112.jpg',
    'founder',
    'active',
    1,
  );
  insProfile.run(
    coachElenaId,
    'elena.vance@meridian.exec',
    sampleHash,
    'Dr. Elena Vance',
    '/src/assets/images/coach_elena_vance_1796229764873.jpg',
    'coach',
    'active',
    1,
  );
  insProfile.run(
    coachMarcusId,
    'marcus.thorne@meridian.exec',
    sampleHash,
    'Marcus Thorne',
    '/src/assets/images/coach_marcus_thorne_1796229765760.jpg',
    'coach',
    'active',
    1,
  );
  insProfile.run(
    coachPriyaId,
    'priya.nair@meridian.exec',
    sampleHash,
    'Priya Nair',
    '/src/assets/images/coach_priya_nair_1796229764860.jpg',
    'coach',
    'active',
    1,
  );
  insProfile.run(
    coachJulianId,
    'julian.mercer@meridian.exec',
    sampleHash,
    'Julian Mercer',
    '/src/assets/images/coach_julian_mercer_1796229765732.jpg',
    'coach',
    'active',
    1,
  );

  db.prepare(
    `INSERT INTO founder_profiles (id, user_id, designation, company, industry, years_experience, leadership_challenges, coaching_goals, preferred_areas, bio, completion_pct)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    founderId,
    'Chief Executive Officer & Co-Founder',
    'Northstar Cloud Systems',
    'Enterprise B2B SaaS',
    9,
    JSON.stringify(['Board Alignment & Reporting', 'Executive Delegation', 'Co-Founder / C-Suite Conflict']),
    JSON.stringify(['Establish crisp 72-hour board pre-read cadence', 'Delegate Series B operational ownership to VP bench']),
    JSON.stringify(['Leadership Psychology', 'Board Navigation']),
    'Scaling Northstar Cloud Systems from 45 to 120 team members following Series B financing.',
    100,
  );

  const coaches = [
    {
      profileId: '55555555-5555-4555-8555-555555555501',
      userId: coachElenaId,
      headline: 'Executive Psychologist & Leadership Performance Advisor',
      biography: 'Former organizational psychology faculty and advisor to 40+ Series A–D founders navigating rapid organizational scale, emotional regulation, and executive presence.',
      qualifications: 'PhD Organizational Psychology, Stanford University',
      certifications: 'ICF Master Certified Coach (MCC), Hogan Assessment Certified',
      years_experience: 16,
      coaching_areas: ['Leadership Psychology', 'Executive Coaching', 'Founder Coaching'],
      industries: ['B2B SaaS', 'AI & Infrastructure', 'FinTech'],
      languages: ['English', 'Spanish'],
      coaching_approach: 'Evidence-based cognitive behavioral and systemic leadership coaching anchored in real boardroom decisions.',
      timezone: 'America/Los_Angeles',
      approval_status: 'approved',
      expertise: [
        ['Leadership', 'Executive Specialist'],
        ['Emotional Intelligence', 'Executive Specialist'],
        ['Decision Making', 'Advanced'],
        ['Communication', 'Advanced'],
      ],
    },
    {
      profileId: '55555555-5555-4555-8555-555555555502',
      userId: coachMarcusId,
      headline: 'Two-Time Venture CEO & Board Governance Strategist',
      biography: 'Led two enterprise software companies through Series C and acquisition; now coaches CEOs on board dynamics, investor narratives, and capital-stage transitions.',
      qualifications: 'MBA Harvard Business School, Former Public & Venture Board Director',
      certifications: 'NACD Directorship Certified, Marshall Goldsmith Stakeholder Centered Coaching',
      years_experience: 21,
      coaching_areas: ['Board Navigation', 'Executive Coaching', 'Founder Coaching'],
      industries: ['Enterprise Software', 'Cybersecurity', 'DeepTech'],
      languages: ['English'],
      coaching_approach: 'Direct, pragmatic boardroom simulation combined with pre-read architecture and stakeholder mapping.',
      timezone: 'America/New_York',
      approval_status: 'approved',
      expertise: [
        ['Board/Stakeholder Management', 'Executive Specialist'],
        ['Decision Making', 'Executive Specialist'],
        ['Communication', 'Advanced'],
        ['Leadership', 'Advanced'],
      ],
    },
    {
      profileId: '55555555-5555-4555-8555-555555555503',
      userId: coachPriyaId,
      headline: 'C-Suite Conflict Mediator & Executive Team Alignment Coach',
      biography: 'Specializes in high-stakes co-founder alignment, executive team resets, and radical candor accountability systems across high-growth technology companies.',
      qualifications: 'JD / MA Conflict Resolution, Columbia University',
      certifications: 'ICF Professional Certified Coach (PCC), Harvard Program on Negotiation',
      years_experience: 14,
      coaching_areas: ['Conflict Management', 'Leadership Psychology', 'Executive Coaching'],
      industries: ['Marketplace', 'HealthTech', 'Enterprise SaaS'],
      languages: ['English', 'Hindi'],
      coaching_approach: 'Structured mediation frameworks that turn latent leadership tension into clear ownership agreements.',
      timezone: 'America/New_York',
      approval_status: 'approved',
      expertise: [
        ['Conflict Management', 'Executive Specialist'],
        ['Communication', 'Executive Specialist'],
        ['Emotional Intelligence', 'Advanced'],
        ['Leadership', 'Core'],
      ],
    },
    {
      profileId: '55555555-5555-4555-8555-555555555504',
      userId: coachJulianId,
      headline: 'Operations & Scaling Executive Coach (Pending Review)',
      biography: 'Former COO advising technical founders on executive delegation, cross-functional conflict, and leadership cadence past 100 employees.',
      qualifications: 'MS Management Science, MIT Sloan',
      certifications: 'ICF Associate Certified Coach (ACC)',
      years_experience: 11,
      coaching_areas: ['Leadership Psychology', 'Conflict Management', 'Founder Coaching'],
      industries: ['Developer Tools', 'Robotics', 'B2B SaaS'],
      languages: ['English', 'German'],
      coaching_approach: 'Operational clarity paired with weekly reflection rituals.',
      timezone: 'Europe/London',
      approval_status: 'pending',
      expertise: [
        ['Leadership', 'Advanced'],
        ['Conflict Management', 'Advanced'],
      ],
    },
  ];

  const insCoach = db.prepare(
    `INSERT INTO coach_profiles (id, user_id, headline, biography, qualifications, certifications, years_experience, coaching_areas, industries, languages, coaching_approach, timezone, approval_status, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
  );
  const insExp = db.prepare(
    'INSERT INTO coach_expertise (id, coach_id, area_name, proficiency_level) VALUES (?, ?, ?, ?)',
  );
  const insAvail = db.prepare(
    'INSERT INTO coach_availability (id, coach_id, available_date, start_time, end_time, timezone, is_available) VALUES (?, ?, ?, ?, ?, ?, 1)',
  );

  const today = new Date();
  const formatDate = (offsetDays: number): string => {
    const d = new Date(today.getTime() + offsetDays * 86400000);
    return d.toISOString().slice(0, 10);
  };

  for (const c of coaches) {
    insCoach.run(
      c.profileId,
      c.userId,
      c.headline,
      c.biography,
      c.qualifications,
      c.certifications,
      c.years_experience,
      JSON.stringify(c.coaching_areas),
      JSON.stringify(c.industries),
      JSON.stringify(c.languages),
      c.coaching_approach,
      c.timezone,
      c.approval_status,
    );
    for (const [areaName, prof] of c.expertise) {
      insExp.run(crypto.randomUUID(), c.profileId, areaName, prof);
    }
    // Seed upcoming availability slots for approved coaches
    if (c.approval_status === 'approved') {
      insAvail.run(crypto.randomUUID(), c.profileId, formatDate(1), '10:00', '11:00', c.timezone);
      insAvail.run(crypto.randomUUID(), c.profileId, formatDate(2), '14:00', '15:00', c.timezone);
      insAvail.run(crypto.randomUUID(), c.profileId, formatDate(4), '09:30', '10:30', c.timezone);
      insAvail.run(crypto.randomUUID(), c.profileId, formatDate(6), '16:00', '17:00', c.timezone);
    }
  }

  // Seed one baseline assessment result for sample founder so dashboard & matching immediately show real calculated data
  const assessmentId = '11111111-1111-4111-8111-111111111111';
  const attemptId = crypto.randomUUID();
  const qRows = db
    .prepare('SELECT id, category FROM assessment_questions WHERE assessment_id = ? ORDER BY sort_order')
    .all(assessmentId) as { id: string; category: string }[];

  const scoreByCategory: Record<string, number> = {
    'Leadership': 4,
    'Decision Making': 4,
    'Communication': 4,
    'Emotional Intelligence': 3,
    'Conflict Management': 2,
    'Board/Stakeholder Management': 3,
  };

  const answersForCalc: { category: string; scoreValue: number; maxOptionScore: number }[] = [];
  const insResp = db.prepare(
    'INSERT INTO assessment_responses (id, assessment_id, user_id, attempt_id, question_id, option_id, score_value) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );

  for (const q of qRows) {
    const targetScore = scoreByCategory[q.category] ?? 3;
    const opt = db
      .prepare('SELECT id, score_value FROM assessment_options WHERE question_id = ? AND score_value = ? LIMIT 1')
      .get(q.id, targetScore) as { id: string; score_value: number } | undefined;
    if (opt) {
      insResp.run(crypto.randomUUID(), assessmentId, founderId, attemptId, q.id, opt.id, opt.score_value);
      answersForCalc.push({ category: q.category, scoreValue: opt.score_value, maxOptionScore: 5 });
    }
  }

  const calc = calculateAssessmentResult(answersForCalc);
  db.prepare(
    `INSERT INTO assessment_results (id, assessment_id, user_id, attempt_id, overall_score, category_scores, strengths, development_areas, recommended_focus, suggested_topics)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    assessmentId,
    founderId,
    attemptId,
    calc.overallScore,
    JSON.stringify(calc.categoryScores),
    JSON.stringify(calc.strengths),
    JSON.stringify(calc.developmentAreas),
    JSON.stringify(calc.recommendedFocus),
    JSON.stringify(calc.suggestedTopics),
  );

  // Sample Sessions (one completed with notes, one confirmed upcoming)
  const completedSessionId = '66666666-6666-4666-8666-666666666601';
  const upcomingSessionId = '66666666-6666-4666-8666-666666666602';

  db.prepare(
    `INSERT INTO sessions (id, founder_id, coach_id, scheduled_date, start_time, end_time, timezone, session_type, focus_area, agenda, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    completedSessionId,
    founderId,
    coachElenaId,
    formatDate(-5),
    '10:00',
    '11:00',
    'America/Los_Angeles',
    'Executive Diagnostic Debrief',
    'Leadership Psychology',
    'Review assessment baseline and identify delegation bottlenecks.',
    'Completed',
  );

  db.prepare(
    `INSERT INTO session_notes (id, session_id, coach_id, notes, feedback, action_items, follow_up_recommendations, is_shared_with_founder)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
  ).run(
    crypto.randomUUID(),
    completedSessionId,
    coachElenaId,
    'Alex demonstrated strong strategic clarity and openness to delegating engineering roadmap reviews. Key bottleneck remains stepping into cross-functional VP disagreements prematurely.',
    'Strong self-awareness on control triggers; focus next two weeks on letting VPs resolve resource tension before intervening.',
    JSON.stringify([
      'Write explicit decision-rights charter for VP Product and VP Engineering',
      'Complete Conflict Management Module Reflection #1 before next session',
    ]),
    'Schedule a follow-up Board Navigation pre-read review with Marcus Thorne or continue Leadership Psychology cadence.',
  );

  db.prepare(
    `INSERT INTO sessions (id, founder_id, coach_id, scheduled_date, start_time, end_time, timezone, session_type, focus_area, agenda, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    upcomingSessionId,
    founderId,
    coachMarcusId,
    formatDate(3),
    '14:00',
    '15:00',
    'America/New_York',
    'Board Pre-Read Architecture',
    'Board Navigation',
    'Restructure Q1 board deck into a 72-hour narrative memo with 3 strategic debate questions.',
    'Confirmed',
  );

  // Sample Goals + Goal Updates
  const goal1Id = crypto.randomUUID();
  const goal2Id = crypto.randomUUID();

  db.prepare(
    `INSERT INTO goals (id, founder_id, title, description, category, target_metric, deadline, status, progress_pct)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    goal1Id,
    founderId,
    'Ship 72-Hour Board Pre-Read Architecture',
    'Replace backward-looking slide walkthroughs with a concise narrative memo distributed 72 hours before each board meeting.',
    'Board Navigation',
    '100% of Q1 board directors review packet 48h+ prior',
    formatDate(21),
    'In Progress',
    65,
  );

  db.prepare(
    `INSERT INTO goals (id, founder_id, title, description, category, target_metric, deadline, status, progress_pct)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    goal2Id,
    founderId,
    'Resolve VP Product / Engineering Ownership Friction',
    'Facilitate a joint alignment charter so roadmap escalations no longer require CEO tie-breaking weekly.',
    'Conflict Management',
    'Zero recurring escalations over 30 days',
    formatDate(14),
    'In Progress',
    40,
  );

  db.prepare(
    'INSERT INTO goal_updates (id, goal_id, user_id, previous_pct, new_pct, status, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    crypto.randomUUID(),
    goal1Id,
    founderId,
    25,
    65,
    'In Progress',
    'Drafted memo template and pre-wired audit committee chair.',
  );

  // Sample Notifications
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, message, category, link, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
  ).run(
    crypto.randomUUID(),
    founderId,
    'Session Confirmed with Marcus Thorne',
    'Your Board Pre-Read Architecture session is confirmed.',
    'session',
    '/sessions',
  );
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, message, category, link, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
  ).run(
    crypto.randomUUID(),
    founderId,
    'Coaching Notes Shared',
    'Dr. Elena Vance shared notes and action items from your diagnostic debrief.',
    'session',
    '/sessions',
  );
}
