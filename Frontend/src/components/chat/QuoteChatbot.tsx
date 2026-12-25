'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';
import type {
  AuthUser,
  BroadcastQuoteResponse,
  CreateQuoteResponse,
  DeliveryMethod,
  Order,
  PublicShopSummary,
  Quote,
  ShopAssistantResponse,
} from '@/lib/types';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { SuppliersMap } from '@/components/chat/SuppliersMap';
import {
  ArrowRightIcon,
  ArrowUpIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  CopyIcon,
  HomeIcon,
  MicIcon,
  PanelLeftIcon,
  PlusIcon,
  RefreshIcon,
  SparklesIcon,
  StopSquareIcon,
  StoreIcon,
} from '@/components/ui/Icons';

type ChatMode = 'quote' | 'ask';

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  isVoice?: boolean;
  response?: CreateQuoteResponse;
  broadcastResponse?: BroadcastQuoteResponse;
  assistantResponse?: ShopAssistantResponse;
  error?: { message: string; retryable: boolean; retryText?: string };
}

interface StarterPrompt {
  title: string;
  prompt: string;
  tag: string;
}

const STARTER_PROMPTS: Array<StarterPrompt & { mode: ChatMode }> = [
  {
    title: 'Mixed material quote',
    prompt: '20 bags Dangote cement and 10 pcs rebar 12mm',
    tag: 'Quote · EN',
    mode: 'quote',
  },
  {
    title: 'በአማርኛ ይጠይቁ',
    prompt: '20 ጆንያ ዳንጎቴ ሲሚንቶ እና 10 ባለ 12 ብረት',
    tag: 'Quote · አማርኛ',
    mode: 'quote',
  },
  {
    title: 'Compare cement prices',
    prompt: 'Compare Dangote vs Derba simnto prices across shops',
    tag: 'Compare · AI',
    mode: 'ask',
  },
  {
    title: 'Check stock & cheapest',
    prompt: 'Which product is cheapest for rebr 12mm and is it in stock?',
    tag: 'Analyze · AI',
    mode: 'ask',
  },
];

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

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read recorded audio.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label="Copy message"
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink-500 transition-colors hover:bg-ice-100 hover:text-navy-900"
    >
      {copied ? (
        <>
          <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />
          Copied
        </>
      ) : (
        <>
          <CopyIcon className="h-3.5 w-3.5" />
          Copy
        </>
      )}
    </button>
  );
}

