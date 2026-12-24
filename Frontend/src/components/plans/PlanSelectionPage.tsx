'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { PlanTier, SubscriptionPlan } from '@/lib/types';
import { BrandLogo } from '@/components/ui/BrandLogo';

export function PlanSelectionPage() {
  const router = useRouter();
  const params = useSearchParams();

  const shopId = params.get('shopId') ?? '';
  const shopName = params.get('shopName') ?? 'Your Shop';
  const email = params.get('email') ?? '';
  const userId = params.get('userId') ?? '';
  const firstName = params.get('firstName') ?? 'Shop Owner';
  const paidOnly = params.get('paidOnly') === '1';

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyTier, setBusyTier] = useState<PlanTier | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listPlans()
      .then((list) =>
        setPlans(paidOnly ? list.filter((p) => p.priceMonthly > 0) : list),
      )
      .catch(() =>
        setError('Could not load subscription packages right now. Please retry.'),
      )
      .finally(() => setLoading(false));
  }, [paidOnly]);

  async function handleSelectPlan(plan: SubscriptionPlan) {
    setError(null);

    if (!shopId || !email) {
      router.push('/register');
      return;
    }

    // Free Starter plan goes straight to dashboard (where Shop Login popup unlocks it).
    if (plan.priceMonthly <= 0) {
      router.push(
        `/dashboard?shop=${encodeURIComponent(shopId)}&welcome=1`,
      );
      return;
    }

    setBusyTier(plan.tier);
    try {
      const chapa = await api.initializeChapa({
        shopId,
        planTier: plan.tier,
        email,
        userId: userId || undefined,
        firstName,
      });
      router.push(`/checkout?txRef=${encodeURIComponent(chapa.txRef)}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not start Chapa checkout. Please try again.',
      );
      setBusyTier(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f9f6f0] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <BrandLogo />
          <Link
            href="/register"
            className="text-xs font-semibold text-ink-600 underline underline-offset-4 hover:text-carbon-900"
          >
            ← Back to shop registration
          </Link>
        </div>

        {/* 3-Step Onboarding Progress Indicator */}
        <div className="mt-6 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-4">
          {[
            { num: '01', label: 'Shop Details', done: true, active: false },
            { num: '02', label: 'Choose Plan', done: false, active: true },
            { num: '03', label: 'Chapa Checkout', done: false, active: false },
          ].map((s) => (
            <div key={s.num}>
              <div
                className={`h-1.5 rounded-full ${
                  s.done
                    ? 'bg-emerald-500'
                    : s.active
                      ? 'bg-brand-amber'
                      : 'bg-stone-200'
                }`}
              />
              <p
                className={`mt-2 font-mono text-[10px] font-bold uppercase tracking-wider ${
                  s.active
                    ? 'text-carbon-900'
                    : s.done
                      ? 'text-emerald-700'
                      : 'text-ink-400'
                }`}
              >
                {s.num} · {s.label}
              </p>
            </div>
          ))}
        </div>

        {/* Heading banner */}
        <div className="mt-5 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-5 py-4 text-sm text-carbon-900 shadow-xs sm:flex sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-lg font-bold text-carbon-900">
              Choose a package for {shopName}
            </p>
            <p className="mt-0.5 text-xs text-ink-600">
              Select your growth tier below. Paid packages go straight to{' '}
              <strong>Chapa checkout</strong> — after verification, we email your
              shop login username &amp; password and open your dashboard.
            </p>
          </div>
          {shopId && (
            <span className="mt-2 inline-flex shrink-0 items-center rounded-full bg-carbon-900 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-brand-amber sm:mt-0">
              Step 2 · Package
            </span>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* 3-Column Packaging Cards (matching user's screenshot layout) */}
        {loading ? (
          <div
            className={`mt-8 grid gap-6 ${
              plans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'
            }`}
          >
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white/70"
              />
            ))}
          </div>
        ) : (
          <div
            className={`mt-8 grid gap-6 ${
              plans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'
            }`}
          >
            {plans.map((plan) => {
              const isFree = plan.priceMonthly <= 0;
              const isFeatured = plan.isPopular || plan.tier === 'PRO';
              const isBusy = busyTier === plan.tier;
              const visibilityText =
                plan.marketStats?.visibilityLabel ??
                (plan.tier === 'ENTERPRISE'
                  ? 'Top 10% · #1 priority zone'
                  : plan.tier === 'PRO'
                    ? 'Top 25% · Boosted above Starter shops'
                    : 'Standard search listing');

              return (
                <div
                  key={plan.tier}
                  className={`flex flex-col rounded-2xl border p-6 transition-all sm:p-7 ${
                    isFeatured
                      ? 'border-amber-400 bg-amber-50/55 shadow-[0_14px_34px_-16px_rgba(245,158,11,0.35)] ring-1 ring-amber-300/60'
                      : 'border-stone-200 bg-white shadow-xs hover:border-stone-300'
                  }`}
                >
                  {/* Title + Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-carbon-900">
                      {plan.name}
                    </h2>
                    {isFeatured && (
                      <span className="rounded-full bg-carbon-900 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-brand-amber">
                        Popular
                      </span>
                    )}
                  </div>

                  {/* Price */}
                  <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-carbon-900 sm:text-[26px]">
                    {isFree
                      ? 'FREE'
                      : `${plan.priceMonthly.toLocaleString('en-US')} ETB/mo`}
                  </p>

                  {/* Visibility pill bar */}
                  <div
                    className={`mt-4 rounded-lg px-3 py-2 text-xs font-medium text-carbon-900 ${
                      isFeatured ? 'bg-white/90' : 'bg-stone-50'
                    }`}
                  >
                    {visibilityText}
                  </div>

                  {/* Feature bullets */}
                  <ul className="mt-5 flex-1 space-y-2.5 text-sm leading-snug text-ink-700">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-carbon-900" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Full-width amber CTA button */}
                  <button
                    type="button"
                    disabled={busyTier !== null}
                    onClick={() => void handleSelectPlan(plan)}
                    className="mt-7 w-full rounded-xl bg-[#f59e0b] px-4 py-3 text-sm font-bold text-carbon-950 transition-colors hover:bg-[#d97706] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isBusy
                      ? 'Opening Chapa Checkout…'
                      : isFree
                        ? `Choose ${plan.name} (Free)`
                        : `Pay via Chapa (${plan.priceMonthly.toLocaleString('en-US')} ETB)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-ink-500">
          Prices are in Ethiopian Birr (ETB) per month · Payments are verified
          server-side via Chapa before activating your shop package.
        </p>
      </div>
    </div>
  );
}
