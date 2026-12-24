import Image from 'next/image';
import { ButtonLink } from '@/components/ui/Button';
import { ArrowRightIcon, StoreIcon } from '@/components/ui/Icons';

export function CtaBanner() {
  return (
    <section className="bg-stone-50 py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-carbon-800 bg-carbon-900 text-white shadow-[var(--shadow-card)]">
          <Image
            src="/images/construction-frame.jpg"
            alt="Reinforced concrete building frame"
            fill
            sizes="(max-width: 1200px) 100vw, 1152px"
            className="object-cover opacity-25 mix-blend-luminosity"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-carbon-950 via-carbon-900/90 to-carbon-900/60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full bg-brand-amber/25 blur-3xl"
          />

          <div className="relative grid items-center gap-8 px-6 py-14 sm:px-10 md:grid-cols-12 md:px-14 md:py-16">
            <div className="md:col-span-8">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber">
                Ready in Minutes
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
                Register Your Construction Supply Shop Today
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-300 sm:text-base">
                Verify your email with a 6-digit OTP, launch your single dedicated shop
                dashboard, and let buyers request quotes by voice or text right away.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 md:col-span-4 md:justify-end">
              <ButtonLink href="/register" variant="amber" size="lg">
                <StoreIcon className="h-4 w-4" />
                Register Shop
                <ArrowRightIcon className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/chat" variant="light" size="lg">
                Try AI Chat
              </ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
