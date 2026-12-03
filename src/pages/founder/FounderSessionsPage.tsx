import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { sessionService } from '../../services/sessionService';
import {
  Avatar,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  SkeletonRows,
  StatusText,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { SessionItem } from '../../types';

export function FounderSessionsPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('All');
  const [cancelTarget, setCancelTarget] = useState<SessionItem | null>(null);
  const [updating, setUpdating] = useState(false);

  async function loadSessions() {
    setLoading(true);
    try {
      const res = await sessionService.list();
      setSessions(res.sessions);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSessions();
  }, []);

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setUpdating(true);
    try {
      await sessionService.updateStatus(cancelTarget.id, 'Cancelled', 'Cancelled by founder');
      toast({ title: 'Session cancelled', tone: 'info' });
      setCancelTarget(null);
      await loadSessions();
    } catch (err) {
      toast({
        title: 'Unable to cancel',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setUpdating(false);
    }
  }

  const filtered =
    filter === 'All' ? sessions : sessions.filter((s) => s.status === filter);

  return (
    <AppLayout
      title="Coaching Sessions"
      subtitle="Track requested, confirmed, and completed coaching engagements with shared session notes"
      actions={
        <Link to="/coaches">
          <Button size="sm">Book New Session</Button>
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Requested', 'Confirmed', 'Completed', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <SkeletonRows rows={4} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-7 w-7" />}
            title="No sessions in this view"
            description="Browse vetted executive coaches to schedule your next coaching conversation."
            action={
              <Link to="/coaches">
                <Button size="sm">Find Coaches</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((s) => (
              <Card key={s.id} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <Avatar src={s.coach_avatar} name={s.coach_name || 'Coach'} size="md" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">{s.coach_name}</h2>
                        <span className="text-xs text-slate-400">·</span>
                        <StatusText status={s.status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {s.focus_area} · {s.session_type}
                      </p>
                      <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                        {formatShortDate(s.scheduled_date)} · {s.start_time}–{s.end_time} ({s.timezone})
                      </p>
                    </div>
                  </div>

                  {(s.status === 'Requested' || s.status === 'Confirmed') && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCancelTarget(s)}
                    >
                      Cancel Session
                    </Button>
                  )}
                </div>

                {s.agenda && (
                  <div className="border-t border-slate-100 pt-3 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Agenda: </span>
                    {s.agenda}
                  </div>
                )}

                {s.sessionNote && (
                  <div className="border-t border-slate-100 pt-4 space-y-2.5 text-sm">
                    <h3 className="text-xs font-semibold text-slate-900">Coach Notes &amp; Action Plan</h3>
                    <p className="text-xs text-slate-700 leading-relaxed">{s.sessionNote.notes}</p>
                    {s.sessionNote.feedback && (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Coach Feedback: </span>
                        {s.sessionNote.feedback}
                      </p>
                    )}
                    {s.sessionNote.actionItems.length > 0 && (
                      <div className="text-xs">
                        <p className="font-semibold text-slate-800">Action Items</p>
                        <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-600">
                          {s.sessionNote.actionItems.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {s.sessionNote.followUpRecommendations && (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Follow-Up: </span>
                        {s.sessionNote.followUpRecommendations}
                      </p>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={updating}
        title="Cancel Coaching Session"
        description={`Are you sure you want to cancel your ${cancelTarget?.focus_area} session with ${cancelTarget?.coach_name} on ${formatShortDate(cancelTarget?.scheduled_date)}?`}
        confirmLabel="Cancel Session"
      />
    </AppLayout>
  );
}
