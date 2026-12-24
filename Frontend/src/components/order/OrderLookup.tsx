'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import type { Order } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { SearchIcon } from '@/components/ui/Icons';

function formatEtb(amount: number): string {
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ETB`;
}

export function OrderLookup() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('code')?.trim().toUpperCase() ?? '';
  const [code, setCode] = useState(initialCode);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookupCode = useCallback(async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase();
    if (!trimmed) {
      setError('Enter your order reference code (e.g. WQ-4A9F21).');
      return;
    }

    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const found = await api.getOrderByReference(trimmed);
      setOrder(found);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not look up that reference code.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialCode) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void lookupCode(initialCode);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialCode, lookupCode]);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await lookupCode(code);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-500">
          Order Tracking
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-navy-900 sm:text-4xl">
          Check Your Order Status
        </h1>
        <p className="mt-2 text-sm text-ink-600">
          Enter the reference code you received after confirming your quote — no account
          needed.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="mt-8 flex flex-col gap-3 rounded-3xl border border-ice-200 bg-white p-5 shadow-[var(--shadow-card)] sm:flex-row"
      >
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="WQ-4A9F21"
            className="h-12 w-full rounded-full border border-ice-200 bg-ice-50/50 pl-11 pr-4 font-mono text-sm uppercase text-navy-900 placeholder:text-ink-500/70 focus:border-navy-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy-700/15"
          />
        </div>
        <Button type="submit" size="lg" disabled={loading}>
          {loading ? 'Checking…' : 'Check Status'}
        </Button>
      </form>

      {error && (
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {order && (
        <div className="mt-6 rounded-3xl border border-ice-200 bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ice-100 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-500">
                Reference Code
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-navy-900">
                {order.referenceCode}
              </p>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider ${
                order.status === 'CONFIRMED'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : order.status === 'REJECTED'
                    ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              {order.status}
            </span>
          </div>

          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-ink-500">Shop</p>
              <p className="font-semibold text-navy-900">
                {order.shop?.name ?? 'Shop'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-500">Method</p>
              <p className="font-semibold text-navy-900">{order.deliveryMethod}</p>
            </div>
          </div>

          {order.status === 'REJECTED' && order.rejectionReason && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
              <strong>Rejection reason:</strong> {order.rejectionReason}
            </div>
          )}

          {order.quote && (
            <div className="mt-5 rounded-2xl bg-ice-50 p-4 text-sm">
              <div className="flex justify-between text-ink-600">
                <span>Items subtotal</span>
                <span className="font-semibold tabular-nums text-navy-900">
                  {formatEtb(order.quote.subtotal)}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between text-ink-600">
                <span>Delivery fee</span>
                <span className="font-semibold text-navy-900">
                  {order.quote.deliveryFee === null
                    ? 'Unknown (Owner confirms)'
                    : formatEtb(order.quote.deliveryFee)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
