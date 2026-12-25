import Link from 'next/link';

const PLANS = [
  {
    name: 'Starter',
    price: 'FREE',
    subtitle: 'Standard search listing',
    featured: false,
    cta: 'Start Free',
    features: [
      'Up to 25 catalog products with stock status',
      '100 AI quotes / month (Amharic & English)',
      'Standard placement in buyer search results',
      'Dedicated shop link & owner dashboard',
    ],
  },
  {
    name: 'Pro Supplier',
    price: '1,500 ETB/mo',
    subtitle: 'Top 25% · Boosted above Starter shops',
    featured: true,
    cta: 'Choose Pro Supplier',
    features: [
      'Unlimited AI text & voice quotes every month',
      'Boosted into the Top 25% of buyer searches',
      'Up to 500 products with SKU & stock tracking',
      'Add multiple shops under one owner account',
      'Logo, yard photos, map pin & verified badge',
    ],
  },
  {
    name: 'Enterprise Yard',
    price: '4,500 ETB/mo',
    subtitle: 'Top 10% · #1 priority zone',
    featured: false,
    cta: 'Choose Enterprise',
    features: [
      'Unlimited products & unlimited AI quotes',
      'Pinned in the Top 10% of every buyer search',
      'Unlimited shops managed from one dashboard',
      'Priority onboarding & analytics dashboard',
      'Chapa verified supplier seal & support',
    ],
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="border-b border-stone-200 bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
            Price Plans
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-carbon-900">
            Simple monthly pricing for suppliers.
          </h2>
          <p className="mt-2 text-sm text-ink-600">
            Free for buyers. Suppliers pick a growth tier — demo checkout runs in
            Chapa Test Mode (no real money charged).
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col rounded-2xl border p-7 ${
                plan.featured
                  ? 'border-amber-400 bg-amber-50/60 ring-1 ring-amber-300/60'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-carbon-900">
                  {plan.name}
                </h3>
                {plan.featured && (
                  <span className="rounded-full bg-carbon-900 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-brand-amber">
                    Popular
                  </span>
                )}
              </div>

              <p className="mt-2 font-mono text-2xl font-bold text-carbon-900">
                {plan.price}
              </p>

              <div
                className={`mt-4 rounded-lg px-3 py-2 text-xs font-medium text-carbon-900 ${
                  plan.featured ? 'bg-white' : 'bg-stone-50'
                }`}
              >
                {plan.subtitle}
              </div>

              <ul className="mt-5 flex-1 space-y-2.5 text-sm leading-snug text-ink-700">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-carbon-900" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Link
                href="/login"
                className="mt-7 inline-flex w-full items-center justify-center rounded-xl bg-brand-amber px-4 py-3 text-sm font-bold text-carbon-950 transition-colors hover:bg-brand-amber-dark hover:text-white"
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
