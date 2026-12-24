'use client';

import { useMemo } from 'react';
import type { ShopDashboardResponse } from '@/lib/types';

interface DashboardAnalyticsProps {
  data: ShopDashboardResponse | null;
  loading: boolean;
  onNavigateTab: (tab: 'products' | 'quotes' | 'plan') => void;
}

function formatEtb(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} ETB`;
}

function formatCompactEtb(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M ETB`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(1)}k ETB`;
  return `${Math.round(amount)} ETB`;
}

function formatQuota(used: number, max: number): string {
  return max < 0 ? `${used} / Unlimited` : `${used} / ${max}`;
}

export function DashboardAnalytics({
  data,
  loading,
  onNavigateTab,
}: DashboardAnalyticsProps) {
  const analytics = useMemo(() => {
    const products = data?.products ?? [];
    const quotes = data?.quotes ?? [];

    const totalQuotedValue = quotes.reduce((sum, q) => sum + (q.subtotal || 0), 0);
    const avgQuoteValue = quotes.length > 0 ? totalQuotedValue / quotes.length : 0;
    const readyQuotes = quotes.filter((q) => q.status === 'READY').length;

    // Inventory stats
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let inventoryValue = 0;
    const lowStockItems: typeof products = [];

    for (const p of products) {
      if (!p.inStock || p.stockQty === 0) {
        outOfStockCount++;
        lowStockItems.push(p);
      } else if (typeof p.stockQty === 'number' && p.stockQty <= 25) {
        lowStockCount++;
        inStockCount++;
        inventoryValue += p.price * p.stockQty;
        lowStockItems.push(p);
      } else {
        inStockCount++;
        if (typeof p.stockQty === 'number') {
          inventoryValue += p.price * p.stockQty;
        }
      }
    }

    const totalProducts = products.length;
    const stockHealthPct =
      totalProducts > 0 ? Math.round((inStockCount / totalProducts) * 100) : 100;

    // Top quoted materials from real quote line items
    const materialMap = new Map<
      string,
      { name: string; unit: string; qty: number; value: number }
    >();
    for (const q of quotes) {
      for (const item of q.itemsJson ?? []) {
        const key = `${item.nameEn}::${item.unit}`;
        const prev = materialMap.get(key) ?? {
          name: item.nameEn,
          unit: item.unit,
          qty: 0,
          value: 0,
        };
        prev.qty += item.quantity || 0;
        prev.value += item.lineTotal || 0;
        materialMap.set(key, prev);
      }
    }
    const topMaterials = Array.from(materialMap.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
    const maxMaterialValue = topMaterials[0]?.value || 1;

    // Last 7 days quote activity
    const days: Array<{ label: string; key: string; count: number; value: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        key,
        count: 0,
        value: 0,
      });
    }
    for (const q of quotes) {
      const d = new Date(q.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const bucket = days.find((b) => b.key === key);
      if (bucket) {
        bucket.count += 1;
        bucket.value += q.subtotal || 0;
      }
    }
    const maxDayCount = Math.max(1, ...days.map((d) => d.count));

    return {
      totalQuotedValue,
      avgQuoteValue,
      readyQuotes,
      totalQuotes: quotes.length,
      inStockCount,
      lowStockCount,
      outOfStockCount,
      totalProducts,
      inventoryValue,
      stockHealthPct,
      lowStockItems: lowStockItems.slice(0, 5),
      topMaterials,
      maxMaterialValue,
      days,
      maxDayCount,
      recentQuotes: quotes.slice(0, 5),
    };
  }, [data]);

  const prodUnlimited = (data?.usage.maxProducts ?? 25) < 0;
  const quoteUnlimited = (data?.usage.maxQuotesMo ?? 100) < 0;
  const prodPct = prodUnlimited
    ? 100
    : Math.min(
        100,
        Math.round(
          ((data?.usage.productsCount ?? 0) /
            Math.max(1, data?.usage.maxProducts ?? 25)) *
            100,
        ),
      );
  const quotePct = quoteUnlimited
    ? 100
    : Math.min(
        100,
        Math.round(
          ((data?.usage.quotesThisMonth ?? 0) /
            Math.max(1, data?.usage.maxQuotesMo ?? 100)) *
            100,
        ),
      );

  const planTier = data?.subscription?.plan.tier ?? 'STARTER';
  const visibilityLabel =
    planTier === 'ENTERPRISE'
      ? 'Top 10%'
      : planTier === 'PRO'
        ? 'Top 25%'
        : 'Standard';

  // SVG Donut ring geometry
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const totalP = Math.max(1, analytics.totalProducts);
  const healthyOnly = Math.max(0, analytics.inStockCount - analytics.lowStockCount);
  const healthyDash = (healthyOnly / totalP) * circumference;
  const lowDash = (analytics.lowStockCount / totalP) * circumference;
  const outDash = (analytics.outOfStockCount / totalP) * circumference;

  const placeholder = loading && !data;

  return (
    <div className="space-y-6">
      {/* Row 1: Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-500">
            Total Quoted Value
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-carbon-900">
            {placeholder ? '—' : formatCompactEtb(analytics.totalQuotedValue)}
          </p>
          <p className="mt-1 font-mono text-[10px] text-emerald-700">
            Avg {formatCompactEtb(analytics.avgQuoteValue)} / quote
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-500">
            Total Quotes
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-carbon-900">
            {placeholder ? '—' : analytics.totalQuotes}
          </p>
          <p className="mt-1 font-mono text-[10px] text-ink-500">
            {analytics.readyQuotes} ready ·{' '}
            {Math.max(0, analytics.totalQuotes - analytics.readyQuotes)} clarifying
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-500">
            Inventory Value
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-carbon-900">
            {placeholder ? '—' : formatCompactEtb(analytics.inventoryValue)}
          </p>
          <p className="mt-1 font-mono text-[10px] text-ink-500">
            Across {analytics.inStockCount} in-stock SKUs
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-500">
            Stock Health
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-carbon-900">
            {placeholder ? '—' : `${analytics.stockHealthPct}%`}
          </p>
          <p
            className={`mt-1 font-mono text-[10px] font-semibold ${
              analytics.outOfStockCount > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {analytics.outOfStockCount > 0
              ? `${analytics.outOfStockCount} out of stock`
              : 'All products available'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('plan')}
          className="rounded-2xl border border-amber-300/80 bg-amber-50/70 p-5 text-left shadow-xs transition-colors hover:bg-amber-50"
        >
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-amber-dark">
            Search Visibility
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-carbon-900">
            {visibilityLabel}
          </p>
          <p className="mt-1 font-mono text-[10px] font-semibold text-carbon-900/70">
            {data?.subscription?.plan.name ?? 'Starter'} plan →
          </p>
        </button>
      </div>

      {/* Row 2: 7-Day Activity Bar Chart + Stock Health Donut */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-carbon-900">
                Quote Activity (Last 7 Days)
              </h2>
              <p className="text-xs text-ink-500">
                Daily customer quotes generated from your real price list
              </p>
            </div>
            <span className="rounded-full bg-stone-100 px-2.5 py-1 font-mono text-[10px] font-bold text-carbon-900">
              {analytics.days.reduce((s, d) => s + d.count, 0)} quotes / 7d
            </span>
          </div>

          <div className="mt-6 grid h-48 grid-cols-7 items-end gap-3 border-b border-stone-100 pb-2">
            {analytics.days.map((day) => {
              const heightPct =
                day.count === 0
                  ? 6
                  : Math.max(14, Math.round((day.count / analytics.maxDayCount) * 100));
              return (
                <div
                  key={day.key}
                  className="group flex h-full flex-col items-center justify-end gap-1.5"
                >
                  <span className="font-mono text-[10px] font-bold text-ink-500 opacity-0 transition-opacity group-hover:opacity-100">
                    {day.count > 0 ? `${day.count}` : '0'}
                  </span>
                  <div className="relative flex w-full max-w-[44px] flex-1 items-end">
                    <div
                      title={`${day.label}: ${day.count} quote(s) · ${formatEtb(day.value)}`}
                      className={`w-full rounded-t-lg transition-all ${
                        day.count > 0
                          ? 'bg-carbon-900 group-hover:bg-brand-amber'
                          : 'bg-stone-100'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-medium text-ink-500">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Stock Breakdown Donut */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-4">
          <h2 className="font-display text-base font-bold text-carbon-900">
            Inventory Breakdown
          </h2>
          <p className="text-xs text-ink-500">Live catalog availability</p>

          <div className="mt-5 flex items-center justify-center">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="#f1f0ec"
                  strokeWidth="14"
                />
                {analytics.totalProducts > 0 && (
                  <>
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="14"
                      strokeDasharray={`${healthyDash} ${circumference}`}
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="14"
                      strokeDasharray={`${lowDash} ${circumference}`}
                      strokeDashoffset={-healthyDash}
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="14"
                      strokeDasharray={`${outDash} ${circumference}`}
                      strokeDashoffset={-(healthyDash + lowDash)}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-bold text-carbon-900">
                  {analytics.totalProducts}
                </span>
                <span className="font-mono text-[9px] font-bold uppercase text-ink-500">
                  Products
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-ink-700">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Healthy Stock
              </span>
              <span className="font-mono font-bold text-carbon-900">
                {healthyOnly}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-ink-700">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                Low Stock (≤ 25)
              </span>
              <span className="font-mono font-bold text-carbon-900">
                {analytics.lowStockCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-ink-700">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                Out of Stock
              </span>
              <span className="font-mono font-bold text-carbon-900">
                {analytics.outOfStockCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Top Quoted Materials + Low Stock Alerts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-carbon-900">
              Top Quoted Materials
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('quotes')}
              className="text-xs font-semibold text-brand-amber-dark hover:underline"
            >
              View quotes →
            </button>
          </div>
          {analytics.topMaterials.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-500">
              Once buyers request quotes, your top materials will rank here automatically.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {analytics.topMaterials.map((m) => (
                <div key={`${m.name}-${m.unit}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-semibold text-carbon-900">
                      {m.name}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-carbon-900">
                      {formatCompactEtb(m.value)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-brand-amber"
                      style={{
                        width: `${Math.max(8, Math.round((m.value / analytics.maxMaterialValue) * 100))}%`,
                      }}
                    />
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-ink-500">
                    {m.qty} {m.unit} quoted
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-carbon-900">
              Low Stock Alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="text-xs font-semibold text-brand-amber-dark hover:underline"
            >
              Manage stock →
            </button>
          </div>
          {analytics.lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="rounded-full bg-emerald-50 px-3 py-1 font-mono text-[10px] font-bold uppercase text-emerald-700">
                All Clear
              </span>
              <p className="mt-2 text-xs text-ink-500">
                Every product in your catalog has healthy stock levels.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-stone-100">
              {analytics.lowStockItems.map((item) => {
                const isOut = !item.inStock || item.stockQty === 0;
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {item.photoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.photoUrl}
                          alt={item.nameEn}
                          className="h-8 w-8 shrink-0 rounded-lg border border-stone-200 object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-carbon-900">
                          {item.nameEn}
                        </p>
                        <p className="font-mono text-[10px] text-ink-500">
                          {formatEtb(item.price)} / {item.unit}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                        isOut
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {isOut ? 'OUT' : `${item.stockQty} left`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Row 4: Quotas */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex justify-between text-xs font-semibold text-carbon-900">
            <span>Catalog Products Quota</span>
            <span className="font-mono">
              {formatQuota(
                data?.usage.productsCount ?? 0,
                data?.usage.maxProducts ?? 25,
              )}
            </span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-brand-amber"
              style={{ width: `${prodPct}%` }}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex justify-between text-xs font-semibold text-carbon-900">
            <span>Monthly AI Quotes Quota</span>
            <span className="font-mono">
              {formatQuota(
                data?.usage.quotesThisMonth ?? 0,
                data?.usage.maxQuotesMo ?? 100,
              )}
            </span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${quotePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Row 5: Recent Quotes Feed */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-carbon-900">
            Recent Quotes
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('quotes')}
            className="text-xs font-semibold text-brand-amber-dark hover:underline"
          >
            All quotes →
          </button>
        </div>
        {analytics.recentQuotes.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-500">
            No quotes generated yet for this shop.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-stone-100">
            {analytics.recentQuotes.map((q) => (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <p className="min-w-0 flex-1 truncate font-ethiopic font-medium text-carbon-900">
                  “{q.rawRequest}”
                </p>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-ink-700">
                    {q.status}
                  </span>
                  <span className="font-mono font-bold text-carbon-900">
                    {formatEtb(q.subtotal)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
