import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Lock,
  Menu,
  Scale,
  ShieldCheck,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface ChallengeItem {
  number: string;
  title: string;
  description: string;
}

interface PillarItem {
  number: string;
  title: string;
  summary: string;
  focusPoints: string[];
}

interface AudienceItem {
  role: string;
  context: string;
  outcome: string;
}

interface JourneyStep {
  step: string;
  title: string;
  detail: string;
  routeLabel: string;
}

interface FaqItem {
  question: string;
  answer: string;
}

const CHALLENGES: ChallengeItem[] = [
  {
    number: '01',
    title: 'Scaling beyond founder execution',
    description:
      'Transitioning from direct problem-solver to building executive leverage, delegating ownership to VPs, and holding leadership teams accountable.',
  },
  {
    number: '02',
    title: 'Boardroom alignment & investor narrative',
    description:
      'Preparing disciplined pre-reads, framing strategic trade-offs clearly, and navigating governance scrutiny without losing operational momentum.',
  },
  {
    number: '03',
    title: 'Co-founder & C-suite friction',
    description:
      'Addressing role ambiguity, strategic disagreements, and unspoken tension at the executive table before misalignment slows the organization.',
  },
  {
    number: '04',
    title: 'Sustained decision clarity under pressure',
    description:
      'Maintaining emotional regulation and decisive judgment across fundraising cycles, reorganizations, and high-stakes leadership transitions.',
  },
];

const COACHING_AREAS: PillarItem[] = [
  {
    number: '01',
    title: 'Leadership Psychology',
    summary:
      'Strengthen executive self-awareness, emotional regulation under pressure, delegation confidence, and decision velocity.',
    focusPoints: [
      'Pattern recognition under high-stakes stress',
      'Transitioning from operator habits to executive leverage',
      'Sustaining presence and clarity through ambiguity',
    ],
  },
  {
    number: '02',
    title: 'Board Navigation',
    summary:
      'Build trusted governance cadences, crisp board materials, and strategic alignment with directors and institutional investors.',
    focusPoints: [
      'Structured board pre-reads and narrative framing',
      'Managing difficult updates and capital trade-offs',
      'Proactive alignment with lead directors between meetings',
    ],
  },
  {
    number: '03',
    title: 'Conflict Management',
    summary:
      'Resolve co-founder divergence, C-suite friction, and cross-functional bottlenecks with directness and institutional trust.',
    focusPoints: [
      'Structured frameworks for difficult executive conversations',
      'De-escalating cross-functional priority disputes',
      'Negotiating clear decision rights across senior leaders',
    ],
  },
];

const AUDIENCES: AudienceItem[] = [
  {
    role: 'Startup Founders',
    context: 'Seed through growth-stage founders building their first executive bench.',
    outcome: 'Shift from reactive firefighting to structured leadership and board readiness.',
  },
  {
    role: 'Chief Executive Officers',
    context: 'CEOs steering company-wide strategy, capital allocation, and board governance.',
    outcome: 'Sharpen narrative alignment, executive accountability, and decision cadence.',
  },
  {
    role: 'C-Suite Executives',
    context: 'COOs, CFOs, CTOs, and CPOs carrying enterprise-wide operational scope.',
    outcome: 'Strengthen peer alignment across the C-suite and resolve cross-org tension.',
  },
  {
    role: 'Senior Leaders',
    context: 'VP and SVP leaders stepping into broader executive and board-facing mandates.',
    outcome: 'Close specific leadership gaps measured through diagnostics and coaching goals.',
  },
];

const JOURNEY_STEPS: JourneyStep[] = [
  {
    step: '01',
    title: 'Create your account',
    detail:
      'Register in under a minute as a Founder / C-Suite executive, or apply to join the platform as an Executive Coach.',
    routeLabel: 'Registration',
  },
  {
    step: '02',
    title: 'Complete executive onboarding',
    detail:
      'Record your executive title, company context, primary leadership challenges, coaching goals, and preferred pillars.',
    routeLabel: 'Onboarding',
  },
  {
    step: '03',
    title: 'Complete the 12-question diagnostic',
    detail:
      'Evaluate your baseline across six executive leadership dimensions to identify priority development areas.',
    routeLabel: 'Assessment',
  },
  {
    step: '04',
    title: 'Match & book an approved coach',
    detail:
      'Review transparent coach match explanations, filter by expertise, and request a time from live availability.',
    routeLabel: 'Coach Discovery',
  },
  {
    step: '05',
    title: 'Practice, apply & track progress',
    detail:
      'Work through curated modules in your Focus Areas, update measurable leadership goals, and review session notes.',
    routeLabel: 'Founder Dashboard',
  },
];

