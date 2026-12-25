'use client';

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import type { AuthResponse } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { ArrowRightIcon, MailIcon, RefreshIcon, ShieldCheckIcon } from '@/components/ui/Icons';

interface OtpVerificationStepProps {
  email: string;
  deliveryMode?: 'resend' | 'console';
  initialCooldown?: number;
  initialMessage?: string;
  onVerified: (response: AuthResponse) => void;
  onBack?: () => void;
}

const OTP_LENGTH = 6;

export function OtpVerificationStep({
  email,
  deliveryMode,
  initialCooldown = 60,
  initialMessage,
  onVerified,
  onBack,
}: OtpVerificationStepProps) {
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(initialMessage ?? null);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  function handleChange(index: number, raw: string) {
    const clean = raw.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    setError(null);
    if (clean && index < OTP_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    event.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    pasted.split('').forEach((ch, idx) => {
      next[idx] = ch;
    });
    setDigits(next);
    setError(null);
    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    inputsRef.current[focusIndex]?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const otp = digits.join('');
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the complete 6-digit verification code.');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const response = await api.verifyEmail({ email, otp });
      onVerified(response);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Verification failed. Please try again.',
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      const res = await api.resendOtp({ email });
      setInfo(res.message);
      setCooldown(res.cooldownSeconds ?? 60);
      setDigits(Array(OTP_LENGTH).fill(''));
      inputsRef.current[0]?.focus();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not resend verification code.',
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-[var(--shadow-card)]">
      <div className="h-1.5 w-full bg-gradient-to-r from-carbon-900 via-brand-amber to-brand-copper" />
      <div className="p-7 sm:p-9">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-amber text-carbon-950">
        <MailIcon className="h-6 w-6" />
      </div>

      <h1 className="mt-4 font-serif text-3xl font-bold tracking-tight text-navy-900">
        Verify Your Email
      </h1>
      <p className="mt-2 text-sm text-ink-600">
        Enter the 6-digit code sent to{' '}
        <span className="font-semibold text-navy-900">{email}</span>.
      </p>

      {deliveryMode === 'console' && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-ice-200 bg-ice-50 px-3.5 py-2.5 text-xs text-ink-700">
          <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
          <span>
            Dev mode: no email API key (<code>BREVO_API_KEY</code> / <code>RESEND_API_KEY</code>) is
            active, so your 6-digit code is printed in the <strong>Backend terminal</strong>.
          </span>
        </div>
      )}

      {info && deliveryMode !== 'console' && (
        <p className="mt-4 rounded-xl border border-ice-200 bg-ice-50 px-3.5 py-2.5 text-xs text-navy-900">
          {info}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputsRef.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              aria-label={`Verification digit ${index + 1}`}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className="h-12 w-full rounded-xl border border-ice-200 bg-ice-50/40 text-center font-mono text-lg font-bold text-navy-900 transition-all focus:border-navy-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy-700/20 sm:h-13 sm:text-xl"
            />
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <Button type="submit" variant="amber" size="lg" className="w-full" disabled={verifying}>
          {verifying ? 'Verifying…' : 'Verify & Continue'}
          {!verifying && <ArrowRightIcon className="h-4 w-4" />}
        </Button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-600">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="font-medium text-ink-600 hover:text-carbon-900"
          >
            ← Change details
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={cooldown > 0 || resending}
          className="inline-flex items-center gap-1.5 font-semibold text-carbon-900 transition-colors hover:underline disabled:cursor-not-allowed disabled:text-ink-500 disabled:no-underline"
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending…' : 'Resend code'}
        </button>
      </div>
      </div>
    </div>
  );
}
