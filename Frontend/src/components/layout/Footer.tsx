import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-carbon-950 text-stone-200">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <BrandLogo inverted />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-stone-400">
              AI-powered quoting infrastructure built for real construction material
              suppliers in Ethiopia. Text &amp; voice in Amharic or English.
            </p>
          </div>

          <div>
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-amber">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-stone-300">
              <li>
                <Link href="/chat" className="transition-colors hover:text-brand-amber">
                  AI Quote Chat
                </Link>
              </li>
              <li>
                <Link href="/#about" className="transition-colors hover:text-brand-amber">
                  About
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="transition-colors hover:text-brand-amber">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="transition-colors hover:text-brand-amber">
                  Pricing Plans
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="transition-colors hover:text-brand-amber">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-amber">
              For Suppliers
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-stone-300">
              <li>
                <Link href="/register" className="transition-colors hover:text-brand-amber">
                  Register Your Shop
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-brand-amber">
                  Owner Sign In
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition-colors hover:text-brand-amber">
                  Shop Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-amber">
              Rules &amp; Trust
            </h3>
            <ul className="mt-4 space-y-2 text-xs leading-relaxed text-stone-400">
              <li>• Prices come only from each shop’s real price list.</li>
              <li>• Units match strictly (50 kg bag ≠ quintal).</li>
              <li>• Unknown delivery fees stay TBD, never 0 ETB.</li>
              <li>• DevFest Addis 2026 · Challenge 04.</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 font-mono text-[11px] text-stone-500 sm:flex-row sm:items-center">
          <p>© 2026 WagaQuote · Construction Supplier AI</p>
          <p>Demo catalog prices are placeholders · Payment happens outside the app.</p>
        </div>
      </div>
    </footer>
  );
}
