import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { AppLayout } from '../../layouts/AppLayout';
import { adminService, type AdminOverviewData } from '../../services/adminService';
import { Button, Card, SkeletonRows } from '../../components/ui/primitives';

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminService
      .getOverview()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const metricCards = data
    ? [
        { label: 'Total Founders', value: data.metrics.totalFounders },
        { label: 'Total Coaches', value: data.metrics.totalCoaches },
        { label: 'Pending Coach Reviews', value: data.metrics.pendingCoaches },
        { label: 'Approved Coaches', value: data.metrics.approvedCoaches },
        { label: 'Total Sessions', value: data.metrics.totalSessions },
        { label: 'Upcoming Sessions', value: data.metrics.upcomingSessions },
        { label: 'Completed Sessions', value: data.metrics.completedSessions },
        { label: 'Active Users', value: data.metrics.activeUsers },
        { label: 'Assessments Completed', value: data.metrics.assessmentsCompleted },
        { label: 'Active Goals', value: data.metrics.activeGoals },
      ]
    : [];

  return (
    <AppLayout
      title="Platform Administration"
      subtitle="Executive coaching governance, coach vetting queue, and platform analytics"
      actions={
        <Link to="/admin/coaches">
          <Button size="sm">Review Coaches</Button>
        </Link>
      }
    >
      {loading || !data ? (
        <SkeletonRows rows={6} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {metricCards.map((m) => (
              <Card key={m.label} className="p-4">
                <p className="text-xs font-medium text-slate-500">{m.label}</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {m.value}
                </p>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="text-base font-semibold text-slate-900">Sessions by Status</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.sessionBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                    <Bar dataKey="count" fill="#0f172a" radius={[4, 4, 0, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-slate-900">Accounts by Role</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.roleBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                    <Bar dataKey="count" fill="#334155" radius={[4, 4, 0, 0]} barSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
