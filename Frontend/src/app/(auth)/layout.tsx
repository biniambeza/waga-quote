import Image from 'next/image';
import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';

const POINTS = [
  'Sign in once to compare prices, save quotes, or manage your shops.',
  'Want to register a shop? Sign in first, then add your shop from your dashboard.',
  'Every price, stock count, and quote comes from real supplier catalogs.',
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-[#f9f6f0] lg:grid-cols-12">
      {/* Left: Clean full-bleed architectural photo panel (no gradients) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-carbon-950 p-10 text-white lg:col-span-5 lg:flex xl:p-14">
        <Image
          src="/images/hero-store-bg.jpg"
          alt="Modern construction materials supply store"
          fill
          priority
          sizes="42vw"
          className="object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-carbon-950/72" />

        <div className="relative z-10">
          <BrandLogo inverted />
        </div>

        <div className="relative z-10 max-w-sm space-y-6">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-amber">
            WagaQuote Account
          </p>
          <h2 className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-white">
            One account for buyers and suppliers.
          </h2>
          <ul className="space-y-3 text-sm leading-relaxed text-stone-200">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-amber" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 border-t border-white/15 pt-5 font-mono text-[11px] text-stone-300">
          Addis Ababa · Construction Supply Network
        </p>
      </aside>

      {/* Right: Clean flat form canvas */}
      <div className="flex flex-col justify-between px-4 py-8 sm:px-8 lg:col-span-7 lg:px-14 lg:py-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandLogo />
          </div>
          <Link
            href="/"
            className="ml-auto rounded-lg border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-carbon-900 transition-colors hover:border-carbon-900"
          >
            Back to Home
          </Link>
        </div>

        <main className="mx-auto my-8 w-full max-w-md">{children}</main>

        <footer className="text-center font-mono text-[11px] text-ink-500">
          2026 WagaQuote · Email OTP Verified
        </footer>
      </div>
    </div>
  );
}
