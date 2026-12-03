import React, { useEffect, useState } from 'react';
import { AppLayout } from '../../layouts/AppLayout';
import { useToast } from '../../contexts/ToastContext';
import { adminService } from '../../services/adminService';
import { Button, Card, Input, Label, SkeletonRows } from '../../components/ui/primitives';

export function AdminSettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [platformName, setPlatformName] = useState('Meridian Executive');
  const [requireCoachApproval, setRequireCoachApproval] = useState(true);
  const [aiInsightsEnabled, setAiInsightsEnabled] = useState(true);
  const [defaultDuration, setDefaultDuration] = useState(60);

  useEffect(() => {
    adminService
      .getSettings()
      .then((res) => {
        const s = res.settings;
        if (typeof s.platformName === 'string') setPlatformName(s.platformName);
        if (typeof s.requireCoachApproval === 'boolean') setRequireCoachApproval(s.requireCoachApproval);
        if (typeof s.aiInsightsEnabled === 'boolean') setAiInsightsEnabled(s.aiInsightsEnabled);
        if (typeof s.defaultSessionDurationMinutes === 'number') {
          setDefaultDuration(s.defaultSessionDurationMinutes);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminService.updateSettings({
        platformName,
        requireCoachApproval,
        aiInsightsEnabled,
        defaultSessionDurationMinutes: Number(defaultDuration),
      });
      toast({ title: 'Platform settings saved', tone: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to save settings',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout title="Platform Settings" subtitle="Configure governance defaults and optional AI preparation tools">
      {loading ? (
        <SkeletonRows rows={4} />
      ) : (
        <Card className="max-w-xl">
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <Label htmlFor="ps-name">Platform Display Name</Label>
              <Input id="ps-name" value={platformName} onChange={(e) => setPlatformName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ps-dur">Default Coaching Session Duration (minutes)</Label>
              <Input
                id="ps-dur"
                type="number"
                min={15}
                max={180}
                value={defaultDuration}
                onChange={(e) => setDefaultDuration(Number(e.target.value))}
              />
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4 text-sm">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="font-medium text-slate-900">Require Admin Coach Approval</p>
                  <p className="text-xs text-slate-500">Only approved coaches appear in founder discovery.</p>
                </div>
                <input
                  type="checkbox"
                  checked={requireCoachApproval}
                  onChange={(e) => setRequireCoachApproval(e.target.checked)}
                  className="h-4 w-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="font-medium text-slate-900">Enable AI Reflection Insights</p>
                  <p className="text-xs text-slate-500">Allow founders to generate optional reflection prep via Gemini.</p>
                </div>
                <input
                  type="checkbox"
                  checked={aiInsightsEnabled}
                  onChange={(e) => setAiInsightsEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
              </label>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </AppLayout>
  );
}
