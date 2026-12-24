'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { setAuthSession } from '@/lib/auth';
import type { AuthResponse } from '@/lib/types';
import { OtpVerificationStep } from '@/components/auth/OtpVerificationStep';
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from '@/components/ui/Icons';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [otpMeta, setOtpMeta] = useState<{
    deliveryMode?: 'resend' | 'console';
    cooldownSeconds?: number;
    message?: string;
  }>({});

  function completeLogin(res: AuthResponse) {
    setAuthSession(res.accessToken, res.user);
    router.push('/chat');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const normalized = email.trim().toLowerCase();
      const res = await api.login({ email: normalized, password });
      completeLogin(res);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.statusCode === 403 &&
        err.message.includes('EMAIL_NOT_VERIFIED')
      ) {
        const normalized = email.trim().toLowerCase();
        setUnverifiedEmail(normalized);
        try {
          const resent = await api.resendOtp({ email: normalized });
          setOtpMeta({
            deliveryMode: resent.deliveryMode,
            cooldownSeconds: resent.cooldownSeconds ?? 60,
            message: resent.message,
          });
        } catch {
          setOtpMeta({ cooldownSeconds: 60 });
        }
        return;
      }

      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not sign in right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (unverifiedEmail) {
    return (
      <OtpVerificationStep
        email={unverifiedEmail}
        deliveryMode={otpMeta.deliveryMode}
        initialCooldown={otpMeta.cooldownSeconds}
        initialMessage={otpMeta.message}
        onVerified={completeLogin}
        onBack={() => setUnverifiedEmail(null)}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="h-1 w-full bg-brand-amber" />

      <div className="p-7 sm:p-9">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
          Sign In
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-carbon-900">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-ink-600">
          Sign in to your account to manage quotes or register and run a shop.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800"
            >
              Email Address
            </label>
            <div className="relative mt-2">
              <MailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-stone-300 bg-stone-50 py-3 pl-10 pr-4 text-sm text-carbon-900 placeholder:text-ink-400 transition-colors focus:border-carbon-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800"
            >
              Password
            </label>
            <div className="relative mt-2">
              <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-stone-300 bg-stone-50 py-3 pl-10 pr-11 text-sm text-carbon-900 placeholder:text-ink-400 transition-colors focus:border-carbon-900 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-500 hover:text-carbon-900"
              >
                {showPassword ? (
                  <EyeOffIcon className="h-4 w-4" />
                ) : (
                  <EyeIcon className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-brand-amber px-5 py-3 text-sm font-bold text-carbon-950 transition-colors hover:bg-brand-amber-dark hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 space-y-3 border-t border-stone-200 pt-5 text-center text-xs text-ink-600">
          <p>
            Don&apos;t have an account?{' '}
            <Link
              href="/register"
              className="font-semibold text-carbon-900 underline underline-offset-4 hover:text-brand-amber-dark"
            >
              Create account
            </Link>
          </p>
          <p className="text-[11px] text-ink-500">
            Want to register a shop? Sign in first, then add your shop from your
            dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}
