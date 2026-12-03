import React, { useEffect, useState } from 'react';
import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { coachService } from '../../services/coachService';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Select,
  SkeletonRows,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { CoachAvailabilitySlot } from '../../types';

export function CoachAvailabilityPage() {
  const { toast } = useToast();
  const [slots, setSlots] = useState<CoachAvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [availableDate, setAvailableDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [timezone, setTimezone] = useState('America/New_York');

  async function loadSlots() {
    setLoading(true);
    try {
      const res = await coachService.getAvailability();
      setSlots(res.slots);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSlots();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await coachService.addAvailability({
        availableDate,
        startTime,
        endTime,
        timezone,
        isAvailable: true,
      });
      toast({ title: 'Availability slot added', tone: 'success' });
      await loadSlots();
    } catch (err) {
      toast({
        title: 'Cannot add slot',
        description: err instanceof Error ? err.message : 'Invalid or overlapping slot.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await coachService.deleteAvailability(id);
      toast({ title: 'Slot removed', tone: 'info' });
      setSlots((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      toast({
        title: 'Unable to remove slot',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  }

  return (
    <AppLayout
      title="Coach Availability Schedule"
      subtitle="Publish open 1:1 windows for founder booking (overlapping windows are automatically prevented)"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Add Availability Window</h2>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <Label htmlFor="av-date">Date</Label>
              <Input
                id="av-date"
                type="date"
                value={availableDate}
                onChange={(e) => setAvailableDate(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="av-start">Start Time</Label>
                <Input
                  id="av-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="av-end">End Time</Label>
                <Input
                  id="av-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="av-tz">Timezone</Label>
              <Select id="av-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                <option value="America/New_York">America/New_York</option>
                <option value="America/Los_Angeles">America/Los_Angeles</option>
                <option value="Europe/London">Europe/London</option>
                <option value="Asia/Singapore">Asia/Singapore</option>
                <option value="UTC">UTC</option>
              </Select>
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              <Plus className="h-4 w-4" />
              <span>{saving ? 'Adding...' : 'Publish Slot'}</span>
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-2">
          {loading ? (
            <SkeletonRows rows={4} />
          ) : slots.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-7 w-7" />}
              title="No availability slots published"
              description="Add open dates and times so matched founders can request sessions with you."
            />
          ) : (
            <Card className="divide-y divide-slate-100 p-0">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900">Published Time Slots</h2>
              </div>
              {slots.map((slot) => (
                <div key={slot.id} className="flex items-center justify-between px-5 py-3.5 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{formatShortDate(slot.available_date)}</p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {slot.start_time} – {slot.end_time} · {slot.timezone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(slot.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Remove slot"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
