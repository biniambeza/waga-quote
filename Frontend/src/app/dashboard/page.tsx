import type { Metadata } from 'next';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { OwnerDashboard } from '@/components/dashboard/OwnerDashboard';

export const metadata: Metadata = {
  title: 'Shop Dashboard — Waga Quote',
  description: 'Manage your shop price list, escalations, and customer orders.',
};

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col bg-ice-50/40">
      <Navbar />
      <main className="flex-1">
        <OwnerDashboard />
      </main>
      <Footer />
    </div>
  );
}
