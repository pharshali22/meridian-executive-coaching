import React, { useEffect, useState } from 'react';
import { CalendarClock, Check, FileText, X } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { sessionService } from '../../services/sessionService';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Label,
  Modal,
  SkeletonRows,
  StatusText,
  Textarea,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { SessionItem } from '../../types';

export function CoachSessionsWorkspacePage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<SessionItem | null>(null);

  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState('');
  const [actionItemsText, setActionItemsText] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [shareWithFounder, setShareWithFounder] = useState(true);
  const [savingNotes, setSavingNotes] = useState(false);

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

  async function handleStatus(id: string, status: 'Confirmed' | 'Rejected' | 'Completed') {
    try {
      await sessionService.updateStatus(id, status);
      toast({ title: `Session marked ${status}`, tone: 'success' });
      await loadSessions();
    } catch (err) {
      toast({
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Unable to update session.',
        tone: 'error',
      });
    }
  }

  function openNotesModal(s: SessionItem) {
    setSelectedSession(s);
    setNotes(s.sessionNote?.notes || '');
    setFeedback(s.sessionNote?.feedback || '');
    setActionItemsText((s.sessionNote?.actionItems || []).join('\n'));
    setFollowUp(s.sessionNote?.followUpRecommendations || '');
    setShareWithFounder(s.sessionNote?.isSharedWithFounder ?? true);
  }

  async function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSession || !notes.trim()) {
      toast({ title: 'Enter session notes before saving', tone: 'error' });
      return;
    }
    setSavingNotes(true);
    try {
      await sessionService.saveNotes(selectedSession.id, {
        notes: notes.trim(),
        feedback: feedback.trim(),
        actionItems: actionItemsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        followUpRecommendations: followUp.trim(),
        isSharedWithFounder: shareWithFounder,
      });
      toast({ title: 'Session notes saved', tone: 'success' });
      setSelectedSession(null);
      await loadSessions();
    } catch (err) {
      toast({
        title: 'Failed to save notes',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSavingNotes(false);
    }
  }

  return (
    <AppLayout
      title="Coach Session & Client Workspace"
      subtitle="Review client goals, diagnostic focus, manage bookings, and record structured coaching notes"
    >
      {loading ? (
        <SkeletonRows rows={4} />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-7 w-7" />}
          title="No sessions assigned yet"
          description="Session requests from founders will appear here with permitted client context."
        />
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => (
            <Card key={s.id} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <Avatar src={s.founder_avatar} name={s.founder_name || 'Founder'} size="md" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900">{s.founder_name}</h2>
                      <span className="text-xs text-slate-400">·</span>
                      <StatusText status={s.status} />
                    </div>
                    <p className="text-xs text-slate-600">
                      {s.founder_designation} {s.founder_company ? `at ${s.founder_company}` : ''} · {s.focus_area}
                    </p>
                    <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                      {formatShortDate(s.scheduled_date)} · {s.start_time}–{s.end_time} ({s.timezone})
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {s.status === 'Requested' && (
                    <>
                      <Button size="sm" onClick={() => handleStatus(s.id, 'Confirmed')}>
                        <Check className="h-3.5 w-3.5" />
                        <span>Confirm</span>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleStatus(s.id, 'Rejected')}>
                        <X className="h-3.5 w-3.5" />
                        <span>Decline</span>
                      </Button>
                    </>
                  )}
                  {s.status === 'Confirmed' && (
                    <Button size="sm" variant="secondary" onClick={() => handleStatus(s.id, 'Completed')}>
                      Mark Completed
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => openNotesModal(s)}>
                    <FileText className="h-3.5 w-3.5" />
                    <span>{s.sessionNote ? 'Edit Notes' : 'Add Notes'}</span>
                  </Button>
                </div>
              </div>

              {s.agenda && (
                <div className="text-xs text-slate-700 border-t border-slate-100 pt-3">
                  <span className="font-semibold text-slate-900">Founder Agenda: </span>
                  {s.agenda}
                </div>
              )}

              {/* Permitted Client Context */}
              {s.clientContext && (
                <div className="grid gap-4 sm:grid-cols-3 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">Stated Challenges</p>
                    <p className="mt-1 text-slate-600">
                      {s.clientContext.challenges.length > 0
                        ? s.clientContext.challenges.join(' · ')
                        : 'Not specified'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Assessment Summary</p>
                    <p className="mt-1 text-slate-600">
                      {s.clientContext.latestAssessment
                        ? `${s.clientContext.latestAssessment.overallScore}/100 · Focus: ${s.clientContext.latestAssessment.developmentAreas.slice(0, 2).join(', ')}`
                        : 'Diagnostic not yet completed'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Active Client Goals</p>
                    <p className="mt-1 text-slate-600">
                      {s.clientContext.goals.length > 0
                        ? s.clientContext.goals.map((g) => `${g.title} (${g.progress_pct}%)`).join(' · ')
                        : 'No goals logged'}
                    </p>
                  </div>
                </div>
              )}

              {s.sessionNote && (
                <div className="border-t border-slate-100 pt-3 text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-slate-900">
                    Recorded Session Notes ({s.sessionNote.isSharedWithFounder ? 'Shared with Founder' : 'Coach Private'})
                  </p>
                  <p>{s.sessionNote.notes}</p>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title="Session Notes & Client Feedback"
        description={`${selectedSession?.founder_name} · ${formatShortDate(selectedSession?.scheduled_date)}`}
      >
        <form onSubmit={handleSaveNotes} className="space-y-4">
          <div>
            <Label htmlFor="sn-notes">Session Observations &amp; Summary</Label>
            <Textarea
              id="sn-notes"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summarize core themes, breakthroughs, and leadership behaviors observed..."
            />
          </div>
          <div>
            <Label htmlFor="sn-feedback">Direct Client Feedback</Label>
            <Textarea
              id="sn-feedback"
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Candid feedback for the founder..."
            />
          </div>
          <div>
            <Label htmlFor="sn-actions">Action Items (one per line)</Label>
            <Textarea
              id="sn-actions"
              rows={3}
              value={actionItemsText}
              onChange={(e) => setActionItemsText(e.target.value)}
              placeholder={'Draft decision-rights charter for VPs\nSend board pre-read 72 hours prior'}
            />
          </div>
          <div>
            <Label htmlFor="sn-followup">Follow-Up Recommendations</Label>
            <Textarea
              id="sn-followup"
              rows={2}
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder="Recommended modules or focus for next session..."
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={shareWithFounder}
              onChange={(e) => setShareWithFounder(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Share notes, feedback, and action items with the founder</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSelectedSession(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingNotes}>
              {savingNotes ? 'Saving...' : 'Save Session Notes'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
