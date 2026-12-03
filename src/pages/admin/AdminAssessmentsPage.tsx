import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { adminService } from '../../services/adminService';
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  Select,
  SkeletonRows,
  StatusText,
  Textarea,
} from '../../components/ui/primitives';

const CATEGORIES = [
  'Leadership',
  'Decision Making',
  'Communication',
  'Emotional Intelligence',
  'Conflict Management',
  'Board/Stakeholder Management',
];

export function AdminAssessmentsPage() {
  const { toast } = useToast();
  const [assessments, setAssessments] = useState<Record<string, unknown>[]>([]);
  const [questions, setQuestions] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [prompt, setPrompt] = useState('');
  const [opt1, setOpt1] = useState('Rarely or inconsistently demonstrated');
  const [opt2, setOpt2] = useState('Occasionally demonstrated with support');
  const [opt3, setOpt3] = useState('Demonstrated under normal conditions');
  const [opt4, setOpt4] = useState('Consistently demonstrated across teams');
  const [opt5, setOpt5] = useState('Role-modeled systematically even under acute pressure');
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const res = await adminService.getAssessments();
      setAssessments(res.assessments);
      setQuestions(res.questions);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreateQuestion(e: React.FormEvent) {
    e.preventDefault();
    const assessmentId = String(assessments[0]?.id || '');
    if (!assessmentId || prompt.trim().length < 10) {
      toast({ title: 'Provide a valid question prompt', tone: 'error' });
      return;
    }
    setSaving(true);
    try {
      await adminService.createAssessmentQuestion({
        assessmentId,
        category,
        prompt: prompt.trim(),
        options: [
          { label: opt1, scoreValue: 1 },
          { label: opt2, scoreValue: 2 },
          { label: opt3, scoreValue: 3 },
          { label: opt4, scoreValue: 4 },
          { label: opt5, scoreValue: 5 },
        ],
      });
      toast({ title: 'Diagnostic question added', tone: 'success' });
      setPrompt('');
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast({
        title: 'Unable to add question',
        description: err instanceof Error ? err.message : 'Please check inputs.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleQuestionActive(q: Record<string, unknown>) {
    const nextActive = !Boolean(q.is_active);
    await adminService.updateAssessmentQuestion(String(q.id), { isActive: nextActive });
    toast({ title: nextActive ? 'Question activated' : 'Question deactivated', tone: 'info' });
    await loadData();
  }

  return (
    <AppLayout
      title="Assessment Question Bank"
      subtitle="Manage diagnostic dimensions, scored options, and active question status"
      actions={
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Add Question</span>
        </Button>
      }
    >
      {loading ? (
        <SkeletonRows rows={5} />
      ) : (
        <div className="space-y-4">
          {assessments.map((a) => (
            <Card key={String(a.id)} className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{String(a.title)}</h2>
                <p className="text-xs text-slate-600 mt-0.5">{String(a.description)}</p>
              </div>
              <span className="font-mono text-xs text-slate-500">v{String(a.version)}</span>
            </Card>
          ))}

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const isActive = Boolean(q.is_active);
              const opts = (q.options as Record<string, unknown>[]) || [];
              return (
                <Card key={String(q.id)} className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-slate-500">Q{idx + 1}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-semibold text-slate-700">{String(q.category)}</span>
                        <span className="text-slate-300">·</span>
                        <StatusText status={isActive ? 'Active' : 'Inactive'} />
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900">{String(q.prompt)}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => toggleQuestionActive(q)}>
                      {isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                  <div className="grid sm:grid-cols-5 gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                    {opts.map((o) => (
                      <div key={String(o.id)} className="rounded bg-slate-50 p-2">
                        <span className="font-mono font-semibold text-slate-800">{String(o.score_value)} pts: </span>
                        {String(o.label)}
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Assessment Question">
        <form onSubmit={handleCreateQuestion} className="space-y-4">
          <div>
            <Label htmlFor="aq-cat">Competency Category</Label>
            <Select id="aq-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="aq-prompt">Question Prompt</Label>
            <Textarea
              id="aq-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Enter diagnostic scenario or question..."
            />
          </div>
          <div className="space-y-2">
            <Label>Scored Answer Options (1 to 5 points)</Label>
            <Input value={opt1} onChange={(e) => setOpt1(e.target.value)} placeholder="1 point option" />
            <Input value={opt2} onChange={(e) => setOpt2(e.target.value)} placeholder="2 points option" />
            <Input value={opt3} onChange={(e) => setOpt3(e.target.value)} placeholder="3 points option" />
            <Input value={opt4} onChange={(e) => setOpt4(e.target.value)} placeholder="4 points option" />
            <Input value={opt5} onChange={(e) => setOpt5(e.target.value)} placeholder="5 points option" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Adding...' : 'Create Question'}</Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
