const STEPS = [
  {
    number: '01',
    title: 'Send your request',
    description:
      'Type or speak your material list in English or Amharic. Mention a neighborhood like Kality or Bole to target nearby shops.',
  },
  {
    number: '02',
    title: 'We clean, match, and compare',
    description:
      'WagaQuote corrects spelling errors, matches real database prices and stock, pins every yard on the map, and prevents unit mix-ups.',
  },
  {
    number: '03',
    title: 'Shops reply directly',
    description:
      'Your clean quote is sent to matching shops (sample demo catalogs in this build). Owners review it inside their dashboard and reply to your email.',
  },
];

export function AboutAndHowItWorks() {
  return (
    <>
      {/* About */}
      <section id="about" className="border-b border-stone-200 bg-white py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
              About
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-carbon-900">
              Built for honest construction pricing.
            </h2>
          </div>
          <div className="space-y-4 text-base leading-relaxed text-ink-600 lg:col-span-8">
            <p>
              Construction material shops waste hours quoting cement, rebar,
              blocks, and aggregates by hand. Buyers wait for late replies and
              struggle to compare real prices across neighborhoods.
            </p>
            <p>
              WagaQuote connects buyers directly to construction material
              suppliers. The AI reads requests, fixes spelling errors, and
              surfaces structured data; every price, unit, and total comes
              strictly from each shop&apos;s own database. Unknown delivery fees
              are always marked unknown — never zero.
            </p>
            <p className="text-xs font-medium text-ink-500">
              Note for hackathon judges: the 10 pre-loaded Addis Ababa shops and
              catalog prices shown in this demo are sample placeholder data.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-b border-stone-200 bg-[#f9f6f0] py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
              How It Works
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-carbon-900">
              Three steps from request to supplier reply.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((step) => (
              <div
                key={step.number}
                className="rounded-2xl border border-stone-200 bg-white p-7"
              >
                <p className="font-mono text-xs font-bold tracking-wider text-brand-amber-dark">
                  {step.number}
                </p>
                <h3 className="mt-3 font-display text-lg font-bold text-carbon-900">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-600">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
