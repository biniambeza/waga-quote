'use client';

import { useState } from 'react';

const FAQS = [
  {
    q: 'Can the AI invent a wrong price or give a discount?',
    a: 'No. The AI only reads requests, fixes spelling errors, and extracts item details. Every price, unit, and calculation comes strictly from each shop’s real database price list.',
  },
  {
    q: 'Do buyers need an account to compare prices or send a quote?',
    a: 'No. Buyers can use the chat as guests to search suppliers, view map pins, and compare prices in English or Amharic. Signed-in buyers also get automatic email replies from shops.',
  },
  {
    q: 'How does location targeting work when sending a quote?',
    a: 'If a buyer names an area such as Kality or Bole, WagaQuote sends the corrected quote only to registered shops in that area. If no area is named, it is sent to all registered shops.',
  },
  {
    q: 'What happens when a shop delivery fee is unknown?',
    a: 'Unknown delivery fees remain marked as Unknown (Owner confirms) and are never displayed as 0 ETB.',
  },
  {
    q: 'How do shop owners manage multiple shops securely?',
    a: 'One owner account can register multiple shops. Each shop has its own dedicated login username and password pop-up required every time you switch into that shop’s dashboard.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <section id="faq" className="bg-[#f9f6f0] py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
            FAQ
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-carbon-900">
            Frequently asked questions
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            Straightforward answers for buyers and construction material suppliers.
          </p>
        </div>

        <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-8">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-stone-50"
                >
                  <span className="font-display text-sm font-bold text-carbon-900 sm:text-base">
                    {item.q}
                  </span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone-200 text-sm font-semibold text-carbon-900 transition-transform ${
                      isOpen ? 'rotate-45 border-brand-amber bg-brand-amber text-carbon-950' : ''
                    }`}
                  >
                    +
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm leading-relaxed text-ink-600">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
