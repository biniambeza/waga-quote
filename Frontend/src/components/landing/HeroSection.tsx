import Image from 'next/image';
import Link from 'next/link';

export function HeroSection() {
  return (
    <section
      id="home"
      className="relative flex min-h-screen items-center overflow-hidden border-b border-white/10 bg-carbon-950 text-white"
    >
      {/* Full-bleed construction materials store background */}
      <Image
        src="/images/hero-store-bg.jpg"
        alt="Modern construction materials supply store stocked with cement bags, steel rebar, hollow blocks, roofing sheets, and paint"
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />

      {/* Flat translucent dark overlay for clean readability (no gradient) */}
      <div aria-hidden="true" className="absolute inset-0 bg-carbon-950/68" />

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pb-24 sm:pt-36 md:pb-28 md:pt-40 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-amber">
            Addis Ababa · Demo Using Sample Shop Catalogs
          </p>

          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Verified material quotes, in seconds.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-200 sm:text-lg">
            Ask in English or{' '}
            <span className="font-ethiopic text-white">አማርኛ</span> by text or
            voice. Compare prices from sample Addis Ababa supplier catalogs,
            pin every yard on the map, and send clean quotes directly to shops.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
            <Link
              href="/chat"
              className="inline-flex w-full items-center justify-center rounded-xl bg-brand-amber px-7 py-3.5 text-sm font-bold text-carbon-950 transition-colors hover:bg-brand-amber-dark hover:text-white sm:w-auto"
            >
              Open Quote Chat
            </Link>
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center rounded-xl border border-white/30 bg-carbon-950/50 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white hover:bg-carbon-950/80 sm:w-auto"
            >
              Sign In
            </Link>
          </div>

          <div className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/20 pt-6">
            <div>
              <p className="font-display text-2xl font-bold text-white">10+</p>
              <p className="mt-0.5 text-xs text-stone-300">Sample demo yards</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-white">EN / አማ</p>
              <p className="mt-0.5 text-xs text-stone-300">Text &amp; voice</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-brand-amber">0%</p>
              <p className="mt-0.5 text-xs text-stone-300">Invented prices</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
