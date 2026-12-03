import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ArrowLeft, ArrowRight } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { founderService } from '../../services/founderService';
import { Button, Card, Input, Label, ProgressBar, Textarea, Avatar } from '../../components/ui/primitives';

const CHALLENGE_OPTIONS = [
  'Board Alignment & Reporting',
  'Executive Delegation',
  'Co-Founder / C-Suite Conflict',
  'Scaling Culture & Org Design',
  'High-Stakes Decision Velocity',
  'Emotional Regulation Under Pressure',
  'Executive Presence & Storytelling',
];

const AREA_OPTIONS = [
  'Leadership Psychology',
  'Board Navigation',
  'Conflict Management',
];

const AVATAR_PRESETS = [
  { label: 'Executive Portrait', url: '/src/assets/images/founder_alex_rivera_1796229767112.jpg' },
];

export function FounderOnboardingPage() {
  const { setUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [designation, setDesignation] = useState('');
  const [company, setCompany] = useState('');
  const [industry, setIndustry] = useState('');
  const [yearsExperience, setYearsExperience] = useState(5);
  const [bio, setBio] = useState('');
  const [selectedChallenges, setSelectedChallenges] = useState<string[]>([]);
  const [goalsText, setGoalsText] = useState('');
  const [preferredAreas, setPreferredAreas] = useState<string[]>([]);

  useEffect(() => {
    founderService
      .getProfile()
      .then((res) => {
        setFullName(res.profile.fullName || '');
        setAvatarUrl(res.profile.avatarUrl || '');
        if (res.founderProfile) {
          setDesignation(res.founderProfile.designation || '');
          setCompany(res.founderProfile.company || '');
          setIndustry(res.founderProfile.industry || '');
          setYearsExperience(res.founderProfile.yearsExperience || 5);
          setBio(res.founderProfile.bio || '');
          setSelectedChallenges(res.founderProfile.leadershipChallenges || []);
          setGoalsText((res.founderProfile.coachingGoals || []).join('\n'));
          setPreferredAreas(res.founderProfile.preferredAreas || []);
        }
      })
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : 'Unable to load profile.'))
      .finally(() => setLoading(false));
  }, []);

  const goalsList = goalsText
    .split('\n')
    .map((g) => g.trim())
    .filter(Boolean);

  const liveCompletion = (() => {
    let pct = 0;
    if (fullName.trim()) pct += 15;
    if (designation.trim()) pct += 15;
    if (company.trim()) pct += 15;
    if (industry.trim()) pct += 10;
    if (yearsExperience > 0) pct += 10;
    if (selectedChallenges.length > 0) pct += 15;
    if (goalsList.length > 0) pct += 10;
    if (preferredAreas.length > 0) pct += 10;
    return Math.min(100, pct);
  })();

  function toggleItem(list: string[], value: string, setter: (v: string[]) => void) {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  function validateStep(currentStep: number): string | null {
    if (currentStep === 1) {
      if (fullName.trim().length < 2) return 'Full name is required.';
      if (designation.trim().length < 2) return 'Designation / executive role is required.';
      if (company.trim().length < 2) return 'Company name is required.';
      if (industry.trim().length < 2) return 'Industry is required.';
    }
    if (currentStep === 2) {
      if (selectedChallenges.length === 0) return 'Select at least one primary leadership challenge.';
      if (goalsList.length === 0) return 'Enter at least one coaching goal.';
    }
    if (currentStep === 3) {
      if (preferredAreas.length === 0) return 'Select at least one preferred coaching area.';
    }
    return null;
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setStep((s) => Math.min(3, s + 1));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateStep(1) || validateStep(2) || validateStep(3);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await founderService.saveProfile({
        fullName,
        avatarUrl,
        designation,
        company,
        industry,
        yearsExperience: Number(yearsExperience),
        leadershipChallenges: selectedChallenges,
        coachingGoals: goalsList,
        preferredAreas,
        bio,
      });
      setUser(res.user);
      toast({
        title: 'Executive profile saved',
        description: `Onboarding completion is now ${res.completionPct}%.`,
        tone: 'success',
      });
      navigate('/dashboard');
    } catch (e2) {
      setErrorMsg(e2 instanceof Error ? e2.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout
      title="Executive Onboarding & Profile"
      subtitle="Configure your leadership context for tailored diagnostics and coach matching"
    >
      {loading ? (
        <Card>
          <p className="text-sm text-slate-500">Loading profile...</p>
        </Card>
      ) : (
        <div className="max-w-3xl space-y-6">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Step {step} of 3
                </p>
                <h2 className="text-lg font-semibold text-slate-900">
                  {step === 1 && 'Identity & Executive Context'}
                  {step === 2 && 'Leadership Challenges & Coaching Goals'}
                  {step === 3 && 'Preferred Focus Areas & Executive Summary'}
                </h2>
              </div>
              <div className="w-full sm:w-48">
                <ProgressBar value={liveCompletion} label="Profile completion" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-6">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStep(n)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors ${
                    step === n
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : step > n
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {step > n && <Check className="h-3.5 w-3.5" />}
                  <span>
                    {n === 1 ? '1. Context' : n === 2 ? '2. Challenges' : '3. Focus Areas'}
                  </span>
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {step === 1 && (
                <>
                  <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
                    <Avatar src={avatarUrl} name={fullName || 'Executive'} size="lg" />
                    <div className="flex-1 space-y-2">
                      <Label htmlFor="avatar-url">Profile Photo URL (Optional)</Label>
                      <div className="flex flex-wrap gap-2">
                        <Input
                          id="avatar-url"
                          value={avatarUrl}
                          onChange={(e) => setAvatarUrl(e.target.value)}
                          placeholder="/src/assets/images/..."
                          className="flex-1 min-w-[200px]"
                        />
                        {AVATAR_PRESETS.map((p) => (
                          <Button
                            key={p.url}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setAvatarUrl(p.url)}
                          >
                            Use Sample Portrait
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="full-name">Full Name</Label>
                      <Input
                        id="full-name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Rivera"
                      />
                    </div>
                    <div>
                      <Label htmlFor="designation">Designation / Title</Label>
                      <Input
                        id="designation"
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        placeholder="CEO & Co-Founder"
                      />
                    </div>
                    <div>
                      <Label htmlFor="company">Company</Label>
                      <Input
                        id="company"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Northstar Cloud Systems"
                      />
                    </div>
                    <div>
                      <Label htmlFor="industry">Industry</Label>
                      <Input
                        id="industry"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        placeholder="Enterprise B2B SaaS"
                      />
                    </div>
                    <div>
                      <Label htmlFor="years-exp">Years of Leadership Experience</Label>
                      <Input
                        id="years-exp"
                        type="number"
                        min={0}
                        max={60}
                        value={yearsExperience}
                        onChange={(e) => setYearsExperience(Number(e.target.value))}
                      />
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <Label>Primary Leadership Challenges (Select all that apply)</Label>
                    <div className="grid sm:grid-cols-2 gap-2.5 mt-1">
                      {CHALLENGE_OPTIONS.map((ch) => {
                        const selected = selectedChallenges.includes(ch);
                        return (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => toggleItem(selectedChallenges, ch, setSelectedChallenges)}
                            className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span>{ch}</span>
                            {selected && <Check className="h-4 w-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="coaching-goals">Key Coaching Goals (One per line)</Label>
                    <Textarea
                      id="coaching-goals"
                      rows={4}
                      value={goalsText}
                      onChange={(e) => setGoalsText(e.target.value)}
                      placeholder={'Establish crisp 72-hour board pre-read cadence\nDelegate operational ownership to functional VPs'}
                    />
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div>
                    <Label>Preferred Coaching Areas</Label>
                    <div className="grid sm:grid-cols-3 gap-3 mt-1">
                      {AREA_OPTIONS.map((area) => {
                        const selected = preferredAreas.includes(area);
                        return (
                          <button
                            key={area}
                            type="button"
                            onClick={() => toggleItem(preferredAreas, area, setPreferredAreas)}
                            className={`rounded-lg border p-4 text-left transition-colors ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            <p className="text-sm font-semibold">{area}</p>
                            <p className={`mt-1 text-xs ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                              {area === 'Leadership Psychology'
                                ? 'Self-awareness, presence & decision velocity'
                                : area === 'Board Navigation'
                                ? 'Governance, investor narrative & pre-reads'
                                : 'Co-founder alignment & tough dialogues'}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="exec-bio">Executive Context / Background (Optional)</Label>
                    <Textarea
                      id="exec-bio"
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Brief context on company stage, team size, or upcoming board milestones..."
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                {step > 1 ? (
                  <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
                    <ArrowLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </Button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <Button type="button" onClick={handleNext}>
                    <span>Continue</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button type="submit" disabled={saving}>
                    <span>{saving ? 'Saving profile...' : 'Save Executive Profile'}</span>
                    <Check className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
