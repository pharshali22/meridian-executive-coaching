import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { authService, type AdminStatusResponse } from '../../services/authService';
import { Button, Card, FieldError, Input, Label } from '../../components/ui/primitives';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required.'),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  role: z.enum(['founder', 'coach']),
});

const adminClaimSchema = z.object({
  fullName: z.string().min(2, 'Full name is required.'),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;
type AdminClaimValues = z.infer<typeof adminClaimSchema>;

export function AuthPage({ initialMode = 'login' }: { initialMode?: 'login' | 'register' | 'admin' }) {
  const [searchParams] = useSearchParams();
  const requestedRole = searchParams.get('role') === 'coach' ? 'coach' : 'founder';

  const [mode, setMode] = useState<'login' | 'register' | 'admin'>(initialMode);
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const { user, setUser, getHomeRoute } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    setMode(initialMode);
    setAuthError(null);
  }, [initialMode]);

  useEffect(() => {
    authService.getAdminStatus().then(setAdminStatus).catch(() => {});
  }, []);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', role: requestedRole },
  });

  useEffect(() => {
    if (searchParams.get('role') === 'coach') {
      registerForm.setValue('role', 'coach');
    }
  }, [searchParams, registerForm]);

  const adminClaimForm = useForm<AdminClaimValues>({
    resolver: zodResolver(adminClaimSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  async function onLogin(values: LoginValues) {
    setSubmitting(true);
    setAuthError(null);
    try {
      const res = await authService.login(values);
      setUser(res.user);
      navigate(getHomeRoute(res.user.role));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onRegister(values: RegisterValues) {
    setSubmitting(true);
    setAuthError(null);
    try {
      const res = await authService.register(values);
      setUser(res.user);
      toast({
        title: 'Account created',
        description:
          values.role === 'founder'
            ? 'Complete your executive onboarding profile.'
            : 'Complete your coach profile for administrator review.',
        tone: 'success',
      });
      navigate(values.role === 'founder' ? '/onboarding' : '/coach/onboarding');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onClaimAdmin(values: AdminClaimValues) {
    setSubmitting(true);
    setAuthError(null);
    try {
      const res = await authService.claimAdmin(values);
      setUser(res.user);
      toast({ title: 'Administrator initialized', tone: 'success' });
      navigate('/admin/dashboard');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to initialize administrator.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onAdminKeyLogin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setAuthError(null);
    try {
      const res = await authService.loginWithAdminKey(adminPasscode);
      setUser(res.user);
      navigate('/admin/dashboard');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid passcode.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(email: string) {
    setSubmitting(true);
    setAuthError(null);
    try {
      const res = await authService.demoLogin(email);
      setUser(res.user);
      navigate(getHomeRoute(res.user.role));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sample login unavailable.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-2">
      {/* Left Brand / Study Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-slate-900 text-white p-12 relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link to="/" className="font-display text-lg font-bold tracking-tight hover:text-amber-200 transition-colors">
            Meridian Executive
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-6">
          <p className="text-xs font-medium tracking-wide text-slate-300">
            C-SUITE &amp; FOUNDER ADVISORY PLATFORM
          </p>
          <h1 className="font-display text-4xl font-semibold leading-tight text-white">
            Structured executive coaching for high-growth leaders.
          </h1>
          <p className="text-base leading-relaxed text-slate-300">
            Diagnose leadership bottlenecks across Leadership Psychology, Board Navigation, and Conflict Management—then partner with vetted executive coaches to turn insight into measurable boardroom execution.
          </p>

          <div className="overflow-hidden rounded-xl border border-slate-700/80 bg-slate-800/60">
            <img
              src="/src/assets/images/hero_executive_study_1796229764337.jpg"
              alt="Executive boardroom and leadership library"
              referrerPolicy="no-referrer"
              className="h-56 w-full object-cover"
            />
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 text-xs text-slate-400">
          <span>Assess</span>
          <span aria-hidden="true">·</span>
          <span>Identify</span>
          <span aria-hidden="true">·</span>
          <span>Match</span>
          <span aria-hidden="true">·</span>
          <span>Coach</span>
          <span aria-hidden="true">·</span>
          <span>Measure</span>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Meridian Home</span>
            </Link>
            {user && (
              <Link
                to={getHomeRoute(user.role)}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-slate-900 hover:underline"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <div className="lg:hidden">
            <p className="font-display text-lg font-bold text-slate-900">Meridian Executive</p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setAuthError(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setAuthError(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setAuthError(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'admin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin Access
            </button>
          </div>

          <Card>
            {authError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {authError}
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Sign in to your workspace</h2>
                  <p className="mt-1 text-sm text-slate-600">Enter your credentials to continue.</p>
                </div>

                <div>
                  <Label htmlFor="login-email">Work Email</Label>
                  <Input id="login-email" type="email" placeholder="alex@company.com" {...loginForm.register('email')} />
                  <FieldError message={loginForm.formState.errors.email?.message} />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password">Password</Label>
                    <Link to="/reset-password" className="text-xs font-medium text-slate-600 hover:text-slate-900 mb-1.5">
                      Forgot password?
                    </Link>
                  </div>
                  <Input id="login-password" type="password" placeholder="••••••••" {...loginForm.register('password')} />
                  <FieldError message={loginForm.formState.errors.password?.message} />
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Create your executive account</h2>
                  <p className="mt-1 text-sm text-slate-600">Select your role to begin onboarding.</p>
                </div>

                <div>
                  <Label>Account Role</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['founder', 'coach'] as const).map((r) => {
                      const active = registerForm.watch('role') === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => registerForm.setValue('role', r)}
                          className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <p className="font-semibold">{r === 'founder' ? 'Founder / C-Suite' : 'Executive Coach'}</p>
                          <p className={`mt-0.5 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                            {r === 'founder' ? 'Assess & match with coaches' : 'Apply & coach leaders'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <Label htmlFor="reg-name">Full Name</Label>
                  <Input id="reg-name" placeholder="Jordan Lee" {...registerForm.register('fullName')} />
                  <FieldError message={registerForm.formState.errors.fullName?.message} />
                </div>

                <div>
                  <Label htmlFor="reg-email">Work Email</Label>
                  <Input id="reg-email" type="email" placeholder="jordan@company.com" {...registerForm.register('email')} />
                  <FieldError message={registerForm.formState.errors.email?.message} />
                </div>

                <div>
                  <Label htmlFor="reg-password">Password (min 8 characters)</Label>
                  <Input id="reg-password" type="password" placeholder="••••••••" {...registerForm.register('password')} />
                  <FieldError message={registerForm.formState.errors.password?.message} />
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            )}

            {mode === 'admin' && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 text-slate-700 shrink-0" />
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">Administrator Console</h2>
                    <p className="mt-1 text-xs text-slate-600">
                      {adminStatus && !adminStatus.adminExists
                        ? 'No administrator has been configured yet. Claim first-run administrator ownership below.'
                        : 'Sign in with your administrator email and password in the Sign In tab, or use a configured server key.'}
                    </p>
                  </div>
                </div>

                {adminStatus && !adminStatus.adminExists ? (
                  <form onSubmit={adminClaimForm.handleSubmit(onClaimAdmin)} className="space-y-3.5 pt-1">
                    <div>
                      <Label htmlFor="adm-name">Administrator Name</Label>
                      <Input id="adm-name" placeholder="Platform Owner" {...adminClaimForm.register('fullName')} />
                      <FieldError message={adminClaimForm.formState.errors.fullName?.message} />
                    </div>
                    <div>
                      <Label htmlFor="adm-email">Administrator Email</Label>
                      <Input id="adm-email" type="email" placeholder="admin@company.com" {...adminClaimForm.register('email')} />
                      <FieldError message={adminClaimForm.formState.errors.email?.message} />
                    </div>
                    <div>
                      <Label htmlFor="adm-pass">Set Administrator Password</Label>
                      <Input id="adm-pass" type="password" placeholder="Minimum 8 characters" {...adminClaimForm.register('password')} />
                      <FieldError message={adminClaimForm.formState.errors.password?.message} />
                    </div>
                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? 'Initializing...' : 'Claim Administrator Access'}
                    </Button>
                  </form>
                ) : adminStatus?.envPasscodeConfigured ? (
                  <form onSubmit={onAdminKeyLogin} className="space-y-3.5 pt-1">
                    <div>
                      <Label htmlFor="adm-key">Administrator Access Key</Label>
                      <Input
                        id="adm-key"
                        type="password"
                        value={adminPasscode}
                        onChange={(e) => setAdminPasscode(e.target.value)}
                        placeholder="Enter server access key"
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={submitting || !adminPasscode}>
                      {submitting ? 'Verifying...' : 'Sign In as Administrator'}
                    </Button>
                  </form>
                ) : (
                  <div className="space-y-3 pt-1">
                    <p className="text-xs text-slate-600">
                      An administrator account is already registered. Switch to the Sign In tab and enter your administrator credentials.
                    </p>
                    <Button type="button" variant="outline" className="w-full" onClick={() => setMode('login')}>
                      Go to Sign In
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>

          {adminStatus?.demoSeedEnabled && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-semibold text-slate-700">Development Preview Accounts</p>
                <span className="text-[11px] text-slate-500">Non-production sample data</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('alex.rivera@apexventures.io')}
                >
                  Sample Founder
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('elena.vance@meridian.exec')}
                >
                  Approved Coach
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('julian.mercer@meridian.exec')}
                >
                  Pending Coach
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
