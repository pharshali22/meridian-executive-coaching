import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, ClipboardCheck, Sparkles, Target, Users } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { founderService, type FounderDashboardData } from '../../services/founderService';
import { aiService } from '../../services/aiService';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  SkeletonRows,
  StatusText,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { AiInsights } from '../../types';

export function FounderDashboardPage() {
  const [data, setData] = useState<FounderDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [insights, setInsights] = useState<AiInsights | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await founderService.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load executive dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleGenerateInsights() {
    setLoadingInsights(true);
    try {
      const res = await aiService.getInsights();
      setInsights(res);
    } catch {
      // Fallback handled cleanly
    } finally {
      setLoadingInsights(false);
    }
  }

  return (
    <AppLayout
      title="Executive Dashboard"
      subtitle="Assess · Identify · Match · Coach · Practice · Measure"
      actions={
        <Link to="/coaches">
          <Button size="sm">Find an Executive Coach</Button>
        </Link>
      }
    >
      {loading ? (
        <SkeletonRows rows={6} />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-700">{error}</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={loadDashboard}>
            Retry
          </Button>
        </Card>
      ) : data ? (
        <div className="space-y-6">
          {/* Welcome & Key Metrics Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-medium text-slate-500">Welcome back</p>
              <p className="mt-1 truncate text-lg font-semibold text-slate-900">{data.profile.fullName}</p>
              <div className="mt-3">
                <ProgressBar value={data.completionPct} label="Profile completion" />
              </div>
              <Link to="/onboarding" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900">
                <span>{data.completionPct < 100 ? 'Complete onboarding' : 'Update profile'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>

            <Card>
              <p className="text-xs font-medium text-slate-500">Leadership Diagnostic</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.latestAssessment ? `${data.latestAssessment.overallScore}/100` : 'Pending'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {data.latestAssessment
                  ? `Focus: ${data.latestAssessment.developmentAreas.slice(0, 2).join(' · ')}`
                  : 'Complete your 12-question baseline'}
              </p>
              <Link
                to={data.latestAssessment ? '/assessment/results' : '/assessment'}
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                <span>{data.latestAssessment ? 'View results' : 'Start assessment'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>

            <Card>
              <p className="text-xs font-medium text-slate-500">Upcoming Sessions</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.upcomingSessions.length}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {data.upcomingSessions[0]
                  ? `Next: ${formatShortDate(data.upcomingSessions[0].scheduled_date)} at ${data.upcomingSessions[0].start_time}`
                  : 'No sessions scheduled yet'}
              </p>
              <Link to="/sessions" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900">
                <span>Manage sessions</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>

            <Card>
              <p className="text-xs font-medium text-slate-500">Active Goals &amp; Modules</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.goals.filter((g) => g.status !== 'Completed').length}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  · {data.completedModulesCount} modules active
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {data.goals.length > 0
                  ? `${Math.round(data.goals.reduce((a, b) => a + b.progress_pct, 0) / data.goals.length)}% average goal progress`
                  : 'Create your first leadership goal'}
              </p>
              <Link to="/goals" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900">
                <span>Open goal tracker</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
          </div>

          {/* Quick Actions */}
          <Card className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recommended Next Step</h2>
              <p className="text-xs text-slate-600">
                {!data.hasAssessment
                  ? 'Take the Executive Leadership Diagnostic to unlock tailored coach matches.'
                  : 'Review your development areas and book a coaching session or complete a leadership module.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/assessment">
                <Button variant="outline" size="sm">
                  <ClipboardCheck className="h-4 w-4" />
                  <span>{data.hasAssessment ? 'Retake Diagnostic' : 'Take Diagnostic'}</span>
                </Button>
              </Link>
              <Link to="/modules">
                <Button variant="outline" size="sm">
                  <span>Open Modules</span>
                </Button>
              </Link>
              <Link to="/goals">
                <Button variant="outline" size="sm">
                  <Target className="h-4 w-4" />
                  <span>Add Goal</span>
                </Button>
              </Link>
            </div>
          </Card>

          {/* Two-Column Main Workspace */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Recommended Coaches */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Matched Executive Coaches</h2>
                <Link to="/coaches" className="text-xs font-medium text-slate-600 hover:text-slate-900">
                  Browse all coaches
                </Link>
              </div>

              {data.recommendedCoaches.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-7 w-7" />}
                  title="No approved coaches available yet"
                  description="Check back shortly as new executive coaches are reviewed by platform administrators."
                />
              ) : (
                <div className="space-y-3">
                  {data.recommendedCoaches.map((coach) => (
                    <Card key={coach.userId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <Avatar src={coach.avatarUrl} name={coach.fullName} size="lg" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">{coach.fullName}</h3>
                            <span className="text-xs text-slate-400">·</span>
                            <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
                              {coach.matchScore}% match
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">{coach.headline}</p>
                          <p className="mt-1.5 text-xs text-slate-500">
                            {coach.coachingAreas.join(' · ')} · {coach.yearsExperience} yrs exp
                          </p>
                          <p className="mt-1.5 text-xs text-slate-700">{coach.matchExplanation}</p>
                        </div>
                      </div>
                      <Link to={`/coaches/${coach.userId}`} className="shrink-0">
                        <Button size="sm" variant="outline">
                          View &amp; Book
                        </Button>
                      </Link>
                    </Card>
                  ))}
                </div>
              )}

              {/* Active Goals */}
              <div className="pt-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Active Leadership Goals</h2>
                  <Link to="/goals" className="text-xs font-medium text-slate-600 hover:text-slate-900">
                    Manage goals
                  </Link>
                </div>

                {data.goals.length === 0 ? (
                  <EmptyState
                    icon={<Target className="h-6 w-6" />}
                    title="No goals created yet"
                    description="Translate your assessment insights into measurable leadership milestones."
                    action={
                      <Link to="/goals">
                        <Button size="sm">Create First Goal</Button>
                      </Link>
                    }
                  />
                ) : (
                  <Card className="divide-y divide-slate-100 p-0">
                    {data.goals.slice(0, 4).map((goal) => (
                      <div key={goal.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-slate-900">{goal.title}</p>
                            <StatusText status={goal.status} />
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {goal.category}
                            {goal.deadline ? ` · Target ${formatShortDate(goal.deadline)}` : ''}
                          </p>
                        </div>
                        <div className="w-full sm:w-44">
                          <ProgressBar value={goal.progress_pct} />
                        </div>
                      </div>
                    ))}
                  </Card>
                )}
              </div>
            </div>

            {/* Right Column: Upcoming Sessions & Optional AI Insights */}
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Upcoming Sessions</h2>
                  <Link to="/sessions" className="text-xs font-medium text-slate-600 hover:text-slate-900">
                    All sessions
                  </Link>
                </div>

                {data.upcomingSessions.length === 0 ? (
                  <Card className="text-center py-8">
                    <CalendarClock className="mx-auto h-6 w-6 text-slate-400" />
                    <p className="mt-2 text-sm font-medium text-slate-900">No upcoming sessions</p>
                    <p className="mt-1 text-xs text-slate-500">Book a session with a matched coach.</p>
                    <Link to="/coaches" className="mt-4 inline-block">
                      <Button size="sm" variant="outline">Browse Coaches</Button>
                    </Link>
                  </Card>
                ) : (
                  <Card className="divide-y divide-slate-100 p-0">
                    {data.upcomingSessions.map((s) => (
                      <div key={s.id} className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 truncate">{s.coach_name}</p>
                          <StatusText status={s.status} />
                        </div>
                        <p className="text-xs text-slate-600">{s.focus_area} · {s.session_type}</p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatShortDate(s.scheduled_date)} · {s.start_time}–{s.end_time}
                        </p>
                      </div>
                    ))}
                  </Card>
                )}
              </div>

              {/* Optional AI Reflection Insights */}
              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-slate-700" />
                    <h2 className="text-sm font-semibold text-slate-900">AI Reflection Prep</h2>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleGenerateInsights}
                    disabled={loadingInsights}
                  >
                    {loadingInsights ? 'Preparing...' : insights ? 'Refresh' : 'Generate'}
                  </Button>
                </div>
                <p className="text-xs text-slate-600">
                  Synthesize your diagnostic development areas and active goals into reflection prompts before meeting your coach.
                </p>

                {insights && (
                  <div className="space-y-3 border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-800">Reflection Questions</p>
                      <ul className="mt-1 space-y-1 list-disc pl-4 text-slate-600">
                        {insights.reflectionQuestions.map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">Suggested Coaching Topics</p>
                      <ul className="mt-1 space-y-1 list-disc pl-4 text-slate-600">
                        {insights.coachingTopics.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                    <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                      {insights.disclaimer}
                    </p>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
