import { ArrowRight } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { FlowerFigure } from '@/components/product-image/flower-figure';
import { GeometryFigure } from '@/components/product-image/geometry-figure';
import { getCategoryHref } from '@/features/categories/category-link';
import {
  FLOWER_ESSENCE_SLUG,
  SACRED_GEOMETRY_SLUG,
} from '@/features/categories/constants';
import { Link } from '@/i18n/navigation';

import { ScheduleFigure } from './schedule-figure';

const GEOMETRY_FIGURE_SEED = 'geometry-12';
const FLOWER_FIGURE_SEED = 'essence-8';

export async function CollectionsSection() {
  const locale = await getLocale();
  const t = await getTranslations('CollectionsSection');

  const collections = [
    {
      id: 'geometry',
      href: getCategoryHref(locale, SACRED_GEOMETRY_SLUG),
      title: t('geometry.title'),
      description: t('geometry.description'),
      figure: <GeometryFigure productId={GEOMETRY_FIGURE_SEED} />,
    },
    {
      id: 'essences',
      href: getCategoryHref(locale, FLOWER_ESSENCE_SLUG),
      title: t('essences.title'),
      description: t('essences.description'),
      figure: <FlowerFigure productId={FLOWER_FIGURE_SEED} />,
    },
    {
      id: 'appointments',
      href: '/therapeutic-appointments',
      title: t('appointments.title'),
      description: t('appointments.description'),
      figure: <ScheduleFigure />,
    },
  ] as const;

  return (
    <section className="page-container py-16 sm:py-20">
      <h2 className="sr-only">{t('title')}</h2>
      <ul className="grid gap-x-6 gap-y-8 md:grid-cols-3">
        {collections.map(({ id, href, title, description, figure }) => (
          <li key={id} className="group relative flex gap-4 md:flex-col">
            <div className="w-28 shrink-0 self-start overflow-hidden rounded-2xl sm:w-40 md:aspect-4/3 md:w-full [&>svg]:transition-transform [&>svg]:duration-500 motion-safe:group-hover:[&>svg]:scale-105">
              {figure}
            </div>
            <div className="space-y-1.5 self-center md:self-auto">
              <h3 className="text-xl font-medium sm:text-2xl">
                <Link
                  href={href}
                  className="focus-visible:after:ring-ring/50 inline-flex items-center gap-2 outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-[3px]"
                >
                  {title}
                  <ArrowRight className="text-brand size-5 transition-transform group-hover:translate-x-1" />
                </Link>
              </h3>
              <p className="text-muted-foreground text-pretty">{description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
