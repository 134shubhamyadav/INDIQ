import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Factory,
  FlaskConical,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../data/maharashtra36Districts';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import {
  registerWithEmail,
  resendVerificationEmail,
  resetPasswordEmail,
  signInWithEmail,
} from '../lib/firebase';
import type { DemoRoleId, UserRole } from '../types/indiq';

interface AuthOnboardingViewProps {
  onComplete: () => void;
}

type AuthTab = 'signin' | 'signup' | 'reset' | 'demo';

export function AuthOnboardingView({ onComplete }: AuthOnboardingViewProps) {
  const { user, profile, isAdmin, handleGoogleSignIn, saveUserProfile, setActiveRole, notify } =
    useIndiq();
  const {
    seededAccounts,
    activeDemoAccount,
    loginAsDemoRole,
    loginWithDemoCredentials,
    exitDemoMode,
  } = useDemo();

  const [authTab, setAuthTab] = useState<AuthTab>('signin');

  // Email/Password auth state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  // Demo credentials form (verified strictly server-side via POST /api/demo/session)
  const [demoUsername, setDemoUsername] = useState('demo.buyer.industrial');
  const [demoPasscode, setDemoPasscode] = useState('');

  // Workspace profile state (after Firebase login)
  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [role, setRole] = useState<UserRole>(profile?.role ?? (isAdmin ? 'admin' : 'buyer'));
  const [organizationName, setOrganizationName] = useState(profile?.organizationName ?? '');
  const [district, setDistrict] = useState(profile?.district ?? 'Ahilyanagar');
  const [industrialArea, setIndustrialArea] = useState(profile?.industrialArea ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setRole(profile.role);
      setOrganizationName(profile.organizationName);
      setDistrict(profile.district);
      setIndustrialArea(profile.industrialArea);
      setPhone(profile.phone);
    } else if (user) {
      setDisplayName(user.displayName ?? '');
    }
  }, [profile, user]);

  const areasForDistrict = MAHARASHTRA_INDUSTRIAL_AREAS.filter((a) => a.district === district);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      exitDemoMode();
      await signInWithEmail(email, password);
      notify('Signed in successfully.', 'success');
    } catch (err) {
      setAuthFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to sign in with email and password.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setAuthFeedback({ tone: 'error', text: 'Password must be at least 8 characters.' });
      return;
    }
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      exitDemoMode();
      await registerWithEmail(email, password, fullName);
      setAuthFeedback({
        tone: 'success',
        text: 'Account created! A verification email has been sent to your inbox.',
      });
      notify('Account created. Verification email dispatched.', 'success');
    } catch (err) {
      setAuthFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not create account.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      await resetPasswordEmail(email);
      setAuthFeedback({
        tone: 'success',
        text: `Password recovery link sent to ${email.trim()}. Check your inbox.`,
      });
    } catch (err) {
      setAuthFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to send password reset email.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLaunchDemoRole = async (roleId: DemoRoleId) => {
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      const account = await loginAsDemoRole(roleId);
      if (!account) {
        setAuthFeedback({ tone: 'error', text: 'Could not start isolated demo session.' });
        return;
      }
      setActiveRole(account.workspaceRole);
      notify(`Demo Sandbox active: ${account.displayName} (${account.organizationName})`, 'success');
      onComplete();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDemoCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      const res = await loginWithDemoCredentials(demoUsername, demoPasscode);
      if (!res.ok || !res.account) {
        setAuthFeedback({ tone: 'error', text: res.error || 'Invalid demo credentials.' });
        return;
      }
      setActiveRole(res.account.workspaceRole);
      notify(`Demo Sandbox active: ${res.account.displayName}`, 'success');
      onComplete();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveUserProfile({
        displayName: displayName.trim() || user?.displayName || 'INDIQ Member',
        role: isAdmin && role === 'admin' ? 'admin' : role === 'admin' ? 'buyer' : role,
        organizationName: organizationName.trim() || 'Maharashtra Industrial Unit',
        district,
        industrialArea: industrialArea || `${district} MIDC`,
        phone: phone.trim(),
      });
      onComplete();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111317] sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <div className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-sky-700 dark:text-[#B8F34A]">
            INDIQ 2.0 Enterprise Authentication & Sandbox
          </div>
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            {user
              ? 'Configure Your Maharashtra Industrial Workspace'
              : 'Sign In, Create Account, or Launch Isolated Demo'}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {user
              ? 'Complete your organization details to sync B2B carts, RFQs, quotations, and INDIQ Network posts across sessions.'
              : 'Authenticate securely via Firebase Auth (Google or Email/Password) for live production persistence, or explore all 7 industrial roles inside the isolated Demo Sandbox.'}
          </p>
        </div>

        {!user ? (
          <div className="space-y-6">
            {/* Auth Mode Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
              {(
                [
                  { id: 'signin', label: 'Sign In', icon: LogIn },
                  { id: 'signup', label: 'Create Account', icon: UserPlus },
                  { id: 'reset', label: 'Reset Password', icon: KeyRound },
                  { id: 'demo', label: 'Demo Login (7 Roles)', icon: FlaskConical },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = authTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setAuthTab(t.id);
                      setAuthFeedback(null);
                    }}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                        : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {authFeedback && (
              <div
                className={`rounded-lg border px-4 py-3 text-xs font-medium ${
                  authFeedback.tone === 'error'
                    ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                {authFeedback.text}
              </div>
            )}

            {authTab === 'signin' && (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                <form onSubmit={handleEmailSignIn} className="space-y-4 md:col-span-7">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Work Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="procurement@plant.co.in"
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#09090B] dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#09090B] dark:text-zinc-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#09090B] px-4 py-2.5 text-sm font-semibold text-[#F4F4F2] hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                  >
                    {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    Sign In with Email
                  </button>
                </form>

                <div className="flex flex-col justify-between space-y-4 rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-[#09090B] md:col-span-5">
                  <div className="space-y-3">
                    <h2 className="text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                      Single Sign-On & Sandbox
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        exitDemoMode();
                        void handleGoogleSignIn();
                      }}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <LogIn className="h-4 w-4" />
                      Continue with Google
                    </button>
                  </div>

                  <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Evaluating INDIQ without creating a personal account?
                    </p>
                    <button
                      type="button"
                      onClick={() => setAuthTab('demo')}
                      className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300 cursor-pointer"
                    >
                      <FlaskConical className="h-3.5 w-3.5" />
                      Open Demo Login (7 Seeded Roles)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {authTab === 'signup' && (
              <form onSubmit={handleEmailSignUp} className="max-w-lg space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aniket Deshpande"
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-[#09090B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="engineer@factory.co.in"
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-[#09090B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Password (minimum 8 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-[#09090B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-5 py-2.5 text-sm font-semibold text-[#F4F4F2] hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                >
                  {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  Create Account & Send Verification Email
                </button>
              </form>
            )}

            {authTab === 'reset' && (
              <form onSubmit={handlePasswordReset} className="max-w-lg space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Registered Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.co.in"
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-[#09090B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-5 py-2.5 text-sm font-semibold text-[#F4F4F2] hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                >
                  {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  Send Password Recovery Link
                </button>
              </form>
            )}

            {authTab === 'demo' && (
              <div className="space-y-5">
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <p className="font-semibold">
                    Isolated Demo Sandbox — Zero Impact on Production Data
                  </p>
                  <p className="mt-1">
                    Demo sessions are issued server-side as short-lived signed tokens held only in memory. They stay strictly isolated inside the sandbox, never alter production records, never dispatch external webhooks, and can be reset in one click.
                  </p>
                </div>

                {/* Seeded Credential Login Form */}
                <form
                  onSubmit={(e) => void handleDemoCredentialSubmit(e)}
                  className="grid grid-cols-1 gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-3 dark:border-zinc-800 dark:bg-[#09090B]"
                >
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                      Demo Username
                    </label>
                    <input
                      type="text"
                      value={demoUsername}
                      onChange={(e) => setDemoUsername(e.target.value)}
                      className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                      Optional Sandbox Passcode
                    </label>
                    <input
                      type="password"
                      value={demoPasscode}
                      placeholder="Leave blank if not required"
                      onChange={(e) => setDemoPasscode(e.target.value)}
                      className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full rounded-md bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                    >
                      {authBusy ? 'Starting Session…' : 'Start Sandbox Session'}
                    </button>
                  </div>
                </form>

                {/* 7 Seeded Role Cards */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {seededAccounts.map((acc) => {
                    const isCurrent = activeDemoAccount?.roleId === acc.roleId;
                    return (
                      <div
                        key={acc.roleId}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                          isCurrent
                            ? 'border-sky-500 bg-sky-50/50 dark:border-sky-500 dark:bg-sky-950/30'
                            : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#09090B] dark:text-[#F4F4F2]">
                              {acc.roleLabel}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-500">
                              {acc.district}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-sky-700 dark:text-sky-400">
                            {acc.organizationName}
                          </p>
                          <p className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                            {acc.capabilitiesSummary}
                          </p>
                          <p className="mt-2 font-mono text-[10px] text-zinc-500">
                            User: <span className="text-zinc-800 dark:text-zinc-200">{acc.username}</span> · Server-issued sandbox token
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => void handleLaunchDemoRole(acc.roleId)}
                          className="mt-3 w-full rounded-md bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                        >
                          {isCurrent ? 'Continue as Active Role' : 'Launch Sandbox Role'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Signed-in Firebase User Profile Configuration */
          <form onSubmit={handleProfileSave} className="space-y-5">
            {!user.emailVerified && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <span>
                  Your email ({user.email}) is not yet verified. Verify it to unlock full Firestore write permissions.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void resendVerificationEmail()
                      .then(() => notify('Verification email resent.', 'success'))
                      .catch((e) =>
                        notify(e instanceof Error ? e.message : 'Unable to resend email.', 'error')
                      );
                  }}
                  className="rounded-md bg-amber-900 px-3 py-1 font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  Resend Verification Email
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('buyer')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'buyer'
                    ? 'border-[#09090B] dark:border-[#B8F34A] bg-zinc-100/80 dark:bg-[#B8F34A]/10'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <Factory className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A] mb-2" />
                <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  Factory / Buyer Team
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Source spare parts, B2B cart, multi-line RFQs, and factory surplus.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRole('supplier')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'supplier'
                    ? 'border-[#09090B] dark:border-[#B8F34A] bg-zinc-100/80 dark:bg-[#B8F34A]/10'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <Building2 className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A] mb-2" />
                <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  Industrial Supplier / OEM / Repair Shop
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Manage stock, quote open RFQs, and publish industrial updates.
                </div>
              </button>
            </div>

            {isAdmin && (
              <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#09090B] dark:text-[#F4F4F2]">
                  <ShieldCheck className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
                  Platform Admin privileges enabled for {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => setRole('admin')}
                  className={`font-semibold cursor-pointer ${
                    role === 'admin'
                      ? 'text-[#09090B] dark:text-[#B8F34A]'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {role === 'admin' ? 'Selected: Admin' : 'Use Admin Role'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Your Full Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Factory / Business Name
                </label>
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. Precision Gears Pvt Ltd"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Maharashtra District (All 36)
                </label>
                <select
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    const first = MAHARASHTRA_INDUSTRIAL_AREAS.find(
                      (a) => a.district === e.target.value
                    );
                    setIndustrialArea(first ? first.name : `${e.target.value} MIDC`);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                >
                  {OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d.districtId} value={d.districtName}>
                      {d.districtName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  MIDC Industrial Area
                </label>
                {areasForDistrict.length > 0 ? (
                  <select
                    value={industrialArea}
                    onChange={(e) => setIndustrialArea(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                  >
                    {areasForDistrict.map((a) => (
                      <option key={a.id} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={industrialArea}
                    onChange={(e) => setIndustrialArea(e.target.value)}
                    placeholder={`${district} MIDC`}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                  />
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Procurement / Maintenance Contact Phone (Optional)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Save & Enter Workspace
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
