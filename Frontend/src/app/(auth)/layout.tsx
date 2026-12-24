import Image from 'next/image';
import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { CheckCircleIcon, SparklesIcon } from '@/components/ui/Icons';

const SUPPLIER_FEATURES = [
  '1 dedicated dashboard for every registered construction shop.',
  'AI parses text & voice requests in Amharic and English.',
  'Code calculates exact ETB prices with strict unit matching.',
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-stone-100 lg:grid-cols-12">
      {/* Bold Carbon Obsidian Left Panel */}
      <aside className="bg-dark-grid relative hidden flex-col justify-between overflow-hidden bg-carbon-950 p-10 text-white lg:col-span-5 lg:flex xl:p-14">
        <Image
          src="/images/construction-frame.jpg"
          alt="Construction building steel and concrete frame"
          fill
          priority
          sizes="42vw"
          className="object-cover opacity-15 mix-blend-luminosity"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-carbon-950/95 via-carbon-950/90 to-carbon-900/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-brand-amber/20 blur-[100px]"
        />

        <div className="relative z-10">
          <BrandLogo inverted />
        </div>

        <div className="relative z-10 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-200">
                Real Supplier AI Engine
              </span>
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold leading-[1.12] tracking-tight text-white">
              Built for Real
              <span className="block text-brand-amber">Construction Suppliers.</span>
            </h2>
          </div>

          <ul className="space-y-3 text-sm text-stone-300">
            {SUPPLIER_FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-amber" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Live AI Extraction Micro-Card */}
          <div className="rounded-2xl border border-white/10 bg-carbon-900/90 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-brand-amber">
                <SparklesIcon className="h-3.5 w-3.5" />
                Gemini Extraction
              </span>
              <span className="font-mono text-[10px] text-emerald-400">
                ● ACTIVE
              </span>
            </div>
            <p className="mt-2 font-ethiopic text-xs text-stone-200">
              “15 ከረጢት ሲሚንቶ እና 8 ባለ 12 ብረት”
            </p>
            <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-[11px]">
              <span className="text-stone-400">Matched Catalog SKUs</span>
              <span className="font-bold text-white">2 / 2 · Verified</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 pt-5 font-mono text-[11px] leading-relaxed text-stone-400">
          Buyers can quote as guests anytime. Accounts unlock saved history or your
          own construction shop dashboard.
        </div>
      </aside>

      {/* Warm Concrete Right Form Column */}
      <div className="bg-blueprint-grid flex flex-col justify-between px-4 py-8 sm:px-8 lg:col-span-7 lg:px-14 lg:py-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandLogo />
          </div>
          <Link
            href="/"
            className="ml-auto rounded-lg border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-carbon-900 shadow-xs transition-colors hover:border-carbon-900 hover:bg-stone-50"
          >
            ← Back to Home
          </Link>
        </div>

        <main className="mx-auto my-8 w-full max-w-md">{children}</main>

        <footer className="text-center font-mono text-[11px] text-ink-500">
          © 2026 WagaQuote · Construction Supplier AI · Email OTP Verified
        </footer>
      </div>
    </div>
  );
}
