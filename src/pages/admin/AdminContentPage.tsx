import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { adminService } from '../../services/adminService';
import {
  Button,
  Card,
  ConfirmModal,
  Input,
  Label,
  Modal,
  Select,
  SkeletonRows,
  StatusText,
  Textarea,
} from '../../components/ui/primitives';

export function AdminContentPage() {
  const { toast } = useToast();
  const [modules, setModules] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Record<string, unknown> | null>(null);
  const [moduleId, setModuleId] = useState('');
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState<'overview' | 'lesson' | 'checklist' | 'reflection'>('lesson');
  const [bodyMarkdown, setBodyMarkdown] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);

  async function loadModules() {
    setLoading(true);
    try {
      const res = await adminService.getModules();
      setModules(res.modules);
      if (res.modules.length > 0 && !moduleId) {
        setModuleId(String(res.modules[0].id));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadModules();
  }, []);

  function openCreate(modId: string) {
    setEditingItem(null);
    setModuleId(modId);
    setTitle('');
    setContentType('lesson');
    setBodyMarkdown('');
    setModalOpen(true);
  }

  function openEdit(item: Record<string, unknown>) {
    setEditingItem(item);
    setModuleId(String(item.module_id));
    setTitle(String(item.title));
    setContentType(String(item.content_type) as 'overview' | 'lesson' | 'checklist' | 'reflection');
    setBodyMarkdown(String(item.body_markdown));
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingItem) {
        await adminService.updateModuleContent(String(editingItem.id), {
          title,
          bodyMarkdown,
        });
        toast({ title: 'Module content updated', tone: 'success' });
      } else {
        await adminService.createModuleContent({
          moduleId,
          title,
          contentType,
          bodyMarkdown,
          isPublished: true,
        });
        toast({ title: 'Module content created', tone: 'success' });
      }
      setModalOpen(false);
      await loadModules();
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Check fields and retry.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(item: Record<string, unknown>) {
    const next = !Boolean(item.is_published);
    await adminService.updateModuleContent(String(item.id), { isPublished: next });
    toast({ title: next ? 'Published' : 'Unpublished', tone: 'info' });
    await loadModules();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await adminService.deleteModuleContent(String(deleteTarget.id));
      toast({ title: 'Content item deleted', tone: 'info' });
      setDeleteTarget(null);
      await loadModules();
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout
      title="Coaching Content Management"
      subtitle="Create, edit, publish, and organize Leadership Psychology, Board Navigation, and Conflict Management lessons"
    >
      {loading ? (
        <SkeletonRows rows={5} />
      ) : (
        <div className="space-y-6">
          {modules.map((m) => {
            const contents = (m.contents as Record<string, unknown>[]) || [];
            return (
              <Card key={String(m.id)} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{String(m.title)}</h2>
                    <p className="text-xs text-slate-600">{String(m.summary)}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openCreate(String(m.id))}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Section</span>
                  </Button>
                </div>

                <div className="divide-y divide-slate-100">
                  {contents.map((item) => {
                    const published = Boolean(item.is_published);
                    return (
                      <div key={String(item.id)} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="capitalize font-medium text-slate-500">{String(item.content_type)}</span>
                            <span className="text-slate-300">·</span>
                            <StatusText status={published ? 'Active' : 'Inactive'} />
                          </div>
                          <p className="text-sm font-semibold text-slate-900 mt-0.5">{String(item.title)}</p>
                          <p className="text-xs text-slate-600 line-clamp-1">{String(item.body_markdown)}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => togglePublish(item)}>
                            {published ? 'Unpublish' : 'Publish'}
                          </Button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Delete content"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Module Content' : 'Add Module Content'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingItem && (
            <div>
              <Label htmlFor="mc-type">Section Type</Label>
              <Select
                id="mc-type"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as 'overview' | 'lesson' | 'checklist' | 'reflection')}
              >
                <option value="overview">Overview</option>
                <option value="lesson">Lesson</option>
                <option value="checklist">Checklist</option>
                <option value="reflection">Reflection</option>
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="mc-title">Section Title</Label>
            <Input id="mc-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="mc-body">Content Body</Label>
            <Textarea id="mc-body" rows={6} value={bodyMarkdown} onChange={(e) => setBodyMarkdown(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Content'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Module Content"
        description={`Delete "${String(deleteTarget?.title || '')}" permanently?`}
        confirmLabel="Delete"
      />
    </AppLayout>
  );
}
