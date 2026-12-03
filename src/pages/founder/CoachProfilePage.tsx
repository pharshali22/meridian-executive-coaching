import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CheckCircle2 } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { coachService } from '../../services/coachService';
import { sessionService } from '../../services/sessionService';
import {
  Avatar,
  Button,
  Card,
  Input,
  Label,
  Select,
  SkeletonRows,
  StatusText,
  Textarea,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { CoachDiscoveryItem } from '../../types';

export function CoachProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [coach, setCoach] = useState<CoachDiscoveryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Booking state
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [sessionType, setSessionType] = useState('Executive Coaching');
  const [focusArea, setFocusArea] = useState('Leadership Psychology');
  const [agenda, setAgenda] = useState('');
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    coachService
      .getById(userId)
      .then((res) => {
        setCoach(res.coach);
        if (res.coach.coachingAreas.length > 0) {
          setFocusArea(res.coach.coachingAreas[0]);
        }
        if (res.coach.availability.length > 0) {
          const first = res.coach.availability[0];
          setSelectedSlotId(first.id);
          setScheduledDate(first.available_date);
          setStartTime(first.start_time);
          setEndTime(first.end_time);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load coach profile.'))
      .finally(() => setLoading(false));
  }, [userId]);

  function selectSlot(slotId: string) {
    setSelectedSlotId(slotId);
    const slot = coach?.availability.find((a) => a.id === slotId);
    if (slot) {
      setScheduledDate(slot.available_date);
      setStartTime(slot.start_time);
      setEndTime(slot.end_time);
    }
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!coach) return;
    if (!scheduledDate || !startTime || !endTime) {
      toast({ title: 'Select a date and time window', tone: 'error' });
      return;
    }

    setBooking(true);
    try {
      await sessionService.book({
        coachId: coach.userId,
        scheduledDate,
        startTime,
        endTime,
        timezone: coach.timezone,
        sessionType,
        focusArea,
        agenda,
      });
      toast({
        title: 'Session requested',
        description: `Your coaching request with ${coach.fullName} has been sent.`,
        tone: 'success',
      });
      navigate('/sessions');
    } catch (err) {
      toast({
        title: 'Booking failed',
        description: err instanceof Error ? err.message : 'Unable to complete booking.',
        tone: 'error',
      });
    } finally {
      setBooking(false);
    }
  }

  return (
    <AppLayout
      title="Executive Coach Profile"
      subtitle="Review credentials, expertise, and open coaching availability"
      actions={
        <Link to="/coaches">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Directory</span>
          </Button>
        </Link>
      }
    >
      {loading ? (
        <SkeletonRows rows={5} />
      ) : error || !coach ? (
        <Card>
          <p className="text-sm text-rose-700">{error || 'Coach not found.'}</p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <Card className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <Avatar src={coach.avatarUrl} name={coach.fullName} size="xl" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-semibold text-slate-900">{coach.fullName}</h2>
                    <StatusText status={coach.approvalStatus} />
                  </div>
                  <p className="text-sm font-medium text-slate-700">{coach.headline}</p>
                  <p className="text-xs text-slate-500">
                    {coach.yearsExperience} years experience · {coach.timezone} · Languages: {coach.languages.join(', ')}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Biography</h3>
                <p className="text-sm leading-relaxed text-slate-700">{coach.biography}</p>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Coaching Approach</h3>
                <p className="text-sm leading-relaxed text-slate-700">{coach.coachingApproach}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Qualifications</h3>
                  <p className="mt-1 text-slate-800">{coach.qualifications}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Certifications</h3>
                  <p className="mt-1 text-slate-800">{coach.certifications || 'Executive Advisory Practice'}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Coaching Areas</h3>
                  <p className="mt-1 text-slate-800">{coach.coachingAreas.join(' · ')}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Industries Advised</h3>
                  <p className="mt-1 text-slate-800">{coach.industries.join(' · ')}</p>
                </div>
              </div>

              {coach.expertise.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold text-slate-500 mb-2">Verified Competency Expertise</h3>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {coach.expertise.map((exp, idx) => (
                      <div key={idx} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                        <span className="font-medium text-slate-900">{exp.area_name}</span>
                        <span className="text-slate-500">{exp.proficiency_level}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>

          {/* Booking Panel */}
          <div>
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-slate-700" />
                <h2 className="text-base font-semibold text-slate-900">Book a Coaching Session</h2>
              </div>

              {user?.role !== 'founder' ? (
                <p className="text-xs text-slate-600">
                  Signed in as {user?.role}. Founders can request sessions from this panel.
                </p>
              ) : (
                <form onSubmit={handleBook} className="space-y-4">
                  {coach.availability.length > 0 && (
                    <div>
                      <Label>Available Coach Slots</Label>
                      <div className="space-y-2 mt-1 max-h-48 overflow-y-auto">
                        {coach.availability.map((slot) => {
                          const active = selectedSlotId === slot.id;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => selectSlot(slot.id)}
                              className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                                active
                                  ? 'border-slate-900 bg-slate-900 text-white'
                                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                              }`}
                            >
                              <span className="font-mono tabular-nums">
                                {formatShortDate(slot.available_date)} · {slot.start_time}–{slot.end_time}
                              </span>
                              {active && <CheckCircle2 className="h-3.5 w-3.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <Label htmlFor="book-date">Session Date</Label>
                      <Input
                        id="book-date"
                        type="date"
                        value={scheduledDate}
                        onChange={(e) => {
                          setSelectedSlotId('');
                          setScheduledDate(e.target.value);
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor="book-start">Start Time</Label>
                        <Input
                          id="book-start"
                          type="time"
                          value={startTime}
                          onChange={(e) => {
                            setSelectedSlotId('');
                            setStartTime(e.target.value);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor="book-end">End Time</Label>
                        <Input
                          id="book-end"
                          type="time"
                          value={endTime}
                          onChange={(e) => {
                            setSelectedSlotId('');
                            setEndTime(e.target.value);
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="session-type">Session Format</Label>
                    <Select
                      id="session-type"
                      value={sessionType}
                      onChange={(e) => setSessionType(e.target.value)}
                    >
                      <option value="Executive Coaching">Executive Coaching (60 min)</option>
                      <option value="Diagnostic Debrief">Diagnostic Debrief</option>
                      <option value="Board Pre-Read Review">Board Pre-Read Review</option>
                      <option value="Conflict Mediation Prep">Conflict Mediation Prep</option>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="focus-area">Primary Focus Area</Label>
                    <Select
                      id="focus-area"
                      value={focusArea}
                      onChange={(e) => setFocusArea(e.target.value)}
                    >
                      <option value="Leadership Psychology">Leadership Psychology</option>
                      <option value="Board Navigation">Board Navigation</option>
                      <option value="Conflict Management">Conflict Management</option>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="agenda">Session Agenda / Context</Label>
                    <Textarea
                      id="agenda"
                      rows={3}
                      value={agenda}
                      onChange={(e) => setAgenda(e.target.value)}
                      placeholder="Key topic, board meeting date, or leadership tension to unpack..."
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={booking}>
                    {booking ? 'Requesting session...' : 'Request Coaching Session'}
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
