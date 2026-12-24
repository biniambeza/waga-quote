'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { setAuthSession } from '@/lib/auth';
import type { AuthResponse, RegisterPendingResponse } from '@/lib/types';
import { OtpVerificationStep } from '@/components/auth/OtpVerificationStep';
import { Button } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  StoreIcon,
  UserIcon,
} from '@/components/ui/Icons';

type Mode = 'buyer' | 'shop';

type FieldErrors = Partial<
  Record<
    'name' | 'email' | 'password' | 'confirmPassword' | 'shopName' | 'location',
    string
  >
>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function RegisterForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('buyer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopNameAm, setShopNameAm] = useState('');
  const [location, setLocation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingOtp, setPendingOtp] = useState<RegisterPendingResponse | null>(null);

  const shopSlug = useMemo(() => toSlug(shopName), [shopName]);

  const passwordRules = useMemo(
    () => [
      { label: 'At least 8 characters', ok: password.length >= 8 },
      { label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(password) },
      { label: 'One lowercase letter (a–z)', ok: /[a-z]/.test(password) },
      { label: 'One number (0–9)', ok: /\d/.test(password) },
    ],
    [password],
  );

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (name.trim().length < 2) {
      errors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (passwordRules.some((r) => !r.ok)) {
      errors.password = 'Password must meet all requirements below.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (mode === 'shop') {
      if (shopName.trim().length < 2) {
        errors.shopName = 'Enter your shop name (at least 2 characters).';
      }
      if (location.trim().length < 2) {
        errors.location = 'Enter your shop location (e.g. Bole, Addis Ababa).';
      }
    }
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'shop'
          ? await api.registerShop({
              name: name.trim(),
              email: email.trim().toLowerCase(),
              password,
              confirmPassword,
              shopName: shopName.trim(),
              shopNameAm: shopNameAm.trim() || undefined,
              location: location.trim(),
            })
          : await api.registerUser({
              name: name.trim(),
              email: email.trim().toLowerCase(),
              password,
              confirmPassword,
            });

      setPendingOtp(res);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Could not create account right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleVerified(response: AuthResponse) {
    setAuthSession(response.accessToken, response.user);
    if (response.user.role === 'SHOP_OWNER' || response.user.role === 'ADMIN') {
      router.push('/dashboard');
    } else {
      router.push('/chat');
    }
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

  const inputBase = (hasError?: boolean) =>
    `w-full rounded-xl border bg-stone-50 py-2.5 text-sm text-carbon-900 placeholder:text-ink-500/70 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
        : 'border-stone-300 focus:border-brand-amber-dark focus:ring-brand-amber/25'
    }`;

  return (
    <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-[var(--shadow-card)]">
      <div className="h-1.5 w-full bg-gradient-to-r from-carbon-900 via-brand-amber to-brand-copper" />
      <div className="p-7 sm:p-9">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-500">
          Step 1 of 2 · Account Details
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-navy-900">
          {mode === 'shop' ? 'Register Your Shop' : 'Create Buyer Account'}
        </h1>
        <p className="mt-2 text-sm text-ink-600">
          {mode === 'shop'
            ? 'Every registered shop gets one dedicated dashboard. We’ll verify your email with a 6-digit OTP.'
            : 'Use text & voice quote chat with saved history. We’ll verify your email with a 6-digit OTP.'}
        </p>
      </div>

      {/* Role toggle */}
      <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-ice-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('buyer');
            setFieldErrors({});
            setFormError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
            mode === 'buyer'
              ? 'bg-white text-navy-900 shadow-sm'
              : 'text-ink-600 hover:text-navy-900'
          }`}
        >
          <UserIcon className="h-3.5 w-3.5" />
          Buyer (User)
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('shop');
            setFieldErrors({});
            setFormError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
            mode === 'shop'
              ? 'bg-white text-navy-900 shadow-sm'
              : 'text-ink-600 hover:text-navy-900'
          }`}
        >
          <StoreIcon className="h-3.5 w-3.5" />
          Register a Shop
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-semibold uppercase tracking-wider text-ink-700"
          >
            Your Name
          </label>
          <div className="relative mt-1.5">
            <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              id="register-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFieldErrors((p) => ({ ...p, name: undefined }));
              }}
              placeholder="Abebe Kebede"
              className={`${inputBase(Boolean(fieldErrors.name))} pl-10 pr-4`}
            />
          </div>
          {fieldErrors.name && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
          )}
        </div>

        {mode === 'shop' && (
          <>
            <div>
              <label
                htmlFor="register-shop-name"
                className="block text-xs font-semibold uppercase tracking-wider text-ink-700"
              >
                Shop Name (English)
              </label>
              <div className="relative mt-1.5">
                <StoreIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input
                  id="register-shop-name"
                  type="text"
                  value={shopName}
                  onChange={(e) => {
                    setShopName(e.target.value);
                    setFieldErrors((p) => ({ ...p, shopName: undefined }));
                  }}
                  placeholder="Bole Build Materials"
                  className={`${inputBase(Boolean(fieldErrors.shopName))} pl-10 pr-4`}
                />
              </div>
              {fieldErrors.shopName ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.shopName}</p>
              ) : (
                shopSlug && (
                  <p className="mt-1 text-xs text-ink-500">
                    Shop slug preview:{' '}
                    <span className="font-mono font-medium text-navy-900">
                      {shopSlug}
                    </span>
                  </p>
                )
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="register-shop-am"
                  className="block text-xs font-semibold uppercase tracking-wider text-ink-700"
                >
                  Shop Name (አማርኛ)
                </label>
                <input
                  id="register-shop-am"
                  type="text"
                  value={shopNameAm}
                  onChange={(e) => setShopNameAm(e.target.value)}
                  placeholder="ቦሌ ግንባታ እቃዎች"
                  className={`mt-1.5 font-ethiopic px-3.5 ${inputBase(false)}`}
                />
              </div>

              <div>
                <label
                  htmlFor="register-location"
                  className="block text-xs font-semibold uppercase tracking-wider text-ink-700"
                >
                  Location
                </label>
                <div className="relative mt-1.5">
                  <MapPinIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                  <input
                    id="register-location"
                    type="text"
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      setFieldErrors((p) => ({ ...p, location: undefined }));
                    }}
                    placeholder="Bole, Addis Ababa"
                    className={`${inputBase(Boolean(fieldErrors.location))} pl-9 pr-3`}
                  />
                </div>
                {fieldErrors.location && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.location}</p>
                )}
              </div>
            </div>
          </>
        )}

        <div>
          <label
            htmlFor="register-email"
            className="block text-xs font-semibold uppercase tracking-wider text-ink-700"
          >
            Email Address
          </label>
          <div className="relative mt-1.5">
            <MailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldErrors((p) => ({ ...p, email: undefined }));
              }}
              placeholder="you@example.com"
              className={`${inputBase(Boolean(fieldErrors.email))} pl-10 pr-4`}
            />
          </div>
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold uppercase tracking-wider text-ink-700"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((p) => ({ ...p, password: undefined }));
                }}
                placeholder="Strong password"
                className={`${inputBase(Boolean(fieldErrors.password))} pl-10 pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-500 hover:text-navy-900"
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
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold uppercase tracking-wider text-ink-700"
            >
              Confirm Password
            </label>
            <div className="relative mt-1.5">
              <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                id="register-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                }}
                placeholder="Repeat password"
                className={`${inputBase(Boolean(fieldErrors.confirmPassword))} pl-10 pr-4`}
              />
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>
        </div>

        {/* Live password checklist */}
        <ul className="grid grid-cols-2 gap-1.5 rounded-xl bg-ice-50/70 p-3 text-[11px]">
          {passwordRules.map((rule) => (
            <li
              key={rule.label}
              className={`flex items-center gap-1.5 ${
                rule.ok ? 'font-medium text-emerald-700' : 'text-ink-500'
              }`}
            >
              <CheckIcon
                className={`h-3 w-3 shrink-0 ${
                  rule.ok ? 'text-emerald-600' : 'text-ice-200'
                }`}
              />
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {formError}
          </div>
        )}

        <Button type="submit" variant="amber" size="lg" className="w-full" disabled={submitting}>
          {submitting
            ? 'Sending verification code…'
            : 'Continue & Send OTP'}
          {!submitting && <ArrowRightIcon className="h-4 w-4" />}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-600">
        Already have an account?{' '}
        <Link
          href="/login"
          className="font-semibold text-carbon-900 underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
      </div>
    </div>
  );
}
