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
import { ArrowRight, Sparkles } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { assessmentService } from '../../services/assessmentService';
import { aiService } from '../../services/aiService';
import { Button, Card, EmptyState, SkeletonRows } from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { AiInsights, AssessmentResult } from '../../types';

export function AssessmentResultsPage() {
  const [results, setResults] = useState<AssessmentResult[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState<AiInsights | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  useEffect(() => {
    assessmentService
      .getResults()
      .then((res) => setResults(res.results))
      .finally(() => setLoading(false));
  }, []);

  const current = results[selectedIdx];

  async function handleInsights() {
    setLoadingInsights(true);
    try {
      const res = await aiService.getInsights();
      setInsights(res);
    } finally {
      setLoadingInsights(false);
    }
  }

  return (
    <AppLayout
      title="Assessment Results & Diagnostic Report"
      subtitle="Category breakdown, leadership strengths, and matched coaching priorities"
      actions={
        <Link to="/assessment">
          <Button variant="outline" size="sm">Retake Assessment</Button>
        </Link>
      }
    >
      {loading ? (
        <SkeletonRows rows={5} />
      ) : !current ? (
        <EmptyState
          title="No completed diagnostic yet"
          description="Complete the 12-question Executive Leadership Diagnostic to generate your competency profile and coach recommendations."
          action={
            <Link to="/assessment">
              <Button>Start Diagnostic</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {results.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Attempt history:</span>
              {results.map((r, idx) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    idx === selectedIdx
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {formatShortDate(r.completedAt)} · {r.overallScore}/100
                </button>
              ))}
            </div>
          )}

          {/* Top Summary Strip */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <p className="text-xs font-medium text-slate-500">Overall Leadership Score</p>
              <p className="mt-2 font-mono text-4xl font-semibold tabular-nums text-slate-900">
                {current.overallScore}
                <span className="text-base font-normal text-slate-400">/100</span>
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Completed {formatShortDate(current.completedAt)}
              </p>
            </Card>

            <Card>
              <p className="text-xs font-medium text-slate-500">Core Strengths</p>
              <ul className="mt-2 space-y-1.5 text-sm font-medium text-emerald-800">
                {current.strengths.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Card>

            <Card>
              <p className="text-xs font-medium text-slate-500">Priority Development Areas</p>
              <ul className="mt-2 space-y-1.5 text-sm font-medium text-amber-800">
                {current.developmentAreas.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </Card>
          </div>

          {/* Category Scores Chart */}
          <Card>
            <h2 className="text-base font-semibold text-slate-900">Competency Breakdown by Dimension</h2>
            <p className="mt-0.5 text-xs text-slate-500">Percentage score across all six evaluated leadership areas</p>
            <div className="mt-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={current.categoryScores} layout="vertical" margin={{ left: 20, right: 24, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={175}
                    tick={{ fontSize: 12, fill: '#0f172a' }}
                  />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}%`, 'Score']}
                    contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
                  />
                  <Bar dataKey="percentage" fill="#0f172a" radius={[0, 4, 4, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Recommended Focus & Next Actions */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Recommended Modules &amp; Topics</h2>
              <div>
                <p className="text-xs font-semibold text-slate-500">Suggested Coaching Modules</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {current.recommendedFocus.map((f) => (
                    <Link key={f} to="/modules">
                      <Button variant="outline" size="sm">
                        <span>{f}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-500">Recommended Coaching Agenda Topics</p>
                <ul className="mt-2 space-y-1.5 list-disc pl-4 text-sm text-slate-700">
                  {current.suggestedTopics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-slate-100 pt-4">
                <Link to="/coaches">
                  <Button>
                    <span>Explore Matched Coaches</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-slate-700" />
                  <h2 className="text-base font-semibold text-slate-900">AI Preparation Insights</h2>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleInsights} disabled={loadingInsights}>
                  {loadingInsights ? 'Analyzing...' : insights ? 'Regenerate' : 'Generate Insights'}
                </Button>
              </div>

              {!insights ? (
                <p className="text-sm text-slate-600">
                  Generate tailored reflection questions, practice activities, and coach discussion topics grounded in your assessment scores and active goals.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">Suggested Focus Areas</p>
                    <p className="mt-1 text-slate-600">{insights.suggestedFocusAreas.join(' · ')}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Reflection Questions</p>
                    <ul className="mt-1 space-y-1 list-disc pl-4 text-slate-600">
                      {insights.reflectionQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Practice Activities</p>
                    <ul className="mt-1 space-y-1 list-disc pl-4 text-slate-600">
                      {insights.suggestedActivities.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                    {insights.disclaimer}
                  </p>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
