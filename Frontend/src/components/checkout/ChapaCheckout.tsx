'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { setAuthSession } from '@/lib/auth';
import type { PaymentSummary } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  LockIcon,
  ShieldCheckIcon,
  StoreIcon,
} from '@/components/ui/Icons';

export function ChapaCheckout() {
  const router = useRouter();
  const params = useSearchParams();
  const txRef = params.get('txRef') ?? '';
  const shouldVerify = params.get('verify') === '1';

  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedInfo, setVerifiedInfo] = useState<{
    shopName: string;
    shopId: string;
    credentialsEmailed: boolean;
    deliveryMode?: 'resend' | 'console';
  } | null>(null);

  const loadSummary = useCallback(async () => {
    if (!txRef) {
      setError('Missing payment transaction reference.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPaymentSummary(txRef);
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load payment details.',
      );
    } finally {
      setLoading(false);
    }
  }, [txRef]);

  const runVerify = useCallback(
    async (sandbox = false) => {
      if (!txRef) return;
      setProcessing(true);
      setError(null);
      try {
        const res = sandbox
          ? await api.confirmSandboxPayment(txRef)
          : await api.verifyChapaPayment(txRef);

        if (res.accessToken && res.user) {
          setAuthSession(res.accessToken, res.user);
        }

        setVerifiedInfo({
          shopName: res.shop.name,
          shopId: res.shop.id,
          credentialsEmailed: res.credentialsEmailed,
          deliveryMode: res.deliveryMode,
        });

        window.setTimeout(() => {
          router.push(`/dashboard?shop=${encodeURIComponent(res.shop.id)}&welcome=1`);
        }, 2200);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Payment verification failed. Please retry.',
        );
      } finally {
        setProcessing(false);
      }
    },
    [router, txRef],
  );

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadSummary();
    });
    return () => {
      cancelled = true;
    };
  }, [loadSummary]);

  useEffect(() => {
    if (!shouldVerify || !txRef || verifiedInfo) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void runVerify(false);
    });
    return () => {
      cancelled = true;
    };
  }, [shouldVerify, txRef, verifiedInfo, runVerify]);

  function handleLiveChapaPay() {
    if (!summary) return;
    if (summary.mode === 'chapa' && summary.checkoutUrl) {
      window.location.href = summary.checkoutUrl;
      return;
    }
    void runVerify(true);
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between bg-carbon-950 px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-amber text-carbon-950">
              <LockIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-sm font-bold leading-none">
                Chapa Checkout
              </p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-brand-amber">
                {summary?.mode === 'chapa' && !summary?.isTestMode
                  ? 'Live Subscription Billing'
                  : 'Test Mode / Sandbox — No Real Charge'}
              </p>
            </div>
          </div>
          {summary && (
            <span className="rounded-full bg-brand-amber/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-brand-amber ring-1 ring-brand-amber/40">
              {summary.mode === 'chapa'
                ? summary.isTestMode
                  ? 'Chapa Test Mode'
                  : 'Live Chapa'
                : 'Sandbox / Test Mode'}
            </span>
          )}
        </div>

        {summary && (summary.mode !== 'chapa' || summary.isTestMode) && (
          <div className="border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-center text-xs font-medium text-amber-950">
            <strong>Test Mode:</strong> Demo checkout only — no real money is charged.
          </div>
        )}

        <div className="p-7 sm:p-8">
          {verifiedInfo ? (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <CheckCircleIcon className="h-8 w-8" />
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold text-carbon-900">
                Payment Verified!
              </h1>
              <p className="mt-2 text-sm text-ink-600">
                <strong>{verifiedInfo.shopName}</strong> is now live on WagaQuote.
                {verifiedInfo.credentialsEmailed && (
                  <>
                    {' '}
                    We sent your login email &amp; temporary password{' '}
                    {verifiedInfo.deliveryMode === 'console'
                      ? '(check Backend terminal in dev mode).'
                      : 'to your inbox.'}
                  </>
                )}
              </p>
              <p className="mt-4 font-mono text-xs text-ink-500">
                Redirecting you to your shop dashboard…
              </p>
              <Link
                href={`/dashboard?shop=${encodeURIComponent(verifiedInfo.shopId)}&welcome=1`}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-amber px-5 py-2.5 text-sm font-bold text-carbon-950 hover:bg-brand-amber-dark hover:text-white"
              >
                Open Dashboard Now
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
          ) : loading ? (
            <p className="py-10 text-center text-sm text-ink-500">
              Loading Chapa invoice…
            </p>
          ) : error && !summary ? (
            <div className="space-y-4 text-center">
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
              <Link
                href="/register"
                className="inline-flex rounded-xl bg-carbon-900 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Back to Registration
              </Link>
            </div>
          ) : summary ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3.5 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-carbon-900 text-brand-amber">
                  {summary.shop.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={summary.shop.logoUrl}
                      alt={summary.shop.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <StoreIcon className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <p className="font-display text-base font-bold text-carbon-900">
                    {summary.shop.name}
                  </p>
                  <p className="text-xs text-ink-500">
                    {summary.shop.location ?? 'Addis Ababa'}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-stone-200 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink-600">Selected Package</span>
                  <span className="rounded-full bg-brand-amber-soft px-2.5 py-0.5 font-mono text-xs font-bold text-brand-amber-dark">
                    {summary.plan.name}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-ink-600">Billing Cycle</span>
                  <span className="font-medium text-carbon-900">Monthly (30 days)</span>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-ink-600">Reference</span>
                  <span className="font-mono text-xs text-carbon-900">
                    {summary.txRef}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-stone-200 pt-3">
                  <span className="font-bold text-carbon-900">Total Due</span>
                  <span className="font-mono text-xl font-bold text-carbon-900">
                    {summary.amount.toLocaleString('en-US')} {summary.currency}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-ink-700">
                <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  After payment verification, we email your login username and a
                  generated temporary password to{' '}
                  <strong>{summary.customer?.email ?? 'your email'}</strong> and redirect
                  you straight to your dashboard.
                </span>
              </div>

              {summary.mode === 'sandbox' && (
                <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-900 ring-1 ring-amber-200">
                  No live <code>CHAPA_SECRET_KEY</code> is set in{' '}
                  <code>Backend/.env</code>. Clicking below simulates a verified Chapa
                  payment so you can test the full activation &amp; credential email flow.
                </p>
              )}

              {error && (
                <p className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </p>
              )}

              <Button
                type="button"
                variant="amber"
                size="lg"
                className="w-full"
                disabled={processing}
                onClick={handleLiveChapaPay}
              >
                {processing
                  ? 'Verifying payment & activating shop…'
                  : summary.mode === 'chapa'
                    ? `Pay ${summary.amount.toLocaleString('en-US')} ETB with Chapa`
                    : `Complete Sandbox Chapa Payment (${summary.amount.toLocaleString('en-US')} ETB)`}
                {!processing && <ArrowRightIcon className="h-4 w-4" />}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
