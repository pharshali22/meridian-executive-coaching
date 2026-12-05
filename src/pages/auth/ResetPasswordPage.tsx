import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { authService } from '../../services/authService';
import { Button, Card, FieldError, Input, Label } from '../../components/ui/primitives';

const schema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

export function ResetPasswordPage() {
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: z.infer<typeof schema>) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await authService.resetPassword(values.email);
      setSentMessage(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </Link>
          <Link to="/" className="text-xs font-medium text-slate-600 hover:text-slate-900">
            Meridian Home
          </Link>
        </div>

        <Card>
          <h1 className="text-xl font-semibold text-slate-900">Reset your password</h1>
          <p className="mt-1 text-sm text-slate-600">
            Enter your account email and we will issue recovery instructions.
          </p>

          {sentMessage ? (
            <div className="mt-5 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{sentMessage}</p>
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="mt-5 space-y-4">
              {errorMsg && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}
              <div>
                <Label htmlFor="reset-email">Work Email</Label>
                <Input id="reset-email" type="email" placeholder="alex@company.com" {...form.register('email')} />
                <FieldError message={form.formState.errors.email?.message} />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Sending...' : 'Request Password Reset'}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
