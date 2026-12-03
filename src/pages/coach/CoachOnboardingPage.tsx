import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { coachService } from '../../services/coachService';
import {
  Avatar,
  Button,
  Card,
  Input,
  Label,
  Select,
  SkeletonRows,
  StatusText,
  Textarea,
} from '../../components/ui/primitives';

const COACHING_AREA_OPTIONS = [
  'Leadership Psychology',
  'Board Navigation',
  'Conflict Management',
  'Executive Coaching',
  'Founder Coaching',
];

const EXPERTISE_AREAS = [
  'Leadership',
  'Decision Making',
  'Communication',
  'Emotional Intelligence',
  'Conflict Management',
  'Board/Stakeholder Management',
];

export function CoachOnboardingPage() {
  const { setUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<string>('pending');

  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [headline, setHeadline] = useState('');
  const [biography, setBiography] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [certifications, setCertifications] = useState('');
  const [yearsExperience, setYearsExperience] = useState(10);
  const [coachingAreas, setCoachingAreas] = useState<string[]>(['Leadership Psychology']);
  const [industriesText, setIndustriesText] = useState('B2B SaaS, FinTech');
  const [languagesText, setLanguagesText] = useState('English');
  const [coachingApproach, setCoachingApproach] = useState('');
  const [timezone, setTimezone] = useState('America/New_York');
  const [selectedExpertise, setSelectedExpertise] = useState<string[]>(['Leadership', 'Decision Making']);

  useEffect(() => {
    coachService
      .getMyProfile()
      .then((res) => {
        setFullName(res.profile.fullName || '');
        setAvatarUrl(res.profile.avatarUrl || '');
        if (res.coachProfile) {
          setApprovalStatus(res.coachProfile.approvalStatus);
          setHeadline(res.coachProfile.headline || '');
          setBiography(res.coachProfile.biography || '');
          setQualifications(res.coachProfile.qualifications || '');
          setCertifications(res.coachProfile.certifications || '');
          setYearsExperience(res.coachProfile.yearsExperience || 10);
          if (res.coachProfile.coachingAreas.length > 0) setCoachingAreas(res.coachProfile.coachingAreas);
          if (res.coachProfile.industries.length > 0) setIndustriesText(res.coachProfile.industries.join(', '));
          if (res.coachProfile.languages.length > 0) setLanguagesText(res.coachProfile.languages.join(', '));
          setCoachingApproach(res.coachProfile.coachingApproach || '');
          setTimezone(res.coachProfile.timezone || 'America/New_York');
          if (res.coachProfile.expertise.length > 0) {
            setSelectedExpertise(res.coachProfile.expertise.map((e) => e.area_name));
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function toggleValue(list: string[], item: string, setter: (v: string[]) => void) {
    setter(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  }

  async function handleSave(submitForApproval: boolean) {
    setErrorMsg(null);
    const industries = industriesText.split(',').map((s) => s.trim()).filter(Boolean);
    const languages = languagesText.split(',').map((s) => s.trim()).filter(Boolean);

    if (fullName.trim().length < 2 || headline.trim().length < 4 || biography.trim().length < 20) {
      setErrorMsg('Please complete your name, headline, and biography (at least 20 characters).');
      return;
    }
    if (coachingAreas.length === 0 || industries.length === 0 || languages.length === 0) {
      setErrorMsg('Select at least one coaching area, industry, and language.');
      return;
    }

    setSaving(true);
    try {
      const res = await coachService.saveMyProfile({
        fullName,
        avatarUrl,
        headline,
        biography,
        qualifications,
        certifications,
        yearsExperience: Number(yearsExperience),
        coachingAreas,
        industries,
        languages,
        coachingApproach,
        timezone,
        expertiseAreas: selectedExpertise.map((areaName) => ({
          areaName,
          proficiencyLevel: 'Executive Specialist',
        })),
        submitForApproval,
      });
      setUser(res.user);
      setApprovalStatus(res.approvalStatus);
      toast({
        title: submitForApproval ? 'Submitted for administrator approval' : 'Coach profile saved',
        tone: 'success',
      });
      if (submitForApproval) navigate('/coach/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save coach profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout
      title="Executive Coach Profile & Onboarding"
      subtitle="Submit your executive advisory credentials for administrator review"
    >
      {loading ? (
        <SkeletonRows rows={6} />
      ) : (
        <Card className="max-w-3xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3.5">
              <Avatar src={avatarUrl} name={fullName || 'Coach'} size="lg" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{fullName || 'Coach Application'}</p>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Approval Status:</span>
                  <StatusText status={approvalStatus} />
                </div>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="c-name">Full Name</Label>
              <Input id="c-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="c-photo">Profile Photo URL (Optional)</Label>
              <Input
                id="c-photo"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="/src/assets/images/coach_julian_mercer_1796229765732.jpg"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="c-headline">Professional Headline</Label>
              <Input
                id="c-headline"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Executive Psychologist & Former Series C COO"
              />
            </div>
            <div>
              <Label htmlFor="c-qual">Academic &amp; Executive Qualifications</Label>
              <Input
                id="c-qual"
                value={qualifications}
                onChange={(e) => setQualifications(e.target.value)}
                placeholder="MBA Stanford GSB, 15 yrs Operating Exec"
              />
            </div>
            <div>
              <Label htmlFor="c-cert">Coaching Certifications</Label>
              <Input
                id="c-cert"
                value={certifications}
                onChange={(e) => setCertifications(e.target.value)}
                placeholder="ICF PCC, Hogan Assessment Certified"
              />
            </div>
            <div>
              <Label htmlFor="c-exp">Years of Coaching / Executive Experience</Label>
              <Input
                id="c-exp"
                type="number"
                min={1}
                max={60}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(Number(e.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="c-tz">Primary Timezone</Label>
              <Select id="c-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                <option value="UTC">UTC</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="c-ind">Industries (comma-separated)</Label>
              <Input id="c-ind" value={industriesText} onChange={(e) => setIndustriesText(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="c-lang">Languages (comma-separated)</Label>
              <Input id="c-lang" value={languagesText} onChange={(e) => setLanguagesText(e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Coaching Focus Areas</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {COACHING_AREA_OPTIONS.map((area) => {
                const active = coachingAreas.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => toggleValue(coachingAreas, area, setCoachingAreas)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    <span>{area}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label>Diagnostic Competency Expertise</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {EXPERTISE_AREAS.map((exp) => {
                const active = selectedExpertise.includes(exp);
                return (
                  <button
                    key={exp}
                    type="button"
                    onClick={() => toggleValue(selectedExpertise, exp, setSelectedExpertise)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    <span>{exp}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label htmlFor="c-bio">Executive Biography</Label>
            <Textarea
              id="c-bio"
              rows={4}
              value={biography}
              onChange={(e) => setBiography(e.target.value)}
              placeholder="Summarize your leadership background, executive roles held, and coaching outcomes..."
            />
          </div>

          <div>
            <Label htmlFor="c-approach">Coaching Approach &amp; Methodology</Label>
            <Textarea
              id="c-approach"
              rows={3}
              value={coachingApproach}
              onChange={(e) => setCoachingApproach(e.target.value)}
              placeholder="Describe how you structure 1:1 sessions, frameworks, and accountability..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" disabled={saving} onClick={() => handleSave(false)}>
              Save Draft
            </Button>
            <Button type="button" disabled={saving} onClick={() => handleSave(true)}>
              {saving ? 'Submitting...' : 'Save & Submit for Approval'}
            </Button>
          </div>
        </Card>
      )}
    </AppLayout>
  );
}