const OPERATING_LOOP = [
  'Assess',
  'Identify',
  'Match',
  'Coach',
  'Practice',
  'Apply',
  'Measure',
  'Improve',
];

const REPRESENTATIVE_DIMENSIONS = [
  { label: 'Self-Awareness & Emotional Regulation', score: 78 },
  { label: 'Decision Velocity & Clarity', score: 72 },
  { label: 'Board Communication & Governance', score: 54 },
  { label: 'Strategic Alignment', score: 70 },
  { label: 'Conflict Navigation', score: 58 },
  { label: 'Delegation & Executive Trust', score: 66 },
];

const REPRESENTATIVE_COACHES = [
  {
    name: 'Dr. Elena Vance',
    title: 'Executive Psychologist & Former Operating Advisor',
    areas: 'Leadership Psychology · Conflict Management',
    matchScore: '92% Match',
    reason: 'Aligns with your Board & Conflict priority focus areas and executive delegation goals.',
    image: '/src/assets/images/coach_elena_vance_1796229764873.jpg',
    initials: 'EV',
  },
  {
    name: 'Marcus Thorne',
    title: 'Independent Board Director & 2x SaaS CEO',
    areas: 'Board Navigation · Leadership Psychology',
    matchScore: '89% Match',
    reason: 'Specializes in board pre-read governance and Series B+ executive scaling.',
    image: '/src/assets/images/coach_marcus_thorne_1796229765760.jpg',
    initials: 'MT',
  },
  {
    name: 'Priya Nair',
    title: 'C-Suite Mediator & Organizational Strategist',
    areas: 'Conflict Management · Board Navigation',
    matchScore: '86% Match',
    reason: 'Focuses on co-founder alignment and senior leadership decision rights.',
    image: '/src/assets/images/coach_priya_nair_1796229764860.jpg',
    initials: 'PN',
  },
];

const FAQS: FaqItem[] = [
  {
    question: 'What happens after I click Get Started?',
    answer:
      'You will open the Meridian account creation screen, select Founder / C-Suite, and enter your existing 3-step executive onboarding profile. From there, you can complete the 12-question Leadership Diagnostic, review your scores, and access matched coaches on your Founder Dashboard.',
  },
  {
    question: 'How are coaches approved and matched with founders?',
    answer:
      'Every coach submits their qualifications, executive experience, and coaching areas for administrator review before appearing in the directory. Recommendations are computed transparently from your selected challenges, preferred coaching pillars, and assessment results.',
  },
  {
    question: 'What does the Leadership Assessment cover?',
    answer:
      'The baseline diagnostic evaluates 12 structured prompts mapped across six dimensions spanning Leadership Psychology, Board Navigation, and Conflict Management, highlighting your strongest capabilities and priority development areas.',
  },
  {
    question: 'How are coaching notes and executive context kept confidential?',
    answer:
      'Access inside the platform is role-scoped: coaches only view permitted client context for active engagements, and session documentation distinguishes between takeaways shared with the executive and private coach notes.',
  },
  {
    question: 'Can executive coaches also apply through Meridian Executive?',
    answer:
      'Yes. During registration, select Executive Coach to submit your qualifications, coaching pillars, and weekly availability slots for administrator approval.',
  },
  {
    question: 'Do I have to schedule a coaching session immediately?',
    answer:
      'No. You can complete onboarding, run your leadership diagnostic, explore modules across all three coaching pillars, and set leadership goals in your workspace before requesting a session.',
  },
];

function PortraitWithFallback({
  src,
  alt,
  initials,
}: {
  src: string;
  alt: string;
  initials: string;
}) {
  const [errored, setErrored] = useState(false);
  if (errored) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D4C8AA] bg-[#0B1426] font-display text-sm font-semibold text-[#FAF8F4]">
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className="h-12 w-12 shrink-0 rounded-full border border-[#D4C8AA] object-cover bg-slate-200"
    />
  );
}

