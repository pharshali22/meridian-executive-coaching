import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { adminService } from '../../services/adminService';
import {
  Button,
  Card,
  ConfirmModal,
  Input,
  Select,
  SkeletonRows,
  StatusText,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { AccountStatus } from '../../types';

export function AdminUsersPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [confirmAction, setConfirmAction] = useState<{
    userId: string;
    name: string;
    nextStatus: AccountStatus;
  } | null>(null);
  const [updating, setUpdating] = useState(false);

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await adminService.listUsers({
        q: search.trim() || undefined,
        role: roleFilter,
      });
      setUsers(res.users);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadUsers, 150);
    return () => clearTimeout(timer);
  }, [search, roleFilter]);

  async function handleConfirmStatus() {
    if (!confirmAction) return;
    setUpdating(true);
    try {
      await adminService.updateUserStatus(confirmAction.userId, confirmAction.nextStatus);
      toast({
        title: `User status updated to ${confirmAction.nextStatus}`,
        tone: 'success',
      });
      setConfirmAction(null);
      await loadUsers();
    } catch (err) {
      toast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update user status.',
        tone: 'error',
      });
    } finally {
      setUpdating(false);
    }
  }

  return (
    <AppLayout title="User Management" subtitle="Search accounts, inspect roles, and manage account standing">
      <div className="space-y-4">
        <Card className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="pl-9"
            />
          </div>
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="sm:w-48"
          >
            <option value="all">All Roles</option>
            <option value="founder">Founders</option>
            <option value="coach">Coaches</option>
            <option value="admin">Administrators</option>
          </Select>
        </Card>

        {loading ? (
          <SkeletonRows rows={5} />
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const id = String(u.id);
                  const fullName = String(u.full_name || '—');
                  const status = String(u.status) as AccountStatus;
                  return (
                    <tr key={id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {fullName}
                        {Boolean(u.is_demo) && (
                          <span className="ml-2 text-[11px] font-normal text-slate-400">(Sample)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{String(u.email)}</td>
                      <td className="px-4 py-3 capitalize text-slate-700">{String(u.role)}</td>
                      <td className="px-4 py-3">
                        <StatusText status={status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500">
                        {formatShortDate(String(u.created_at))}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {status !== 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setConfirmAction({ userId: id, name: fullName, nextStatus: 'active' })
                            }
                          >
                            Activate
                          </Button>
                        )}
                        {status === 'active' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setConfirmAction({ userId: id, name: fullName, nextStatus: 'inactive' })
                              }
                            >
                              Deactivate
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                setConfirmAction({ userId: id, name: fullName, nextStatus: 'suspended' })
                              }
                            >
                              Suspend
                            </Button>
                          </>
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
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmStatus}
        loading={updating}
        title="Confirm Account Status Change"
        description={`Change account status for ${confirmAction?.name} to "${confirmAction?.nextStatus}"? This action is recorded in the audit log.`}
        confirmLabel={`Set ${confirmAction?.nextStatus}`}
      />
    </AppLayout>
  );
}
