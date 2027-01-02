import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { getPageAlternates } from '@/lib/site-metadata';

import { AppointmentsSection } from './components/home/appointments-section';
import { CollectionsSection } from './components/home/collections-section';
import { CustomBlendSection } from './components/home/custom-blend-section';
import { FeaturedProducts } from './components/home/featured-products';
import { HeroSection } from './components/home/hero-section';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();

  return { alternates: getPageAlternates(locale, () => '/') };
}

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <CollectionsSection />
      <FeaturedProducts />
      <CustomBlendSection />
      <AppointmentsSection />
    </>
  );
}
