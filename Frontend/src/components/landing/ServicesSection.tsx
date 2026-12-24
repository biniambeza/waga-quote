import { ButtonLink } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  MicIcon,
  StoreIcon,
} from '@/components/ui/Icons';

const SUPPLIER_PERKS = [
  'One dedicated dashboard strictly isolated to your shop.',
  'Manage products, Amharic aliases, units, and live ETB prices.',
  'Approve or reject customer orders with mandatory reason.',
  'Answer unknown-item & discount escalations manually.',
];

const BUYER_PERKS = [
  'Ask by typing or speaking (voice) in Amharic or English.',
  'Get instant quotes from real construction supplier price lists.',
  'No account required — optional sign-in saves quote history.',
  'Track every order status anytime with a WQ-XXXXXX code.',
];

export function ServicesSection() {
  return (
    <section className="bg-stone-50 py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
            Two-Sided Supplier Platform
          </span>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-carbon-900 sm:text-4xl">
            Built for Construction Shops.
            <br />
            Effortless for Buyers.
          </h2>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* Card 1: For Shops (highlighted dark carbon + amber) */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-carbon-800 bg-carbon-900 p-8 text-white shadow-[var(--shadow-card)] sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-amber/20 blur-3xl"
            />
            <div className="relative">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-amber text-carbon-950">
                <StoreIcon className="h-6 w-6" />
              </div>
              <p className="mt-5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-amber">
                For Material Suppliers
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Register Your Shop
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-stone-300">
                Turn your static price sheet into a 24/7 AI quoting desk. Each registered
                shop receives its own single owner dashboard secured by email OTP.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-stone-200">
                {SUPPLIER_PERKS.map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5">
                    <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-amber" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/register" variant="amber" size="lg">
                Register Your Shop
                <ArrowRightIcon className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/login" variant="light" size="lg">
                Owner Login
              </ButtonLink>
            </div>
          </div>

          {/* Card 2: For Buyers (crisp stone white) */}
          <div className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-8 shadow-[var(--shadow-soft)] sm:p-10">
            <div>
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-carbon-900 ring-1 ring-stone-200">
                <MicIcon className="h-6 w-6 text-brand-amber-dark" />
              </div>
              <p className="mt-5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500">
                For Contractors &amp; Buyers
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold text-carbon-900 sm:text-3xl">
                Ask by Text or Voice
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-600">
                Skip slow phone calls and manual spreadsheets. Tell the AI what you need
                in English or Amharic — get an itemized quote in seconds.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-ink-700">
                {BUYER_PERKS.map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5">
                    <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/chat" variant="primary" size="lg">
                Open AI Quote Chat
                <ArrowRightIcon className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/order" variant="secondary" size="lg">
                Track Order
              </ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
