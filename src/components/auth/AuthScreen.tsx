import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, Play, ShieldCheck } from 'lucide-react';
import { useOrderFlow } from '../../context/OrderFlowContext';
import { Button, Card, Field, Input } from '../ui/Primitives';

export function AuthScreen() {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, resetPassword, enterDemoMode } = useOrderFlow();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const formatAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use Google Sign-In or Demo Workspace right now.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'Incorrect email or password.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Password should be at least 6 characters.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Sign-in window was closed before completing.';
    }
    return msg;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else if (mode === 'register') {
        if (!name.trim()) {
          setError('Please enter your full name.');
          return;
        }
        await registerWithEmail(name, email, password);
        setInfo('Account created. Verify the link sent to your email, then sign in.');
      } else {
        await resetPassword(email);
        setInfo('Password reset link sent. Check your email inbox.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] grid lg:grid-cols-12">
      {/* Left Brand Column */}
      <div className="hidden lg:flex lg:col-span-6 bg-[#172554] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#10B981] flex items-center justify-center font-display font-bold text-sm text-[#0F172A]">
              OF
            </div>
            <span className="font-display font-bold text-lg tracking-tight">OrderFlow</span>
          </div>

          <div className="mt-16 max-w-lg">
            <h1 className="text-[2.25rem] leading-[1.15] font-display font-bold tracking-tight text-balance">
              From scattered orders to a business under control.
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-300">
              Built for Instagram, WhatsApp, and Facebook sellers managing Cash-on-Delivery orders, product variants, courier tracking, and real profit margins in one workspace.
            </p>
          </div>

          <div className="mt-10 space-y-3.5 max-w-md text-sm text-slate-200">
            {[
              'Separate order status and payment collection tracking',
              'Variant-level inventory with verified return restocking',
              'Public mobile checkout link for Instagram bio & WhatsApp',
              'Accurate COD ledger distinguishing estimated vs realized profit',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#10B981] mt-0.5 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          <span>Workspace-isolated Firestore storage · Role-based permissions · PKR ready</span>
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-[#172554] text-white flex items-center justify-center font-display font-bold text-sm">
              OF
            </div>
            <span className="font-display font-bold text-lg text-[#0F172A] dark:text-white">OrderFlow</span>
          </div>

          <div>
            <h2 className="text-xl font-display font-bold text-[#0F172A] dark:text-white">
              {mode === 'login' && 'Sign in to OrderFlow'}
              {mode === 'register' && 'Create your business account'}
              {mode === 'reset' && 'Reset your password'}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {mode === 'login' && 'Access your orders, stock, customers, and storefront.'}
              {mode === 'register' && 'Get your own isolated workspace in under two minutes.'}
              {mode === 'reset' && 'Enter your account email and we will send a reset link.'}
            </p>
          </div>

          <Card className="p-6 space-y-5">
            {mode !== 'reset' && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-10"
                  onClick={handleGoogle}
                  disabled={busy}
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Continue with Google
                </Button>

                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-[#E2E8F0] dark:border-slate-800" />
                  <span className="px-3 text-xs text-slate-400">or with email</span>
                  <div className="flex-1 border-t border-[#E2E8F0] dark:border-slate-800" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <Field label="Full name" required>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Haris Bilal"
                    required
                  />
                </Field>
              )}

              <Field label="Email address" required>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourstore.pk"
                  required
                />
              </Field>

              {mode !== 'reset' && (
                <Field label="Password" required>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    minLength={6}
                    required
                  />
                </Field>
              )}

              {error && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                  {error}
                </div>
              )}

              {info && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                  <Mail className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{info}</span>
                </div>
              )}

              <Button type="submit" className="w-full h-10" disabled={busy}>
                {busy
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                  ? 'Create account'
                  : 'Send reset link'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <div className="flex items-center justify-between text-xs pt-1">
              {mode === 'login' ? (
                <>
                  <button
                    type="button"
                    onClick={() => { setMode('register'); setError(''); setInfo(''); }}
                    className="font-medium text-[#172554] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Create account
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('reset'); setError(''); setInfo(''); }}
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); setInfo(''); }}
                  className="font-medium text-[#172554] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Back to sign in
                </button>
              )}
            </div>
          </Card>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="text-center sm:text-left">
              <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                Explore with sample Pakistani store data
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Runs in a separate demo workspace — never alters real records.
              </p>
            </div>
            <Button variant="emerald" size="sm" onClick={enterDemoMode}>
              <Play className="w-3.5 h-3.5" />
              Try Demo
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
