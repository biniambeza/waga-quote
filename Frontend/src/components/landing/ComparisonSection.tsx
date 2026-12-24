import Image from 'next/image';
import { BUSINESS_RULES, COMPARISON_ROWS } from '@/data/landing';
import { CheckCircleIcon } from '@/components/ui/Icons';

export function ComparisonSection() {
  return (
    <section
      id="comparison"
      className="bg-dark-grid bg-carbon-950 py-20 text-white lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber">
              Why Suppliers Switch
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
              Faster Than Manual Quotes.
              <br />
              Safer Than Generic AI.
            </h2>

            <div className="mt-7 overflow-hidden rounded-2xl border border-white/15 bg-carbon-900">
              <div className="grid grid-cols-2 border-b border-white/10 bg-carbon-800/80 px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">
                <span className="text-stone-400">Today, by hand</span>
                <span className="text-brand-amber">With WagaQuote AI</span>
              </div>
              <div className="divide-y divide-white/10">
                {COMPARISON_ROWS.map((row) => (
                  <div
                    key={row.hand}
                    className="grid grid-cols-2 gap-4 px-5 py-4 text-sm"
                  >
                    <span className="text-stone-400">{row.hand}</span>
                    <span className="font-medium text-white">{row.waga}</span>
                  </div>
                ))}
              </div>
            </div>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {BUSINESS_RULES.map((rule) => (
                <li
                  key={rule}
                  className="flex items-start gap-2.5 text-xs text-stone-300"
                >
                  <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-white/15 shadow-2xl">
              <div className="relative aspect-[4/3] w-full">
                <Image
                  src="/images/materials-depot.jpg"
                  alt="Organized construction materials warehouse"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-carbon-950/75 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 rounded-xl border border-white/15 bg-carbon-950/85 p-3.5 backdrop-blur-sm">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-brand-amber">
                    Real Supplier Guarantee
                  </p>
                  <p className="mt-1 text-xs text-stone-200">
                    Every quote snapshots the exact unit price and updated date.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