export function LandingPage() {
  const { user, getHomeRoute } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreview, setActivePreview] = useState<'diagnostic' | 'coaches' | 'workspace'>('diagnostic');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [heroImageError, setHeroImageError] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navLinks = [
    { href: '#coaching-areas', label: 'Coaching Areas' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#who-its-for', label: "Who It's For" },
    { href: '#faqs', label: 'FAQs' },
  ];

  const dashboardRoute = user ? getHomeRoute(user.role) : '/dashboard';

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#0B1426] overflow-x-clip">
      {/* Responsive Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E5DEC9] bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1426] rounded-md"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0B1426] text-[#C59B38]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0B1426]">
              Meridian Executive
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#334155] transition-colors hover:text-[#0B1426] whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {user ? (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-[#EFE9DC] hover:text-[#0B1426] whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  to={dashboardRoute}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0B1426] px-4 py-2 text-sm font-semibold text-[#FAF8F4] transition-colors hover:bg-[#16223A] whitespace-nowrap"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="h-4 w-4 text-[#C59B38]" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-[#EFE9DC] hover:text-[#0B1426] whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0B1426] px-4 py-2 text-sm font-semibold text-[#FAF8F4] transition-colors hover:bg-[#16223A] whitespace-nowrap"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4 text-[#C59B38]" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="inline-flex lg:hidden h-11 w-11 items-center justify-center rounded-lg border border-[#D8CEB8] bg-white text-[#0B1426] transition-colors hover:bg-[#F3EDE0] cursor-pointer"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Hamburger Drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="lg:hidden border-t border-[#E5DEC9] bg-[#FAF8F4] px-4 py-4 space-y-2"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#0B1426] hover:bg-[#EFE9DC]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="pt-3 border-t border-[#E5DEC9] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#D4C8AA] bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1426] hover:bg-[#F3EDE0]"
              >
                Sign In
              </Link>
              {user ? (
                <Link
                  to={dashboardRoute}
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0B1426] px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:bg-[#16223A]"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="h-4 w-4 text-[#C59B38]" />
                </Link>
              ) : (
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0B1426] px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:bg-[#16223A]"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4 text-[#C59B38]" />
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative bg-[#0B1426] text-[#FAF8F4]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7 space-y-6">
                <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-[#D8B55B]">
                  C-Suite &amp; Founder Executive Coaching
                </p>

                <h1 className="font-display text-3xl font-semibold leading-[1.12] tracking-tight text-[#FAF8F4] sm:text-5xl lg:text-[3.35rem]">
                  Lead with clarity. Navigate complexity. Build lasting impact.
                </h1>

                <p className="max-w-2xl text-base leading-relaxed text-[#CBD5E1] sm:text-lg">
                  Meridian Executive pairs structured leadership diagnostics, curated development modules, and vetted executive coaches inside one confidential platform built for startup founders and C-suite leaders.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-2">
                  <Link
                    to="/register"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#C59B38] px-6 py-3 text-sm font-semibold text-[#0B1426] transition-colors hover:bg-[#D4AD4E] whitespace-nowrap"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-[#334155] bg-[#131F36] px-6 py-3 text-sm font-semibold text-[#FAF8F4] transition-colors hover:border-[#C59B38]/60 hover:bg-[#192744] whitespace-nowrap"
                  >
                    Sign In
                  </Link>
                  {user && (
                    <Link
                      to={dashboardRoute}
                      className="inline-flex min-h-[44px] items-center justify-center sm:justify-start gap-1.5 px-2 text-sm font-medium text-[#D8B55B] hover:text-[#FAF8F4] whitespace-nowrap"
                    >
                      <span>Resume workspace</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}
                </div>

                <div className="border-t border-[#1E293B] pt-6">
                  <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8] mb-2.5">
                    The Meridian Coaching Cadence
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 font-mono text-xs text-[#E2E8F0]">
                    {OPERATING_LOOP.map((item, idx) => (
                      <React.Fragment key={item}>
                        <span>{item}</span>
                        {idx < OPERATING_LOOP.length - 1 && (
                          <span aria-hidden="true" className="text-[#C59B38]">
                            →
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-xl border border-[#24324D] bg-[#131F36]">
                  {heroImageError ? (
                    <div className="aspect-[16/10] flex flex-col justify-between p-6 sm:p-8 bg-[#131F36]">
                      <p className="font-mono text-xs uppercase tracking-widest text-[#C59B38]">
                        Executive Advisory Workspace
                      </p>
                      <p className="font-display text-xl font-semibold text-[#FAF8F4]">
                        Leadership Psychology · Board Navigation · Conflict Management
                      </p>
                    </div>
                  ) : (
                    <img
                      src="/src/assets/images/hero_executive_study_1796229764337.jpg"
                      alt="Executive study and boardroom leadership setting"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImageError(true)}
                      className="aspect-[16/10] w-full object-cover"
                    />
                  )}
                  <div className="border-t border-[#24324D] px-5 py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#FAF8F4]">
                        Structured Executive Development
                      </p>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">
                        Diagnostic baseline · Vetted coaches · Measurable goals
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#D8B55B] whitespace-nowrap">
                      3 Core Pillars
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Introduction to Meridian Executive */}
        <section className="border-b border-[#E5DEC9] bg-[#FAF8F4]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#9A7422]">
                  Why Meridian Executive
                </p>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#0B1426] sm:text-3xl">
                  Built for the real decisions founders and executives carry every week.
                </h2>
              </div>
              <div className="lg:col-span-7 space-y-4 text-base leading-relaxed text-[#334155]">
                <p>
                  Generic leadership advice rarely survives contact with an impatient board, an overdue executive hire, or a strained co-founder relationship. At senior levels, the hardest bottlenecks are rarely technical—they are psychological, structural, and relational.
                </p>
                <p>
                  Meridian Executive gives founders and C-suite leaders a coherent system: diagnose leadership gaps objectively, match with administrator-vetted executive coaches who fit your context, practice structured frameworks, and track measurable progress over time.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Common Executive Leadership Challenges */}
        <section className="bg-[#F4EFE4] border-b border-[#E5DEC9]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#9A7422]">
                Executive Pressures
              </p>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#0B1426] sm:text-3xl">
                Common leadership challenges as organizations scale
              </h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#475569]">
                Meridian is structured around the inflection points where executive habits either compound team performance or silently bottleneck it.
              </p>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {CHALLENGES.map((item) => (
                <div
                  key={item.number}
                  className="rounded-xl border border-[#DFD5BE] bg-[#FAF8F4] p-6 sm:p-7"
                >
                  <span className="font-mono text-xs font-medium text-[#9A7422]">
                    {item.number}
                  </span>
                  <h3 className="mt-2.5 font-display text-lg font-semibold text-[#0B1426]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Three Core Coaching Areas */}
        <section id="coaching-areas" className="scroll-mt-20 bg-[#FAF8F4] border-b border-[#E5DEC9]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#9A7422]">
                  Core Curriculum &amp; Coaching Pillars
                </p>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#0B1426] sm:text-3xl">
                  Three disciplines at the center of executive impact
                </h2>
              </div>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#0B1426] hover:text-[#9A7422] whitespace-nowrap"
              >
                <span>Assess your baseline</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {COACHING_AREAS.map((area) => (
                <article
                  key={area.number}
                  className="flex flex-col justify-between rounded-xl border border-[#DFD5BE] bg-white p-6 sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-[#EFE9DC] pb-4">
                      <span className="font-mono text-xs font-medium text-[#9A7422]">
                        Pillar {area.number}
                      </span>
                      <span className="h-1.5 w-8 rounded-full bg-[#C59B38]/60" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-display text-xl font-semibold text-[#0B1426]">
                      {area.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                      {area.summary}
                    </p>
                    <ul className="mt-5 space-y-2.5 border-t border-[#F3EDE0] pt-4">
                      {area.focusPoints.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-sm text-[#334155]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7422]" aria-hidden="true" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Target Audience */}
        <section id="who-its-for" className="scroll-mt-20 bg-[#0B1426] text-[#FAF8F4]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#D8B55B]">
                Who It&apos;s For
              </p>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#FAF8F4] sm:text-3xl">
                Designed for leaders accountable for enterprise outcomes
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((item) => (
                <div
                  key={item.role}
                  className="rounded-xl border border-[#22304A] bg-[#111C33] p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#FAF8F4]">
                      {item.role}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                      {item.context}
                    </p>
                  </div>
                  <p className="border-t border-[#22304A] pt-3.5 text-xs leading-relaxed text-[#D8B55B]">
                    {item.outcome}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Step-by-Step Customer Onboarding Journey */}
        <section id="how-it-works" className="scroll-mt-20 bg-[#FAF8F4] border-b border-[#E5DEC9]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#9A7422]">
                  Customer Onboarding Journey
                </p>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#0B1426] sm:text-3xl">
                  From registration to your first executive coaching cycle
                </h2>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#475569]">
                  Every new executive follows a guided path from onboarding context through diagnostic scoring, coach matching, and measurable goal execution.
                </p>
              </div>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0B1426] px-5 py-2.5 text-sm font-semibold text-[#FAF8F4] transition-colors hover:bg-[#16223A] whitespace-nowrap shrink-0"
              >
                <span>Begin Onboarding</span>
                <ArrowRight className="h-4 w-4 text-[#C59B38]" />
              </Link>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
              {JOURNEY_STEPS.map((step) => (
                <div
                  key={step.step}
                  className="rounded-xl border border-[#DFD5BE] bg-white p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#9A7422]">
                        STEP {step.step}
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B]">
                        {step.routeLabel}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-base font-semibold text-[#0B1426]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                      {step.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Platform Features & Representative Product Experience Previews */}
        <section className="bg-[#F4EFE4] border-b border-[#E5DEC9]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#9A7422]">
                    Platform Capabilities
                  </p>
                  <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#0B1426] sm:text-3xl">
                    One integrated workspace for diagnostics, coaching, and execution
                  </h2>
                  <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#475569]">
                    Explore how Meridian brings your diagnostic profile, matched coaches, and coaching goals together inside the founder workspace.
                  </p>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      id: 'diagnostic' as const,
                      icon: ClipboardCheck,
                      title: '6-Dimension Leadership Diagnostic',
                      detail: '12-question assessment scoring Leadership Psychology, Board Navigation, and Conflict Management.',
                    },
                    {
                      id: 'coaches' as const,
                      icon: Users,
                      title: 'Transparent Coach Matching & Booking',
                      detail: 'Filter admin-approved executive coaches by pillar and book available time slots directly.',
                    },
                    {
                      id: 'workspace' as const,
                      icon: Target,
                      title: 'Sessions, Modules & Goal Tracking',
                      detail: 'Coordinate upcoming sessions, complete guided modules, and measure goal milestones.',
                    },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activePreview === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActivePreview(tab.id)}
                        className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0B1426] bg-[#0B1426] text-[#FAF8F4]'
                            : 'border-[#DFD5BE] bg-[#FAF8F4] text-[#0B1426] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Icon
                            className={`mt-0.5 h-5 w-5 shrink-0 ${
                              active ? 'text-[#C59B38]' : 'text-[#9A7422]'
                            }`}
                            aria-hidden="true"
                          />
                          <div>
                            <p className="text-sm font-semibold">{tab.title}</p>
                            <p
                              className={`mt-1 text-xs leading-relaxed ${
                                active ? 'text-[#CBD5E1]' : 'text-[#475569]'
                              }`}
                            >
                              {tab.detail}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Representative Preview Panel */}
              <div className="lg:col-span-7">
                <div className="rounded-xl border border-[#DFD5BE] bg-white p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9DC] pb-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-[#9A7422]">
                        Representative Workspace Preview
                      </p>
                      <h3 className="mt-1 font-display text-lg font-semibold text-[#0B1426]">
                        {activePreview === 'diagnostic' && 'Executive Diagnostic Summary'}
                        {activePreview === 'coaches' && 'Matched Executive Coach Directory'}
                        {activePreview === 'workspace' && 'Sessions, Modules & Goal Execution'}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-[#64748B]">
                      Illustrative View
                    </span>
                  </div>

                  {activePreview === 'diagnostic' && (
                    <div className="mt-5 space-y-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#EFE9DC] bg-[#FAF8F4] p-4">
                          <p className="text-xs font-medium text-[#64748B]">Overall Diagnostic Index</p>
                          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0B1426]">
                            67 / 100
                          </p>
                          <p className="mt-1 text-xs text-[#475569]">
                            Priority Focus: Board Navigation · Conflict Management
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#EFE9DC] bg-[#FAF8F4] p-4">
                          <p className="text-xs font-medium text-[#64748B]">Recommended Next Action</p>
                          <p className="mt-1 text-sm font-semibold text-[#0B1426]">
                            Match with a Board &amp; Conflict Advisor
                          </p>
                          <p className="mt-1 text-xs text-[#475569]">
                            12 prompts evaluated across 6 leadership dimensions
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {REPRESENTATIVE_DIMENSIONS.map((dim) => (
                          <div key={dim.label} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-3 text-xs">
                              <span className="font-medium text-[#1E293B]">{dim.label}</span>
                              <span className="font-mono tabular-nums font-semibold text-[#0B1426]">
                                {dim.score}%
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE9DC]">
                              <div
                                className="h-full rounded-full bg-[#0B1426]"
                                style={{ width: `${dim.score}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreview === 'coaches' && (
                    <div className="mt-5 space-y-3.5">
                      {REPRESENTATIVE_COACHES.map((coach) => (
                        <div
                          key={coach.name}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[#EFE9DC] bg-[#FAF8F4] p-4"
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <PortraitWithFallback
                              src={coach.image}
                              alt={coach.name}
                              initials={coach.initials}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-[#0B1426]">{coach.name}</p>
                                <span className="text-xs text-[#94A3B8]">·</span>
                                <span className="font-mono text-xs font-semibold text-[#9A7422] tabular-nums">
                                  {coach.matchScore}
                                </span>
                              </div>
                              <p className="text-xs text-[#475569] mt-0.5">{coach.title}</p>
                              <p className="text-xs text-[#64748B] mt-1">{coach.areas}</p>
                              <p className="text-xs text-[#334155] mt-1.5">{coach.reason}</p>
                            </div>
                          </div>
                          <Link
                            to="/register"
                            className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#D4C8AA] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1426] hover:bg-[#EFE9DC] whitespace-nowrap shrink-0"
                          >
                            Explore Directory
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}

                  {activePreview === 'workspace' && (
                    <div className="mt-5 space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#EFE9DC] bg-[#FAF8F4] p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1426]">
                              <CalendarClock className="h-4 w-4 text-[#9A7422]" aria-hidden="true" />
                              <span>Upcoming Session</span>
                            </span>
                            <span className="text-xs font-semibold text-emerald-700">Confirmed</span>
                          </div>
                          <p className="text-sm font-semibold text-[#0B1426]">
                            Board Pre-Read &amp; Narrative Review
                          </p>
                          <p className="font-mono text-xs text-[#475569]">
                            60 min · Board Navigation
                          </p>
                        </div>

                        <div className="rounded-lg border border-[#EFE9DC] bg-[#FAF8F4] p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1426]">
                              <BookOpen className="h-4 w-4 text-[#9A7422]" aria-hidden="true" />
                              <span>Active Module</span>
                            </span>
                            <span className="font-mono text-xs text-[#475569]">In Progress</span>
                          </div>
                          <p className="text-sm font-semibold text-[#0B1426]">
                            C-Suite &amp; Co-Founder Alignment
                          </p>
                          <p className="font-mono text-xs text-[#475569]">
                            Conflict Management · Guided Exercises
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#EFE9DC] bg-[#FAF8F4] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-[#0B1426]">
                            Tracked Leadership Goal
                          </p>
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#0B1426]">
                            75%
                          </span>
                        </div>
                        <p className="text-sm text-[#334155]">
                          Establish a 72-hour board packet review cadence prior to quarterly governance meetings.
                        </p>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5DEC9]">
                          <div className="h-full w-3/4 rounded-full bg-[#0B1426]" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust & Confidentiality */}
        <section className="bg-[#FAF8F4] border-b border-[#E5DEC9]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="rounded-2xl border border-[#DFD5BE] bg-[#0B1426] p-7 sm:p-10 lg:p-12 text-[#FAF8F4]">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
                <div className="lg:col-span-5 space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#D8B55B]">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Trust &amp; Confidentiality</span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#FAF8F4] sm:text-3xl">
                    Built around executive discretion and clear governance
                  </h2>
                  <p className="text-sm leading-relaxed text-[#CBD5E1]">
                    Executive coaching requires candor. Meridian enforces strict role boundaries so sensitive founder context stays scoped to the coaching relationship.
                  </p>
                </div>

                <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
                  {[
                    {
                      icon: ShieldCheck,
                      title: 'Admin-Reviewed Coach Roster',
                      body: 'Coach applications undergo platform administrator verification before appearing in founder search results.',
                    },
                    {
                      icon: Lock,
                      title: 'Role-Scoped Client Visibility',
                      body: 'Coaches view only permitted profile, assessment, and session details for executives in their active roster.',
                    },
                    {
                      icon: Scale,
                      title: 'Shared vs. Private Session Notes',
                      body: 'Coaches explicitly distinguish executive-visible action summaries from confidential coach-only working notes.',
                    },
                    {
                      icon: Compass,
                      title: 'Explainable Coach Matching',
                      body: 'Every recommendation states which coaching areas and leadership challenges inform the match score.',
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="rounded-xl border border-[#22304A] bg-[#111C33] p-5 space-y-2"
                      >
                        <Icon className="h-4 w-4 text-[#C59B38]" aria-hidden="true" />
                        <h3 className="font-display text-sm font-semibold text-[#FAF8F4]">
                          {item.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#CBD5E1]">{item.body}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Functional FAQ Accordion */}
        <section id="faqs" className="scroll-mt-20 bg-[#F4EFE4] border-b border-[#E5DEC9]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#9A7422]">
                Frequently Asked Questions
              </p>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#0B1426] sm:text-3xl">
                Clarity before you begin
              </h2>
            </div>

            <div className="mt-10 divide-y divide-[#DFD5BE] rounded-xl border border-[#DFD5BE] bg-white">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={faq.question}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      id={`faq-trigger-${idx}`}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full min-h-[56px] items-center justify-between gap-4 px-5 py-4 sm:px-6 text-left transition-colors hover:bg-[#FAF8F4] cursor-pointer"
                    >
                      <span className="font-display text-sm sm:text-base font-semibold text-[#0B1426]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#9A7422] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={`faq-panel-${idx}`}
                        role="region"
                        aria-labelledby={`faq-trigger-${idx}`}
                        className="px-5 pb-5 sm:px-6 text-sm leading-relaxed text-[#475569]"
                      >
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-[#0B1426] text-[#FAF8F4]">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 text-center space-y-6">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-[#D8B55B]">
              Begin Your Engagement
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#FAF8F4] sm:text-4xl">
              Establish a disciplined executive coaching cadence.
            </h2>
            <p className="mx-auto max-w-2xl text-sm sm:text-base leading-relaxed text-[#CBD5E1]">
              Create your account to complete onboarding, run your leadership diagnostic, and connect with vetted executive coaches across Leadership Psychology, Board Navigation, and Conflict Management.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <Link
                to="/register"
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#C59B38] px-7 py-3 text-sm font-semibold text-[#0B1426] transition-colors hover:bg-[#D4AD4E] whitespace-nowrap"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center rounded-lg border border-[#334155] bg-[#131F36] px-7 py-3 text-sm font-semibold text-[#FAF8F4] transition-colors hover:border-[#C59B38]/60 hover:bg-[#192744] whitespace-nowrap"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1E293B] bg-[#080F1D] text-[#CBD5E1]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5 space-y-3">
              <Link to="/" className="inline-flex items-center gap-2.5 text-[#FAF8F4]">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#131F36] border border-[#24324D] text-[#C59B38]">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display text-base font-bold tracking-tight">
                  Meridian Executive
                </span>
              </Link>
              <p className="max-w-sm text-sm leading-relaxed text-[#94A3B8]">
                C-Suite &amp; Founder Executive Coaching built around Leadership Psychology, Board Navigation, and Conflict Management.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D8B55B]">
                Platform
              </p>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#coaching-areas" className="hover:text-[#FAF8F4] transition-colors">
                    Coaching Areas
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#FAF8F4] transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#who-its-for" className="hover:text-[#FAF8F4] transition-colors">
                    Who It&apos;s For
                  </a>
                </li>
                <li>
                  <a href="#faqs" className="hover:text-[#FAF8F4] transition-colors">
                    FAQs
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D8B55B]">
                Onboarding &amp; Account Access
              </p>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link to="/register" className="hover:text-[#FAF8F4] transition-colors">
                    Get Started (Founder / C-Suite)
                  </Link>
                </li>
                <li>
                  <Link to="/register?role=coach" className="hover:text-[#FAF8F4] transition-colors">
                    Apply as an Executive Coach
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#FAF8F4] transition-colors">
                    Sign In to Workspace
                  </Link>
                </li>
                <li>
                  <Link to="/reset-password" className="hover:text-[#FAF8F4] transition-colors">
                    Reset Password
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-[#1E293B] pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#94A3B8]">
            <p>© {new Date().getFullYear()} Meridian Executive. All rights reserved.</p>
            <p className="font-mono text-[11px] text-[#64748B]">
              Assess · Identify · Match · Coach · Practice · Apply · Measure · Improve
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
