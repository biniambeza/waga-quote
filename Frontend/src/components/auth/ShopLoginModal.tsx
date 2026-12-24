'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { setAuthSession } from '@/lib/auth';
import { Button } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  StoreIcon,
} from '@/components/ui/Icons';

interface ShopLoginModalProps {
  open: boolean;
  initialUsername?: string;
  shopName?: string;
  onClose?: () => void;
  onUnlocked?: (shopId: string) => void;
}

export function ShopLoginModal({
  open,
  initialUsername = '',
  shopName,
  onClose,
  onUnlocked,
}: ShopLoginModalProps) {
  const router = useRouter();
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Enter both your shop username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.shopLogin({
        username: username.trim().toLowerCase(),
        password,
      });
      setAuthSession(res.accessToken, res.user);
      if (onUnlocked) {
        onUnlocked(res.shop.id);
        return;
      }
      onClose?.();
      router.push(`/dashboard?shop=${encodeURIComponent(res.shop.id)}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Shop login failed. Check your credentials.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close shop login dialog"
        onClick={() => onClose?.()}
        disabled={!onClose}
        className="absolute inset-0 bg-carbon-950/65 backdrop-blur-xs"
      />
      <div className="relative z-10 w-full max-w-sm overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-carbon-900 via-brand-amber to-brand-copper" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-carbon-900 text-brand-amber">
                <StoreIcon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-carbon-900">
                  {shopName ? `Unlock ${shopName}` : 'Shop Login'}
                </h2>
                <p className="text-[11px] text-ink-500">
                  Enter this shop’s username &amp; password
                </p>
              </div>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-lg p-1.5 text-ink-500 hover:bg-stone-100 hover:text-carbon-900"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label
                htmlFor="shop-login-username"
                className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-carbon-800"
              >
                Shop Username
              </label>
              <input
                id="shop-login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="addisbui-4821"
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 font-mono text-sm text-carbon-900 focus:border-brand-amber-dark focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-amber/25"
              />
            </div>

            <div>
              <label
                htmlFor="shop-login-password"
                className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-carbon-800"
              >
                Shop Password
              </label>
              <div className="relative mt-1.5">
                <LockIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input
                  id="shop-login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2.5 pl-9 pr-10 text-sm text-carbon-900 focus:border-brand-amber-dark focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-amber/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-500 hover:text-carbon-900"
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
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="amber"
              size="md"
              className="w-full"
              disabled={submitting}
            >
              {submitting ? 'Signing in…' : 'Open Shop Dashboard'}
              {!submitting && <ArrowRightIcon className="h-4 w-4" />}
            </Button>
          </form>

          <p className="mt-4 text-center text-[11px] text-ink-500">
            Change this password anytime inside Dashboard → Security.
          </p>
        </div>
      </div>
    </div>
  );
}
