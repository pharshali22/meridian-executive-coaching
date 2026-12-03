import React, { useEffect, useState } from 'react';
import { AppLayout } from '../../layouts/AppLayout';
import { adminService } from '../../services/adminService';
import { Card, EmptyState, SkeletonRows } from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { AuditLogItem } from '../../types';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminService
      .getAuditLogs()
      .then((res) => setLogs(res.logs))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout
      title="Administrative Audit Log"
      subtitle="Chronological record of governance actions, coach approvals, and account changes"
    >
      {loading ? (
        <SkeletonRows rows={6} />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No audit activity recorded yet"
          description="Administrative approvals, status changes, and content updates appear here automatically."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDate(log.created_at)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{log.actor_email || 'System'}</td>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900">{log.action}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {log.target_type} · {log.target_id.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {Object.keys(log.metadata || {}).length > 0 ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppLayout>
  );
}
