import Image from 'next/image';
import { SHOWCASE_MATERIALS } from '@/data/landing';

export function MaterialGrid() {
  return (
    <section id="materials" className="bg-stone-50 py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-carbon-800">
                Sample Verified Supplier · Addis Build Supply
              </span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-carbon-900 sm:text-4xl">
              Live Construction Catalog
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-ink-600">
            6 of 12 seeded demo SKUs. Demo prices are placeholders — register your shop
            to load your own verified prices.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWCASE_MATERIALS.map((item) => (
            <article
              key={item.nameEn}
              className="group overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-carbon-900/30 hover:shadow-[var(--shadow-soft)]"
            >
              <div className="relative h-44 w-full overflow-hidden bg-carbon-900">
                <Image
                  src={item.image}
                  alt={item.nameEn}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-carbon-950/60 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 rounded-md bg-carbon-950/85 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-stone-100 backdrop-blur-sm">
                  {item.unit}
                </div>
                <div className="absolute right-3 top-3 rounded-lg bg-brand-amber px-3 py-1 font-mono text-xs font-bold text-carbon-950 shadow-sm">
                  {item.priceEtb}
                </div>
              </div>

              <div className="p-5">
                <h3 className="font-display text-base font-bold text-carbon-900">
                  {item.nameEn}
                </h3>
                <p className="mt-0.5 font-ethiopic text-xs font-medium text-ink-500">
                  {item.nameAm} · {item.unitAm}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">
                  {item.description}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 font-mono text-[11px] text-ink-500">
                  <span>UPDATED</span>
                  <span className="font-semibold text-carbon-900">
                    {item.updatedAt}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
