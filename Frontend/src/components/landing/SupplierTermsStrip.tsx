const TRADE_TERMS = [
  { am: 'ሲሚንቶ', en: 'Cement (OPC / PPC)' },
  { am: 'ጆንያ / ከረጢት', en: '50 kg Bag' },
  { am: 'ኩንታል', en: 'Quintal (100 kg)' },
  { am: 'ፌሮ ብረት', en: 'Deformed Rebar' },
  { am: 'ብሎኬት', en: 'Hollow Block (HCB)' },
  { am: 'አሸዋ', en: 'River Sand' },
  { am: 'ጠጠር', en: 'Gravel 02' },
  { am: 'ቆርቆሮ', en: 'Iron Sheet' },
  { am: 'ማሰሪያ ሽቦ', en: 'Binding Wire' },
  { am: 'ሚስማር', en: 'Wire Nails' },
];

export function SupplierTermsStrip() {
  return (
    <section
      aria-label="Supported construction trade terms"
      className="border-b border-stone-200 bg-white py-5"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
          <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-brand-amber-dark">
            Understands Local Terms
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {TRADE_TERMS.map((term) => (
              <span
                key={term.en}
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs"
              >
                <span className="font-ethiopic font-semibold text-carbon-900">
                  {term.am}
                </span>
                <span className="text-stone-300">·</span>
                <span className="text-ink-500">{term.en}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
