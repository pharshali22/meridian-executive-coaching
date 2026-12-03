# Meridian Executive — C-Suite & Founder Executive Coaching (45% MVP)

A structured executive coaching platform enabling startup founders and C-suite leaders to assess leadership capabilities, match with vetted executive coaches, complete core development modules, book coaching sessions, and track measurable leadership goals.

## Core Product Loop

**Assess → Identify → Match → Coach → Practice → Apply → Measure → Improve**

## Key Features Implemented

### Founder / Executive
- Email/password registration, login, password reset, and multi-step executive onboarding (`name`, `photo`, `designation`, `company`, `industry`, `experience`, `challenges`, `goals`, `preferred coaching areas`) with live completion progress.
- Reusable 12-question **Executive Leadership Diagnostic** across 6 dimensions (*Leadership, Decision Making, Communication, Emotional Intelligence, Conflict Management, Board/Stakeholder Management*) with configurable database scoring.
- **Assessment Results Dashboard** with Recharts competency breakdown, strengths, development areas, recommended modules, and optional Gemini AI reflection preparation insights.
- **Core Coaching Modules**: *Leadership Psychology*, *Board Navigation* (with board prep checklist), and *Conflict Management*, complete with interactive reflection notes and completion tracking.
- **Coach Discovery & Rule-Based Matching**: Searchable, filterable directory of admin-approved coaches with transparent match scores and human-readable explanations.
- **Session Booking & Double-Booking Prevention**: Request sessions from coach availability or custom windows; cancel sessions; inspect shared coach notes and action items.
- **Goals & Progress Dashboard**: Create goals, log progress updates with `goal_updates` history, and visualize assessment progression and module mastery.

### Coach
- Coach onboarding profile (`headline`, `biography`, `qualifications`, `certifications`, `experience`, `coaching areas`, `industries`, `languages`, `approach`, `expertise`) submitted into the admin review queue (`pending` → `approved` / `rejected`).
- **Availability Management**: Publish date/time windows with overlap validation.
- **Coach Session Workspace**: Confirm/decline/complete bookings, inspect permitted founder context (challenges, assessment summary, goals), and write session notes, feedback, action items, and follow-up recommendations.

### Admin
- Platform overview with 10 real-time KPI cards and Recharts analytics.
- **User Management**: Search/filter users and activate/deactivate/suspend accounts with confirmation dialogs.
- **Coach Governance**: Inspect pending coaches, approve, reject with required reason, deactivate, or reactivate.
- **Assessment & Content Management**: Add/toggle diagnostic questions and create/edit/publish/delete module sections.
- **Session Oversight, Audit Logs & Settings**: Monitor platform sessions, audit administrative actions chronologically, and toggle AI insights / coach approval settings.

## Technology Stack
- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, React Hook Form, Zod, Recharts, Lucide React
- **Backend & Database**: Express (`server.ts`) with Node built-in SQLite (`node:sqlite`) for zero-config local execution + full PostgreSQL / Supabase schema & RLS migrations (`supabase/migrations/001_initial_schema.sql`)
- **AI (Optional & Isolated)**: `@google/genai` (`gemini-4-hydrogen`) on `/api/ai/insights` with graceful non-AI fallback

## Prerequisites
- Node.js `>= 22.14.0`
- npm `>= 10`

## Installation & Local Development

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables
See `.env.example`:
- `GEMINI_API_KEY`: Optional Gemini API key for server-side reflection insights
- `SESSION_SECRET`: Server-side HMAC session signing secret
- `ADMIN_ACCESS_KEY`: Optional server-side admin passcode
- `SQLITE_DB_PATH`: Path to local SQLite DB (`./data/meridian.db`)
- `VITE_DATA_PROVIDER`: `"api"` (built-in Express backend) or `"supabase"`
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`: Optional hosted Supabase credentials

## Supabase Database Setup
1. Create a Supabase project.
2. Apply `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor or via `supabase db push`.
3. Optionally run `supabase/seed.sql` in non-production environments to seed baseline assessment questions and modules.
4. Configure `VITE_DATA_PROVIDER="supabase"`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in Vercel environment variables.

## Testing & Verification

```bash
npm run lint     # TypeScript typecheck
npm test         # Vitest unit & DB constraint tests
npm run build    # Production Vite bundle
```

## Production Build & Deployment (Vercel + Supabase)
- Build command: `npm run build`
- Output directory: `dist`
- Full-stack Node start: `npm start` (`node server.ts`)
- SPA routing config included in `vercel.json`.

## Project Structure
- `server.ts` — Express API server & Vite middleware
- `server/` — `db.ts`, `security.ts`, `scoring.ts`, `ai.ts`
- `supabase/migrations/` — PostgreSQL DDL & Row Level Security policies
- `src/services/` — Modular API & Supabase service layer
- `src/contexts/` — `AuthContext`, `ToastContext`
- `src/pages/` — `auth/`, `founder/`, `coach/`, `admin/`
- `src/components/ui/` — Reusable executive UI primitives
- `src/tests/` — Vitest unit and database constraint tests
