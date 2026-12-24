'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';
import type {
  AuthUser,
  CreateQuoteResponse,
  DeliveryMethod,
  Order,
  PublicShopSummary,
  Quote,
} from '@/lib/types';
import { BrandLogo } from '@/components/ui/BrandLogo';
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

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  isVoice?: boolean;
  response?: CreateQuoteResponse;
  error?: { message: string; retryable: boolean; retryText?: string };
}

interface StarterPrompt {
  title: string;
  prompt: string;
  tag: string;
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    title: 'Mixed material quote',
    prompt: '20 bags Dangote cement and 10 pcs rebar 12mm',
    tag: 'English',
  },
  {
    title: 'በአማርኛ ይጠይቁ',
    prompt: '20 ከረጢት ዳንጎቴ ሲሚንቶ እና 10 ባለ 12 ብረት',
    tag: 'አማርኛ',
  },
  {
    title: 'Unit strictness check',
    prompt: '10 quintal Dangote cement',
    tag: 'Unit Rule',
  },
  {
    title: 'Discount escalation test',
    prompt: 'Give me a discount on 50 blocks 20cm',
    tag: 'Owner Rule',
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

      {quote && (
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

            <div className="mt-3 space-y-2 rounded-xl bg-ice-50/80 p-4 text-xs">
              <div className="flex justify-between text-ink-600">
                <span>Items subtotal</span>
                <span className="font-semibold tabular-nums text-navy-900">
                  {formatEtb(quote.subtotal)}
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

            {quote.itemsJson.length > 0 && <OrderConfirmPanel quoteId={quote.id} />}
          </div>
        </div>
      )}
    </div>
  );
}

