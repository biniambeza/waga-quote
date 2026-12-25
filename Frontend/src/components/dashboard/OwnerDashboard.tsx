'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { getStoredUser, setAuthSession } from '@/lib/auth';
import type {
  AuthUser,
  PlanTier,
  Product,
  ShopDashboardResponse,
  SubscriptionPlan,
} from '@/lib/types';
import { BrandingUploader } from '@/components/auth/BrandingUploader';
import {
  LocationPicker,
  type LocationValue,
} from '@/components/auth/LocationPicker';
import { ShopLoginModal } from '@/components/auth/ShopLoginModal';
import { BulkImportPanel } from '@/components/dashboard/BulkImportPanel';
import { DashboardAnalytics } from '@/components/dashboard/DashboardAnalytics';
import { PricingAdvisorCard } from '@/components/dashboard/PricingAdvisorCard';
import { ProductImageUploader } from '@/components/dashboard/ProductImageUploader';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import {
  CheckCircleIcon,
  CloseIcon,
  LockIcon,
  LogOutIcon,
  MapPinIcon,
  MenuIcon,
  PlusIcon,
  SparklesIcon,
  StoreIcon,
  TrashIcon,
} from '@/components/ui/Icons';

type Tab =
  | 'overview'
  | 'products'
  | 'quotes'
  | 'orders'
  | 'profile'
  | 'plan'
  | 'security'
  | 'add-shop';

