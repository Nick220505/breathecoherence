import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';

import { buttonVariants } from '@/components/ui/button';
import {
  CUSTOM_BLEND_IMAGE_PATH,
  CUSTOM_BLEND_PRICE_CENTS,
} from '@/features/products/constants';
import { Link } from '@/i18n/navigation';
import { getSeedOfLifeCenters } from '@/lib/geometry';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

const STEPS = ['base', 'essences', 'order'] as const;
const CIRCLES = getSeedOfLifeCenters(60);

export async function CustomBlendSection() {
  const locale = await getLocale();
  const t = await getTranslations('CustomBlendSection');

  return (
    <section className="bg-brand-accent-900 text-brand-accent-50 overflow-hidden">
      <div className="page-container grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <div className="relative mx-auto aspect-square w-full max-w-md max-lg:order-last">
          <svg
            viewBox="-150 -150 300 300"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
            className="text-pollen absolute inset-0 size-full"
          >
            <circle r="148" strokeWidth="0.6" opacity="0.5" />
            {CIRCLES.map(({ x, y }) => (
              <circle
                key={`${x}:${y}`}
                cx={x}
                cy={y}
                r="60"
                strokeWidth="0.8"
                opacity="0.7"
              />
            ))}
          </svg>
          <div className="absolute inset-[24%] overflow-hidden rounded-full">
            <Image
              src={CUSTOM_BLEND_IMAGE_PATH}
              alt={t('imageAlt')}
              fill
              sizes="240px"
              className="object-cover"
            />
          </div>
        </div>

        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="text-4xl leading-tight font-medium sm:text-5xl">
              {t('title')}
            </h2>
            <p className="text-brand-accent-100 max-w-prose text-lg leading-relaxed text-pretty">
              {t('description', {
                price: formatMoney(CUSTOM_BLEND_PRICE_CENTS, locale),
              })}
            </p>
          </div>
          <ol className="border-brand-accent-700 divide-brand-accent-700 divide-y border-y">
            {STEPS.map((step, index) => (
              <li key={step} className="flex gap-5 py-4">
                <span
                  aria-hidden="true"
                  className="font-heading text-pollen text-2xl leading-none tabular-nums"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-lg leading-tight font-medium">
                    {t(`steps.${step}.title`)}
                  </h3>
                  <p className="text-brand-accent-100 mt-1 text-pretty">
                    {t(`steps.${step}.description`)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link
              href="/store/custom-blend"
              className={cn(
                buttonVariants({ size: 'lg' }),
                'bg-pollen text-brand-accent-950 hover:bg-pollen/90',
              )}
            >
              {t('cta')}
            </Link>
            <Link
              href="/store/flower-essences"
              className="font-medium underline underline-offset-4 hover:no-underline"
            >
              {t('learnMore')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
