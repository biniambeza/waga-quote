import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { HeroSection } from '@/components/landing/HeroSection';
import { ServicesSection } from '@/components/landing/ServicesSection';
import { QuotePreviewBanner } from '@/components/landing/QuotePreviewBanner';
import { MaterialGrid } from '@/components/landing/MaterialGrid';
import { ComparisonSection } from '@/components/landing/ComparisonSection';
import { CtaBanner } from '@/components/landing/CtaBanner';

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <ServicesSection />
        <QuotePreviewBanner />
        <MaterialGrid />
        <ComparisonSection />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
}
