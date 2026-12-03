import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { assessmentService } from '../../services/assessmentService';
import { Button, Card, ProgressBar, SkeletonRows } from '../../components/ui/primitives';
import type { AssessmentQuestion } from '../../types';

export function AssessmentPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [assessment, setAssessment] = useState<{ id: string; title: string; description: string } | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    assessmentService
      .getActive()
      .then((res) => {
        setAssessment(res.assessment);
        setQuestions(res.questions);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load assessment.'))
      .finally(() => setLoading(false));
  }, []);

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progressPct = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  async function handleSubmit() {
    if (!assessment) return;
    if (answeredCount < questions.length) {
      toast({
        title: 'Incomplete assessment',
        description: `Please answer all ${questions.length} questions before submitting.`,
        tone: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      await assessmentService.submit({
        assessmentId: assessment.id,
        answers: questions.map((q) => ({ questionId: q.id, optionId: answers[q.id] })),
      });
      toast({ title: 'Diagnostic completed', description: 'Your leadership report is ready.', tone: 'success' });
      navigate('/assessment/results');
    } catch (err) {
      toast({
        title: 'Submission failed',
        description: err instanceof Error ? err.message : 'Unable to submit responses.',
        tone: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppLayout
      title="Executive Leadership Diagnostic"
      subtitle="Structured six-dimension evaluation for founders and C-suite leaders"
      actions={
        <Link to="/assessment/results">
          <Button variant="outline" size="sm">View Past Results</Button>
        </Link>
      }
    >
      {loading ? (
        <SkeletonRows rows={5} />
      ) : error ? (
        <Card>
          <p className="text-sm text-rose-700">{error}</p>
        </Card>
      ) : !started && assessment ? (
        <Card className="max-w-3xl space-y-5">
          <div className="flex items-start gap-3">
            <ClipboardCheck className="mt-1 h-5 w-5 text-slate-800 shrink-0" />
            <div>
              <h2 className="text-xl font-semibold text-slate-900">{assessment.title}</h2>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{assessment.description}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 border-y border-slate-100 py-4 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Questions</p>
              <p className="mt-0.5 font-mono tabular-nums text-slate-600">{questions.length} items</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Estimated Time</p>
              <p className="mt-0.5 text-slate-600">5–7 minutes</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Dimensions Evaluated</p>
              <p className="mt-0.5 text-slate-600">6 core executive areas</p>
            </div>
          </div>

          <div className="text-xs text-slate-600 space-y-1">
            <p className="font-semibold text-slate-800">Competencies Measured:</p>
            <p>
              Leadership · Decision Making · Communication · Emotional Intelligence · Conflict Management · Board/Stakeholder Management
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={() => setStarted(true)}>
              <span>Begin Assessment</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Link to="/assessment/results">
              <Button variant="outline">View Previous Attempts</Button>
            </Link>
          </div>
        </Card>
      ) : currentQuestion ? (
        <div className="max-w-3xl space-y-5">
          <Card className="py-4">
            <div className="flex items-center justify-between gap-4 mb-2">
              <span className="text-xs font-semibold text-slate-600">
                Question {currentIndex + 1} of {questions.length} · {currentQuestion.category}
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-600">
                {answeredCount}/{questions.length} answered
              </span>
            </div>
            <ProgressBar value={progressPct} />
          </Card>

          <Card className="space-y-5">
            <div>
              <p className="text-xs font-semibold text-slate-500">{currentQuestion.category}</p>
              <h2 className="mt-1.5 text-lg font-semibold text-slate-900 leading-snug">
                {currentQuestion.prompt}
              </h2>
            </div>

            <div className="space-y-2.5">
              {currentQuestion.options.map((opt) => {
                const selected = answers[currentQuestion.id] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [currentQuestion.id]: opt.id }))}
                    className={`w-full flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Previous</span>
              </Button>

              {currentIndex < questions.length - 1 ? (
                <Button
                  type="button"
                  disabled={!answers[currentQuestion.id]}
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                >
                  <span>Next Question</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={answeredCount < questions.length || submitting}
                  onClick={handleSubmit}
                >
                  <span>{submitting ? 'Scoring responses...' : 'Submit Assessment'}</span>
                  <CheckCircle2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </Card>
        </div>
      ) : null}
    </AppLayout>
  );
}
