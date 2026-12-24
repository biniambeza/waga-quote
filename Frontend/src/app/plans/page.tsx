import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PlanSelectionPage } from '@/components/plans/PlanSelectionPage';

export const metadata: Metadata = {
  title: 'Choose Your Plan | WagaQuote',
  description:
    'Select a Starter, Pro Supplier, or Enterprise Yard subscription package and check out via Chapa.',
};

export default function PlansPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f9f6f0] text-sm text-ink-500">
          Loading subscription packages…
        </div>
      }
    >
      <PlanSelectionPage />
    </Suspense>
  );
}
