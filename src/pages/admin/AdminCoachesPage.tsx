import React, { useEffect, useState } from 'react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { adminService } from '../../services/adminService';
import {
  Avatar,
  Button,
  Card,
  Label,
  Modal,
  SkeletonRows,
  StatusText,
  Textarea,
} from '../../components/ui/primitives';
import type { CoachApprovalStatus } from '../../types';

export function AdminCoachesPage() {
  const { toast } = useToast();
  const [coaches, setCoaches] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState<{ userId: string; fullName: string } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadCoaches() {
    setLoading(true);
    try {
      const res = await adminService.listCoaches();
      setCoaches(res.coaches);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCoaches();
  }, []);

  async function updateApproval(userId: string, status: CoachApprovalStatus, reason = '') {
    setSaving(true);
    try {
      await adminService.updateCoachApproval(userId, status, reason);
      toast({ title: `Coach status set to ${status}`, tone: 'success' });
      setRejectTarget(null);
      setRejectionReason('');
      await loadCoaches();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update coach status.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout
      title="Coach Approval & Governance"
      subtitle="Vet executive coach credentials; only approved coaches are discoverable by founders"
    >
      {loading ? (
        <SkeletonRows rows={5} />
      ) : (
        <div className="space-y-4">
          {coaches.map((c) => {
            const userId = String(c.user_id);
            const fullName = String(c.full_name);
            const approval = String(c.approval_status) as CoachApprovalStatus;
            const areas = (c.coachingAreas as string[]) || [];
            return (
              <Card key={userId} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <Avatar src={String(c.avatar_url || '')} name={fullName} size="lg" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">{fullName}</h2>
                        <span className="text-xs text-slate-400">·</span>
                        <StatusText status={approval} />
                      </div>
                      <p className="text-xs text-slate-600">{String(c.email)} · {Number(c.years_experience || 0)} yrs exp</p>
                      <p className="mt-1 text-sm font-medium text-slate-800">{String(c.headline || 'No headline yet')}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {approval !== 'approved' && (
                      <Button size="sm" disabled={saving} onClick={() => updateApproval(userId, 'approved')}>
                        Approve Coach
                      </Button>
                    )}
                    {approval === 'pending' && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={saving}
                        onClick={() => setRejectTarget({ userId, fullName })}
                      >
                        Reject
                      </Button>
                    )}
                    {approval === 'approved' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={() => updateApproval(userId, 'deactivated')}
                      >
                        Deactivate
                      </Button>
                    )}
                    {approval === 'deactivated' && (
                      <Button size="sm" variant="outline" disabled={saving} onClick={() => updateApproval(userId, 'approved')}>
                        Reactivate
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div>
                    <span className="font-semibold text-slate-800">Qualifications: </span>
                    {String(c.qualifications || '—')}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Coaching Areas: </span>
                    {areas.join(' · ') || '—'}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-slate-800">Biography: </span>
                    {String(c.biography || '—')}
                  </div>
                  {String(c.rejection_reason || '') && (
                    <div className="sm:col-span-2 text-rose-700">
                      <span className="font-semibold">Rejection Reason: </span>
                      {String(c.rejection_reason)}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Coach Application"
        description={`Provide clear feedback for ${rejectTarget?.fullName} so they can update their application.`}
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="rej-reason">Rejection Reason</Label>
            <Textarea
              id="rej-reason"
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Please include executive coaching certification details and minimum 200-character biography..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={!rejectionReason.trim() || saving}
              onClick={() => rejectTarget && updateApproval(rejectTarget.userId, 'rejected', rejectionReason)}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
