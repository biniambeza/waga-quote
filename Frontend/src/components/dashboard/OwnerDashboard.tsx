'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { getStoredUser, setAuthSession } from '@/lib/auth';
import type { AuthUser, ShopDashboardResponse } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import {
  CheckCircleIcon,
  PlusIcon,
  StoreIcon,
  TrashIcon,
} from '@/components/ui/Icons';

type Tab = 'orders' | 'products' | 'escalations' | 'settings';

function formatEtb(amount: number): string {
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ETB`;
}

function UpgradeToShopCard({
  onUpgraded,
}: {
  onUpgraded: (user: AuthUser) => void;
}) {
  const [shopName, setShopName] = useState('');
  const [shopNameAm, setShopNameAm] = useState('');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (shopName.trim().length < 2 || !location.trim()) {
      setError('Enter your shop name and location.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.upgradeToShop({
        shopName: shopName.trim(),
        shopNameAm: shopNameAm.trim() || undefined,
        location: location.trim(),
      });
      setAuthSession(res.accessToken, res.user);
      onUpgraded(res.user);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not register your shop.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="rounded-3xl border border-ice-200 bg-white p-8 shadow-[var(--shadow-card)]">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-white">
          <StoreIcon className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-serif text-3xl font-bold text-navy-900">
          Open Your Shop Dashboard
        </h1>
        <p className="mt-2 text-sm text-ink-600">
          Right now you are a <strong>Buyer (USER)</strong>. Register your construction
          materials shop to unlock your single dedicated dashboard — one dashboard per
          shop.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-700">
              Shop Name (English)
            </label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Bole Build Materials"
              className="mt-1.5 w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-700">
              Shop Name (አማርኛ) — optional
            </label>
            <input
              type="text"
              value={shopNameAm}
              onChange={(e) => setShopNameAm(e.target.value)}
              placeholder="ቦሌ ግንባታ እቃዎች"
              className="mt-1.5 w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3.5 py-2.5 font-ethiopic text-sm focus:border-navy-700 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-700">
              Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Bole, Addis Ababa"
              className="mt-1.5 w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:bg-white focus:outline-none"
            />
          </div>
          {error && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Creating Shop Dashboard…' : 'Register Shop & Unlock Dashboard'}
          </Button>
        </form>
      </div>
    </div>
  );
}

export function OwnerDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);
  const [data, setData] = useState<ShopDashboardResponse | null>(null);
  const [tab, setTab] = useState<Tab>('orders');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Product create form
  const [prodNameEn, setProdNameEn] = useState('');
  const [prodNameAm, setProdNameAm] = useState('');
  const [prodUnit, setProdUnit] = useState('50 kg bag');
  const [prodUnitAm, setProdUnitAm] = useState('50 ኪ.ግ ከረጢት');
  const [prodPrice, setProdPrice] = useState('');
  const [prodAliases, setProdAliases] = useState('');

  // Delivery fee setting
  const [deliveryUnknown, setDeliveryUnknown] = useState(true);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState('');
  const [deliveryNoteInput, setDeliveryNoteInput] = useState('');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dash = await api.getMyDashboard();
      setData(dash);
      setDeliveryUnknown(dash.shop.deliveryFee === null);
      setDeliveryFeeInput(
        dash.shop.deliveryFee === null ? '' : String(dash.shop.deliveryFee),
      );
      setDeliveryNoteInput(dash.shop.deliveryNote ?? '');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load shop dashboard.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const stored = getStoredUser();
      setUser(stored);
      setCheckedAuth(true);
      if (!stored) {
        router.replace('/login');
        return;
      }
      if (stored.role === 'SHOP_OWNER' || stored.role === 'ADMIN') {
        void loadDashboard();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadDashboard, router]);

  function showSaved(msg: string) {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 3000);
  }

  async function handleOrderDecision(orderId: string, action: 'CONFIRM' | 'REJECT') {
    const reason = rejectDrafts[orderId]?.trim();
    if (action === 'REJECT' && !reason) {
      setError('Enter a rejection reason before rejecting an order.');
      return;
    }
    setError(null);
    try {
      await api.decideOrder(orderId, {
        action,
        rejectionReason: action === 'REJECT' ? reason : undefined,
      });
      await loadDashboard();
      showSaved(action === 'CONFIRM' ? 'Order confirmed.' : 'Order rejected.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update order.');
    }
  }

  async function handleAnswerEscalation(quoteId: string) {
    const note = replyDrafts[quoteId]?.trim();
    if (!note) {
      setError('Enter your answer before replying.');
      return;
    }
    setError(null);
    try {
      await api.answerEscalation(quoteId, note);
      await loadDashboard();
      showSaved('Escalation answered.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send reply.');
    }
  }

  async function handleCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const priceNum = Number(prodPrice);
    if (!prodNameEn.trim() || !prodNameAm.trim() || !prodUnit.trim() || priceNum <= 0) {
      setError('Fill English name, Amharic name, unit, and a positive price.');
      return;
    }
    setError(null);
    try {
      await api.createProduct({
        nameEn: prodNameEn.trim(),
        nameAm: prodNameAm.trim(),
        unit: prodUnit.trim(),
        unitAm: prodUnitAm.trim() || null,
        price: priceNum,
        aliases: prodAliases
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
      });
      setProdNameEn('');
      setProdNameAm('');
      setProdPrice('');
      setProdAliases('');
      await loadDashboard();
      showSaved('Product added to your price list.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add product.');
    }
  }

  async function handleDeleteProduct(productId: string) {
    try {
      await api.deleteProduct(productId);
      await loadDashboard();
      showSaved('Product removed.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove product.');
    }
  }

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await api.updateMyShop({
        deliveryFee: deliveryUnknown ? null : Number(deliveryFeeInput || 0),
        deliveryNote: deliveryNoteInput.trim() || null,
      });
      await loadDashboard();
      showSaved('Delivery settings updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update settings.');
    }
  }

  if (!checkedAuth || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-ink-500">
        Loading…
      </div>
    );
  }

  if (user.role === 'USER' && !user.shopId) {
    return (
      <UpgradeToShopCard
        onUpgraded={(updatedUser) => {
          setUser(updatedUser);
          void loadDashboard();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-500">
            Shop Owner Dashboard · 1 Shop / 1 Dashboard
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-navy-900">
            {data?.shop.name ?? 'Your Shop'}
          </h1>
          {data?.shop.location && (
            <p className="mt-0.5 text-sm text-ink-600">{data.shop.location}</p>
          )}
        </div>
        {data && (
          <Link
            href="/chat"
            className="rounded-full border border-ice-200 bg-white px-4 py-2 text-xs font-semibold text-navy-900 shadow-sm hover:bg-ice-50"
          >
            Open Buyer Quote Chat →
          </Link>
        )}
      </div>

      {savedToast && (
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircleIcon className="h-4 w-4" />
          {savedToast}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* KPIs */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Products', value: data?.stats.productsCount ?? 0 },
          { label: 'Pending Orders', value: data?.stats.pendingOrdersCount ?? 0 },
          { label: 'Confirmed Orders', value: data?.stats.confirmedOrdersCount ?? 0 },
          { label: 'Escalations', value: data?.stats.escalationsCount ?? 0 },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-ice-200 bg-white p-5 shadow-[var(--shadow-soft)]"
          >
            <p className="text-xs font-medium text-ink-500">{kpi.label}</p>
            <p className="mt-2 font-serif text-3xl font-bold text-navy-900">
              {loading && !data ? '—' : kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-ice-200 pb-3">
        {(
          [
            { id: 'orders', label: 'Orders' },
            { id: 'products', label: 'Price List' },
            { id: 'escalations', label: 'Escalations' },
            { id: 'settings', label: 'Delivery Settings' },
          ] as Array<{ id: Tab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              tab === item.id
                ? 'bg-navy-900 text-white'
                : 'bg-white text-ink-700 ring-1 ring-ice-200 hover:bg-ice-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'orders' && (
          <div className="space-y-4">
            {data && data.orders.length === 0 ? (
              <p className="rounded-2xl border border-ice-200 bg-white p-8 text-center text-sm text-ink-500">
                No customer orders yet.
              </p>
            ) : (
              data?.orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-ice-200 bg-white p-5 shadow-[var(--shadow-soft)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-base font-bold text-navy-900">
                        {order.referenceCode}
                      </p>
                      <p className="text-xs text-ink-500">
                        {order.deliveryMethod} · Subtotal{' '}
                        {order.quote ? formatEtb(order.quote.subtotal) : '—'}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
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

                  {order.customerNote && (
                    <p className="mt-2 rounded-lg bg-ice-50 px-3 py-2 text-xs text-ink-700">
                      Note: {order.customerNote}
                    </p>
                  )}

                  {order.status === 'PENDING' && (
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={rejectDrafts[order.id] ?? ''}
                        onChange={(e) =>
                          setRejectDrafts((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        placeholder="Rejection reason (required if rejecting)"
                        className="flex-1 rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2 text-xs focus:border-navy-700 focus:bg-white focus:outline-none"
                      />
                      <Button
                        size="sm"
                        onClick={() => void handleOrderDecision(order.id, 'CONFIRM')}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleOrderDecision(order.id, 'REJECT')}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'products' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateProduct}
              className="rounded-2xl border border-ice-200 bg-white p-5 shadow-[var(--shadow-soft)] lg:col-span-4"
            >
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-navy-900">
                <PlusIcon className="h-4 w-4" />
                Add Product
              </h2>
              <div className="mt-4 space-y-3 text-xs">
                <input
                  value={prodNameEn}
                  onChange={(e) => setProdNameEn(e.target.value)}
                  placeholder="English name (e.g. Dangote Cement)"
                  className="w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2"
                />
                <input
                  value={prodNameAm}
                  onChange={(e) => setProdNameAm(e.target.value)}
                  placeholder="Amharic name (ዳንጎቴ ሲሚንቶ)"
                  className="w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2 font-ethiopic"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    placeholder="Unit (50 kg bag)"
                    className="rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2"
                  />
                  <input
                    value={prodUnitAm}
                    onChange={(e) => setProdUnitAm(e.target.value)}
                    placeholder="Unit (አማርኛ)"
                    className="rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2 font-ethiopic"
                  />
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder="Price in ETB"
                  className="w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2"
                />
                <input
                  value={prodAliases}
                  onChange={(e) => setProdAliases(e.target.value)}
                  placeholder="Aliases (comma separated)"
                  className="w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2"
                />
                <Button type="submit" size="sm" className="w-full">
                  Add to Price List
                </Button>
              </div>
            </form>

            <div className="overflow-hidden rounded-2xl border border-ice-200 bg-white shadow-[var(--shadow-soft)] lg:col-span-8">
              <div className="divide-y divide-ice-100">
                {data?.products.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-navy-900">{p.nameEn}</p>
                      <p className="font-ethiopic text-xs text-ink-500">
                        {p.nameAm} · {p.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold tabular-nums text-navy-900">
                        {formatEtb(p.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(p.id)}
                        aria-label={`Delete ${p.nameEn}`}
                        className="rounded-lg p-1.5 text-ink-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'escalations' && (
          <div className="space-y-4">
            {data && data.escalations.length === 0 ? (
              <p className="rounded-2xl border border-ice-200 bg-white p-8 text-center text-sm text-ink-500">
                No escalated quotes right now.
              </p>
            ) : (
              data?.escalations.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-ice-200 bg-white p-5 shadow-[var(--shadow-soft)]"
                >
                  <p className="font-ethiopic text-sm font-semibold text-navy-900">
                    “{q.rawRequest}”
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-ink-600">
                    {q.notes.map((n, idx) => (
                      <li key={idx}>• {n}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={replyDrafts[q.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      placeholder="Write your answer (e.g. Paint is 1,800 ETB/gallon or no discount)"
                      className="flex-1 rounded-xl border border-ice-200 bg-ice-50/40 px-3 py-2 text-xs"
                    />
                    <Button
                      size="sm"
                      onClick={() => void handleAnswerEscalation(q.id)}
                    >
                      Send Answer
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-lg rounded-2xl border border-ice-200 bg-white p-6 shadow-[var(--shadow-soft)]"
          >
            <h2 className="font-serif text-lg font-bold text-navy-900">
              Delivery Fee Rule
            </h2>
            <p className="mt-1 text-xs text-ink-600">
              When unknown, Waga Quote displays “Unknown (Owner confirms)” — never 0 ETB.
            </p>
            <label className="mt-4 flex items-center gap-2 text-sm font-medium text-navy-900">
              <input
                type="checkbox"
                checked={deliveryUnknown}
                onChange={(e) => setDeliveryUnknown(e.target.checked)}
                className="h-4 w-4 rounded border-ice-200"
              />
              Delivery fee is unknown / confirmed per distance
            </label>
            {!deliveryUnknown && (
              <input
                type="number"
                step="0.01"
                value={deliveryFeeInput}
                onChange={(e) => setDeliveryFeeInput(e.target.value)}
                placeholder="Fixed delivery fee in ETB"
                className="mt-3 w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3.5 py-2.5 text-sm"
              />
            )}
            <textarea
              rows={2}
              value={deliveryNoteInput}
              onChange={(e) => setDeliveryNoteInput(e.target.value)}
              placeholder="Optional delivery note shown to customers"
              className="mt-3 w-full rounded-xl border border-ice-200 bg-ice-50/40 px-3.5 py-2.5 text-sm"
            />
            <Button type="submit" size="sm" className="mt-4">
              Save Delivery Settings
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
