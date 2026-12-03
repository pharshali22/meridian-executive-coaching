import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Circle } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { contentService } from '../../services/contentService';
import { Button, Card, ProgressBar, SkeletonRows, Textarea } from '../../components/ui/primitives';
import type { LeadershipModule, ModuleContentItem } from '../../types';

export function ModulesPage() {
  const { toast } = useToast();
  const [modules, setModules] = useState<LeadershipModule[]>([]);
  const [activeSlug, setActiveSlug] = useState<string>('leadership-psychology');
  const [loading, setLoading] = useState(true);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  async function loadModules() {
    setLoading(true);
    try {
      const res = await contentService.listModules();
      setModules(res.modules);
      const initialNotes: Record<string, string> = {};
      for (const m of res.modules) {
        for (const item of m.items) {
          initialNotes[item.id] = item.reflectionNotes || '';
        }
      }
      setNotesDraft(initialNotes);
      if (res.modules.length > 0 && !res.modules.some((m) => m.slug === activeSlug)) {
        setActiveSlug(res.modules[0].slug);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadModules();
  }, []);

  const currentModule = modules.find((m) => m.slug === activeSlug) || modules[0];

  async function handleToggleComplete(moduleId: string, item: ModuleContentItem) {
    setSavingId(item.id);
    try {
      const nextCompleted = !item.completed;
      await contentService.updateProgress({
        moduleId,
        contentId: item.id,
        completed: nextCompleted,
        reflectionNotes: notesDraft[item.id] ?? item.reflectionNotes,
      });
      setModules((prev) =>
        prev.map((m) => {
          if (m.id !== moduleId) return m;
          const items = m.items.map((it) =>
            it.id === item.id ? { ...it, completed: nextCompleted } : it,
          );
          const completedCount = items.filter((i) => i.completed).length;
          return {
            ...m,
            items,
            completedCount,
            completionPct: items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0,
          };
        }),
      );
      toast({
        title: nextCompleted ? 'Marked complete' : 'Marked incomplete',
        tone: 'success',
      });
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save progress.',
        tone: 'error',
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveNotes(moduleId: string, item: ModuleContentItem) {
    setSavingId(item.id);
    try {
      await contentService.updateProgress({
        moduleId,
        contentId: item.id,
        completed: item.completed,
        reflectionNotes: notesDraft[item.id] ?? '',
      });
      toast({ title: 'Reflection notes saved', tone: 'success' });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save notes.',
        tone: 'error',
      });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <AppLayout
      title="Executive Coaching Curriculum"
      subtitle="Core modules in Leadership Psychology, Board Navigation, and Conflict Management"
    >
      {loading ? (
        <SkeletonRows rows={5} />
      ) : (
        <div className="space-y-6">
          {/* Module Selector Tabs */}
          <div className="grid gap-3 md:grid-cols-3">
            {modules.map((m) => {
              const active = m.slug === currentModule?.slug;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveSlug(m.slug)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{m.title}</span>
                    <span className={`font-mono text-xs tabular-nums ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      {m.completionPct}%
                    </span>
                  </div>
                  <p className={`mt-1 text-xs line-clamp-2 ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                    {m.summary}
                  </p>
                  <p className={`mt-2 text-[11px] ${active ? 'text-slate-400' : 'text-slate-500'}`}>
                    {m.estimatedMinutes} min · {m.completedCount}/{m.totalCount} sections done
                  </p>
                </button>
              );
            })}
          </div>

          {currentModule && (
            <div className="space-y-4">
              <Card>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>{currentModule.area}</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentModule.estimatedMinutes} min</span>
                    </div>
                    <h2 className="text-xl font-semibold text-slate-900">{currentModule.title}</h2>
                    <p className="text-sm text-slate-600">{currentModule.summary}</p>
                  </div>
                  <div className="w-full sm:w-52 shrink-0">
                    <ProgressBar value={currentModule.completionPct} label="Module completion" />
                  </div>
                </div>
              </Card>

              <div className="space-y-4">
                {currentModule.items.map((item) => (
                  <Card key={item.id} className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-500 capitalize">
                          {item.contentType}
                        </p>
                        <h3 className="mt-0.5 text-base font-semibold text-slate-900">{item.title}</h3>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={item.completed ? 'secondary' : 'outline'}
                        disabled={savingId === item.id}
                        onClick={() => handleToggleComplete(currentModule.id, item)}
                      >
                        {item.completed ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            <span>Completed</span>
                          </>
                        ) : (
                          <>
                            <Circle className="h-4 w-4 text-slate-400" />
                            <span>Mark Complete</span>
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {item.bodyMarkdown}
                    </div>

                    {(item.contentType === 'reflection' || item.contentType === 'checklist') && (
                      <div className="border-t border-slate-100 pt-4 space-y-2.5">
                        <label
                          htmlFor={`note-${item.id}`}
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Your Executive Notes &amp; Reflection
                        </label>
                        <Textarea
                          id={`note-${item.id}`}
                          rows={3}
                          value={notesDraft[item.id] ?? ''}
                          onChange={(e) =>
                            setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Capture key commitments, board prep items, or conversation framing..."
                        />
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={savingId === item.id}
                            onClick={() => handleSaveNotes(currentModule.id, item)}
                          >
                            Save Notes
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
