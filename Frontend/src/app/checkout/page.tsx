import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ChapaCheckout } from '@/components/checkout/ChapaCheckout';

export const metadata: Metadata = {
  title: 'Chapa Checkout — WagaQuote',
  description: 'Complete your construction supplier subscription with Chapa.',
};

export default function CheckoutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <Navbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-xl px-4 py-16 text-center text-sm text-ink-500">
              Loading checkout…
            </div>
          }
        >
          <ChapaCheckout />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
