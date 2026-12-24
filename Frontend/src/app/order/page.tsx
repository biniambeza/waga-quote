import type { Metadata } from 'next';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { OrderLookup } from '@/components/order/OrderLookup';

export const metadata: Metadata = {
  title: 'Track Order — Waga Quote',
  description: 'Check your construction material order status by reference code.',
};

export default function OrderPage() {
  return (
    <div className="flex min-h-screen flex-col bg-ice-50/40">
      <Navbar />
      <main className="flex-1">
        <OrderLookup />
      </main>
      <Footer />
    </div>
  );
}