function OrderConfirmPanel({ quoteId }: { quoteId: string }) {
  const [open, setOpen] = useState(false);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('PICKUP');
  const [customerNote, setCustomerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submitOrder() {
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createOrder({
        quoteId,
        deliveryMethod,
        customerNote: customerNote.trim() || undefined,
      });
      setOrder(created);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not place order right now.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (order) {
    return (
      <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-xs text-emerald-950">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircleIcon className="h-4 w-4 text-emerald-600" />
          Order submitted for owner approval
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-emerald-800">Reference code:</span>
          <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold text-navy-900 ring-1 ring-emerald-200">
            {order.referenceCode}
          </span>
          <Link
            href={`/order?code=${encodeURIComponent(order.referenceCode)}`}
            className="ml-auto inline-flex items-center gap-1 font-semibold text-navy-900 underline underline-offset-4"
          >
            Track status <ArrowRightIcon className="h-3 w-3" />
          </Link>
        </div>
        <p className="mt-2 text-[11px] text-emerald-800/90">
          Payment and pickup/delivery happen outside the app after owner confirmation.
        </p>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ice-100 pt-3.5">
        <p className="text-[11px] text-ink-500">
          No sign-up needed · Payment happens outside the app
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800"
        >
          Confirm Order
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-ice-200 bg-ice-50/70 p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-navy-900">Choose fulfillment</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[11px] font-medium text-ink-500 hover:text-navy-900"
        >
          Cancel
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {(['PICKUP', 'DELIVERY'] as DeliveryMethod[]).map((method) => (
          <button
            key={method}
            type="button"
            onClick={() => setDeliveryMethod(method)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
              deliveryMethod === method
                ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                : 'border-ice-200 bg-white text-ink-700 hover:border-navy-700/40'
            }`}
          >
            {method === 'PICKUP' ? 'Shop Pickup' : 'Delivery'}
          </button>
        ))}
      </div>

      <input
        type="text"
        value={customerNote}
        onChange={(e) => setCustomerNote(e.target.value)}
        placeholder="Optional note (do NOT type phone numbers or personal details)"
        className="mt-3 w-full rounded-xl border border-ice-200 bg-white px-3.5 py-2.5 text-xs text-navy-900 placeholder:text-ink-500/70 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
      />
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <button
        type="button"
        onClick={() => void submitOrder()}
        disabled={submitting}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
      >
        {submitting ? 'Submitting order…' : 'Place Order for Owner Approval'}
      </button>
    </div>
  );
}

function QuoteReceipt({
  response,
  onClarify,
}: {
  response: CreateQuoteResponse;
  onClarify: (text: string) => void;
}) {
  const quote = response.quote;

  return (
    <div className="mt-3 space-y-3">
      {response.examplePrompt && (
        <div className="rounded-2xl border border-ice-200 bg-ice-50/80 px-4 py-3 text-xs leading-relaxed text-ink-700">
          {response.examplePrompt}
        </div>
      )}

      {response.clarifications && response.clarifications.length > 0 && (
        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/80 p-4 text-xs text-amber-950">
          <p className="font-semibold">A quick clarification is needed</p>
          <ul className="mt-2 space-y-2.5">
            {response.clarifications.map((c, idx) => (
              <li key={`${c.itemText}-${idx}`} className="border-l-2 border-amber-300 pl-3">
                <p className="font-medium">{c.questionEn}</p>
                {c.questionAm && (
                  <p className="mt-0.5 font-ethiopic text-amber-900/90">
                    {c.questionAm}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onClarify(response.clarifications![0].itemText)}
            className="mt-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-navy-900 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100/50"
          >
            Reply with details
            <ArrowRightIcon className="h-3 w-3" />
          </button>
        </div>
      )}

      {response.escalations && response.escalations.length > 0 && (
        <div className="rounded-2xl border border-ice-200 bg-ice-50 p-4 text-xs text-navy-900">
          <p className="font-semibold">Escalated to shop owner</p>
          <ul className="mt-2 space-y-1.5 text-ink-700">
            {response.escalations.map((e, i) => (
              <li key={`${e.itemText}-${i}`} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-navy-900" />
                <span>
                  <strong className="text-navy-900">{e.itemText}</strong> —{' '}
                  {e.note || e.reason}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {quote &&
        !(quote.status === 'NEEDS_CLARIFICATION' && quote.itemsJson.length === 0) && (
        <div className="overflow-hidden rounded-2xl border border-ice-200 bg-white shadow-[var(--shadow-soft)]">
          {/* Receipt Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ice-100 bg-ice-50/50 px-5 py-3.5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-500">
                Verified Price-List Quote
              </p>
              <p className="mt-0.5 text-xs text-ink-600">
                {response.shop?.name ?? 'Shop'} · Valid until {formatDate(quote.validUntil)}
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                quote.status === 'READY'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : quote.status === 'NEEDS_OWNER'
                    ? 'bg-navy-900/5 text-navy-900 ring-1 ring-navy-900/15'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              {quote.status.replace('_', ' ')}
            </span>
          </div>

          <div className="p-5">
            {quote.itemsJson.length > 0 && (
              <div className="divide-y divide-ice-100">
                {quote.itemsJson.map((item) => (
                  <div
                    key={`${item.productId}-${item.unit}`}
                    className="flex items-start justify-between gap-4 py-3 first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-900">
                        {item.nameEn}
                      </p>
                      <p className="mt-0.5 font-ethiopic text-xs text-ink-500">
                        {item.nameAm} · {item.quantity} × {formatEtb(item.unitPrice)} /{' '}
                        {item.unit}
                      </p>
                      <p className="mt-1 inline-flex items-center rounded-md bg-ice-50 px-1.5 py-0.5 text-[10px] font-medium text-ink-500">
                        Price updated {formatDate(item.priceUpdatedAt)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-navy-900">
                      {formatEtb(item.lineTotal)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {quote.itemsJson.length === 0 && quote.subtotal <= 0 && (
              <p className="mb-3 text-xs leading-relaxed text-ink-600">
                {quote.status === 'NEEDS_CLARIFICATION'
                  ? 'No items priced yet — reply to the question above so we can calculate exact ETB.'
                  : 'No items priced yet — waiting for the shop owner to confirm pricing.'}
              </p>
            )}

            <div className="mt-3 space-y-2 rounded-xl bg-ice-50/80 p-4 text-xs">
              <div className="flex justify-between text-ink-600">
                <span>Items subtotal</span>
                <span
                  className={
                    quote.itemsJson.length === 0 && quote.subtotal <= 0
                      ? 'font-semibold text-amber-600'
                      : 'font-semibold tabular-nums text-navy-900'
                  }
                >
                  {quote.itemsJson.length === 0 && quote.subtotal <= 0
                    ? quote.status === 'NEEDS_CLARIFICATION'
                      ? 'Pending clarification'
                      : quote.status === 'NEEDS_OWNER'
                        ? 'Pending owner review'
                        : 'Pending confirmation'
                    : formatEtb(quote.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-ink-600">
                <span>Delivery fee</span>
                <span
                  className={
                    quote.deliveryFee === null
                      ? 'font-semibold text-amber-600'
                      : 'font-semibold tabular-nums text-navy-900'
                  }
                >
                  {quote.deliveryFee === null
                    ? 'Unknown (Owner confirms)'
                    : formatEtb(quote.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-ice-200 pt-2.5 text-sm font-bold text-navy-900">
                <span>Total</span>
                <span className="tabular-nums">
                  {quote.total === null ? 'Pending confirmation' : formatEtb(quote.total)}
                </span>
              </div>
            </div>

            {quote.notes.length > 0 && (
              <ul className="mt-3 space-y-1 text-[11px] leading-relaxed text-ink-500">
                {quote.notes.map((n, idx) => (
                  <li key={idx}>• {n}</li>
                ))}
              </ul>
            )}

            {quote.orders && quote.orders.length > 0 ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-xs text-emerald-950">
                <div className="flex flex-wrap items-center gap-2">
                  <CheckCircleIcon className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold">Order already placed</span>
                  <span className="rounded-lg bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-navy-900 ring-1 ring-emerald-200">
                    {quote.orders[0].referenceCode}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-ink-600 ring-1 ring-stone-200">
                    {quote.orders[0].status}
                  </span>
                  <Link
                    href={`/order?code=${encodeURIComponent(quote.orders[0].referenceCode)}`}
                    className="ml-auto inline-flex items-center gap-1 font-semibold text-navy-900 underline underline-offset-4"
                  >
                    Track status <ArrowRightIcon className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ) : (
              quote.status === 'READY' &&
              quote.itemsJson.length > 0 && <OrderConfirmPanel quoteId={quote.id} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface SavedChatThread {
  id: string;
  title: string;
  mode: ChatMode;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const CHAT_THREADS_STORAGE_KEY = 'waga-quote:chat-threads:v1';
const MAX_SAVED_THREADS = 40;

function readSavedThreads(): SavedChatThread[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHAT_THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is SavedChatThread =>
        Boolean(
          t &&
            typeof t === 'object' &&
            typeof (t as SavedChatThread).id === 'string' &&
            Array.isArray((t as SavedChatThread).messages),
        ),
    );
  } catch {
    return [];
  }
}

function writeSavedThreads(threads: SavedChatThread[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CHAT_THREADS_STORAGE_KEY,
      JSON.stringify(threads.slice(0, MAX_SAVED_THREADS)),
    );
  } catch {
    // Ignore storage quota errors silently.
  }
}

function deriveThreadTitle(msgs: ChatMessage[]): string {
  const firstUser = msgs.find((m) => m.sender === 'user' && m.text.trim());
  const base = firstUser ? firstUser.text.trim().replace(/\s+/g, ' ') : 'New chat';
  return base.length > 42 ? `${base.slice(0, 42)}…` : base;
}

function groupThreadsByDate(threads: SavedChatThread[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  const groups: Array<{ label: string; items: SavedChatThread[] }> = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Earlier', items: [] },
  ];

  for (const t of threads) {
    const ts = new Date(t.updatedAt || t.createdAt).getTime();
    if (ts >= startOfToday) groups[0].items.push(t);
    else if (ts >= startOfYesterday) groups[1].items.push(t);
    else groups[2].items.push(t);
  }

  return groups.filter((g) => g.items.length > 0);
}

export function QuoteChatbot({ initialShopSlug }: { initialShopSlug?: string }) {
  const [shops, setShops] = useState<PublicShopSummary[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>(
    initialShopSlug || 'addis-build-supply',
  );
  const [directQuoteShop, setDirectQuoteShop] = useState<{
    slug: string;
    name: string;
  } | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [history, setHistory] = useState<Quote[]>([]);
  const [threads, setThreads] = useState<SavedChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [threadsLoaded, setThreadsLoaded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [chatMode, setChatMode] = useState<ChatMode>('quote');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [focusedPinByMsg, setFocusedPinByMsg] = useState<Record<string, string | null>>({});
  const [threadSearch, setThreadSearch] = useState('');
  const [showMaps, setShowMaps] = useState(true);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const activeShop = shops.find((s) => s.slug === selectedShop);
  const isEmpty = messages.length === 0;

  useEffect(() => {
    const stored = getStoredUser();
    setUser(stored);
    if (stored?.email) setBuyerEmail(stored.email);
    setThreads(readSavedThreads());
    setActiveThreadId((prev) => prev || `t-${Date.now()}`);
    setThreadsLoaded(true);
    api
      .listShops()
      .then((list) => {
        setShops(list);
        if (list.length > 0 && !initialShopSlug) {
          setSelectedShop(list[0].slug);
        }
      })
      .catch(() => {
        // Keep default slug silently if shop list is unreachable.
      });
  }, [initialShopSlug]);

  // Persist current conversation cleanly whenever messages change.
  useEffect(() => {
    if (!threadsLoaded || !activeThreadId || messages.length === 0) return;
    const nowIso = new Date().toISOString();
    setThreads((prev) => {
      const existing = prev.find((t) => t.id === activeThreadId);
      const updatedThread: SavedChatThread = {
        id: activeThreadId,
        title: deriveThreadTitle(messages),
        mode: chatMode,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
        messages,
      };
      const next = [
        updatedThread,
        ...prev.filter((t) => t.id !== activeThreadId),
      ].slice(0, MAX_SAVED_THREADS);
      writeSavedThreads(next);
      return next;
    });
  }, [messages, activeThreadId, chatMode, threadsLoaded]);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    api
      .getMyQuotes()
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [user]);

  useEffect(() => {
    if (!isEmpty) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, isEmpty]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  function startNewChat() {
    // Ensure current conversation is cleanly stored before clearing.
    if (messages.length > 0) {
      const nowIso = new Date().toISOString();
      setThreads((prev) => {
        const existing = prev.find((t) => t.id === activeThreadId);
        const saved: SavedChatThread = {
          id: activeThreadId,
          title: deriveThreadTitle(messages),
          mode: chatMode,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
          messages,
        };
        const next = [
          saved,
          ...prev.filter((t) => t.id !== activeThreadId),
        ].slice(0, MAX_SAVED_THREADS);
        writeSavedThreads(next);
        return next;
      });
    }
    setActiveThreadId(`t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    setMessages([]);
    setInput('');
    setDirectQuoteShop(null);
    setMicError(null);
    setMobileDrawerOpen(false);
    textareaRef.current?.focus();
  }

  function openThread(thread: SavedChatThread) {
    setActiveThreadId(thread.id);
    setMessages(thread.messages);
    setChatMode(thread.mode);
    setInput('');
    setDirectQuoteShop(null);
    setMicError(null);
    setMobileDrawerOpen(false);
  }

  function deleteThread(threadId: string) {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== threadId);
      writeSavedThreads(next);
      return next;
    });
    if (threadId === activeThreadId) {
      setActiveThreadId(`t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      setMessages([]);
      setInput('');
    }
  }

  function clearAllThreads() {
    setThreads([]);
    writeSavedThreads([]);
    setActiveThreadId(`t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    setMessages([]);
    setInput('');
    setDirectQuoteShop(null);
    setThreadSearch('');
  }

  function selectShopForDirectQuote(
    shopSlug: string,
    shopName: string,
    prefillText: string,
  ) {
    setSelectedShop(shopSlug);
    setDirectQuoteShop({ slug: shopSlug, name: shopName });
    setChatMode('quote');
    setInput(prefillText);
    textareaRef.current?.focus();
  }

  function loadHistoryQuote(quote: Quote) {
    const quoteThreadId = `q-${quote.id}`;
    setActiveThreadId(quoteThreadId);
    setDirectQuoteShop(null);
    setMessages([
      { id: `h-u-${quote.id}`, sender: 'user', text: quote.rawRequest },
      {
        id: `h-a-${quote.id}`,
        sender: 'agent',
        text: quote.ownerNote
          ? `Saved quote · Owner replied: "${quote.ownerNote}"`
          : 'Loaded from your saved quote history.',
        response: {
          quote,
          status: (quote.status as CreateQuoteResponse['status']) || 'READY',
          shop: quote.shop
            ? {
                ...quote.shop,
                deliveryFee: quote.deliveryFee,
                deliveryNote: null,
              }
            : undefined,
        },
      },
    ]);
    setMobileDrawerOpen(false);
  }

  function detectUserLocation() {
    if (!navigator.geolocation) {
      setMicError('Location detection is not supported in this browser.');
      return;
    }
    setLocating(true);
    setMicError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setChatMode('ask');
        setLocating(false);
      },
      () => {
        setMicError('Location permission denied. Allow GPS to compute exact distances.');
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }

  async function requestSingleShopQuote(
    shopSlug: string,
    shopName: string,
    requestText: string,
    clarifications?: string[],
    appendUserBubble = true,
  ) {
    const trimmed = requestText.trim();
    if (!trimmed || sending) return;

    if (appendUserBubble) {
      const bubbleText = clarifications?.length
        ? clarifications.join(' ')
        : `Quote from ${shopName}: ${trimmed}`;
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: 'user', text: bubbleText },
      ]);
    }
    setSending(true);
    setMicError(null);

    try {
      const res = await api.createQuote({
        request: trimmed,
        shopSlug,
        clarifications,
        userLat: userCoords?.lat ?? null,
        userLng: userCoords?.lng ?? null,
      });
      const resolvedShop = res.shop?.name ?? shopName;
      const fallbackMessage =
        res.status === 'READY'
          ? `Verified quote ready from ${resolvedShop}. Review prices below and click Confirm Order to reserve.`
          : res.status === 'NEEDS_CLARIFICATION'
            ? `A quick detail is needed from ${resolvedShop} before finalizing your quote.`
            : res.status === 'NEEDS_OWNER'
              ? `Your request for ${resolvedShop} has been escalated to the shop owner.`
              : `Here is the quote response from ${resolvedShop}.`;
      const hasReceiptPayload = Boolean(
        res.quote ||
          res.clarifications?.length ||
          res.escalations?.length ||
          res.examplePrompt,
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'agent',
          text: res.message || fallbackMessage,
          response: hasReceiptPayload ? res : undefined,
          assistantResponse: res.assistantResponse,
        },
      ]);
      if (user) {
        api.getMyQuotes().then(setHistory).catch(() => {});
      }
    } catch (err) {
      const isApi = err instanceof ApiError;
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'agent',
          text: isApi
            ? err.message
            : 'Unable to reach the quoting service right now. Please retry.',
          error: {
            message: isApi ? err.message : 'Request failed.',
            retryable: isApi ? err.retryable : true,
            retryText: trimmed,
          },
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function sendTextQuote(text: string, overrideMode?: ChatMode) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const activeMode = overrideMode ?? chatMode;

    const lastAgent = [...messages]
      .reverse()
      .find((m) => m.sender === 'agent' && m.response);
    const pendingClarification =
      activeMode === 'quote' &&
      lastAgent?.response?.status === 'NEEDS_CLARIFICATION' &&
      lastAgent.response.quote?.rawRequest
        ? {
            rawRequest: lastAgent.response.quote.rawRequest,
            shopSlug: lastAgent.response.shop?.slug || selectedShop,
            shopName:
              lastAgent.response.shop?.name || activeShop?.name || 'selected shop',
          }
        : null;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: trimmed },
    ]);
    setInput('');
    setMicError(null);

    if (pendingClarification) {
      await requestSingleShopQuote(
        pendingClarification.shopSlug,
        pendingClarification.shopName,
        pendingClarification.rawRequest,
        [trimmed],
        false,
      );
      return;
    }

    if (activeMode === 'quote' && directQuoteShop) {
      const target = directQuoteShop;
      setDirectQuoteShop(null);
      await requestSingleShopQuote(
        target.slug,
        target.name,
        trimmed,
        undefined,
        false,
      );
      return;
    }

    setSending(true);

    try {
      if (activeMode === 'ask') {
        const historyPayload = messages
          .filter((m) => !m.error && m.text.trim().length > 0)
          .slice(-6)
          .map((m) => ({
            role: (m.sender === 'user' ? 'user' : 'assistant') as
              | 'user'
              | 'assistant',
            text: m.text.slice(0, 400),
          }));

        const assistantResponse = await api.askShopAssistant({
          question: trimmed,
          userLat: userCoords?.lat ?? null,
          userLng: userCoords?.lng ?? null,
          history: historyPayload,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: 'agent',
            text: assistantResponse.answer,
            assistantResponse,
          },
        ]);
        return;
      }

      const broadcast = await api.broadcastQuote({
        request: trimmed,
        buyerEmail: buyerEmail.trim() || undefined,
        userLat: userCoords?.lat ?? null,
        userLng: userCoords?.lng ?? null,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'agent',
          text: broadcast.message,
          broadcastResponse: broadcast.assistantResponse ? undefined : broadcast,
          assistantResponse: broadcast.assistantResponse,
        },
      ]);
      if (user) {
        api.getMyQuotes().then(setHistory).catch(() => {});
      }
    } catch (err) {
      const isApi = err instanceof ApiError;
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'agent',
          text: isApi
            ? err.message
            : 'Unable to reach the quoting service right now. Please retry.',
          error: {
            message: isApi ? err.message : 'Request failed.',
            retryable: isApi ? err.retryable : true,
            retryText: trimmed,
          },
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function buildComparisonDocHtml(broadcast: BroadcastQuoteResponse) {
    const rowsHtml = broadcast.shops
      .map((s, idx) => {
        const sub =
          typeof s.subtotal === 'number' && s.subtotal > 0
            ? `${Math.round(s.subtotal).toLocaleString('en-US')} ETB`
            : 'Shop confirms';
        const del = s.deliveryFeeLabel || (s.deliveryFee === null ? 'Unknown (TBD)' : `${Math.round(s.deliveryFee ?? 0).toLocaleString('en-US')} ETB`);
        const tot =
          typeof s.total === 'number' && s.total > 0
            ? `${Math.round(s.total).toLocaleString('en-US')} ETB`
            : typeof s.subtotal === 'number' && s.subtotal > 0
              ? `${Math.round(s.subtotal).toLocaleString('en-US')} ETB + delivery`
              : 'Pending';
        const dist = typeof s.distanceKm === 'number' ? `${s.distanceKm} km` : '—';
        return `<tr>
          <td style="padding:8px;border:1px solid #e5e2d9">#${idx + 1}</td>
          <td style="padding:8px;border:1px solid #e5e2d9"><strong>${s.name}</strong><br/><span style="font-size:11px;color:#555">${s.address || s.location || 'Addis Ababa'}</span></td>
          <td style="padding:8px;border:1px solid #e5e2d9;font-family:monospace;font-size:11px">${dist}</td>
          <td style="padding:8px;border:1px solid #e5e2d9;font-family:monospace;font-size:11px">${sub}</td>
          <td style="padding:8px;border:1px solid #e5e2d9;font-family:monospace;font-size:11px">${del}</td>
          <td style="padding:8px;border:1px solid #e5e2d9;font-family:monospace;font-size:11px;font-weight:bold;color:#047857">${tot}</td>
          <td style="padding:8px;border:1px solid #e5e2d9;font-family:monospace;font-size:10px">${s.contactEmail || '—'}</td>
        </tr>`;
      })
      .join('');
    return `<!doctype html><html><head><meta charset="utf-8"/><title>WagaQuote Comparison</title><style>body{font-family:Arial,sans-serif;max-width:960px;margin:28px auto;color:#111419}h1{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:16px}th{text-align:left;background:#0b0d10;color:#f59e0b;padding:8px;font-size:11px}.box{background:#faf9f6;border:1px solid #e5e2d9;border-radius:8px;padding:12px 14px;margin:14px 0}</style></head><body><h1>WagaQuote Supplier Quote Comparison</h1><p style="color:#555;font-size:12px;margin:0">Generated ${new Date().toLocaleString()}${broadcast.buyerAddress ? ` · Buyer Location: ${broadcast.buyerAddress}` : ''}</p><div class="box"><div style="font-size:10px;text-transform:uppercase;color:#666;font-weight:bold">Corrected Quote Request</div><p style="font-size:14px;font-weight:700;margin:4px 0 0">${broadcast.correctedRequest}</p></div><table><thead><tr><th>#</th><th>Supplier &amp; Address</th><th>Distance</th><th>Materials</th><th>Delivery</th><th>Total Value</th><th>Contact</th></tr></thead><tbody>${rowsHtml}</tbody></table><p style="font-size:10px;color:#666;margin-top:14px">Unknown delivery fees are marked TBD (never 0 ETB). Prices are pulled strictly from each registered shop&apos;s live price list.</p></body></html>`;
  }

  function printBroadcastQuote(broadcast: BroadcastQuoteResponse) {
    const html = buildComparisonDocHtml(broadcast);
    const win = window.open('', '_blank', 'width=980,height=720');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  }

  function downloadBroadcastDoc(broadcast: BroadcastQuoteResponse) {
    const html = buildComparisonDocHtml(broadcast);
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wagaquote-comparison-${Date.now()}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function downloadBroadcastExcel(broadcast: BroadcastQuoteResponse) {
    const XLSX = await import('xlsx');
    const sheetRows = broadcast.shops.map((s, idx) => ({
      Rank: idx + 1,
      Supplier: s.name,
      Location: s.address || s.location || 'Addis Ababa',
      DistanceKm: typeof s.distanceKm === 'number' ? s.distanceKm : 'N/A',
      MaterialsSubtotalETB: s.subtotal && s.subtotal > 0 ? s.subtotal : 'Shop confirms',
      DeliveryFeeETB:
        s.deliveryFee === null || s.deliveryFee === undefined
          ? 'Unknown (TBD)'
          : s.deliveryFee,
      TotalValueETB:
        typeof s.total === 'number' && s.total > 0
          ? s.total
          : s.subtotal && s.subtotal > 0
            ? `${s.subtotal} + delivery`
            : 'Pending',
      ContactEmail: s.contactEmail || '',
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Quote Comparison');
    XLSX.writeFile(wb, `wagaquote-comparison-${Date.now()}.xlsx`);
  }

  async function handleImageUpload(file: File | undefined) {
    if (!file || sending) return;
    if (!file.type.startsWith('image/')) {
      setMicError('Please upload a PNG, JPEG, or WEBP photo.');
      return;
    }
    const placeholderId = `img-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: placeholderId, sender: 'user', text: 'Reading material list photo...' },
    ]);
    setSending(true);
    setMicError(null);
    try {
      const imageBase64 = await blobToBase64(file);
      const result = await api.extractFromMaterialImage({
        imageBase64,
        mimeType: file.type,
        autoBroadcast: chatMode === 'quote',
        buyerEmail: buyerEmail.trim() || undefined,
      });
      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === placeholderId
            ? { ...m, text: `Photo list: ${result.extractedText}` }
            : m,
        ),
      ]);
      if (result.broadcast) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: 'agent',
            text: result.broadcast!.message,
            broadcastResponse: result.broadcast!,
          },
        ]);
      } else {
        await sendTextQuote(result.extractedText, 'ask');
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === placeholderId
            ? { ...m, text: 'Could not read materials from image.' }
            : m,
        ),
        {
          id: `ie-${Date.now()}`,
          sender: 'agent',
          text:
            err instanceof ApiError
              ? err.message
              : 'Could not process image. Try a clearer photo.',
        },
      ]);
    } finally {
      setSending(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendTextQuote(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendTextQuote(input);
    }
  }

  async function startRecording() {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('Voice recording is not supported in this browser. Type your request instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRecordSeconds(0);

        const actualMime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: actualMime });
        if (blob.size < 200) {
          setMicError('Recording was too short. Speak clearly and try again.');
          return;
        }

        const placeholderId = `v-${Date.now()}`;
        setMessages((prev) => [
          ...prev,
          { id: placeholderId, sender: 'user', text: 'Transcribing voice message…', isVoice: true },
        ]);
        setSending(true);

        try {
          const audioBase64 = await blobToBase64(blob);
          if (chatMode === 'ask') {
            const historyPayload = messages
              .filter((m) => !m.error && m.text.trim().length > 0)
              .slice(-6)
              .map((m) => ({
                role: (m.sender === 'user' ? 'user' : 'assistant') as
                  | 'user'
                  | 'assistant',
                text: m.text.slice(0, 400),
              }));
            const assistantResponse = await api.askShopAssistantVoice({
              audioBase64,
              mimeType: actualMime,
              userLat: userCoords?.lat ?? null,
              userLng: userCoords?.lng ?? null,
              history: historyPayload,
            });
            setMessages((prev) => [
              ...prev.map((m) =>
                m.id === placeholderId && assistantResponse.transcript
                  ? { ...m, text: assistantResponse.transcript }
                  : m,
              ),
              {
                id: `a-${Date.now()}`,
                sender: 'agent',
                text: assistantResponse.answer,
                assistantResponse,
              },
            ]);
            return;
          }

          const broadcast = await api.broadcastQuoteVoice({
            audioBase64,
            mimeType: actualMime,
            buyerEmail: buyerEmail.trim() || undefined,
          });
          setMessages((prev) => [
            ...prev.map((m) =>
              m.id === placeholderId && broadcast.transcript
                ? { ...m, text: broadcast.transcript }
                : m,
            ),
            {
              id: `a-${Date.now()}`,
              sender: 'agent',
              text: broadcast.message,
              broadcastResponse: broadcast,
            },
          ]);
          if (user) {
            api.getMyQuotes().then(setHistory).catch(() => {});
          }
        } catch (err) {
          setMessages((prev) => [
            ...prev.map((m) =>
              m.id === placeholderId ? { ...m, text: 'Voice message could not be transcribed.' } : m,
            ),
            {
              id: `ve-${Date.now()}`,
              sender: 'agent',
              text:
                err instanceof ApiError
                  ? err.message
                  : 'Could not transcribe voice message. Please retry or type your request.',
            },
          ]);
        } finally {
          setSending(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setMicError('Microphone access was blocked. Allow microphone permission or type your request.');
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-stone-50 text-carbon-900">
      {/* Sidebar header */}
      <div className="flex h-14 items-center justify-between border-b border-stone-200/70 px-4">
        <BrandLogo />
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setMobileDrawerOpen(false);
          }}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-ink-500 transition-colors hover:bg-stone-200/60 hover:text-carbon-900"
        >
          <PanelLeftIcon className="hidden h-4 w-4 md:block" />
          <CloseIcon className="h-4 w-4 md:hidden" />
        </button>
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={startNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-carbon-900 px-3.5 py-2.5 text-xs font-semibold text-brand-amber shadow-xs transition-all hover:bg-carbon-800"
        >
          <PlusIcon className="h-4 w-4" />
          New Chat
        </button>
      </div>

      {/* Chat Conversation History */}
      <div className="flex-1 overflow-y-auto px-3 py-1">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-500">
            Conversations {threads.length > 0 ? `(${threads.length})` : ''}
          </span>
          {threads.length > 0 && (
            <button
              type="button"
              onClick={clearAllThreads}
              className="text-[10px] font-semibold text-ink-400 transition-colors hover:text-red-600"
            >
              Clear all
            </button>
          )}
        </div>

        {threads.length > 0 && (
          <div className="mb-3">
            <input
              type="search"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Search chats..."
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-carbon-900 placeholder:text-ink-400 focus:border-carbon-900 focus:outline-none"
            />
          </div>
        )}

        {threads.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-3.5 text-[11px] leading-relaxed text-ink-600">
            <p className="font-semibold text-carbon-900">No conversations yet</p>
            <p className="mt-1">
              Every chat is saved automatically here so you can reopen or delete it anytime.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupThreadsByDate(
              threads.filter((t) =>
                threadSearch.trim()
                  ? t.title.toLowerCase().includes(threadSearch.trim().toLowerCase())
                  : true,
              ),
            ).map((group) => (
              <div key={group.label}>
                <p className="mb-1 px-1.5 font-mono text-[9px] font-bold uppercase tracking-wider text-ink-400">
                  {group.label}
                </p>
                <ul className="space-y-1">
                  {group.items.map((thread) => {
                    const isActive = thread.id === activeThreadId;
                    return (
                      <li key={thread.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => openThread(thread)}
                          className={`w-full rounded-xl border px-2.5 py-2 pr-8 text-left transition-all ${
                            isActive
                              ? 'border-carbon-900/15 bg-white shadow-xs'
                              : 'border-transparent hover:border-stone-200 hover:bg-white/80'
                          }`}
                        >
                          <p
                            className={`truncate font-ethiopic text-xs ${
                              isActive
                                ? 'font-bold text-carbon-900'
                                : 'font-medium text-ink-700'
                            }`}
                          >
                            {thread.title}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-ink-400">
                            <span className="font-mono uppercase">
                              {thread.mode === 'ask' ? 'AI' : 'Quote'}
                            </span>
                            <span>·</span>
                            <span>{thread.messages.length} msgs</span>
                          </p>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete conversation ${thread.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteThread(thread.id);
                          }}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-400 opacity-70 transition-all hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <CloseIcon className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Saved Server Quotes (logged-in users) */}
        {user && history.length > 0 && (
          <div className="mt-5 border-t border-stone-200/80 pt-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-500">
                Saved Quotes
              </span>
              <ClockIcon className="h-3.5 w-3.5 text-ink-400" />
            </div>
            <ul className="space-y-1">
              {history.slice(0, 8).map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    onClick={() => loadHistoryQuote(q)}
                    className="w-full rounded-xl border border-transparent px-2.5 py-2 text-left transition-all hover:border-stone-200 hover:bg-white hover:shadow-xs"
                  >
                    <p className="truncate font-ethiopic text-xs font-medium text-carbon-900">
                      {q.rawRequest}
                    </p>
                    <p className="mt-0.5 flex items-center justify-between text-[10px] text-ink-500">
                      <span>{formatDate(q.createdAt)}</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          q.subtotal > 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {q.subtotal > 0 ? formatEtb(q.subtotal) : 'Pending'}
                      </span>
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!user && (
          <div className="mt-4 rounded-xl border border-stone-200 bg-white/80 p-3 text-[11px] leading-relaxed text-ink-600">
            <p className="font-semibold text-carbon-900">Guest mode active</p>
            <p className="mt-0.5 text-[10px]">
              Sign in to sync formal quotes &amp; orders across devices.
            </p>
            <div className="mt-2 flex gap-2">
              <Link
                href="/login"
                className="rounded-full bg-carbon-900 px-2.5 py-1 text-[10px] font-semibold text-brand-amber hover:bg-carbon-800"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-carbon-900 hover:bg-stone-100"
              >
                Register
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Sidebar footer */}
      <div className="border-t border-stone-200/80 p-3">
        <div className="flex flex-col gap-0.5 text-xs font-medium text-ink-700">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-white hover:text-carbon-900"
          >
            <StoreIcon className="h-4 w-4 text-ink-500" />
            {user?.role === 'SHOP_OWNER' || user?.role === 'ADMIN'
              ? 'Shop Dashboard'
              : 'Open Your Shop'}
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-white hover:text-carbon-900"
          >
            <HomeIcon className="h-4 w-4 text-ink-500" />
            Back to Home
          </Link>
        </div>

        {user && (
          <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-carbon-900 text-xs font-bold text-brand-amber">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-carbon-900">
                {user.name}
              </p>
              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500">
                {user.role === 'SHOP_OWNER' ? 'Shop Owner' : user.role}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const composer = (
    <div className="mx-auto w-full max-w-3xl">
      <form
        onSubmit={handleSubmit}
        className={`relative rounded-2xl border bg-white p-2 transition-colors ${
          recording
            ? 'border-red-300 ring-4 ring-red-100/70'
            : 'border-stone-200 focus-within:border-carbon-900/60 focus-within:ring-4 focus-within:ring-brand-amber/15'
        }`}
      >
        {recording ? (
          <div className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
              <div className="flex h-5 items-center gap-1" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span
                    key={i}
                    style={{ animationDelay: `${i * 0.11}s` }}
                    className="animate-waga-wave h-full w-1 rounded-full bg-red-500"
                  />
                ))}
              </div>
              <span className="font-mono text-xs font-semibold text-red-700">
                Listening… {formatTimer(recordSeconds)}
              </span>
            </div>

            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700"
            >
              <StopSquareIcon className="h-3.5 w-3.5" />
              Stop &amp; Send
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {chatMode === 'quote' && directQuoteShop && (
              <div className="mx-2 mt-1 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-1.5 text-[11px] text-amber-950">
                <span className="truncate font-medium">
                  Direct quote from <strong>{directQuoteShop.name}</strong> (enables Order Confirmation)
                </span>
                <button
                  type="button"
                  onClick={() => setDirectQuoteShop(null)}
                  aria-label="Switch back to all-shop broadcast"
                  className="shrink-0 font-semibold text-amber-900 underline underline-offset-2 hover:text-carbon-900"
                >
                  All shops
                </button>
              </div>
            )}
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                chatMode === 'ask'
                  ? 'Ask about prices, top suppliers near me, or estimate a bundle (EN / አማርኛ)...'
                  : directQuoteShop
                    ? `List materials & quantities for ${directQuoteShop.name}...`
                    : 'List materials & quantities — e.g. 20 bags Dangote cement, 10 pcs rebar 12mm...'
              }
              className="max-h-40 w-full resize-none overflow-hidden bg-transparent px-4 pt-3 pb-1.5 font-ethiopic text-[15px] leading-relaxed text-carbon-900 placeholder:text-ink-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
              <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleImageUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={sending}
                  aria-label="Upload material list photo"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-carbon-900 transition-colors hover:bg-stone-100 disabled:opacity-50"
                >
                  Photo
                </button>
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  disabled={sending}
                  aria-label="Record voice request"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-carbon-900 transition-colors hover:bg-stone-100 disabled:opacity-50 sm:px-3"
                >
                  <MicIcon className="h-3.5 w-3.5 text-brand-amber-dark" />
                  <span className="hidden sm:inline">Voice</span>
                </button>
                <div className="inline-flex shrink-0 rounded-full bg-stone-100 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setChatMode('quote')}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1 transition-all sm:px-3 ${
                      chatMode === 'quote'
                        ? 'bg-carbon-900 text-brand-amber shadow-xs'
                        : 'text-ink-600 hover:text-carbon-900'
                    }`}
                  >
                    <span className="sm:hidden">Quote</span>
                    <span className="hidden sm:inline">Build Quote</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChatMode('ask');
                      setDirectQuoteShop(null);
                    }}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1 transition-all sm:px-3 ${
                      chatMode === 'ask'
                        ? 'bg-carbon-900 text-brand-amber shadow-xs'
                        : 'text-ink-600 hover:text-carbon-900'
                    }`}
                  >
                    <span className="sm:hidden">Compare</span>
                    <span className="hidden sm:inline">Ask &amp; Compare</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={detectUserLocation}
                  disabled={locating}
                  className={`inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold transition-colors ${
                    userCoords
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-stone-200 bg-white text-ink-600 hover:bg-stone-100'
                  }`}
                >
                  {locating ? 'Locating...' : userCoords ? 'GPS On' : 'Near Me'}
                </button>
              </div>

              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-carbon-900 text-brand-amber shadow-xs transition-all hover:bg-carbon-800 disabled:bg-stone-200 disabled:text-ink-400"
              >
                <ArrowUpIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </form>

      {micError && (
        <p className="mt-2 rounded-xl bg-red-50 px-3.5 py-2 text-center text-xs font-medium text-red-700">
          {micError}
        </p>
      )}

      <p className="mt-2.5 text-center text-[11px] text-ink-500">
        AI reads items only · Code calculates exact prices from the shop’s real list.
      </p>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-stone-200 transition-all duration-200 md:block ${
          sidebarOpen ? 'w-72' : 'w-0 overflow-hidden border-r-0'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            aria-label="Close drawer backdrop"
            onClick={() => setMobileDrawerOpen(false)}
            className="absolute inset-0 bg-carbon-950/50 backdrop-blur-xs"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-stone-200 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Minimal AI Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200/80 bg-white/95 px-3 backdrop-blur-md sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-ink-600 hover:bg-stone-100 hover:text-carbon-900 md:hidden"
            >
              <PanelLeftIcon className="h-4 w-4" />
            </button>
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="hidden rounded-lg p-2 text-ink-600 hover:bg-stone-100 hover:text-carbon-900 md:inline-flex"
              >
                <PanelLeftIcon className="h-4 w-4" />
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <span className="font-display text-sm font-bold tracking-tight text-carbon-900">
                WagaQuote AI
              </span>
              <span className="hidden rounded-full bg-brand-amber-soft px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-brand-amber-dark sm:inline">
                {chatMode === 'ask' ? 'Compare' : 'Quote'}
              </span>
              <span className="hidden rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-medium text-ink-600 md:inline">
                EN / አማርኛ
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isEmpty && (
              <button
                type="button"
                onClick={startNewChat}
                className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-semibold text-carbon-900 transition-colors hover:bg-stone-50"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>
            )}
            <Link
              href={
                !user
                  ? '/login'
                  : user.role === 'SHOP_OWNER' || user.role === 'ADMIN' || user.shopId
                    ? '/dashboard'
                    : '/dashboard?tab=add-shop'
              }
              className="whitespace-nowrap rounded-full bg-carbon-900 px-3 py-1.5 text-xs font-semibold text-brand-amber transition-colors hover:bg-carbon-800 sm:px-3.5"
            >
              {!user
                ? 'Sign In'
                : user.role === 'SHOP_OWNER' || user.role === 'ADMIN' || user.shopId
                  ? 'Dashboard'
                  : 'Create Shop'}
            </Link>
          </div>
        </header>

        {/* Scrollable Thread or Empty State (composer docked at bottom on mobile, centered on desktop) */}
        {isEmpty ? (
          <>
            <main className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-[#f9f6f0] px-3 py-6 sm:px-4 sm:py-12">
              <div className="w-full max-w-3xl text-center">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-brand-amber-dark">
                  Construction Supply AI
                </p>

                <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-carbon-900 sm:text-5xl">
                  What do you need priced today?
                </h1>
                <p className="mt-3 font-ethiopic text-sm text-ink-600 sm:text-base">
                  በአማርኛ ወይም በእንግሊዝኛ ይጻፉ ወይም በድምጽ ይናገሩ።
                </p>

                {/* Desktop Centered Composer */}
                <div className="mt-9 hidden text-left md:block">{composer}</div>

                {/* 2×2 Prompt Starter Cards */}
                <div className="mx-auto mt-6 grid max-w-2xl gap-2.5 text-left sm:mt-7 sm:grid-cols-2 sm:gap-3">
                  {STARTER_PROMPTS.map((item) => (
                    <button
                      key={item.prompt}
                      type="button"
                      onClick={() => {
                        setChatMode(item.mode);
                        void sendTextQuote(item.prompt, item.mode);
                      }}
                      className="group rounded-2xl border border-stone-200 bg-white p-3.5 transition-colors hover:border-brand-amber sm:p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-carbon-900">
                          {item.title}
                        </span>
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-ink-600 group-hover:bg-brand-amber-soft group-hover:text-brand-amber-dark">
                          {item.tag}
                        </span>
                      </div>
                      <p className="mt-1.5 font-ethiopic text-xs leading-relaxed text-ink-600 group-hover:text-carbon-900">
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </main>

            {/* Mobile Docked Bottom Composer */}
            <div className="shrink-0 border-t border-stone-200/70 bg-[#f9f6f0] px-3 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:hidden">
              {composer}
            </div>
          </>
        ) : (
          <>
            <main className="flex-1 overflow-y-auto bg-[#f9f6f0] px-4 py-6 sm:px-6">
              <div className="mx-auto max-w-3xl space-y-7">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`animate-waga-fade-up flex ${
                      msg.sender === 'user' ? 'justify-end' : 'justify-start gap-3.5'
                    }`}
                  >
                    {msg.sender === 'agent' && (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-carbon-900 font-display text-xs font-bold text-brand-amber">
                        W
                      </div>
                    )}

                    {msg.sender === 'user' ? (
                      <div className="max-w-[85%] rounded-3xl rounded-tr-lg bg-carbon-900 px-4 py-3 text-[15px] leading-relaxed text-white shadow-xs sm:max-w-[75%]">
                        {msg.isVoice && (
                          <p className="mb-1 flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-brand-amber">
                            <MicIcon className="h-3 w-3" />
                            Voice transcript
                          </p>
                        )}
                        <p className="font-ethiopic whitespace-pre-wrap">{msg.text}</p>
                      </div>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <p className="font-ethiopic whitespace-pre-wrap text-[15px] leading-relaxed text-navy-900">
                          {msg.text}
                        </p>

                        {msg.broadcastResponse &&
                          msg.broadcastResponse.sentCount > 0 && (
                          <div
                            className={`mt-3 overflow-hidden rounded-2xl border bg-white shadow-xs ${
                              msg.broadcastResponse.warnings &&
                              msg.broadcastResponse.warnings.length > 0
                                ? 'border-amber-300'
                                : 'border-emerald-200'
                            }`}
                          >
                            <div
                              className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${
                                msg.broadcastResponse.warnings &&
                                msg.broadcastResponse.warnings.length > 0
                                  ? 'border-amber-200 bg-amber-50/80'
                                  : 'border-emerald-100 bg-emerald-50/70'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <CheckCircleIcon
                                  className={`h-4 w-4 ${
                                    msg.broadcastResponse.warnings &&
                                    msg.broadcastResponse.warnings.length > 0
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                  }`}
                                />
                                <p
                                  className={`font-display text-xs font-bold ${
                                    msg.broadcastResponse.warnings &&
                                    msg.broadcastResponse.warnings.length > 0
                                      ? 'text-amber-950'
                                      : 'text-emerald-950'
                                  }`}
                                >
                                  {msg.broadcastResponse.warnings &&
                                  msg.broadcastResponse.warnings.length > 0
                                    ? 'Quote Broadcast Sent · Review Needed · '
                                    : 'Quote Broadcast Confirmed · '}
                                  {msg.broadcastResponse.sentCount}{' '}
                                  {msg.broadcastResponse.sentCount === 1
                                    ? 'shop'
                                    : 'shops'}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {msg.broadcastResponse.locationFilter && (
                                  <span className="rounded-full bg-carbon-900 px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase text-brand-amber">
                                    {msg.broadcastResponse.locationFilter}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => printBroadcastQuote(msg.broadcastResponse!)}
                                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[10px] font-semibold text-carbon-900 hover:bg-stone-100"
                                >
                                  PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => downloadBroadcastDoc(msg.broadcastResponse!)}
                                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[10px] font-semibold text-carbon-900 hover:bg-stone-100"
                                >
                                  Word (.doc)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void downloadBroadcastExcel(msg.broadcastResponse!)}
                                  className="rounded-lg bg-carbon-900 px-2.5 py-1 text-[10px] font-semibold text-brand-amber hover:bg-carbon-800"
                                >
                                  Excel (.xlsx)
                                </button>
                              </div>
                            </div>

                            {msg.broadcastResponse.warnings &&
                              msg.broadcastResponse.warnings.length > 0 && (
                                <div className="border-b border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-950">
                                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-amber-800">
                                    Important Guardrail Notice
                                  </p>
                                  <ul className="mt-1.5 space-y-1.5 leading-relaxed">
                                    {msg.broadcastResponse.warnings.map((w) => (
                                      <li key={w.code} className="flex items-start gap-2">
                                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                                        <span>{w.message}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                            {/* Clean spell-corrected quote shown back to buyer */}
                            <div className="border-b border-stone-100 bg-stone-50/60 px-4 py-3">
                              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500">
                                Corrected Quote Sent to Shops
                              </p>
                              <p className="mt-1 font-ethiopic text-sm font-semibold text-carbon-900">
                                {msg.broadcastResponse.correctedRequest}
                              </p>
                              {msg.broadcastResponse.buyerEmail && (
                                <p className="mt-1 text-[11px] text-emerald-700">
                                  Shops can reply directly to:{' '}
                                  <strong>{msg.broadcastResponse.buyerEmail}</strong>
                                </p>
                              )}
                            </div>

                            {/* List of contacted shops + contacts */}
                            {msg.broadcastResponse.shops.length > 0 && (
                              <div className="divide-y divide-stone-100">
                                {msg.broadcastResponse.shops.map((s, idx) => {
                                  const mapUrl =
                                    typeof s.latitude === 'number' &&
                                    typeof s.longitude === 'number'
                                      ? `https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=15/${s.latitude}/${s.longitude}`
                                      : null;
                                  return (
                                    <div
                                      key={s.id}
                                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                                    >
                                      <div className="flex min-w-0 items-center gap-3">
                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-carbon-900 font-mono text-[10px] font-bold text-brand-amber">
                                          #{idx + 1}
                                        </span>
                                        {s.logoUrl ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            src={s.logoUrl}
                                            alt={s.name}
                                            className="h-9 w-9 shrink-0 rounded-lg border border-stone-200 object-cover"
                                          />
                                        ) : (
                                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-carbon-900">
                                            <StoreIcon className="h-4 w-4" />
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
                                            <p className="font-display font-bold text-carbon-900">
                                              {s.name}
                                            </p>
                                            {s.planTier === 'ENTERPRISE' && (
                                              <span className="rounded-full bg-carbon-900 px-1.5 py-0.5 font-mono text-[8px] font-bold text-brand-amber">
                                                Top 10%
                                              </span>
                                            )}
                                            {s.planTier === 'PRO' && (
                                              <span className="rounded-full bg-brand-amber-soft px-1.5 py-0.5 font-mono text-[8px] font-bold text-brand-amber-dark">
                                                Top 25%
                                              </span>
                                            )}
                                          </div>
                                          <p className="truncate text-[11px] text-ink-500">
                                            {s.address || s.location || 'Addis Ababa'}
                                            {typeof s.distanceKm === 'number' && (
                                              <span className="ml-1.5 font-mono font-semibold text-emerald-700">
                                                · {s.distanceKm} km away
                                              </span>
                                            )}
                                          </p>
                                          <p className="font-mono text-[10px] text-ink-600">
                                            Delivery: {s.deliveryFeeLabel || 'Unknown (TBD)'}
                                          </p>
                                          {s.contactEmail && (
                                            <p className="font-mono text-[10px] text-ink-700">
                                              Contact: {s.contactEmail}
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex shrink-0 flex-col items-end gap-1">
                                        {typeof s.total === 'number' && s.total > 0 ? (
                                          <span className="font-mono text-xs font-bold text-emerald-700">
                                            Total: {formatEtb(s.total)}
                                          </span>
                                        ) : typeof s.subtotal === 'number' && s.subtotal > 0 ? (
                                          <span className="font-mono text-xs font-bold text-carbon-900">
                                            Est. {formatEtb(s.subtotal)}
                                          </span>
                                        ) : null}
                                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                                          {mapUrl && (
                                            <a
                                              href={mapUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[10px] font-semibold text-carbon-900 hover:bg-stone-100"
                                            >
                                              Map pin →
                                            </a>
                                          )}
                                          <button
                                            type="button"
                                            disabled={sending}
                                            onClick={() =>
                                              void requestSingleShopQuote(
                                                s.slug,
                                                s.name,
                                                msg.broadcastResponse!.correctedRequest ||
                                                  msg.broadcastResponse!.originalRequest,
                                              )
                                            }
                                            className="rounded-lg bg-carbon-900 px-2.5 py-1 text-[10px] font-semibold text-brand-amber transition-colors hover:bg-carbon-800 disabled:opacity-50"
                                          >
                                            Quote &amp; Order →
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {msg.response && (
                          <QuoteReceipt
                            response={msg.response}
                            onClarify={(itemText) => {
                              setInput(`For ${itemText}: `);
                              textareaRef.current?.focus();
                            }}
                          />
                        )}

                        {msg.assistantResponse?.budgetNotice && (
                          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs font-medium text-amber-950">
                            {msg.assistantResponse.budgetNotice}
                          </div>
                        )}

                        {msg.assistantResponse?.comparisonWinner && (
                          <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-amber-300/80 bg-amber-50/70 p-3 sm:grid-cols-4">
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase text-brand-amber-dark">
                                Best Unit Price
                              </p>
                              <p className="mt-0.5 truncate text-xs font-bold text-carbon-900">
                                {msg.assistantResponse.comparisonWinner.bestPriceShop || '—'}
                              </p>
                              {msg.assistantResponse.comparisonWinner.bestPriceEtb && (
                                <p className="font-mono text-[10px] text-ink-600">
                                  {formatEtb(msg.assistantResponse.comparisonWinner.bestPriceEtb)}
                                </p>
                              )}
                            </div>
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase text-brand-amber-dark">
                                Lowest Delivery
                              </p>
                              <p className="mt-0.5 truncate text-xs font-bold text-carbon-900">
                                {msg.assistantResponse.comparisonWinner.bestDeliveryShop || 'TBD'}
                              </p>
                              {msg.assistantResponse.comparisonWinner.bestDeliveryEtb !== null && (
                                <p className="font-mono text-[10px] text-ink-600">
                                  {formatEtb(msg.assistantResponse.comparisonWinner.bestDeliveryEtb)}
                                </p>
                              )}
                            </div>
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase text-brand-amber-dark">
                                Closest Shop
                              </p>
                              <p className="mt-0.5 truncate text-xs font-bold text-carbon-900">
                                {msg.assistantResponse.comparisonWinner.closestShop || 'Enable GPS'}
                              </p>
                              {msg.assistantResponse.comparisonWinner.closestDistanceKm !== null && (
                                <p className="font-mono text-[10px] text-emerald-700">
                                  {msg.assistantResponse.comparisonWinner.closestDistanceKm} km away
                                </p>
                              )}
                            </div>
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase text-brand-amber-dark">
                                Best Delivered
                              </p>
                              <p className="mt-0.5 truncate text-xs font-bold text-carbon-900">
                                {msg.assistantResponse.comparisonWinner.bestDeliveredShop || 'TBD'}
                              </p>
                              {msg.assistantResponse.comparisonWinner.bestDeliveredTotalEtb !== null && (
                                <p className="font-mono text-[10px] text-emerald-700">
                                  {formatEtb(msg.assistantResponse.comparisonWinner.bestDeliveredTotalEtb)}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {msg.assistantResponse?.priceInsight && (
                          <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-stone-200 bg-stone-50/90 p-3 sm:grid-cols-4">
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500">
                                Lowest Price
                              </p>
                              <p className="mt-0.5 font-mono text-sm font-bold text-emerald-700">
                                {formatEtb(msg.assistantResponse.priceInsight.lowestPriceEtb)}
                              </p>
                            </div>
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500">
                                Average
                              </p>
                              <p className="mt-0.5 font-mono text-sm font-bold text-carbon-900">
                                {formatEtb(msg.assistantResponse.priceInsight.averagePriceEtb)}
                              </p>
                            </div>
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500">
                                Highest
                              </p>
                              <p className="mt-0.5 font-mono text-sm font-bold text-carbon-900">
                                {formatEtb(msg.assistantResponse.priceInsight.highestPriceEtb)}
                              </p>
                            </div>
                            <div>
                              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500">
                                Max Savings
                              </p>
                              <p className="mt-0.5 font-mono text-sm font-bold text-brand-amber-dark">
                                {formatEtb(msg.assistantResponse.priceInsight.potentialSavingsEtb)}
                              </p>
                            </div>
                          </div>
                        )}

                        {msg.assistantResponse?.projectEstimate && (
                          <div className="mt-3 overflow-hidden rounded-2xl border border-carbon-900/15 bg-white shadow-xs">
                            <div className="flex items-center justify-between bg-carbon-900 px-4 py-2.5 text-white">
                              <p className="font-display text-xs font-bold">
                                Verified Cost Estimate (Code-Calculated)
                              </p>
                              <span className="rounded-full bg-brand-amber/20 px-2 py-0.5 font-mono text-[9px] font-bold text-brand-amber">
                                {msg.assistantResponse.projectEstimate.lines.length} items
                              </span>
                            </div>
                            <div className="divide-y divide-stone-100">
                              {msg.assistantResponse.projectEstimate.lines.map((line, li) => (
                                <div
                                  key={`${line.shopSlug}-${line.productName}-${li}`}
                                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {line.productImageUrl && (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img
                                        src={line.productImageUrl}
                                        alt={line.productName}
                                        className="h-9 w-11 shrink-0 rounded-lg border border-stone-200 object-cover"
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <p className="truncate font-semibold text-carbon-900">
                                        {line.quantity} × {line.productName}
                                      </p>
                                      <p className="truncate text-[11px] text-ink-500">
                                        {line.shopName} · {formatEtb(line.unitPriceEtb)} / {line.unit}
                                      </p>
                                    </div>
                                  </div>
                                  <p className="shrink-0 font-mono text-xs font-bold text-carbon-900">
                                    {formatEtb(line.lineTotalEtb)}
                                  </p>
                                </div>
                              ))}
                            </div>
                            <div className="space-y-1 border-t border-stone-200 bg-stone-50 px-4 py-3 text-xs">
                              <div className="flex justify-between text-ink-600">
                                <span>Items subtotal</span>
                                <span className="font-mono font-semibold text-carbon-900">
                                  {formatEtb(msg.assistantResponse.projectEstimate.subtotalEtb)}
                                </span>
                              </div>
                              <div className="flex justify-between text-ink-600">
                                <span>Delivery fee</span>
                                <span className="font-mono font-semibold text-carbon-900">
                                  {msg.assistantResponse.projectEstimate.deliveryFeeLabel}
                                </span>
                              </div>
                              <div className="flex justify-between border-t border-stone-200 pt-1.5 font-semibold text-carbon-900">
                                <span>Estimated total</span>
                                <span className="font-mono text-sm font-bold text-emerald-700">
                                  {msg.assistantResponse.projectEstimate.totalEtb !== null
                                    ? formatEtb(msg.assistantResponse.projectEstimate.totalEtb)
                                    : `${formatEtb(msg.assistantResponse.projectEstimate.subtotalEtb)} + delivery`}
                                </span>
                              </div>
                              <p className="pt-1 text-[10px] text-ink-500">
                                {msg.assistantResponse.projectEstimate.note}
                              </p>
                            </div>
                          </div>
                        )}

                        {msg.assistantResponse?.comparison &&
                          msg.assistantResponse.comparison.length > 0 &&
                          (() => {
                            const rows = msg.assistantResponse!.comparison;
                            const uniqueShops = new Set(
                              rows.map((r) => r.shopSlug || r.shopName),
                            );
                            const isSingleShop = uniqueShops.size === 1 && rows.length > 1;

                            if (isSingleShop) {
                              const lead = rows[0];
                              const hasCoords =
                                typeof lead.latitude === 'number' &&
                                typeof lead.longitude === 'number';
                              const mapsUrl = hasCoords
                                ? `https://www.openstreetmap.org/?mlat=${lead.latitude}&mlon=${lead.longitude}#map=15/${lead.latitude}/${lead.longitude}`
                                : null;
                              const embedSrc = hasCoords
                                ? `https://www.openstreetmap.org/export/embed.html?bbox=${(lead.longitude! - 0.015).toFixed(5)},${(lead.latitude! - 0.015).toFixed(5)},${(lead.longitude! + 0.015).toFixed(5)},${(lead.latitude! + 0.015).toFixed(5)}&layer=mapnik&marker=${lead.latitude!.toFixed(5)},${lead.longitude!.toFixed(5)}`
                                : null;

                              return (
                                <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
                                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 bg-stone-50/70 p-4">
                                    <div className="flex items-start gap-3">
                                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-white">
                                        {lead.logoUrl ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            src={lead.logoUrl}
                                            alt={lead.shopName}
                                            className="h-full w-full object-cover"
                                          />
                                        ) : (
                                          <StoreIcon className="h-5 w-5 text-carbon-800" />
                                        )}
                                      </div>
                                      <div>
                                        <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
                                          <p className="font-display text-sm font-bold text-carbon-900">
                                            {lead.shopName}
                                          </p>
                                          {lead.planTier === 'ENTERPRISE' && (
                                            <span className="rounded-full bg-carbon-900 px-2 py-0.5 font-mono text-[9px] font-bold text-brand-amber">
                                              Top 10%
                                            </span>
                                          )}
                                          {lead.planTier === 'PRO' && (
                                            <span className="rounded-full bg-brand-amber-soft px-2 py-0.5 font-mono text-[9px] font-bold text-brand-amber-dark">
                                              Top 25%
                                            </span>
                                          )}
                                        </div>
                                        <p className="mt-0.5 text-[11px] text-ink-500">
                                          {lead.address || lead.location || 'Location pending'}
                                          {typeof lead.distanceKm === 'number' && (
                                            <span className="ml-1.5 font-mono font-semibold text-emerald-700">
                                              · {lead.distanceKm} km away
                                            </span>
                                          )}
                                        </p>
                                        <p className="mt-0.5 font-mono text-[10px] text-ink-500">
                                          Delivery: {lead.deliveryFeeLabel ?? 'Unknown (Owner confirms)'}
                                        </p>
                                      </div>
                                    </div>
                                    {lead.shopSlug && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          selectShopForDirectQuote(
                                            lead.shopSlug!,
                                            lead.shopName,
                                            `Quote from ${lead.shopName}: `,
                                          )
                                        }
                                        className="rounded-lg bg-carbon-900 px-3 py-1.5 text-[11px] font-semibold text-brand-amber hover:bg-carbon-800"
                                      >
                                        Quote this shop
                                      </button>
                                    )}
                                  </div>

                                  <div className="border-b border-stone-200 px-3 pb-3">
                                    <SuppliersMap
                                      rows={[lead]}
                                      userCoords={userCoords}
                                      focusedKey={lead.shopSlug || lead.shopName}
                                      onQuoteShop={(r) => {
                                        if (!r.shopSlug) return;
                                        selectShopForDirectQuote(
                                          r.shopSlug,
                                          r.shopName,
                                          `Quote from ${r.shopName}: `,
                                        );
                                      }}
                                    />
                                  </div>

                                  <div className="divide-y divide-stone-100">
                                    {rows.map((row, i) => (
                                      <div
                                        key={`${row.productName}-${row.unit}-${i}`}
                                        className="flex items-center justify-between gap-3 px-4 py-2.5"
                                      >
                                        <div className="flex min-w-0 items-center gap-3">
                                          <span className="font-mono text-[10px] font-bold text-ink-400">
                                            #{i + 1}
                                          </span>
                                          {(row.productImageUrl || row.shopPhotoUrl) && (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                              src={row.productImageUrl || row.shopPhotoUrl!}
                                              alt={row.productName}
                                              className="h-10 w-12 shrink-0 rounded-lg border border-stone-200 object-cover"
                                            />
                                          )}
                                          <div className="min-w-0">
                                            <p className="truncate text-xs font-semibold text-carbon-900">
                                              {row.productName}
                                            </p>
                                            <p className="font-mono text-[10px] text-ink-500">
                                              {row.unit}
                                            </p>
                                          </div>
                                        </div>
                                        <div className="shrink-0 text-right">
                                          <p className="font-mono text-sm font-bold text-carbon-900">
                                            {formatEtb(row.priceEtb)}
                                          </p>
                                          <span
                                            className={`inline-block rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                              row.inStock
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-red-50 text-red-700'
                                            }`}
                                          >
                                            {row.inStock
                                              ? typeof row.stockQty === 'number'
                                                ? `In Stock (${row.stockQty})`
                                                : 'In Stock'
                                              : 'Out of Stock'}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>

                                  {mapsUrl && (
                                    <div className="border-t border-stone-100 bg-stone-50 px-4 py-2 text-[11px]">
                                      <a
                                        href={mapsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-semibold text-carbon-900 underline underline-offset-2 hover:text-brand-amber-dark"
                                      >
                                        View exact location on map →
                                      </a>
                                    </div>
                                  )}
                                </div>
                              );
                            }

                            return (
                              <div className="mt-3 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-500">
                                    {rows.length} Supplier Result{rows.length === 1 ? '' : 's'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setShowMaps((prev) => !prev)}
                                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-carbon-900 transition-colors hover:bg-stone-100"
                                  >
                                    {showMaps ? 'Hide Map' : 'Show Map'}
                                  </button>
                                </div>
                                {showMaps && (
                                  <SuppliersMap
                                    rows={rows}
                                    userCoords={userCoords}
                                    focusedKey={focusedPinByMsg[msg.id] ?? null}
                                    onSelectShop={(r) => {
                                      const key = r.shopSlug || r.shopName;
                                      setFocusedPinByMsg((prev) => ({
                                        ...prev,
                                        [msg.id]: key,
                                      }));
                                    }}
                                    onQuoteShop={(r) => {
                                      if (!r.shopSlug) return;
                                      selectShopForDirectQuote(
                                        r.shopSlug,
                                        r.shopName,
                                        `Quote ${r.productName} from ${r.shopName}`,
                                      );
                                    }}
                                  />
                                )}
                                {rows.map((row, i) => {
                                  const hasCoords =
                                    typeof row.latitude === 'number' &&
                                    typeof row.longitude === 'number';
                                  const mapsUrl = hasCoords
                                    ? `https://www.openstreetmap.org/?mlat=${row.latitude}&mlon=${row.longitude}#map=15/${row.latitude}/${row.longitude}`
                                    : null;
                                  const pinKey = row.shopSlug || row.shopName;
                                  const isPinActive = focusedPinByMsg[msg.id] === pinKey;

                                  return (
                                    <div
                                      key={i}
                                      className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition-colors ${
                                        isPinActive
                                          ? 'border-carbon-900 ring-2 ring-brand-amber/30'
                                          : 'border-stone-200'
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                                        <div className="flex items-start gap-3">
                                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-carbon-900 font-mono text-xs font-bold text-brand-amber">
                                            #{i + 1}
                                          </span>
                                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                                            {row.logoUrl ? (
                                              // eslint-disable-next-line @next/next/no-img-element
                                              <img
                                                src={row.logoUrl}
                                                alt={row.shopName}
                                                className="h-full w-full object-cover"
                                              />
                                            ) : (
                                              <StoreIcon className="h-5 w-5 text-carbon-800" />
                                            )}
                                          </div>
                                          {(row.productImageUrl || row.shopPhotoUrl) && (
                                            <div className="hidden h-12 w-16 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100 sm:block">
                                              {/* eslint-disable-next-line @next/next/no-img-element */}
                                              <img
                                                src={row.productImageUrl || row.shopPhotoUrl!}
                                                alt={row.productName}
                                                className="h-full w-full object-cover"
                                              />
                                            </div>
                                          )}
                                          <div>
                                            <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
                                              <p className="font-display text-sm font-bold text-carbon-900">
                                                {row.shopName}
                                              </p>
                                              {row.planTier === 'ENTERPRISE' && (
                                                <span className="rounded-full bg-carbon-900 px-2 py-0.5 font-mono text-[9px] font-bold text-brand-amber">
                                                  Top 10%
                                                </span>
                                              )}
                                              {row.planTier === 'PRO' && (
                                                <span className="rounded-full bg-brand-amber-soft px-2 py-0.5 font-mono text-[9px] font-bold text-brand-amber-dark">
                                                  Top 25%
                                                </span>
                                              )}
                                              {row.isCheapest && rows.length > 1 && (
                                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-800">
                                                  Cheapest
                                                </span>
                                              )}
                                            </div>
                                            <p className="text-xs text-ink-600">
                                              {row.productName} ·{' '}
                                              <span className="font-mono">{row.unit}</span>
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-ink-500">
                                              {row.address || row.location || 'Location pending'}
                                              {typeof row.distanceKm === 'number' && (
                                                <span className="ml-1.5 font-mono font-semibold text-emerald-700">
                                                  · {row.distanceKm} km away
                                                </span>
                                              )}
                                            </p>
                                          </div>
                                        </div>

                                        <div className="text-right">
                                          <p className="font-mono text-base font-bold text-carbon-900">
                                            {formatEtb(row.priceEtb)}
                                          </p>
                                          {typeof row.deltaFromLowestEtb === 'number' &&
                                            row.deltaFromLowestEtb > 0 && (
                                              <p className="font-mono text-[10px] text-ink-500">
                                                +{formatEtb(row.deltaFromLowestEtb)} vs lowest
                                              </p>
                                            )}
                                          <span
                                            className={`mt-1 inline-block rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                              row.inStock
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-red-50 text-red-700'
                                            }`}
                                          >
                                            {row.inStock
                                              ? typeof row.stockQty === 'number'
                                                ? `In Stock (${row.stockQty})`
                                                : 'In Stock'
                                              : 'Out of Stock'}
                                          </span>
                                          <p className="mt-1 font-mono text-[10px] text-ink-500">
                                            Delivery:{' '}
                                            {row.deliveryFeeLabel ?? 'Unknown (Owner confirms)'}
                                          </p>
                                          {typeof row.estimatedDeliveredTotalEtb === 'number' && (
                                            <p
                                              className={`mt-0.5 font-mono text-[10px] font-bold ${
                                                row.isBestDelivered
                                                  ? 'text-emerald-700'
                                                  : 'text-carbon-800'
                                              }`}
                                            >
                                              Delivered: {formatEtb(row.estimatedDeliveredTotalEtb)}
                                              {row.isBestDelivered ? ' (Best)' : ''}
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 bg-stone-50 px-4 py-2 text-[11px]">
                                        <div className="flex flex-wrap items-center gap-3">
                                          {hasCoords && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setFocusedPinByMsg((prev) => ({
                                                  ...prev,
                                                  [msg.id]: pinKey,
                                                }))
                                              }
                                              className="inline-flex items-center gap-1 font-semibold text-carbon-900 hover:text-brand-amber-dark"
                                            >
                                              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-carbon-900 font-mono text-[8px] font-bold text-brand-amber">
                                                {i + 1}
                                              </span>
                                              {isPinActive ? 'Pinned on map' : 'Show pin on map'}
                                            </button>
                                          )}
                                          {mapsUrl ? (
                                            <a
                                              href={mapsUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="font-medium text-ink-600 underline underline-offset-2 hover:text-carbon-900"
                                            >
                                              Open exact pin →
                                            </a>
                                          ) : (
                                            <span className="text-ink-500">
                                              Map pin not set yet
                                            </span>
                                          )}
                                        </div>
                                        {row.shopSlug && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              selectShopForDirectQuote(
                                                row.shopSlug!,
                                                row.shopName,
                                                `Quote ${row.productName} from ${row.shopName}`,
                                              )
                                            }
                                            className="rounded-lg bg-carbon-900 px-2.5 py-1 font-semibold text-brand-amber hover:bg-carbon-800"
                                          >
                                            Quote this shop
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}

                        {msg.assistantResponse?.followUpSuggestions &&
                          msg.assistantResponse.followUpSuggestions.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {msg.assistantResponse.followUpSuggestions.map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => void sendTextQuote(s, 'ask')}
                                  className="rounded-full border border-stone-200 bg-white px-3 py-1 text-[11px] font-medium text-ink-700 transition-colors hover:border-carbon-900 hover:bg-stone-50 hover:text-carbon-900"
                                >
                                  {s}
                                </button>
                              ))}
                            </div>
                          )}

                        {msg.assistantResponse &&
                          !msg.assistantResponse.onTopic && (
                            <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                              Shop-only guardrail active
                            </span>
                          )}

                        <div className="mt-2 flex items-center gap-1.5">
                          <CopyButton text={msg.text} />
                          {msg.error?.retryable && msg.error.retryText && (
                            <button
                              type="button"
                              onClick={() => void sendTextQuote(msg.error!.retryText!)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-navy-900 hover:bg-ice-100"
                            >
                              <RefreshIcon className="h-3.5 w-3.5" />
                              Retry
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {sending && (
                  <div className="animate-waga-fade-up flex items-center gap-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-carbon-900 font-display text-xs font-bold text-brand-amber">
                      W
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium text-ink-500">
                      <span className="flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-amber [animation-delay:-0.2s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-amber [animation-delay:-0.1s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-amber" />
                      </span>
                      Searching suppliers and calculating prices...
                    </div>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>
            </main>

            {/* Flat Seamless Bottom Composer Dock (no white gradient) */}
            <div className="shrink-0 border-t border-stone-200/70 bg-[#f9f6f0] px-3 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3 sm:pb-4">
              {composer}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
