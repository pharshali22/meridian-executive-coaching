import React, { useEffect, useState } from 'react';
import { Plus, Target, Trash2 } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { goalService } from '../../services/goalService';
import {
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  Input,
  Label,
  Modal,
  ProgressBar,
  Select,
  SkeletonRows,
  StatusText,
  Textarea,
} from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { GoalItem, GoalStatus } from '../../types';

export function GoalsPage() {
  const { toast } = useToast();
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Leadership Psychology');
  const [targetMetric, setTargetMetric] = useState('');
  const [deadline, setDeadline] = useState('');
  const [creating, setCreating] = useState(false);

  const [editGoal, setEditGoal] = useState<GoalItem | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [status, setStatus] = useState<GoalStatus>('In Progress');
  const [updateNote, setUpdateNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const [deleteGoal, setDeleteGoal] = useState<GoalItem | null>(null);

  async function loadGoals() {
    setLoading(true);
    try {
      const res = await goalService.list();
      setGoals(res.goals);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGoals();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      toast({ title: 'Enter a descriptive goal title', tone: 'error' });
      return;
    }
    setCreating(true);
    try {
      await goalService.create({
        title: title.trim(),
        description: description.trim(),
        category,
        targetMetric: targetMetric.trim(),
        deadline: deadline || null,
        status: 'Not Started',
        progressPct: 0,
      });
      toast({ title: 'Leadership goal created', tone: 'success' });
      setTitle('');
      setDescription('');
      setTargetMetric('');
      setDeadline('');
      setCreateOpen(false);
      await loadGoals();
    } catch (err) {
      toast({
        title: 'Unable to create goal',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setCreating(false);
    }
  }

  function openProgressModal(g: GoalItem) {
    setEditGoal(g);
    setProgressPct(g.progress_pct);
    setStatus(g.status);
    setUpdateNote('');
  }

  async function handleSaveProgress(e: React.FormEvent) {
    e.preventDefault();
    if (!editGoal) return;
    setUpdating(true);
    try {
      await goalService.update(editGoal.id, {
        progressPct: Number(progressPct),
        status,
        note: updateNote.trim(),
      });
      toast({ title: 'Goal progress saved', tone: 'success' });
      setEditGoal(null);
      await loadGoals();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setUpdating(false);
    }
  }

  async function handleDelete() {
    if (!deleteGoal) return;
    setUpdating(true);
    try {
      await goalService.remove(deleteGoal.id);
      toast({ title: 'Goal deleted', tone: 'info' });
      setDeleteGoal(null);
      await loadGoals();
    } finally {
      setUpdating(false);
    }
  }

  return (
    <AppLayout
      title="Leadership Goals"
      subtitle="Define measurable executive outcomes and log milestone progress"
      actions={
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>New Goal</span>
        </Button>
      }
    >
      {loading ? (
        <SkeletonRows rows={4} />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<Target className="h-7 w-7" />}
          title="No leadership goals yet"
          description="Turn assessment priorities and coaching action items into concrete executive goals."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Create First Goal</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {goals.map((g) => (
            <Card key={g.id} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{g.title}</h2>
                    <span className="text-xs text-slate-400">·</span>
                    <StatusText status={g.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {g.category}
                    {g.deadline ? ` · Target ${formatShortDate(g.deadline)}` : ''}
                    {g.target_metric ? ` · Metric: ${g.target_metric}` : ''}
                  </p>
                  {g.description && <p className="pt-1 text-sm text-slate-600">{g.description}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button type="button" size="sm" variant="outline" onClick={() => openProgressModal(g)}>
                    Update Progress
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteGoal(g)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <ProgressBar value={g.progress_pct} label="Completion progress" />

              {g.updates && g.updates.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-700 mb-2">Recent Progress Log</p>
                  <div className="space-y-1.5">
                    {g.updates.slice(0, 3).map((u) => (
                      <div key={u.id} className="flex items-center justify-between gap-3 text-xs text-slate-600">
                        <span className="truncate">{u.note}</span>
                        <span className="font-mono tabular-nums text-slate-500 shrink-0">
                          {u.previous_pct}% → {u.new_pct}% · {formatShortDate(u.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Create Goal Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Executive Goal"
        description="Set a measurable leadership target linked to your coaching track."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label htmlFor="goal-title">Goal Title</Label>
            <Input
              id="goal-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ship 72-Hour Board Pre-Read Architecture"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="goal-cat">Coaching Category</Label>
              <Select id="goal-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="Leadership Psychology">Leadership Psychology</option>
                <option value="Board Navigation">Board Navigation</option>
                <option value="Conflict Management">Conflict Management</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="goal-deadline">Target Deadline</Label>
              <Input
                id="goal-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="goal-metric">Target Outcome / Metric</Label>
            <Input
              id="goal-metric"
              value={targetMetric}
              onChange={(e) => setTargetMetric(e.target.value)}
              placeholder="100% of board directors review memo 48h prior"
            />
          </div>
          <div>
            <Label htmlFor="goal-desc">Description</Label>
            <Textarea
              id="goal-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe why this leadership change matters..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create Goal'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Progress Modal */}
      <Modal
        open={Boolean(editGoal)}
        onClose={() => setEditGoal(null)}
        title="Update Goal Progress"
        description={editGoal?.title}
      >
        <form onSubmit={handleSaveProgress} className="space-y-4">
          <div>
            <Label htmlFor="goal-status">Status</Label>
            <Select
              id="goal-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalStatus)}
            >
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Paused">Paused</option>
            </Select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <Label htmlFor="goal-pct" className="mb-0">Progress Percentage</Label>
              <span className="font-mono text-xs font-semibold tabular-nums">{progressPct}%</span>
            </div>
            <input
              id="goal-pct"
              type="range"
              min={0}
              max={100}
              step={5}
              value={progressPct}
              onChange={(e) => {
                const val = Number(e.target.value);
                setProgressPct(val);
                if (val === 100) setStatus('Completed');
                else if (val > 0 && status === 'Not Started') setStatus('In Progress');
              }}
              className="w-full accent-slate-900"
            />
          </div>

          <div>
            <Label htmlFor="goal-note">Milestone Note</Label>
            <Textarea
              id="goal-note"
              rows={3}
              value={updateNote}
              onChange={(e) => setUpdateNote(e.target.value)}
              placeholder="What changed since the last check-in?"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditGoal(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updating}>
              {updating ? 'Saving...' : 'Save Progress'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteGoal)}
        onClose={() => setDeleteGoal(null)}
        onConfirm={handleDelete}
        loading={updating}
        title="Delete Goal"
        description={`Are you sure you want to delete "${deleteGoal?.title}" and its progress history?`}
        confirmLabel="Delete Goal"
      />
    </AppLayout>
  );
}
