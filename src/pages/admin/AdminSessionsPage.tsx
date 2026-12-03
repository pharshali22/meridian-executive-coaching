import React, { useEffect, useState } from 'react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { adminService } from '../../services/adminService';
import { sessionService } from '../../services/sessionService';
import {
  Button,
  Card,
  ConfirmModal,
  SkeletonRows,
  StatusText,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';

export function AdminSessionsPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<Record<string, unknown>[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<Record<string, unknown> | null>(null);
  const [updating, setUpdating] = useState(false);

  async function loadSessions() {
    setLoading(true);
    try {
      const res = await adminService.listSessions(statusFilter);
      setSessions(res.sessions);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSessions();
  }, [statusFilter]);

  async function handleCancel() {
    if (!cancelTarget) return;
    setUpdating(true);
    try {
      await sessionService.updateStatus(String(cancelTarget.id), 'Cancelled', 'Cancelled by administrator');
      toast({ title: 'Session cancelled', tone: 'info' });
      setCancelTarget(null);
      await loadSessions();
    } finally {
      setUpdating(false);
    }
  }

  return (
    <AppLayout title="Platform Session Oversight" subtitle="Monitor coaching bookings, statuses, and administrative interventions">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {['all', 'Requested', 'Confirmed', 'Completed', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab === 'all' ? 'All Sessions' : tab}
            </button>
          ))}
        </div>

        {loading ? (
          <SkeletonRows rows={5} />
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Founder</th>
                  <th className="px-4 py-3">Coach</th>
                  <th className="px-4 py-3">Focus Area</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => {
                  const status = String(s.status);
                  return (
                    <tr key={String(s.id)} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">{String(s.founder_name)}</td>
                      <td className="px-4 py-3 text-slate-700">{String(s.coach_name)}</td>
                      <td className="px-4 py-3 text-slate-600">{String(s.focus_area)}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500">
                        {formatShortDate(String(s.scheduled_date))} · {String(s.start_time)}–{String(s.end_time)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {(status === 'Requested' || status === 'Confirmed') && (
                          <Button size="sm" variant="outline" onClick={() => setCancelTarget(s)}>
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={updating}
        title="Cancel Session"
        description={`Cancel the coaching session between ${String(cancelTarget?.founder_name || '')} and ${String(cancelTarget?.coach_name || '')}?`}
        confirmLabel="Cancel Session"
      />
    </AppLayout>
  );
}
