import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { coachService, type CoachDashboardData } from '../../services/coachService';
import { Button, Card, EmptyState, SkeletonRows, StatusText } from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';

export function CoachDashboardPage() {
  const [data, setData] = useState<CoachDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    coachService
      .getDashboard()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout
      title="Coach Workspace"
      subtitle="Manage profile approval, open availability slots, and client coaching sessions"
      actions={
        <Link to="/coach/availability">
          <Button size="sm">Manage Availability</Button>
        </Link>
      }
    >
      {loading || !data ? (
        <SkeletonRows rows={5} />
      ) : (
        <div className="space-y-6">
          {/* Approval Banner */}
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Profile Approval Status:</span>
                <StatusText status={data.approvalStatus} />
              </div>
              <p className="text-sm text-slate-700">
                {data.approvalStatus === 'approved'
                  ? 'Your coach profile is live and visible to founders in the coach directory.'
                  : data.approvalStatus === 'pending'
                  ? 'Your profile is currently in the administrator review queue. Ensure your credentials and availability are complete.'
                  : data.approvalStatus === 'rejected'
                  ? `Application returned for updates: ${data.rejectionReason || 'Please update your credentials and resubmit.'}`
                  : 'Your coach profile is currently deactivated.'}
              </p>
            </div>
            <Link to="/coach/onboarding" className="shrink-0">
              <Button variant="outline" size="sm">
                Edit Coach Profile
              </Button>
            </Link>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-medium text-slate-500">Pending Requests</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700">
                {data.pendingRequestsCount}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Upcoming Sessions</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.upcomingSessions.length}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Completed Sessions</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
                {data.completedSessionsCount}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Open Availability Slots</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.openAvailabilitySlots}
              </p>
            </Card>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Upcoming &amp; Requested Sessions</h2>
              <Link to="/coach/sessions" className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900">
                <span>Open Session Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.upcomingSessions.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="h-7 w-7" />}
                title="No pending or upcoming sessions"
                description="Once approved, founders matched to your focus areas can book your open availability slots."
                action={
                  <Link to="/coach/availability">
                    <Button size="sm" variant="outline">
                      <Clock className="h-4 w-4" />
                      <span>Add Availability Slots</span>
                    </Button>
                  </Link>
                }
              />
            ) : (
              <Card className="divide-y divide-slate-100 p-0">
                {data.upcomingSessions.map((s) => (
                  <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{s.founder_name}</p>
                        <span className="text-xs text-slate-400">·</span>
                        <StatusText status={s.status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {s.founder_designation} {s.founder_company ? `at ${s.founder_company}` : ''} · {s.focus_area}
                      </p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums mt-1">
                        {formatShortDate(s.scheduled_date)} · {s.start_time}–{s.end_time}
                      </p>
                    </div>
                    <Link to="/coach/sessions">
                      <Button size="sm" variant="outline">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Manage in Workspace</span>
                      </Button>
                    </Link>
                  </div>
                ))}
              </Card>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