export function QuoteChatbot({ initialShopSlug }: { initialShopSlug?: string }) {
  const [shops, setShops] = useState<PublicShopSummary[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>(
    initialShopSlug || 'addis-build-supply',
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [history, setHistory] = useState<Quote[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const activeShop = shops.find((s) => s.slug === selectedShop);
  const isEmpty = messages.length === 0;

  useEffect(() => {
    setUser(getStoredUser());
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
    setMessages([]);
    setInput('');
    setMicError(null);
    setMobileDrawerOpen(false);
    textareaRef.current?.focus();
  }

  function loadHistoryQuote(quote: Quote) {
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

  async function sendTextQuote(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const lastAgent = [...messages]
      .reverse()
      .find((m) => m.sender === 'agent' && m.response);
    const pendingClarification =
      lastAgent?.response?.status === 'NEEDS_CLARIFICATION' &&
      lastAgent.response.quote?.rawRequest
        ? lastAgent.response.quote.rawRequest
        : null;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: trimmed },
    ]);
    setInput('');
    setSending(true);
    setMicError(null);

    try {
      const response = await api.createQuote(
        pendingClarification
          ? {
              request: pendingClarification,
              clarifications: [trimmed],
              shopSlug: selectedShop,
            }
          : {
              request: trimmed,
              shopSlug: selectedShop,
            },
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'agent',
          text: response.message || 'Here is your calculated quote.',
          response,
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
          const response = await api.createVoiceQuote({
            audioBase64,
            mimeType: actualMime,
            shopSlug: selectedShop,
          });
          setMessages((prev) => [
            ...prev.map((m) =>
              m.id === placeholderId && response.transcript
                ? { ...m, text: response.transcript }
                : m,
            ),
            {
              id: `a-${Date.now()}`,
              sender: 'agent',
              text: response.message || 'Here is your quote from your voice message.',
              response,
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
    <div className="flex h-full flex-col bg-ice-50/90 text-navy-900">
      {/* Sidebar header */}
      <div className="flex h-14 items-center justify-between px-4">
        <BrandLogo />
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setMobileDrawerOpen(false);
          }}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-ink-500 transition-colors hover:bg-ice-200/60 hover:text-navy-900"
        >
          <PanelLeftIcon className="hidden h-4 w-4 md:block" />
          <CloseIcon className="h-4 w-4 md:hidden" />
        </button>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={startNewChat}
          className="flex w-full items-center gap-2 rounded-xl border border-ice-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-navy-900 shadow-sm transition-all hover:border-navy-700/30 hover:bg-ice-50"
        >
          <PlusIcon className="h-4 w-4 text-navy-900" />
          New quote
        </button>
      </div>

      {/* Active Shop Selector */}
      <div className="px-3 pb-3">
        <label className="mb-1.5 block px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
          Price List Shop
        </label>
        <div className="relative flex items-center rounded-xl border border-ice-200 bg-white px-3 py-2 shadow-xs">
          <StoreIcon className="mr-2 h-4 w-4 shrink-0 text-navy-700" />
          <select
            aria-label="Select shop"
            value={selectedShop}
            onChange={(e) => setSelectedShop(e.target.value)}
            className="w-full appearance-none bg-transparent text-xs font-semibold text-navy-900 focus:outline-none"
          >
            {shops.length > 0 ? (
              shops.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))
            ) : (
              <option value="addis-build-supply">Addis Build Supply</option>
            )}
          </select>
        </div>
      </div>

      {/* History */}
      <div className="flex-1 overflow-y-auto px-3 py-1">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
            Recent Quotes
          </span>
          <ClockIcon className="h-3.5 w-3.5 text-ink-500" />
        </div>

        {!user ? (
          <div className="rounded-xl border border-dashed border-ice-200 bg-white/70 p-3.5 text-[11px] leading-relaxed text-ink-600">
            <p className="font-semibold text-navy-900">Guest mode active</p>
            <p className="mt-1">
              Request quotes freely with no sign-up. Sign in to save quote history.
            </p>
            <div className="mt-3 flex gap-2">
              <Link
                href="/login"
                className="rounded-full bg-navy-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-navy-800"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-full border border-ice-200 bg-white px-3 py-1 text-[11px] font-semibold text-navy-900 hover:bg-ice-50"
              >
                Register
              </Link>
            </div>
          </div>
        ) : history.length === 0 ? (
          <p className="px-2 py-4 text-xs text-ink-500">
            No saved quotes yet. Your quotes will show up here.
          </p>
        ) : (
          <ul className="space-y-1">
            {history.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => loadHistoryQuote(q)}
                  className="w-full rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white hover:shadow-xs"
                >
                  <p className="truncate font-ethiopic text-xs font-medium text-navy-900">
                    {q.rawRequest}
                  </p>
                  <p className="mt-0.5 flex items-center justify-between text-[10px] text-ink-500">
                    <span>{formatDate(q.createdAt)}</span>
                    <span className="font-semibold tabular-nums text-ink-700">
                      {formatEtb(q.subtotal)}
                    </span>
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Sidebar footer */}
      <div className="border-t border-ice-200/80 p-3">
        <div className="flex flex-col gap-1 text-xs font-medium text-ink-700">
          <Link
            href="/order"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-white hover:text-navy-900"
          >
            <CheckCircleIcon className="h-4 w-4 text-ink-500" />
            Track Order
          </Link>
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-white hover:text-navy-900"
          >
            <StoreIcon className="h-4 w-4 text-ink-500" />
            {user?.role === 'SHOP_OWNER' || user?.role === 'ADMIN'
              ? 'Shop Dashboard'
              : 'Open Your Shop'}
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-white hover:text-navy-900"
          >
            <HomeIcon className="h-4 w-4 text-ink-500" />
            Back to Home
          </Link>
        </div>

        {user && (
          <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-white px-2.5 py-2 ring-1 ring-ice-200">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-navy-900">
                {user.name}
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-ink-500">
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
        className={`relative rounded-[26px] border bg-white p-2 shadow-[0_10px_36px_-14px_rgba(11,32,58,0.16)] transition-all ${
          recording
            ? 'border-red-300 ring-4 ring-red-100/70'
            : 'border-ice-200 focus-within:border-navy-700/40 focus-within:ring-4 focus-within:ring-ice-100'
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
              Stop &amp; Quote
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask in English or አማርኛ — e.g. 20 bags Dangote cement, 10 pcs rebar 12mm…"
              className="max-h-40 w-full resize-none bg-transparent px-4 pt-2.5 pb-1 font-ethiopic text-[15px] leading-relaxed text-navy-900 placeholder:text-ink-500/70 focus:outline-none"
            />
            <div className="flex items-center justify-between px-2 pb-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  disabled={sending}
                  aria-label="Record voice request"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ice-200 bg-ice-50 px-3 text-xs font-semibold text-navy-900 transition-colors hover:bg-ice-100 disabled:opacity-50"
                >
                  <MicIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Voice</span>
                </button>
                <span className="hidden text-[11px] text-ink-500 sm:inline">
                  Shift+Enter for new line
                </span>
              </div>

              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-white transition-all hover:bg-navy-800 disabled:bg-ice-200 disabled:text-ink-500"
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
    <div className="flex h-screen w-full overflow-hidden bg-white">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-ice-200 transition-all duration-200 md:block ${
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
            className="absolute inset-0 bg-navy-950/40 backdrop-blur-xs"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-ice-200 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Minimal AI Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-ice-200/70 bg-white/90 px-3 backdrop-blur-md sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-ink-600 hover:bg-ice-100 hover:text-navy-900 md:hidden"
            >
              <PanelLeftIcon className="h-4 w-4" />
            </button>
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="hidden rounded-lg p-2 text-ink-600 hover:bg-ice-100 hover:text-navy-900 md:inline-flex"
              >
                <PanelLeftIcon className="h-4 w-4" />
              </button>
            )}

            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-sm font-semibold text-navy-900">
                {activeShop?.name ?? 'Addis Build Supply'}
              </span>
              <span className="hidden rounded-full bg-ice-100 px-2.5 py-0.5 text-[10px] font-semibold text-ink-700 sm:inline">
                EN · አማርኛ
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isEmpty && (
              <button
                type="button"
                onClick={startNewChat}
                className="inline-flex items-center gap-1 rounded-full border border-ice-200 px-3 py-1.5 text-xs font-semibold text-navy-900 transition-colors hover:bg-ice-50"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>
            )}
            <Link
              href={user ? '/dashboard' : '/login'}
              className="rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-navy-800"
            >
              {user ? 'Dashboard' : 'Sign In'}
            </Link>
          </div>
        </header>

        {/* Scrollable Thread or Centered Empty State */}
        {isEmpty ? (
          <main className="bg-blueprint-grid flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-10">
            <div className="w-full max-w-3xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-white shadow-lg">
                <SparklesIcon className="h-6 w-6" />
              </div>

              <h1 className="mt-5 font-serif text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                What materials do you need today?
              </h1>
              <p className="mt-2 font-ethiopic text-sm text-ink-600 sm:text-base">
                በአማርኛ ወይም በእንግሊዝኛ ይጻፉ — ወይም በድምጽ ይናገሩ።
              </p>

              {/* Centered Composer */}
              <div className="mt-8 text-left">{composer}</div>

              {/* 2×2 Prompt Starter Cards */}
              <div className="mx-auto mt-6 grid max-w-2xl gap-2.5 text-left sm:grid-cols-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.prompt}
                    type="button"
                    onClick={() => void sendTextQuote(item.prompt)}
                    className="group rounded-2xl border border-ice-200 bg-white/90 p-3.5 transition-all hover:border-navy-700/35 hover:bg-white hover:shadow-[var(--shadow-soft)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-navy-900">
                        {item.title}
                      </span>
                      <span className="rounded-full bg-ice-100 px-2 py-0.5 text-[10px] font-semibold text-ink-600">
                        {item.tag}
                      </span>
                    </div>
                    <p className="mt-1.5 font-ethiopic text-xs text-ink-600 group-hover:text-navy-900">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </main>
        ) : (
          <>
            <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
              <div className="mx-auto max-w-3xl space-y-7">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`animate-waga-fade-up flex ${
                      msg.sender === 'user' ? 'justify-end' : 'justify-start gap-3.5'
                    }`}
                  >
                    {msg.sender === 'agent' && (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white shadow-xs">
                        <SparklesIcon className="h-4 w-4" />
                      </div>
                    )}

                    {msg.sender === 'user' ? (
                      <div className="max-w-[85%] rounded-3xl bg-ice-100 px-4 py-3 text-[15px] leading-relaxed text-navy-900 sm:max-w-[75%]">
                        {msg.isVoice && (
                          <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-navy-700">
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

                        {msg.response && (
                          <QuoteReceipt
                            response={msg.response}
                            onClarify={(itemText) => {
                              setInput(`For ${itemText}: `);
                              textareaRef.current?.focus();
                            }}
                          />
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
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white">
                      <SparklesIcon className="h-4 w-4 animate-pulse" />
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium text-ink-500">
                      <span className="flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy-700 [animation-delay:-0.2s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy-700 [animation-delay:-0.1s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy-700" />
                      </span>
                      Extracting items &amp; checking live shop prices…
                    </div>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>
            </main>

            {/* Docked Floating Bottom Composer */}
            <div className="shrink-0 bg-gradient-to-t from-white via-white to-white/80 px-4 pb-4 pt-2 sm:px-6">
              {composer}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