function formatEtb(amount: number): string {
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ETB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatQuota(used: number, max: number): string {
  return max < 0 ? `${used} / ∞` : `${used} / ${max}`;
}

export function OwnerDashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const queryShopId = params.get('shop') ?? undefined;
  const queryTab = params.get('tab');
  const welcomeFlag = params.get('welcome') === '1';

  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);
  const [activeShopId, setActiveShopId] = useState<string | undefined>(queryShopId);
  const [data, setData] = useState<ShopDashboardResponse | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [tab, setTab] = useState<Tab>(
    queryTab === 'add-shop'
      ? 'add-shop'
      : queryTab === 'orders'
        ? 'orders'
        : 'overview',
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [unlockedShopIds, setUnlockedShopIds] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = window.sessionStorage.getItem('waga_unlocked_shops');
        if (raw) setUnlockedShopIds(JSON.parse(raw) as string[]);
      } catch {
        // Ignore storage errors.
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function markShopUnlocked(shopId: string) {
    setUnlockedShopIds((prev) => {
      const next = prev.includes(shopId) ? prev : [...prev, shopId];
      try {
        window.sessionStorage.setItem('waga_unlocked_shops', JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingQuoteId, setReplyingQuoteId] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [productFilter, setProductFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW' | 'OUT'>('ALL');
  const [quoteFilter, setQuoteFilter] = useState<'ALL' | 'READY' | 'REPLIED'>('ALL');

  // Product create form
  const [prodNameEn, setProdNameEn] = useState('');
  const [prodNameAm, setProdNameAm] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodUnit, setProdUnit] = useState('50 kg bag');
  const [prodUnitAm, setProdUnitAm] = useState('50 ኪ.ግ ከረጢት');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStockQty, setProdStockQty] = useState('');
  const [prodInStock, setProdInStock] = useState(true);
  const [prodAliases, setProdAliases] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);

  // Profile & Delivery settings
  const [deliveryUnknown, setDeliveryUnknown] = useState(true);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState('');
  const [deliveryNoteInput, setDeliveryNoteInput] = useState('');
  const [profileDesc, setProfileDesc] = useState('');
  const [profileLogo, setProfileLogo] = useState<string | null>(null);
  const [profilePhotos, setProfilePhotos] = useState<string[]>([]);
  const [profileLoc, setProfileLoc] = useState<LocationValue>({
    location: '',
    address: '',
    latitude: 9.0192,
    longitude: 38.8015,
  });

  // Add another shop form
  const [newShopName, setNewShopName] = useState('');
  const [newShopNameAm, setNewShopNameAm] = useState('');
  const [newShopDesc, setNewShopDesc] = useState('');
  const [newShopPlan, setNewShopPlan] = useState<PlanTier>('PRO');
  const [newShopLoc, setNewShopLoc] = useState<LocationValue>({
    location: 'Bole, Addis Ababa',
    address: 'Bole, Addis Ababa',
    latitude: 8.995,
    longitude: 38.7892,
  });
  const [creatingShop, setCreatingShop] = useState(false);

  // Change owner password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Change dedicated shop login password form
  const [shopCurrPassword, setShopCurrPassword] = useState('');
  const [shopNewPassword, setShopNewPassword] = useState('');
  const [changingShopPassword, setChangingShopPassword] = useState(false);

  const loadDashboard = useCallback(async (shopId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [dash, planList] = await Promise.all([
        api.getMyDashboard(shopId),
        api.listPlans().catch(() => [] as SubscriptionPlan[]),
      ]);
      setData(dash);
      setPlans(planList);
      setActiveShopId(dash.shop.id);
      setDeliveryUnknown(dash.shop.deliveryFee === null);
      setDeliveryFeeInput(
        dash.shop.deliveryFee === null ? '' : String(dash.shop.deliveryFee),
      );
      setDeliveryNoteInput(dash.shop.deliveryNote ?? '');
      setProfileDesc(dash.shop.description ?? '');
      setProfileLogo(dash.shop.logoUrl ?? null);
      setProfilePhotos(dash.shop.photoUrls ?? []);
      setProfileLoc({
        location: dash.shop.location ?? '',
        address: dash.shop.address ?? '',
        latitude: dash.shop.latitude ?? 9.0192,
        longitude: dash.shop.longitude ?? 38.8015,
      });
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
        void loadDashboard(queryShopId);
      } else {
        setTab('add-shop');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadDashboard, queryShopId, router]);

  function showSaved(msg: string) {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 3500);
  }

  function handleShopLogout() {
    try {
      if (activeShopId) {
        const next = unlockedShopIds.filter((id) => id !== activeShopId);
        setUnlockedShopIds(next);
        window.sessionStorage.setItem('waga_unlocked_shops', JSON.stringify(next));
      } else {
        setUnlockedShopIds([]);
        window.sessionStorage.removeItem('waga_unlocked_shops');
      }
    } catch {
      // Ignore storage errors.
    }
    showSaved('Locked shop dashboard. Your user account stays signed in.');
    router.push('/chat');
  }

  async function handleSendQuoteEmailReply(quoteId: string) {
    const message = (replyDrafts[quoteId] ?? '').trim();
    if (message.length < 2) {
      setError('Write a reply message before sending.');
      return;
    }
    setReplyingQuoteId(quoteId);
    setError(null);
    try {
      const res = await api.replyQuoteByEmail(quoteId, message);
      setReplyDrafts((prev) => ({ ...prev, [quoteId]: '' }));
      await loadDashboard(activeShopId);
      showSaved(
        `Email reply sent to ${res.sentTo}${res.deliveryMode === 'console' ? ' (logged in dev terminal)' : ''}.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to send email reply.',
      );
    } finally {
      setReplyingQuoteId(null);
    }
  }

  async function handleSelectPlan(tier: PlanTier) {
    if (!data) return;
    setError(null);
    try {
      const res = await api.selectPlan(tier, data.shop.id);
      if (res.requiresPayment && user) {
        const chapa = await api.initializeChapa({
          shopId: data.shop.id,
          planTier: tier,
          email: user.email,
          userId: user.id,
          firstName: user.name,
        });
        router.push(`/checkout?txRef=${encodeURIComponent(chapa.txRef)}`);
        return;
      }
      await loadDashboard(data.shop.id);
      showSaved(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not switch plan.');
    }
  }

  async function handleCreateAnotherShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (newShopName.trim().length < 2 || !newShopLoc.location.trim()) {
      setError('Enter your new shop name and location.');
      return;
    }
    setCreatingShop(true);
    try {
      const res = await api.upgradeToShop({
        shopName: newShopName.trim(),
        shopNameAm: newShopNameAm.trim() || undefined,
        description: newShopDesc.trim() || undefined,
        location: newShopLoc.location.trim(),
        address: newShopLoc.address.trim() || undefined,
        latitude: newShopLoc.latitude,
        longitude: newShopLoc.longitude,
        planTier: newShopPlan,
      });
      setAuthSession(res.accessToken, res.user);
      setUser(res.user);

      if (!res.shop) {
        throw new ApiError('Shop creation succeeded but no shop was returned.', 500);
      }

      const isAdditionalShop = (data?.shops?.length ?? (data ? 1 : 0)) >= 1;
      const qs = new URLSearchParams({
        shopId: res.shop.id,
        shopName: res.shop.name,
        email: res.user.email,
        userId: res.user.id,
        firstName: res.user.name,
        ...(isAdditionalShop ? { paidOnly: '1' } : {}),
      });
      router.push(`/plans?${qs.toString()}`);
      return;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create shop.');
    } finally {
      setCreatingShop(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      if (user) {
        const updated = { ...user, mustChangePassword: false };
        const token = window.localStorage.getItem('waga_access_token') ?? '';
        if (token) setAuthSession(token, updated);
        setUser(updated);
      }
      showSaved(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password change failed.');
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleChangeShopPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (shopNewPassword.length < 8) {
      setError('New shop password must be at least 8 characters.');
      return;
    }
    setChangingShopPassword(true);
    try {
      const res = await api.updateShopCredentials(
        {
          currentPassword: shopCurrPassword || undefined,
          newPassword: shopNewPassword,
        },
        activeShopId,
      );
      setShopCurrPassword('');
      setShopNewPassword('');
      await loadDashboard(activeShopId);
      showSaved(res.message);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not update shop password.',
      );
    } finally {
      setChangingShopPassword(false);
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
        sku: prodSku.trim() || null,
        unit: prodUnit.trim(),
        unitAm: prodUnitAm.trim() || null,
        price: priceNum,
        stockQty: prodStockQty === '' ? null : Number(prodStockQty),
        inStock: prodInStock,
        photoUrls: prodImages,
        aliases: prodAliases
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
      });
      setProdNameEn('');
      setProdNameAm('');
      setProdSku('');
      setProdPrice('');
      setProdStockQty('');
      setProdAliases('');
      setProdImages([]);
      setProdInStock(true);
      await loadDashboard(activeShopId);
      showSaved('Product added with pricing & stock.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add product.');
    }
  }

  async function handleToggleStock(product: Product) {
    setError(null);
    try {
      await api.updateProduct(product.id, { inStock: !product.inStock });
      await loadDashboard(activeShopId);
      showSaved(`${product.nameEn} marked ${!product.inStock ? 'in stock' : 'out of stock'}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update stock.');
    }
  }

  async function handleDeleteProduct(productId: string) {
    try {
      await api.deleteProduct(productId);
      await loadDashboard(activeShopId);
      showSaved('Product removed.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove product.');
    }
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
      await loadDashboard(activeShopId);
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
      await loadDashboard(activeShopId);
      showSaved('Quotation request answered.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send reply.');
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await api.updateMyShop({
        description: profileDesc.trim() || null,
        location: profileLoc.location.trim() || null,
        address: profileLoc.address.trim() || null,
        latitude: profileLoc.latitude,
        longitude: profileLoc.longitude,
        logoUrl: profileLogo,
        photoUrls: profilePhotos,
        deliveryFee: deliveryUnknown ? null : Number(deliveryFeeInput || 0),
        deliveryNote: deliveryNoteInput.trim() || null,
      });
      await loadDashboard(activeShopId);
      showSaved('Shop branding, location & delivery settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update profile.');
    }
  }

  if (!checkedAuth || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-ink-500">
        Loading workspace…
      </div>
    );
  }

  const navItems: Array<{ id: Tab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'products', label: 'Products & Stock', count: data?.stats.productsCount },
    { id: 'quotes', label: 'Quotes', count: data?.stats.quotesCount },
    { id: 'orders', label: 'Orders', count: data?.stats.pendingOrdersCount },
    { id: 'profile', label: 'Shop Profile & Map' },
    { id: 'plan', label: 'Plan & Chapa Billing' },
    { id: 'security', label: 'Security & Password' },
  ];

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

  const sidebarBody = (
    <div className="flex h-full flex-col bg-carbon-950 text-stone-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo inverted />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 lg:hidden"
          aria-label="Close sidebar"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Multi-Shop Switcher */}
      <div className="border-b border-white/10 p-3.5">
        <p className="mb-1.5 px-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
          Your Shops ({data?.shops?.length ?? (data ? 1 : 0)})
        </p>
        {data?.shops && data.shops.length > 0 && (
          <select
            aria-label="Switch active shop"
            value={activeShopId ?? data.shop.id}
            onChange={(e) => {
              const nextId = e.target.value;
              if (nextId === (activeShopId ?? data.shop.id)) return;
              // Always require shop login credentials when switching to another shop.
              setUnlockedShopIds((prev) => {
                const next = prev.filter((id) => id !== nextId);
                try {
                  window.sessionStorage.setItem(
                    'waga_unlocked_shops',
                    JSON.stringify(next),
                  );
                } catch {
                  // Ignore storage errors.
                }
                return next;
              });
              setActiveShopId(nextId);
              setTab('overview');
              void loadDashboard(nextId);
            }}
            className="w-full rounded-xl border border-white/15 bg-carbon-900 px-3 py-2 text-xs font-semibold text-white focus:border-brand-amber focus:outline-none"
          >
            {data.shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={() => {
            setTab('add-shop');
            setSidebarOpen(false);
          }}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-amber/40 bg-brand-amber/10 px-3 py-2 text-xs font-semibold text-brand-amber transition-colors hover:bg-brand-amber hover:text-carbon-950"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Add Another Shop
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                active
                  ? 'bg-brand-amber text-carbon-950'
                  : 'text-stone-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    active
                      ? 'bg-carbon-950/15 text-carbon-950'
                      : 'bg-white/10 text-stone-300'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Owner Footer */}
      <div className="border-t border-white/10 p-3.5">
        <div className="mb-2.5 flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-amber font-display text-xs font-bold text-carbon-950">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{user.name}</p>
            <p className="truncate font-mono text-[10px] text-stone-400">
              {user.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleShopLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-stone-300 hover:bg-white/10 hover:text-white"
        >
          <LogOutIcon className="h-3.5 w-3.5" />
          Exit Shop Dashboard
        </button>
      </div>
    </div>
  );

  const needsShopUnlock =
    tab !== 'add-shop' &&
    Boolean(data?.shop.loginUsername) &&
    !unlockedShopIds.includes(data?.shop.id ?? '');

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-stone-100">
      <ShopLoginModal
        open={needsShopUnlock}
        shopName={data?.shop.name}
        initialUsername={data?.shop.loginUsername ?? ''}
        onUnlocked={(shopId) => {
          markShopUnlocked(shopId);
          showSaved(`Unlocked ${data?.shop.name ?? 'shop'} dashboard.`);
        }}
      />
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarBody}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 bg-carbon-950/60"
          />
          <aside className="relative z-10 h-full w-64 max-w-[85vw] shadow-2xl">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-stone-200 p-2 text-carbon-900 lg:hidden"
              aria-label="Open menu"
            >
              <MenuIcon className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2.5">
              {data?.shop.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.shop.logoUrl}
                  alt={data.shop.name}
                  className="h-9 w-9 rounded-xl border border-stone-200 object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-carbon-900 text-brand-amber">
                  <StoreIcon className="h-4 w-4" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-base font-bold text-carbon-900 sm:text-lg">
                    {tab === 'add-shop'
                      ? 'Add New Shop'
                      : data?.shop.name ?? 'Supplier Workspace'}
                  </h1>
                  {data?.subscription && (
                    <span className="hidden rounded-full bg-brand-amber-soft px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-brand-amber-dark sm:inline">
                      {data.subscription.plan.name}
                    </span>
                  )}
                </div>
                {data?.shop.location && tab !== 'add-shop' && (
                  <p className="hidden items-center gap-1 text-[11px] text-ink-500 sm:flex">
                    <MapPinIcon className="h-3 w-3 text-brand-amber-dark" />
                    {data.shop.location}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/chat"
              className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-carbon-900 hover:bg-stone-100"
            >
              Open Quote Chat →
            </Link>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl space-y-5">
            {(welcomeFlag || user.mustChangePassword) && tab !== 'security' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-amber/40 bg-brand-amber-soft/60 px-5 py-3.5 text-xs text-carbon-900">
                <div className="flex items-center gap-2">
                  <SparklesIcon className="h-4 w-4 text-brand-amber-dark" />
                  <span>
                    {welcomeFlag
                      ? 'Subscription activated! Your login credentials were sent to your email. '
                      : ''}
                    {user.mustChangePassword
                      ? 'For security, please change your temporary password.'
                      : 'Your shop is live and ready to receive quotes.'}
                  </span>
                </div>
                {user.mustChangePassword && (
                  <button
                    type="button"
                    onClick={() => setTab('security')}
                    className="rounded-lg bg-carbon-900 px-3 py-1.5 font-semibold text-white"
                  >
                    Change Password
                  </button>
                )}
              </div>
            )}

            {(() => {
              const newQuoteCount = (data?.quotes ?? []).filter(
                (q) => q.status === 'READY',
              ).length;
              if (newQuoteCount === 0 || tab === 'quotes') return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-3.5 text-xs text-emerald-950">
                  <div>
                    <p className="font-display font-bold">
                      New Quote Announcement · {newQuoteCount} quote
                      {newQuoteCount === 1 ? '' : 's'} waiting for your reply
                    </p>
                    <p className="mt-0.5 text-[11px] text-emerald-800">
                      Review each buyer&apos;s cleaned material list, address, distance,
                      and reply directly by email.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('quotes')}
                    className="rounded-xl bg-carbon-900 px-3.5 py-2 font-semibold text-brand-amber hover:bg-carbon-800"
                  >
                    View Quotes
                  </button>
                </div>
              );
            })()}

            {savedToast && (
              <div className="fixed right-5 bottom-5 z-50 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-carbon-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
                <CheckCircleIcon className="h-4 w-4 text-emerald-400" />
                {savedToast}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {/* OVERVIEW (Analytical Dashboard) */}
            {tab === 'overview' && (
              <div className="space-y-6">
                <DashboardAnalytics
                  data={data}
                  loading={loading}
                  onNavigateTab={(next) => setTab(next)}
                />
                <PricingAdvisorCard shopId={activeShopId} />
              </div>
            )}

            {/* PRODUCTS & STOCK */}
            {tab === 'products' && (
              <div className="space-y-5">
                <BulkImportPanel
                  onImported={async (count) => {
                    await loadDashboard(activeShopId);
                    showSaved(`Imported ${count} product(s) from spreadsheet.`);
                  }}
                />

                <div className="grid gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleCreateProduct}
                    className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-4"
                  >
                    <h2 className="flex items-center gap-2 font-display text-lg font-bold text-carbon-900">
                      <PlusIcon className="h-4 w-4 text-brand-amber-dark" />
                      Add Product &amp; Stock
                    </h2>
                    <div className="mt-4 space-y-3 text-xs">
                      <input
                        value={prodNameEn}
                        onChange={(e) => setProdNameEn(e.target.value)}
                        placeholder="English name *"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2"
                      />
                      <input
                        value={prodNameAm}
                        onChange={(e) => setProdNameAm(e.target.value)}
                        placeholder="Amharic name (ዳንጎቴ ሲሚንቶ) *"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 font-ethiopic"
                      />
                      <input
                        value={prodSku}
                        onChange={(e) => setProdSku(e.target.value)}
                        placeholder="SKU code (optional)"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 font-mono"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={prodUnit}
                          onChange={(e) => setProdUnit(e.target.value)}
                          placeholder="Unit"
                          className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-2"
                        />
                        <input
                          value={prodUnitAm}
                          onChange={(e) => setProdUnitAm(e.target.value)}
                          placeholder="Unit (አማርኛ)"
                          className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 font-ethiopic"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={prodPrice}
                          onChange={(e) => setProdPrice(e.target.value)}
                          placeholder="Price (ETB) *"
                          className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 font-mono"
                        />
                        <input
                          type="number"
                          min="0"
                          value={prodStockQty}
                          onChange={(e) => setProdStockQty(e.target.value)}
                          placeholder="Stock qty"
                          className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 font-mono"
                        />
                      </div>
                      <input
                        value={prodAliases}
                        onChange={(e) => setProdAliases(e.target.value)}
                        placeholder="Aliases (comma separated)"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2"
                      />
                      <ProductImageUploader
                        images={prodImages}
                        onChange={setProdImages}
                      />
                      <label className="flex items-center gap-2 text-xs font-medium text-carbon-900">
                        <input
                          type="checkbox"
                          checked={prodInStock}
                          onChange={(e) => setProdInStock(e.target.checked)}
                          className="h-4 w-4 rounded"
                        />
                        Available in stock
                      </label>
                      <Button type="submit" variant="amber" size="sm" className="w-full">
                        Add Product
                      </Button>
                    </div>
                  </form>

                  <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/70 px-4 py-3">
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search products or SKU..."
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs sm:w-56 focus:border-carbon-900 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            ['ALL', 'All'],
                            ['IN_STOCK', 'In Stock'],
                            ['LOW', 'Low'],
                            ['OUT', 'Out'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setProductFilter(key)}
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition-colors ${
                              productFilter === key
                                ? 'bg-carbon-900 text-brand-amber'
                                : 'bg-white text-ink-600 ring-1 ring-stone-200 hover:text-carbon-900'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="divide-y divide-stone-100">
                      {(data?.products ?? [])
                        .filter((p) => {
                          const q = productSearch.trim().toLowerCase();
                          const matchSearch =
                            !q ||
                            p.nameEn.toLowerCase().includes(q) ||
                            p.nameAm.toLowerCase().includes(q) ||
                            (p.sku ?? '').toLowerCase().includes(q);
                          if (!matchSearch) return false;
                          if (productFilter === 'OUT') return !p.inStock || p.stockQty === 0;
                          if (productFilter === 'LOW')
                            return p.inStock && typeof p.stockQty === 'number' && p.stockQty > 0 && p.stockQty <= 25;
                          if (productFilter === 'IN_STOCK') return p.inStock && (p.stockQty == null || p.stockQty > 0);
                          return true;
                        })
                        .map((p) => {
                        const cover = p.photoUrls?.[0] ?? p.photoUrl;
                        const photoCount = p.photoUrls?.length ?? (p.photoUrl ? 1 : 0);
                        return (
                          <div
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-sm"
                          >
                            <div className="flex items-center gap-3">
                              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                                {cover ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={cover}
                                    alt={p.nameEn}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-ink-500">
                                    IMG
                                  </div>
                                )}
                                {photoCount > 1 && (
                                  <span className="absolute bottom-0 right-0 rounded-tl bg-carbon-950/85 px-1 font-mono text-[8px] font-bold text-brand-amber">
                                    +{photoCount - 1}
                                  </span>
                                )}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-carbon-900">{p.nameEn}</p>
                                  {p.sku && (
                                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-ink-500">
                                      {p.sku}
                                    </span>
                                  )}
                                </div>
                                <p className="font-ethiopic text-xs text-ink-500">
                                  {p.nameAm} · {p.unit}
                                  {typeof p.stockQty === 'number'
                                    ? ` · Stock: ${p.stockQty}`
                                    : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => void handleToggleStock(p)}
                                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  p.inStock
                                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                    : 'bg-red-50 text-red-700 ring-1 ring-red-200'
                                }`}
                              >
                                {p.inStock ? 'In Stock' : 'Out'}
                              </button>
                              <span className="font-mono font-bold text-carbon-900">
                                {formatEtb(p.price)}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleDeleteProduct(p.id)}
                                className="rounded-lg p-1.5 text-ink-500 hover:bg-red-50 hover:text-red-600"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* QUOTES */}
            {tab === 'quotes' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-500">
                    Filter Quotes
                  </p>
                  <div className="flex gap-1.5">
                    {(
                      [
                        ['ALL', 'All'],
                        ['READY', 'Ready'],
                        ['REPLIED', 'Replied'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setQuoteFilter(key)}
                        className={`rounded-lg px-3 py-1 text-[11px] font-bold transition-colors ${
                          quoteFilter === key
                            ? 'bg-carbon-900 text-brand-amber'
                            : 'bg-white text-ink-600 ring-1 ring-stone-200 hover:text-carbon-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {data?.quotes.filter((q) =>
                  quoteFilter === 'ALL' ? true : q.status === quoteFilter,
                ).length === 0 ? (
                  <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-ink-500">
                    No matching quotes found.
                  </p>
                ) : (
                  data?.quotes
                    .filter((q) =>
                      quoteFilter === 'ALL' ? true : q.status === quoteFilter,
                    )
                    .map((q) => {
                    const displayQuote = q.correctedRequest || q.rawRequest;
                    const isReplying = replyingQuoteId === q.id;
                    return (
                      <div
                        key={q.id}
                        className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-400">
                              Clean Corrected Quote
                            </p>
                            <p className="mt-1 font-ethiopic text-sm font-semibold text-carbon-900">
                              “{displayQuote}”
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              q.status === 'REPLIED'
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-stone-100 text-carbon-900'
                            }`}
                          >
                            {q.status}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-600">
                          {q.buyerEmail && (
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-200">
                              Buyer: {q.buyerEmail}
                            </span>
                          )}
                          {(() => {
                            const addrNote = (q.notes ?? []).find((n) =>
                              n.startsWith('Buyer Address:'),
                            );
                            const distNote = (q.notes ?? []).find((n) =>
                              n.startsWith('Distance from buyer:'),
                            );
                            return (
                              <>
                                {addrNote && (
                                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-semibold text-carbon-900 ring-1 ring-stone-200">
                                    {addrNote}
                                  </span>
                                )}
                                {distNote && (
                                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                                    {distNote}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                          {q.subtotal > 0 && (
                            <span>Subtotal: {formatEtb(q.subtotal)}</span>
                          )}
                          <span>
                            Delivery:{' '}
                            {q.deliveryFee === null
                              ? 'Unknown (TBD)'
                              : formatEtb(q.deliveryFee)}
                          </span>
                          <span>{formatDate(q.createdAt)}</span>
                        </div>

                        {q.ownerNote && (
                          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
                            <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                              Your Last Email Reply
                            </p>
                            <p className="mt-0.5 whitespace-pre-wrap">{q.ownerNote}</p>
                          </div>
                        )}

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
                            placeholder={
                              q.buyerEmail
                                ? `Reply by email to ${q.buyerEmail}…`
                                : 'No buyer email attached to this quote'
                            }
                            disabled={!q.buyerEmail || isReplying}
                            className="flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs focus:border-carbon-900 focus:bg-white focus:outline-none disabled:opacity-60"
                          />
                          <Button
                            variant="amber"
                            size="sm"
                            disabled={!q.buyerEmail || isReplying}
                            onClick={() => void handleSendQuoteEmailReply(q.id)}
                          >
                            {isReplying ? 'Sending…' : 'Send Email Reply'}
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ORDERS & ESCALATIONS */}
            {tab === 'orders' && (
              <div className="space-y-6">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      Pending Orders
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-carbon-900">
                      {data?.stats.pendingOrdersCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Confirmed Orders
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-carbon-900">
                      {data?.stats.confirmedOrdersCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-500">
                      Escalations Waiting
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-carbon-900">
                      {data?.escalations?.length ?? 0}
                    </p>
                  </div>
                </div>

                {/* Orders Queue */}
                <div className="space-y-3">
                  <h2 className="font-display text-lg font-bold text-carbon-900">
                    Customer Orders
                  </h2>
                  {!data?.orders || data.orders.length === 0 ? (
                    <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-ink-500">
                      No orders submitted yet. Customers confirm orders from a single-shop quote card on /chat.
                    </p>
                  ) : (
                    data.orders.map((o) => (
                      <div
                        key={o.id}
                        className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-sm font-bold text-carbon-900 ring-1 ring-stone-200">
                                {o.referenceCode}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  o.status === 'CONFIRMED'
                                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                    : o.status === 'REJECTED'
                                      ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                                      : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                                }`}
                              >
                                {o.status}
                              </span>
                              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-ink-600">
                                {o.deliveryMethod === 'PICKUP'
                                  ? 'Shop Pickup'
                                  : 'Delivery'}
                              </span>
                            </div>
                            {o.quote && (
                              <p className="mt-2 font-ethiopic text-sm font-semibold text-carbon-900">
                                “{o.quote.correctedRequest || o.quote.rawRequest}”
                              </p>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-ink-500">
                            {formatDate(o.createdAt)}
                          </span>
                        </div>

                        {o.quote && (
                          <div className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3.5 text-xs">
                            {Array.isArray(o.quote.itemsJson) &&
                              o.quote.itemsJson.length > 0 && (
                                <div className="space-y-1 border-b border-stone-200 pb-2">
                                  {o.quote.itemsJson.map((item) => (
                                    <div
                                      key={`${o.id}-${item.productId}-${item.unit}`}
                                      className="flex justify-between gap-2 text-ink-700"
                                    >
                                      <span>
                                        {item.quantity} × {item.nameEn} ({item.unit})
                                      </span>
                                      <span className="font-mono font-semibold text-carbon-900">
                                        {formatEtb(item.lineTotal)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] text-ink-600">
                              <span>
                                Subtotal: <strong className="text-carbon-900">{formatEtb(o.quote.subtotal)}</strong>
                              </span>
                              <span>
                                Delivery:{' '}
                                <strong className="text-carbon-900">
                                  {o.quote.deliveryFee === null
                                    ? 'Unknown (Owner confirms)'
                                    : formatEtb(o.quote.deliveryFee)}
                                </strong>
                              </span>
                              <span>
                                Total:{' '}
                                <strong className="text-carbon-900">
                                  {o.quote.total === null
                                    ? 'Pending confirmation'
                                    : formatEtb(o.quote.total)}
                                </strong>
                              </span>
                            </div>
                          </div>
                        )}

                        {o.customerNote && (
                          <p className="mt-2.5 text-xs text-ink-700">
                            <span className="font-semibold text-carbon-900">
                              Customer note:
                            </span>{' '}
                            {o.customerNote}
                          </p>
                        )}

                        {o.status === 'REJECTED' && o.rejectionReason && (
                          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                            <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-red-700">
                              Rejection Reason
                            </span>
                            <p className="mt-0.5">{o.rejectionReason}</p>
                          </div>
                        )}

                        {o.status === 'PENDING' && (
                          <div className="mt-4 flex flex-col gap-2 border-t border-stone-100 pt-3.5 sm:flex-row sm:items-center">
                            <Button
                              variant="amber"
                              size="sm"
                              onClick={() => void handleOrderDecision(o.id, 'CONFIRM')}
                            >
                              Confirm Order
                            </Button>
                            <input
                              type="text"
                              value={rejectDrafts[o.id] ?? ''}
                              onChange={(e) =>
                                setRejectDrafts((prev) => ({
                                  ...prev,
                                  [o.id]: e.target.value,
                                }))
                              }
                              placeholder="Reason required to reject (e.g. out of stock)"
                              className="flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs focus:border-carbon-900 focus:bg-white focus:outline-none"
                            />
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleOrderDecision(o.id, 'REJECT')}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Escalations Queue */}
                {data?.escalations && data.escalations.length > 0 && (
                  <div className="space-y-3 border-t border-stone-200 pt-5">
                    <h2 className="font-display text-lg font-bold text-carbon-900">
                      Needs Owner Answer (Escalations)
                    </h2>
                    {data.escalations.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-800 ring-1 ring-amber-200">
                              NEEDS OWNER
                            </span>
                            <p className="mt-2 font-ethiopic text-sm font-semibold text-carbon-900">
                              “{q.rawRequest}”
                            </p>
                            {q.notes && q.notes.length > 0 && (
                              <ul className="mt-2 space-y-1 text-xs text-ink-600">
                                {q.notes.map((n, i) => (
                                  <li key={i}>• {n}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-ink-500">
                            {formatDate(q.createdAt)}
                          </span>
                        </div>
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
                            placeholder="Write your answer (e.g. confirmed price, discount decision, availability)…"
                            className="flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs focus:border-carbon-900 focus:bg-white focus:outline-none"
                          />
                          <Button
                            variant="amber"
                            size="sm"
                            onClick={() => void handleAnswerEscalation(q.id)}
                          >
                            Send Answer
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PROFILE & MAP */}
            {tab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
                  <h2 className="font-display text-lg font-bold text-carbon-900">
                    Shop Location &amp; Delivery
                  </h2>
                  <div className="mt-4">
                    <LocationPicker value={profileLoc} onChange={setProfileLoc} />
                  </div>
                  <div className="mt-5 border-t border-stone-100 pt-4">
                    <label className="flex items-center gap-2 text-xs font-semibold text-carbon-900">
                      <input
                        type="checkbox"
                        checked={deliveryUnknown}
                        onChange={(e) => setDeliveryUnknown(e.target.checked)}
                        className="h-4 w-4 rounded"
                      />
                      Delivery fee unknown / confirmed per distance (never 0 ETB)
                    </label>
                    {!deliveryUnknown && (
                      <input
                        type="number"
                        step="0.01"
                        value={deliveryFeeInput}
                        onChange={(e) => setDeliveryFeeInput(e.target.value)}
                        placeholder="Fixed delivery fee (ETB)"
                        className="mt-3 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm"
                      />
                    )}
                    <textarea
                      rows={2}
                      value={deliveryNoteInput}
                      onChange={(e) => setDeliveryNoteInput(e.target.value)}
                      placeholder="Delivery note"
                      className="mt-3 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
                  <div>
                    <h2 className="font-display text-lg font-bold text-carbon-900">
                      Branding, Logo &amp; Photos
                    </h2>
                    <div className="mt-4">
                      <BrandingUploader
                        description={profileDesc}
                        logoUrl={profileLogo}
                        photoUrls={profilePhotos}
                        onChange={(next) => {
                          setProfileDesc(next.description);
                          setProfileLogo(next.logoUrl);
                          setProfilePhotos(next.photoUrls);
                        }}
                      />
                    </div>
                  </div>
                  <Button type="submit" variant="amber" size="lg" className="mt-6 w-full">
                    Save Shop Profile
                  </Button>
                </div>
              </form>
            )}

            {/* PLAN & CHAPA BILLING */}
            {tab === 'plan' && (
              <div className="grid gap-4 md:grid-cols-3">
                {plans.map((plan) => {
                  const isCurrent = data?.subscription?.plan.tier === plan.tier;
                  return (
                    <div
                      key={plan.tier}
                      className={`flex flex-col justify-between rounded-2xl border p-6 ${
                        isCurrent
                          ? 'border-brand-amber bg-brand-amber-soft/35 ring-2 ring-brand-amber/30'
                          : 'border-stone-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-display text-lg font-bold text-carbon-900">
                            {plan.name}
                          </span>
                          {isCurrent && (
                            <span className="rounded-full bg-carbon-900 px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase text-brand-amber">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-2 font-mono text-2xl font-bold text-carbon-900">
                          {plan.priceMonthly === 0
                            ? 'FREE'
                            : `${plan.priceMonthly.toLocaleString('en-US')} ETB/mo`}
                        </p>
                        {plan.marketStats && (
                          <p className="mt-2 rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px] font-medium text-carbon-900">
                            {plan.marketStats.visibilityLabel}
                          </p>
                        )}
                        <ul className="mt-4 space-y-1.5 text-xs text-ink-700">
                          {plan.features.map((f) => (
                            <li key={f}>• {f}</li>
                          ))}
                        </ul>
                      </div>
                      <Button
                        variant={isCurrent ? 'secondary' : 'amber'}
                        size="sm"
                        className="mt-5 w-full"
                        disabled={isCurrent}
                        onClick={() => void handleSelectPlan(plan.tier)}
                      >
                        {isCurrent
                          ? 'Current Package'
                          : plan.priceMonthly > 0
                            ? `Upgrade via Chapa (${plan.priceMonthly} ETB)`
                            : 'Switch to Starter'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* SECURITY / CHANGE PASSWORD */}
            {tab === 'security' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <form
                  onSubmit={handleChangeShopPassword}
                  className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <StoreIcon className="h-5 w-5 text-brand-amber-dark" />
                    <h2 className="font-display text-lg font-bold text-carbon-900">
                      Shop Login Password
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-ink-600">
                    Dedicated login for <strong>{data?.shop.name ?? 'this shop'}</strong>.
                  </p>
                  {data?.shop.loginUsername && (
                    <div className="mt-3 rounded-xl bg-stone-50 px-3.5 py-2 font-mono text-xs ring-1 ring-stone-200">
                      Username:{' '}
                      <strong className="text-carbon-900">
                        {data.shop.loginUsername}
                      </strong>
                    </div>
                  )}

                  <div className="mt-4 space-y-3 text-sm">
                    <input
                      type="password"
                      value={shopCurrPassword}
                      onChange={(e) => setShopCurrPassword(e.target.value)}
                      placeholder="Current shop password (optional)"
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5"
                    />
                    <input
                      type="password"
                      required
                      value={shopNewPassword}
                      onChange={(e) => setShopNewPassword(e.target.value)}
                      placeholder="New shop password (min 8 chars)"
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5"
                    />
                    <Button
                      type="submit"
                      variant="amber"
                      size="lg"
                      className="w-full"
                      disabled={changingShopPassword}
                    >
                      {changingShopPassword ? 'Updating…' : 'Update Shop Password'}
                    </Button>
                  </div>
                </form>

                <form
                  onSubmit={handleChangePassword}
                  className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <LockIcon className="h-5 w-5 text-brand-amber-dark" />
                    <h2 className="font-display text-lg font-bold text-carbon-900">
                      Owner Email Password
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-ink-600">
                    Personal login for <strong>{user.email}</strong>.
                  </p>

                  <div className="mt-4 space-y-3 text-sm">
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5"
                    />
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 8 chars)"
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5"
                    />
                    <input
                      type="password"
                      required
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      size="lg"
                      className="w-full"
                      disabled={changingPassword}
                    >
                      {changingPassword ? 'Updating…' : 'Update Owner Password'}
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {/* ADD ANOTHER SHOP */}
            {tab === 'add-shop' && (() => {
              const isAdditionalShop = (data?.shops?.length ?? (data ? 1 : 0)) >= 1;
              const selectablePlans = plans.filter((p) =>
                isAdditionalShop ? p.priceMonthly > 0 : true,
              );
              const chosenPlan =
                selectablePlans.find((p) => p.tier === newShopPlan) ??
                selectablePlans[0];

              return (
                <form
                  onSubmit={handleCreateAnotherShop}
                  className="max-w-2xl space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
                >
                  <div>
                    <h2 className="font-display text-2xl font-bold text-carbon-900">
                      {isAdditionalShop
                        ? 'Add Another Shop (Paid Plan Required)'
                        : 'Register Your First Shop'}
                    </h2>
                    <p className="mt-1 text-xs text-ink-600">
                      {isAdditionalShop
                        ? 'Your free Starter allowance is 1 shop. Additional branches require a paid package (Pro Supplier or Enterprise Yard) completed via Chapa checkout.'
                        : 'Manage multiple branches or yards from the same sidebar switcher.'}
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={newShopName}
                      onChange={(e) => setNewShopName(e.target.value)}
                      placeholder="Shop Name (EN) *"
                      className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      value={newShopNameAm}
                      onChange={(e) => setNewShopNameAm(e.target.value)}
                      placeholder="Shop Name (አማርኛ)"
                      className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 font-ethiopic text-sm"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newShopDesc}
                    onChange={(e) => setNewShopDesc(e.target.value)}
                    placeholder="Shop description"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm"
                  />

                  <LocationPicker value={newShopLoc} onChange={setNewShopLoc} />

                  <Button
                    type="submit"
                    variant="amber"
                    size="lg"
                    className="w-full"
                    disabled={creatingShop}
                  >
                    {creatingShop
                      ? 'Saving shop...'
                      : 'Continue to Choose Package'}
                  </Button>
                </form>
              );
            })()}
          </div>
        </main>
      </div>
    </div>
  );
}
