'use client';

import { useState } from 'react';
import type { ShopCredentials } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  ShieldCheckIcon,
} from '@/components/ui/Icons';

interface ShopCredentialsModalProps {
  shopName: string;
  credentials: ShopCredentials;
  continueLabel: string;
  onContinue: () => void;
}

export function ShopCredentialsModal({
  shopName,
  credentials,
  continueLabel,
  onContinue,
}: ShopCredentialsModalProps) {
  const [copiedField, setCopiedField] = useState<'u' | 'p' | null>(null);

  async function copy(text: string, field: 'u' | 'p') {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures in restricted browsers.
    }
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-carbon-950/70 backdrop-blur-xs" />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-carbon-900 via-brand-amber to-emerald-500" />
        <div className="p-6 sm:p-7">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-carbon-900 text-brand-amber">
            <ShieldCheckIcon className="h-6 w-6" />
          </div>

          <h2 className="mt-4 font-display text-2xl font-bold text-carbon-900">
            Save Your Shop Login
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
            <strong>{shopName}</strong> has its own dedicated login (separate from your
            personal user login). Copy these credentials now — you can change the password
            later in Dashboard → Security.
          </p>

          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5">
              <div>
                <p className="font-mono text-[9px] font-semibold uppercase tracking-wider text-ink-500">
                  Shop Username
                </p>
                <p className="font-mono text-sm font-bold text-carbon-900">
                  {credentials.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copy(credentials.username, 'u')}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-carbon-900 hover:bg-stone-100"
              >
                {copiedField === 'u' ? (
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
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-amber/40 bg-brand-amber-soft/40 px-3.5 py-2.5">
              <div>
                <p className="font-mono text-[9px] font-semibold uppercase tracking-wider text-brand-amber-dark">
                  Temporary Shop Password
                </p>
                <p className="font-mono text-sm font-bold text-carbon-900">
                  {credentials.password}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copy(credentials.password, 'p')}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-amber/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-carbon-900 hover:bg-stone-50"
              >
                {copiedField === 'p' ? (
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
            </div>
          </div>

          <Button
            type="button"
            variant="amber"
            size="lg"
            className="mt-6 w-full"
            onClick={onContinue}
          >
            {continueLabel}
            <ArrowRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
