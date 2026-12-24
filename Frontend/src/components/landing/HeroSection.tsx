import Image from 'next/image';
import { ButtonLink } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  MicIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StoreIcon,
} from '@/components/ui/Icons';

const HERO_STATS = [
  { value: '12', label: 'Verified SKUs Indexed', accent: true },
  { value: 'EN / አማ', label: 'Text & Voice AI', accent: false },
  { value: '1 : 1', label: 'Shop to Dashboard', accent: false },
  { value: '0%', label: 'Hallucinated Prices', accent: true },
];

export function HeroSection() {
  return (
    <section
      id="home"
      className="bg-dark-grid relative overflow-hidden bg-carbon-950 text-white"
    >
      {/* Subtle architectural backdrop photo */}
      <Image
        src="/images/hero-construction.jpg"
        alt="Modern reinforced concrete building structure"
        fill
        priority
        sizes="100vw"
        className="object-cover object-right opacity-20 mix-blend-luminosity"
      />
      {/* Directional dark scrim + warm safety-amber radial glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-carbon-950 via-carbon-950/92 to-carbon-950/55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-0 h-[480px] w-[480px] rounded-full bg-brand-amber/15 blur-[120px]"
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 md:pb-20 md:pt-22 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left: High-impact Construction Supplier AI pitch */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 backdrop-blur-sm">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-200">
                Construction Supplier AI · Addis Ababa
              </span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[56px]">
              Real Material Shops.
              <span className="block text-brand-amber">Instant AI Quotes.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-300 sm:text-[17px]">
              Register your construction supply business and get a dedicated AI quoting
              agent that handles <strong className="text-white">text &amp; voice</strong>{' '}
              requests in English and{' '}
              <span className="font-ethiopic font-medium text-white">አማርኛ</span> —
              grounded strictly in your real price list.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <ButtonLink href="/register" variant="amber" size="lg">
                <StoreIcon className="h-4 w-4" />
                Register Your Shop
                <ArrowRightIcon className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/chat" variant="light" size="lg">
                <MicIcon className="h-4 w-4 text-brand-amber" />
                Try AI Quote Chat
              </ButtonLink>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheckIcon className="h-4 w-4 text-emerald-400" />
                Strict unit lock (50 kg ≠ quintal)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <SparklesIcon className="h-4 w-4 text-brand-amber" />
                AI extracts · Code calculates
              </span>
            </div>
          </div>

          {/* Right: Live AI Supplier Engine Terminal Card */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-white/15 bg-carbon-900/95 shadow-2xl backdrop-blur-md">
              {/* Terminal bar */}
              <div className="flex items-center justify-between border-b border-white/10 bg-carbon-950/80 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-amber" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
                  waga-ai · live pipeline
                </span>
              </div>

              <div className="space-y-4 p-5 sm:p-6">
                {/* Step 1: Voice / Text Input */}
                <div className="rounded-2xl border border-white/10 bg-carbon-800/80 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-brand-amber">
                      01 · Buyer Voice / Text Input
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-amber/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-brand-amber">
                      <MicIcon className="h-3 w-3" />
                      AM + EN
                    </span>
                  </div>
                  <p className="mt-2 font-ethiopic text-sm font-medium text-white">
                    “20 ከረጢት ዳንጎቴ ሲሚንቶ እና 10 pcs rebar 12mm”
                  </p>
                </div>

                {/* Step 2: AI Match */}
                <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
                      02 · Gemini Extracted · Real Shop Matched
                    </span>
                    <span className="font-mono text-[10px] text-emerald-300">
                      ✓ 2/2 SKU LOCK
                    </span>
                  </div>

                  <div className="mt-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5">
                      <div>
                        <p className="font-semibold text-white">Dangote OPC Cement</p>
                        <p className="font-mono text-[10px] text-stone-400">
                          20 × 50 KG BAG · 950 ETB
                        </p>
                      </div>
                      <span className="font-mono font-bold text-brand-amber">
                        19,000 ETB
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          Rebar 12mm (Deformed Steel)
                        </p>
                        <p className="font-mono text-[10px] text-stone-400">
                          10 × 12 M BAR · 1,250 ETB
                        </p>
                      </div>
                      <span className="font-mono font-bold text-brand-amber">
                        12,500 ETB
                      </span>
                    </div>
                  </div>
                </div>

                {/* Step 3: Code Output */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-amber/30 bg-brand-amber/10 px-4 py-3.5">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-stone-300">
                      Subtotal (Code-Calculated)
                    </p>
                    <p className="font-mono text-xl font-bold text-white">
                      31,500 ETB
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                      Delivery Fee
                    </p>
                    <p className="font-mono text-xs font-semibold text-brand-amber">
                      TBD · Owner confirms
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* High-contrast metrics bar */}
        <div className="mt-14 grid grid-cols-2 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-carbon-900/90 md:grid-cols-4 md:divide-x md:divide-y-0">
          {HERO_STATS.map((stat) => (
            <div key={stat.label} className="px-5 py-5 text-center md:text-left">
              <p
                className={`font-display text-2xl font-bold tracking-tight sm:text-3xl ${
                  stat.accent ? 'text-brand-amber' : 'text-white'
                }`}
              >
                {stat.value}
              </p>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-stone-400">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
