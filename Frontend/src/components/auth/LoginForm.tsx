'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { setAuthSession } from '@/lib/auth';
import type { AuthResponse } from '@/lib/types';
import { OtpVerificationStep } from '@/components/auth/OtpVerificationStep';
import { Button } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  StoreIcon,
} from '@/components/ui/Icons';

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
    if (res.user.role === 'SHOP_OWNER' || res.user.role === 'ADMIN') {
      router.push('/dashboard');
    } else {
      router.push('/chat');
    }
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
    <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-[var(--shadow-card)]">
      {/* Bold safety-amber top accent bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-carbon-900 via-brand-amber to-brand-copper" />

      <div className="p-7 sm:p-9">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-brand-amber-soft px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-brand-amber-dark">
            Access Portal
          </span>
        </div>

        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-carbon-900">
          Sign In
        </h1>
        <p className="mt-1.5 text-sm text-ink-600">
          Shop owners open their dedicated dashboard. Buyers access saved quote history.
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
                placeholder="owner@addisbuild.local"
                className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2.5 pl-10 pr-4 text-sm text-carbon-900 placeholder:text-ink-500/70 transition-all focus:border-brand-amber-dark focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-amber/25"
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
                placeholder="••••••••"
                className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2.5 pl-10 pr-11 text-sm text-carbon-900 placeholder:text-ink-500/70 transition-all focus:border-brand-amber-dark focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-amber/25"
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

          <Button
            type="submit"
            variant="amber"
            size="lg"
            className="w-full"
            disabled={submitting}
          >
            {submitting ? 'Signing in…' : 'Sign In'}
            {!submitting && <ArrowRightIcon className="h-4 w-4" />}
          </Button>
        </form>

        <div className="mt-6 border-t border-stone-200 pt-5">
          <Link
            href="/register"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-carbon-900/15 bg-stone-100 px-4 py-2.5 text-xs font-bold text-carbon-900 transition-colors hover:border-carbon-900 hover:bg-carbon-900 hover:text-white"
          >
            <StoreIcon className="h-4 w-4 text-brand-amber-dark" />
            New supplier? Register your construction shop →
          </Link>

          <p className="mt-3 text-center text-xs text-ink-500">
            Just need a quick quote?{' '}
            <Link
              href="/chat"
              className="font-semibold text-carbon-900 underline underline-offset-4 hover:text-brand-amber-dark"
            >
              Open AI Quote Chat as guest
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
