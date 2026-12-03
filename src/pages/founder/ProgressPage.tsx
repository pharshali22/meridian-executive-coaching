import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { AppLayout } from '../../layouts/AppLayout';
import { founderService, type FounderProgressData } from '../../services/founderService';
import { Card, ProgressBar, SkeletonRows } from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';

export function ProgressPage() {
  const [data, setData] = useState<FounderProgressData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    founderService
      .getProgress()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const chartSeries =
    data?.assessmentHistory.map((item, idx) => ({
      attempt: `Attempt ${idx + 1}`,
      date: formatShortDate(item.completedAt),
      score: item.overallScore,
    })) || [];

  return (
    <AppLayout
      title="Executive Progress Tracker"
      subtitle="Measure assessment growth, module mastery, coaching cadence, and goal attainment"
    >
      {loading || !data ? (
        <SkeletonRows rows={5} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-medium text-slate-500">Active Goals</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.activeGoalsCount}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Completed Goals</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
                {data.completedGoalsCount}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Average Goal Progress</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.averageGoalProgress}%
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Completed Coaching Sessions</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {data.completedSessions}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="text-base font-semibold text-slate-900">Assessment Score Progression</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Overall leadership score across diagnostic attempts
              </p>
              {chartSeries.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  Complete your first assessment to start tracking score improvements.
                </p>
              ) : (
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartSeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }} />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#0f172a"
                        strokeWidth={2}
                        dot={{ r: 4, fill: '#0f172a' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Curriculum Module Completion</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Progress across the three core executive development tracks
                </p>
              </div>
              <div className="space-y-4 pt-2">
                {data.moduleProgress.map((m) => (
                  <div key={m.moduleId} className="space-y-1">
                    <ProgressBar
                      value={m.percentage}
                      label={`${m.title} (${m.completedItems}/${m.totalItems} sections)`}
                    />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
