'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { setAuthSession } from '@/lib/auth';
import type { AuthResponse, RegisterPendingResponse } from '@/lib/types';
import { OtpVerificationStep } from '@/components/auth/OtpVerificationStep';
import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from '@/components/ui/Icons';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingOtp, setPendingOtp] = useState<RegisterPendingResponse | null>(null);

  const passwordRules = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'One uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
    { label: 'One lowercase letter (a-z)', ok: /[a-z]/.test(password) },
    { label: 'One number (0-9)', ok: /\d/.test(password) },
    { label: 'One special symbol (!@#$...)', ok: /[^A-Za-z0-9]/.test(password) },
  ];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (passwordRules.some((r) => !r.ok)) {
      setFormError('Password must meet all strength requirements below.');
      return;
    }
    if (confirmPassword !== password) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.registerUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });
      setPendingOtp(res);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.message.toLowerCase().includes('not verified')
      ) {
        const normalized = email.trim().toLowerCase();
        try {
          const resent = await api.resendOtp({ email: normalized });
          setPendingOtp({
            requiresVerification: true,
            email: normalized,
            deliveryMode: resent.deliveryMode ?? 'resend',
            expiresInSeconds: resent.expiresInSeconds ?? 600,
            cooldownSeconds: resent.cooldownSeconds ?? 60,
            message:
              resent.message ||
              'We sent a fresh 6-digit verification code to your email.',
          });
          return;
        } catch {
          setPendingOtp({
            requiresVerification: true,
            email: normalized,
            deliveryMode: 'resend',
            expiresInSeconds: 600,
            cooldownSeconds: 60,
            message:
              'This email is already registered but unverified. Click Resend Code to get a new OTP.',
          });
          return;
        }
      }

      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Could not complete registration right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleVerified(response: AuthResponse) {
    setAuthSession(response.accessToken, response.user);
    router.push('/chat');
  }

  if (pendingOtp) {
    return (
      <OtpVerificationStep
        email={pendingOtp.email}
        deliveryMode={pendingOtp.deliveryMode}
        initialCooldown={pendingOtp.cooldownSeconds}
        initialMessage={pendingOtp.message}
        onVerified={handleVerified}
        onBack={() => setPendingOtp(null)}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="h-1 w-full bg-brand-amber" />

      <div className="p-7 sm:p-9">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
          Create Account
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-carbon-900">
          Get started
        </h1>
        <p className="mt-1.5 text-sm text-ink-600">
          Create your account with email verification. Once signed in, you can
          save quotes or register a shop from your dashboard.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800">
              Full Name
            </label>
            <div className="relative mt-1.5">
              <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Abebe Kebede"
                className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2.5 pl-10 pr-4 text-sm text-carbon-900 placeholder:text-ink-400 focus:border-carbon-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800">
              Email Address
            </label>
            <div className="relative mt-1.5">
              <MailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2.5 pl-10 pr-4 text-sm text-carbon-900 placeholder:text-ink-400 focus:border-carbon-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800">
                Password
              </label>
              <div className="relative mt-1.5">
                <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2.5 pl-10 pr-9 text-sm text-carbon-900 focus:border-carbon-900 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-500 hover:text-carbon-900"
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800">
                Confirm
              </label>
              <div className="relative mt-1.5">
                <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2.5 pl-10 pr-4 text-sm text-carbon-900 focus:border-carbon-900 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono font-semibold uppercase tracking-wider text-ink-500">
                Password strength
              </span>
              <span className="font-semibold text-carbon-900">
                {passwordRules.filter((r) => r.ok).length} / 5
              </span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {passwordRules.map((rule) => (
                <div
                  key={rule.label}
                  className={`h-1.5 rounded-full transition-colors ${
                    rule.ok ? 'bg-emerald-500' : 'bg-stone-200'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-ink-500">
              {passwordRules.find((r) => !r.ok)?.label ?? 'Strong password ready.'}
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
            >
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-brand-amber px-5 py-3 text-sm font-bold text-carbon-950 transition-colors hover:bg-brand-amber-dark hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Creating account...' : 'Create Account & Send OTP'}
          </button>
        </form>

        <p className="mt-6 border-t border-stone-200 pt-5 text-center text-xs text-ink-600">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-semibold text-carbon-900 underline underline-offset-4 hover:text-brand-amber-dark"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
