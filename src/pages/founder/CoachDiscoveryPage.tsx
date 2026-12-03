import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { coachService } from '../../services/coachService';
import { Avatar, Button, Card, EmptyState, Input, SkeletonRows } from '../../components/ui/primitives';
import { formatShortDate } from '../../lib/utils';
import type { CoachDiscoveryItem } from '../../types';

const FOCUS_FILTERS = [
  'All',
  'Leadership Psychology',
  'Board Navigation',
  'Conflict Management',
  'Executive Coaching',
  'Founder Coaching',
];

export function CoachDiscoveryPage() {
  const [coaches, setCoaches] = useState<CoachDiscoveryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [focus, setFocus] = useState('All');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      coachService
        .discover({ q: search.trim() || undefined, focus: focus === 'All' ? undefined : focus })
        .then((res) => {
          if (active) setCoaches(res.coaches);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, focus]);

  return (
    <AppLayout
      title="Executive Coach Directory"
      subtitle="Vetted C-suite coaches ranked by compatibility with your challenges and diagnostic profile"
    >
      <div className="space-y-6">
        <Card className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by coach name, expertise, industry, or background..."
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FOCUS_FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFocus(item)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  focus === item
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </Card>

        {loading ? (
          <SkeletonRows rows={4} />
        ) : coaches.length === 0 ? (
          <EmptyState
            icon={<Users className="h-7 w-7" />}
            title="No matching approved coaches found"
            description="Try clearing your search query or selecting a broader coaching focus area."
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setFocus('All');
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {coaches.map((coach) => (
              <Card key={coach.userId} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <Avatar src={coach.avatarUrl} name={coach.fullName} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-semibold text-slate-900">{coach.fullName}</h2>
                        {coach.matchScore !== undefined && (
                          <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
                            {coach.matchScore}% match
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-slate-700 mt-0.5">{coach.headline}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {coach.yearsExperience} yrs experience · {coach.timezone}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 line-clamp-2">{coach.biography}</p>

                  <div className="text-xs text-slate-600 space-y-1 border-t border-slate-100 pt-3">
                    <p>
                      <span className="font-semibold text-slate-800">Focus: </span>
                      {coach.coachingAreas.join(' · ')}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">Expertise: </span>
                      {coach.expertise.map((e) => e.area_name).join(' · ') || 'Executive Leadership'}
                    </p>
                    {coach.matchExplanation && (
                      <p className="text-slate-700 pt-1">{coach.matchExplanation}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    {coach.availability.length > 0
                      ? `Next open: ${formatShortDate(coach.availability[0].available_date)} ${coach.availability[0].start_time}`
                      : 'Request custom availability'}
                  </span>
                  <Link to={`/coaches/${coach.userId}`}>
                    <Button size="sm">View Profile &amp; Book</Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
