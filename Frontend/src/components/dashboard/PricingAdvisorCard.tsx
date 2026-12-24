'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { PricingAdvisorResponse } from '@/lib/types';

function formatEtb(amount: number) {
  return `${Math.round(amount).toLocaleString('en-US')} ETB`;
}

export function PricingAdvisorCard({ shopId }: { shopId?: string }) {
  const [report, setReport] = useState<PricingAdvisorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runAdvisor() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPricingAdvisor(shopId);
      setReport(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not run pricing advisor right now.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-carbon-900">
            Pricing &amp; Restock Advisor
          </h2>
          <p className="text-xs text-ink-500">
            Compares your catalog prices and stock against anonymous live market listings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runAdvisor()}
          disabled={loading}
          className="rounded-xl bg-carbon-900 px-4 py-2 text-xs font-semibold text-brand-amber transition-colors hover:bg-carbon-800 disabled:opacity-60"
        >
          {loading ? 'Analyzing...' : report ? 'Refresh Analysis' : 'Run Market Check'}
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {report && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3">
              <p className="font-display text-xl font-bold text-red-700">
                {report.restockCount}
              </p>
              <p className="font-mono text-[10px] font-bold uppercase text-red-800">
                Restock Urgent
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <p className="font-display text-xl font-bold text-amber-800">
                {report.overpricedCount}
              </p>
              <p className="font-mono text-[10px] font-bold uppercase text-amber-900">
                Above Market
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <p className="font-display text-xl font-bold text-emerald-700">
                {report.lowestCount}
              </p>
              <p className="font-mono text-[10px] font-bold uppercase text-emerald-800">
                Lowest Price
              </p>
            </div>
          </div>

          <div className="divide-y divide-stone-100 rounded-xl border border-stone-200">
            {report.recommendations
              .filter((r) => r.status !== 'COMPETITIVE')
              .slice(0, 8)
              .map((item) => (
                <div
                  key={item.productId}
                  className="flex flex-wrap items-start justify-between gap-3 p-3.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-carbon-900">
                        {item.nameEn}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                          item.status === 'RESTOCK_URGENT'
                            ? 'bg-red-100 text-red-700'
                            : item.status === 'OVERPRICED'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-600">{item.advice}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono">
                    <p className="font-bold text-carbon-900">
                      {formatEtb(item.yourPrice)}
                    </p>
                    {item.marketAvg !== null && (
                      <p className="text-[10px] text-ink-500">
                        Avg: {formatEtb(item.marketAvg)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
