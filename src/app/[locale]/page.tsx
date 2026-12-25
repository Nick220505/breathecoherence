import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { getPageAlternates } from '@/lib/site-metadata';

import { CTASection } from './components/cta-section';
import { FeaturesSection } from './components/features-section';
import { HeroSection } from './components/hero-section';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();

  return { alternates: getPageAlternates(locale, () => '/') };
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <HeroSection />
      <FeaturesSection />
      <CTASection />
    </div>
  );
}
