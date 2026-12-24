import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OwnerDashboard } from '@/components/dashboard/OwnerDashboard';

export const metadata: Metadata = {
  title: 'Supplier Dashboard — WagaQuote',
  description:
    'Manage multiple construction shops, products, stock, AI quotes, orders, plans, and security.',
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-ink-500">
          Loading dashboard…
        </div>
      }
    >
      <OwnerDashboard />
    </Suspense>
  );
}
