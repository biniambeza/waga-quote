const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Text or Voice Request',
    desc: 'Buyers speak or type mixed Amharic & English requests including typos or local terms like “siminto” or “teter”.',
    badge: 'Gemini Audio',
  },
  {
    step: '02',
    title: 'AI Item Extraction',
    desc: 'Gemini parses products, brands, quantities, units, and discount intent into strict JSON — zero prices invented.',
    badge: 'Structured NLU',
  },
  {
    step: '03',
    title: 'Deterministic Pricing',
    desc: 'Code matches the real supplier catalog, blocks unit mismatches (50 kg bag ≠ quintal), and totals exact ETB.',
    badge: 'Code Engine',
  },
  {
    step: '04',
    title: 'Owner Approval',
    desc: 'Unknown items & discounts escalate to the shop owner. Confirmed orders get a trackable WQ-XXXXXX code.',
    badge: 'Human Control',
  },
];

export function QuotePreviewBanner() {
  return (
    <section
      id="how-it-works"
      className="border-y border-stone-200 bg-stone-100 py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
              How The AI Works
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-carbon-900 sm:text-4xl">
              AI Reads. Code Prices.
              <br />
              Shop Owners Approve.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-ink-600">
            Unlike generic chatbots, WagaQuote separates language understanding from
            financial math so suppliers never lose money to AI hallucinations.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STEPS.map((item) => (
            <div
              key={item.step}
              className="group relative flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-amber/60 hover:shadow-[var(--shadow-soft)]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-bold text-brand-amber-dark">
                    {item.step}
                  </span>
                  <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-carbon-800">
                    {item.badge}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-carbon-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  {item.desc}
                </p>
              </div>
              <div className="mt-5 h-1 w-10 rounded-full bg-stone-200 transition-all duration-200 group-hover:w-16 group-hover:bg-brand-amber" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
